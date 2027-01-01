import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  orgReusablePinsEqual,
  workflowChangeTouchesOrgReusablePins,
} from "./fleet-adoption-workflow-diff.js";
import {
  gitCommitPaths,
  gitExecutableForTests,
  initGitRepo,
} from "./test-git-fixture.js";

const gitExecutable = gitExecutableForTests("FLEET_ADOPTION_GIT_PATH");
const scriptsDir = dirname(fileURLToPath(new URL(".", import.meta.url)));
const workflowPath = ".github/workflows/fleet-adoption-refresh.yml";

const ORG_USES_LINE =
  "    uses: osloer-industries/.github/.github/workflows/ci-passed.yml@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v0.1.0";
const THIRD_PARTY_USES =
  "        uses: actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc # v3.4.0";

describe("fleet-adoption-workflow-diff", () => {
  it("detects org reusable pin drift but not third-party action bumps", { timeout: 30_000 }, () => {
    const tempDir = mkdtempSync(join(scriptsDir, ".fleet-workflow-diff-"));
    try {
      initGitRepo(tempDir, gitExecutable);
      mkdirWorkflow(tempDir);
      const baseContent = workflowYaml(THIRD_PARTY_USES, ORG_USES_LINE);
      writeFileSync(join(tempDir, workflowPath), baseContent, "utf8");
      const base = gitCommitPaths(tempDir, "base", [workflowPath], gitExecutable);

      const bumpedThirdParty = workflowYaml(
        "        uses: actions/create-github-app-token@acaece7d8da19e4b5d04e168913c70a76932682e # v3.5.0",
        ORG_USES_LINE,
      );
      writeFileSync(join(tempDir, workflowPath), bumpedThirdParty, "utf8");
      const headBump = gitCommitPaths(tempDir, "bump-action", [workflowPath], gitExecutable);
      expect(
        workflowChangeTouchesOrgReusablePins(workflowPath, base, headBump, tempDir, gitExecutable),
      ).toBe(false);

      const bumpedOrg = workflowYaml(
        THIRD_PARTY_USES,
        "    uses: osloer-industries/.github/.github/workflows/ci-passed.yml@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb # v0.1.1",
      );
      writeFileSync(join(tempDir, workflowPath), bumpedOrg, "utf8");
      const headOrg = gitCommitPaths(tempDir, "bump-org", [workflowPath], gitExecutable);
      expect(
        workflowChangeTouchesOrgReusablePins(workflowPath, base, headOrg, tempDir, gitExecutable),
      ).toBe(true);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("compares org reusable pin sets", () => {
    const pinA = {
      callerPath: ".github/workflows/ci.yml",
      workflowFile: "ci-passed.yml",
      reusableName: "ci-passed.yml",
      sha: "a".repeat(40),
      tag: "v0.1.0",
      sourceYaml: ".github/workflows/ci.yml",
    };
    const pinB = { ...pinA, sha: "b".repeat(40) };
    expect(orgReusablePinsEqual([pinA], [pinA])).toBe(true);
    expect(orgReusablePinsEqual([pinA], [pinB])).toBe(false);
  });
});

function mkdirWorkflow(tempDir: string): void {
  mkdirSync(join(tempDir, ".github/workflows"), { recursive: true });
}

function workflowYaml(thirdPartyLine: string, orgLine: string): string {
  return ["name: Fleet", "jobs:", "  publish:", thirdPartyLine, "  gate:", orgLine].join("\n");
}