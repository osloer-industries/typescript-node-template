import { execFileSync, spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { assertUniformOrgReusablePin, collectPinsFromYamlFiles } from "./org-reusable-pins.js";
import {
  gitCommitPaths,
  gitExecutableForTests,
  initGitRepo,
} from "./test-git-fixture.js";

const templateRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const gitExecutable = gitExecutableForTests("AGENT_FILES_GIT_PATH");

const GITHUB_COMMIT_SHA_PATTERN = /^[0-9a-f]{40}$/u;

const GUARD_SCRIPT_MARKERS = ["AGENT_FILES_DENY_GLOBS", "runAgentFilesGuardCli"] as const;

function orgReusablePinSha(): string {
  const ciYaml = readFileSync(join(templateRoot, ".github/workflows/ci.yml"), "utf8");
  const pins = collectPinsFromYamlFiles([
    { relativePath: ".github/workflows/ci.yml", content: ciYaml },
  ]);
  return assertUniformOrgReusablePin(pins).sha;
}

function assertGitHubCommitSha(sha: string): string {
  if (!GITHUB_COMMIT_SHA_PATTERN.test(sha)) {
    throw new Error(`Invalid org reusable pin SHA: ${sha}`);
  }
  return sha;
}

function assertGuardScriptSource(source: string): string {
  for (const marker of GUARD_SCRIPT_MARKERS) {
    if (!source.includes(marker)) {
      throw new Error(`Fetched guard script missing expected marker: ${marker}`);
    }
  }
  return source;
}

const ORG_GITHUB_REMOTE = "https://github.com/osloer-industries/.github.git";
const ORG_GUARD_SCRIPT_PATH = ".github/scripts/agent-files-guard.ts";

function materializeOrgGuardScriptAtPin(sha: string, scriptDir: string): string {
  const commitSha = assertGitHubCommitSha(sha);
  execFileSync(
    gitExecutable,
    ["clone", "--filter=blob:none", "--no-checkout", ORG_GITHUB_REMOTE, scriptDir],
    { stdio: "pipe" },
  );
  execFileSync(gitExecutable, ["checkout", commitSha, "--", ORG_GUARD_SCRIPT_PATH], {
    cwd: scriptDir,
    stdio: "pipe",
  });
  const scriptPath = join(scriptDir, ORG_GUARD_SCRIPT_PATH);
  assertGuardScriptSource(readFileSync(scriptPath, "utf8"));
  return scriptPath;
}

interface PreparedGuardScript {
  scriptPath: string;
  cleanup: () => void;
}

function preparePinnedGuardScript(): PreparedGuardScript {
  const sha = orgReusablePinSha();
  const scriptDir = mkdtempSync(join(tmpdir(), "agent-guard-script-"));
  const scriptPath = materializeOrgGuardScriptAtPin(sha, scriptDir);
  return {
    scriptPath,
    cleanup: () => {
      rmSync(scriptDir, { recursive: true, force: true });
    },
  };
}

function createGuardFixture(prefix: string): string {
  const tempDir = mkdtempSync(join(tmpdir(), prefix));
  mkdirSync(join(tempDir, ".github"), { recursive: true });
  writeFileSync(join(tempDir, "README.md"), "# fixture\n", "utf8");
  initGitRepo(tempDir, gitExecutable);
  gitCommitPaths(tempDir, "init", ["README.md"], gitExecutable);
  return tempDir;
}

function runGuardScript(
  scriptPath: string,
  cwd: string,
  env: Record<string, string | undefined>,
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, ["--experimental-strip-types", scriptPath], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

describe("org agent-files-guard reusable", () => {
  it("passes on the template repository tree", () => {
    const prepared = preparePinnedGuardScript();
    try {
      const result = runGuardScript(prepared.scriptPath, templateRoot, {
        AGENT_FILES_REPO_ROOT: templateRoot,
        AGENT_FILES_ALLOW_FILE: ".github/agent-files.allow",
      });
      expect(result).toMatchObject({ status: 0 });
      expect(result.stdout).toMatch(/No agent\/local working files tracked/u);
    } finally {
      prepared.cleanup();
    }
  }, 60_000);

  it("flags a tracked denied path in a fixture repo", () => {
    const prepared = preparePinnedGuardScript();
    const tempDir = createGuardFixture("agent-guard-denied-");
    try {
      writeFileSync(join(tempDir, "CLAUDE.md"), "local instructions\n", "utf8");
      gitCommitPaths(tempDir, "denied agent file", ["CLAUDE.md"], gitExecutable);
      const result = runGuardScript(prepared.scriptPath, tempDir, {
        AGENT_FILES_REPO_ROOT: tempDir,
        AGENT_FILES_ALLOW_FILE: ".github/agent-files.allow",
      });
      const combined = `${result.stdout}\n${result.stderr}`;
      expect(result).toMatchObject({ status: 1 });
      expect(combined).toMatch(/CLAUDE\.md/u);
      expect(combined).toMatch(
        /agent\/local file\(s\) tracked|Tracked agent\/local working files/u,
      );
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
      prepared.cleanup();
    }
  }, 60_000);
});