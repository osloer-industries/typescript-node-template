import { execFileSync } from "node:child_process";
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

function orgReusablePinSha(): string {
  const ciYaml = readFileSync(join(templateRoot, ".github/workflows/ci.yml"), "utf8");
  const pins = collectPinsFromYamlFiles([
    { relativePath: ".github/workflows/ci.yml", content: ciYaml },
  ]);
  return assertUniformOrgReusablePin(pins).sha;
}

async function fetchOrgGuardScript(sha: string): Promise<string> {
  const url = `https://raw.githubusercontent.com/osloer-industries/.github/${sha}/.github/scripts/agent-files-guard.ts`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch agent-files-guard.ts at ${sha}: HTTP ${response.status}`);
  }
  return response.text();
}

function createGuardFixture(prefix: string): string {
  const tempDir = mkdtempSync(join(tmpdir(), prefix));
  mkdirSync(join(tempDir, ".github"), { recursive: true });
  writeFileSync(join(tempDir, "README.md"), "# fixture\n", "utf8");
  initGitRepo(tempDir, gitExecutable);
  gitCommitPaths(tempDir, "init", ["README.md"], gitExecutable);
  return tempDir;
}

describe("org agent-files-guard reusable", () => {
  it("passes on the template repository tree", async () => {
    const sha = orgReusablePinSha();
    const scriptDir = mkdtempSync(join(tmpdir(), "agent-guard-script-"));
    const scriptPath = join(scriptDir, "agent-files-guard.ts");
    writeFileSync(scriptPath, await fetchOrgGuardScript(sha), "utf8");

    const output = execFileSync(process.execPath, ["--experimental-strip-types", scriptPath], {
      cwd: templateRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        AGENT_FILES_REPO_ROOT: templateRoot,
        AGENT_FILES_ALLOW_FILE: ".github/agent-files.allow",
      },
    });
    expect(output).toMatch(/No agent\/local working files tracked/u);
    rmSync(scriptDir, { recursive: true, force: true });
  }, 60_000);

  it("flags a tracked denied path in a fixture repo", async () => {
    const sha = orgReusablePinSha();
    const scriptDir = mkdtempSync(join(tmpdir(), "agent-guard-script-"));
    const scriptPath = join(scriptDir, "agent-files-guard.ts");
    writeFileSync(scriptPath, await fetchOrgGuardScript(sha), "utf8");

    const tempDir = createGuardFixture("agent-guard-denied-");
    try {
      writeFileSync(join(tempDir, "CLAUDE.md"), "local instructions\n", "utf8");
      gitCommitPaths(tempDir, "denied agent file", ["CLAUDE.md"], gitExecutable);
      expect(() =>
        execFileSync(process.execPath, ["--experimental-strip-types", scriptPath], {
          cwd: tempDir,
          encoding: "utf8",
          env: {
            ...process.env,
            AGENT_FILES_REPO_ROOT: tempDir,
            AGENT_FILES_ALLOW_FILE: ".github/agent-files.allow",
          },
        }),
      ).toThrow(/Command failed/u);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
      rmSync(scriptDir, { recursive: true, force: true });
    }
  }, 60_000);
});