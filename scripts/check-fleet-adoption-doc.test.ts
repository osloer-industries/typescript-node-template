import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  FLEET_ADOPTION_DOC_PATH,
  evaluateFleetAdoptionDocSync,
  isWorkflowHarnessChange,
  listChangedPaths,
  runFleetAdoptionDocCheckCli,
} from "./check-fleet-adoption-doc.js";
import {
  gitCommitPaths,
  gitExecutableForTests,
  initGitRepo,
} from "./test-git-fixture.js";

const gitExecutable = gitExecutableForTests("FLEET_ADOPTION_GIT_PATH");
const ciWorkflowPath = ".github/workflows/ci.yml";
const fleetAdoptionCheckSource = "./check-fleet-adoption-doc.ts";
const gitListChangedSource = "./git-list-changed-paths.ts";
const fleetAdoptionCheckBasename = "scripts/check-fleet-adoption-doc.ts";

const fleetAdoptionWorkflowDiffSource = "./fleet-adoption-workflow-diff.ts";
const orgReusablePinsSource = "./org-reusable-pins.ts";
const scriptsDir = dirname(fileURLToPath(new URL(".", import.meta.url)));
const ORG_REUSABLE_PIN_A = "a".repeat(40);
const ORG_REUSABLE_PIN_B = "b".repeat(40);
const CREATE_APP_TOKEN_V34 =
  "actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc # v3.4.0";
const CREATE_APP_TOKEN_V35 =
  "actions/create-github-app-token@acaece7d8da19e4b5d04e168913c70a76932682e # v3.5.0";
const fleetAdoptionRefreshWorkflowPath = ".github/workflows/fleet-adoption-refresh.yml";
const sampleCompositeActionPath = ".github/actions/foo/action.yml";
const workflowsDir = ".github/workflows";
const workflowBaseCommitLabel = "workflow-base";

function createFleetDocTempDir(prefix: string): string {
  return mkdtempSync(join(scriptsDir, prefix));
}

function workflowWithOrgReusablePin(sha: string, tag: string): string {
  return (
    "jobs:\n  gate:\n    uses: osloer-industries/.github/.github/workflows/ci-passed.yml@" +
    `${sha} # ${tag}\n`
  );
}

function workflowWithThirdPartyAction(usesLine: string): string {
  return `jobs:\n  token:\n    steps:\n      - uses: ${usesLine}\n`;
}

function commitOrgReusablePinBump(
  tempDir: string,
  workflowPath: string,
): { baseWithWorkflow: string; head: string } {
  const workflowBase = workflowWithOrgReusablePin(ORG_REUSABLE_PIN_A, "v0.1.0");
  writeFileSync(join(tempDir, workflowPath), workflowBase, "utf8");
  const baseWithWorkflow = gitCommitPaths(tempDir, workflowBaseCommitLabel, [workflowPath], gitExecutable);
  const workflowHead = workflowWithOrgReusablePin(ORG_REUSABLE_PIN_B, "v0.1.1");
  writeFileSync(join(tempDir, workflowPath), workflowHead, "utf8");
  const head = gitCommitPaths(tempDir, "workflow", [workflowPath], gitExecutable);
  return { baseWithWorkflow, head };
}

function copyFleetAdoptionHarnessInto(tempDir: string): void {
  cpSync(
    resolve(fileURLToPath(new URL(fleetAdoptionCheckSource, import.meta.url))),
    join(tempDir, fleetAdoptionCheckBasename),
  );
  cpSync(
    resolve(fileURLToPath(new URL(fleetAdoptionWorkflowDiffSource, import.meta.url))),
    join(tempDir, "scripts/fleet-adoption-workflow-diff.ts"),
  );
  cpSync(
    resolve(fileURLToPath(new URL(orgReusablePinsSource, import.meta.url))),
    join(tempDir, "scripts/org-reusable-pins.ts"),
  );
  cpSync(
    resolve(fileURLToPath(new URL(gitListChangedSource, import.meta.url))),
    join(tempDir, "scripts/git-list-changed-paths.ts"),
  );
}

describe("isWorkflowHarnessChange", () => {
  it("matches workflow and composite action paths", () => {
    expect(isWorkflowHarnessChange(ciWorkflowPath)).toBe(true);
    expect(isWorkflowHarnessChange(sampleCompositeActionPath)).toBe(true);
    expect(isWorkflowHarnessChange("docs/fleet-adoption.md")).toBe(false);
    expect(isWorkflowHarnessChange("src/index.ts")).toBe(false);
  });
});

const syncContextBase = {
  baseRef: "base",
  headRef: "head",
  repoRoot: scriptsDir,
  gitExecutable: gitExecutable,
};

describe("evaluateFleetAdoptionDocSync", () => {
  it("allows changes that do not touch workflows", () => {
    const result = evaluateFleetAdoptionDocSync({
      ...syncContextBase,
      changedPaths: ["src/index.ts", "README.md"],
    });
    expect(result.ok).toBe(true);
    expect(result.workflowChanges).toEqual([]);
  });

  it("requires fleet adoption doc when composite actions change", () => {
    const result = evaluateFleetAdoptionDocSync({
      ...syncContextBase,
      changedPaths: [sampleCompositeActionPath],
    });
    expect(result.ok).toBe(false);
    expect(result.workflowChanges).toEqual([sampleCompositeActionPath]);
  });

  it("passes when workflow and fleet doc change together", () => {
    const result = evaluateFleetAdoptionDocSync({
      ...syncContextBase,
      changedPaths: [".github/workflows/release.yml", FLEET_ADOPTION_DOC_PATH],
    });
    expect(result.ok).toBe(true);
  });
});

describe("runFleetAdoptionDocCheckCli", () => {
  it("throws when the base ref is missing", () => {
    expect(() => runFleetAdoptionDocCheckCli(import.meta.url, [])).toThrow(/Missing base ref/);
  });

  it("exits non-zero when workflow changes omit fleet doc", { timeout: 30_000 }, () => {
    const tempDir = createFleetDocTempDir(".fleet-doc-git-");
    try {
      initGitRepo(tempDir, gitExecutable);
      mkdirSync(join(tempDir, workflowsDir), { recursive: true });
      const { baseWithWorkflow, head } = commitOrgReusablePinBump(tempDir, ciWorkflowPath);
      copyFleetAdoptionHarnessInto(tempDir);
      const moduleUrl = new URL(`file://${join(tempDir, fleetAdoptionCheckBasename)}`).href;
      const code = runFleetAdoptionDocCheckCli(moduleUrl, [baseWithWorkflow, head]);
      expect(code).toBe(1);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("exits zero when fleet doc updates with workflow edits", { timeout: 30_000 }, () => {
    const tempDir = createFleetDocTempDir(".fleet-doc-ok-");
    try {
      initGitRepo(tempDir, gitExecutable);
      mkdirSync(join(tempDir, workflowsDir), { recursive: true });
      mkdirSync(join(tempDir, "docs"), { recursive: true });
      const { baseWithWorkflow } = commitOrgReusablePinBump(tempDir, ciWorkflowPath);
      writeFileSync(join(tempDir, FLEET_ADOPTION_DOC_PATH), "# Fleet\n", "utf8");
      const head = gitCommitPaths(
        tempDir,
        "fleet",
        [ciWorkflowPath, FLEET_ADOPTION_DOC_PATH],
        gitExecutable,
      );
      copyFleetAdoptionHarnessInto(tempDir);
      const moduleUrl = new URL(`file://${join(tempDir, fleetAdoptionCheckBasename)}`).href;
      const code = runFleetAdoptionDocCheckCli(moduleUrl, [baseWithWorkflow, head]);
      expect(code).toBe(0);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("exits zero when only third-party action pins change", { timeout: 30_000 }, () => {
    const tempDir = createFleetDocTempDir(".fleet-doc-action-");
    try {
      initGitRepo(tempDir, gitExecutable);
      mkdirSync(join(tempDir, workflowsDir), { recursive: true });
      const workflowBase = workflowWithThirdPartyAction(CREATE_APP_TOKEN_V34);
      writeFileSync(join(tempDir, fleetAdoptionRefreshWorkflowPath), workflowBase, "utf8");
      const baseWorkflow = gitCommitPaths(
        tempDir,
        workflowBaseCommitLabel,
        [fleetAdoptionRefreshWorkflowPath],
        gitExecutable,
      );
      const workflowHead = workflowWithThirdPartyAction(CREATE_APP_TOKEN_V35);
      writeFileSync(join(tempDir, fleetAdoptionRefreshWorkflowPath), workflowHead, "utf8");
      const head = gitCommitPaths(
        tempDir,
        "workflow-bump",
        [fleetAdoptionRefreshWorkflowPath],
        gitExecutable,
      );
      copyFleetAdoptionHarnessInto(tempDir);
      const moduleUrl = new URL(`file://${join(tempDir, fleetAdoptionCheckBasename)}`).href;
      const code = runFleetAdoptionDocCheckCli(moduleUrl, [baseWorkflow, head]);
      expect(code).toBe(0);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe("listChangedPaths", () => {
  it("lists files changed between two refs", { timeout: 30_000 }, () => {
    const tempDir = createFleetDocTempDir(".fleet-list-");
    try {
      initGitRepo(tempDir, gitExecutable);
      writeFileSync(join(tempDir, "README.md"), "# base\n", "utf8");
      const base = gitCommitPaths(tempDir, "base", ["README.md"], gitExecutable);
      mkdirSync(join(tempDir, "docs"), { recursive: true });
      writeFileSync(join(tempDir, FLEET_ADOPTION_DOC_PATH), "# Fleet\n", "utf8");
      const head = gitCommitPaths(tempDir, "doc", [FLEET_ADOPTION_DOC_PATH], gitExecutable);
      const changed = listChangedPaths(base, head, tempDir);
      expect(changed).toContain(FLEET_ADOPTION_DOC_PATH);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});