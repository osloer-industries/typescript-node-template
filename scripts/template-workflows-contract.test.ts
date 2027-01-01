import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assertGithubActionsCooldownSupported, readRepoDependabotConfig } from "./dependabot-config.js";
import {
  assertUniformOrgReusablePin,
  collectPinsFromYamlFiles,
  TEMPLATE_CALLER_WORKFLOWS,
} from "./org-reusable-pins.js";

/** Thin caller workflows every repo scaffolded from the template should ship. */
const CALLER_WORKFLOW_PATHS = TEMPLATE_CALLER_WORKFLOWS;
const FLEET_ADOPTION_REFRESH_WORKFLOW = ".github/workflows/fleet-adoption-refresh.yml";
const CI_WORKFLOW = "../.github/workflows/ci.yml";

describe("template harness contracts", () => {
  it("keeps github-actions Dependabot cooldown to supported keys only", () => {
    expect(() => assertGithubActionsCooldownSupported(readRepoDependabotConfig())).not.toThrow();
  });
});

function readTemplateCallerWorkflows(): Array<{ relativePath: string; content: string }> {
  return CALLER_WORKFLOW_PATHS.map((relativePath) => ({
    relativePath,
    content: readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8"),
  }));
}

function readCiWorkflowYaml(): string {
  return readFileSync(new URL(CI_WORKFLOW, import.meta.url), "utf8");
}

describe("template GitHub workflow callers", () => {
  it("includes the standard thin caller workflows", () => {
    expect.assertions(CALLER_WORKFLOW_PATHS.length);
    for (const relativePath of CALLER_WORKFLOW_PATHS) {
      expect(() => readFileSync(new URL(`../${relativePath}`, import.meta.url))).not.toThrow();
    }
  });

  it("pins every org reusable caller at the same release tag", () => {
    const pins = collectPinsFromYamlFiles(readTemplateCallerWorkflows());
    const uniform = assertUniformOrgReusablePin(pins);
    expect(pins.length).toBeGreaterThan(0);
    for (const pin of pins) {
      expect(pin.sha).toBe(uniform.sha);
      expect(pin.tag).toBe(uniform.tag);
    }
  });

  it("includes harness guardrail jobs and ci-passed aggregate in CI", () => {
    const ciYaml = readCiWorkflowYaml();
    expect(ciYaml).toContain("\n  guardrail-detect:\n");
    expect(ciYaml).toContain("\n  harness-approval:\n");
    expect(ciYaml).toContain("\n  ci-passed:\n");
    expect(ciYaml).toMatch(/needs-json:\s*\$\{\{\s*toJSON\(needs\)\s*\}\}/u);
  });

  it("never force-pushes in the fleet adoption refresh workflow", () => {
    const workflow = readFileSync(
      new URL(`../${FLEET_ADOPTION_REFRESH_WORKFLOW}`, import.meta.url),
      "utf8",
    );
    expect(workflow).not.toMatch(/--force(?:-with-lease)?\b/u);
    expect(workflow).not.toContain("GH_TOKEN: ${{ github.token }}");
    expect(workflow).toContain("permission-pull-requests: write");
    expect(workflow).toContain("GITHUB_PUSH_TOKEN");
    expect(workflow).toContain("node scripts/fleet-adoption-publish-pr.ts");
    expect(workflow).not.toMatch(/gh pr create[\s\S]*--json\s+number/u);
  });

  it("uses ci-paths-scope and org ci-passed reusable in CI", () => {
    const ciYaml = readFileSync(new URL(CI_WORKFLOW, import.meta.url), "utf8");
    const pins = collectPinsFromYamlFiles([{ relativePath: ".github/workflows/ci.yml", content: ciYaml }]);
    const uniform = assertUniformOrgReusablePin(pins);
    expect(ciYaml).toContain(
      `osloer-industries/.github/.github/workflows/ci-paths-scope.yml@${uniform.sha} # ${uniform.tag}`,
    );
    expect(ciYaml).toContain(
      `osloer-industries/.github/.github/workflows/ci-passed.yml@${uniform.sha} # ${uniform.tag}`,
    );
    expect(ciYaml).toContain("run-codeql");
    expect(ciYaml).toMatch(/needs-json:\s*\$\{\{\s*toJSON\(needs\)\s*\}\}/u);
  });

  it("pins org auto-merge reusable with squash and release/Dependabot flags", () => {
    const autoMergeYaml = readFileSync(
      new URL("../.github/workflows/auto-merge.yml", import.meta.url),
      "utf8",
    );
    const pins = collectPinsFromYamlFiles([
      { relativePath: ".github/workflows/auto-merge.yml", content: autoMergeYaml },
    ]);
    expect(pins.length).toBeGreaterThan(0);
    expect(autoMergeYaml).toContain(
      `osloer-industries/.github/.github/workflows/auto-merge.yml@${pins[0]?.sha ?? ""} # ${pins[0]?.tag ?? ""}`,
    );
    expect(autoMergeYaml).toMatch(/merge-method:\s*squash/u);
    expect(autoMergeYaml).toMatch(/allow-dependabot:\s*true/u);
    expect(autoMergeYaml).toMatch(/allow-release-prs:\s*true/u);
    expect(autoMergeYaml).toMatch(/allow-human-prs:\s*false/u);
    expect(autoMergeYaml).toMatch(/reviewer-environment:\s*osloer-reviewer/u);
    expect(autoMergeYaml).toMatch(/RELEASE_APP_PRIVATE_KEY/u);
    expect(autoMergeYaml).toMatch(/OSLOER_RELEASE_APP_ID/u);
    expect(autoMergeYaml).toMatch(/checks:\s*read/u);
    expect(autoMergeYaml).toMatch(/cron:\s*"15 6,12,18 \* \* \*"/u);
  });

  it("keeps merge-queue caller contract on ci.yml", () => {
    const ciYaml = readCiWorkflowYaml();
    expect(ciYaml).toContain("merge_group:");
    expect(ciYaml).toContain("types: [checks_requested]");

    expect(ciYaml).toMatch(
      /sonar-analyze:[\s\S]*?if:\s*\|[\s\S]*?github\.event_name != 'merge_group'/u,
    );
    expect(ciYaml).toMatch(
      /sonar-zero-open-issues:[\s\S]*?if:\s*\|[\s\S]*?github\.event_name == 'pull_request'/u,
    );
  });

  it("aligns ci-passed needs with org ci-passed skip rules on push, schedule, and merge_group", () => {
    const ciYaml = readCiWorkflowYaml();

    expect(ciYaml).toMatch(
      /sonar-analyze:[\s\S]*?\(\s*github\.event_name != 'pull_request' \|\|[\s\S]*?product-code-changed == 'true'[\s\S]*?workflows-changed == 'false'/u,
    );
    expect(ciYaml).toMatch(
      /sonar-zero-open-issues:[\s\S]*?product-code-changed == 'true' \|\|[\s\S]*?workflows-changed == 'false'/u,
    );

    expect(ciYaml).toMatch(/agent-files-guard:[\s\S]*?uses: osloer-industries/u);
    const agentGuardPattern = /agent-files-guard:[\s\S]*?(?=\n {2}quality:)/u;
    const agentGuardExec = agentGuardPattern.exec(ciYaml);
    const agentGuardBlock = agentGuardExec?.[0] ?? "";
    expect(agentGuardBlock).not.toMatch(/\n {4}if:/u);

    expect(ciYaml).toMatch(
      /workflow-security:[\s\S]*?if:\s*\|[\s\S]*?workflows-changed == 'true'/u,
    );

    for (const jobId of ["quality", "mutation", "setup-smoke", "journey-e2e"]) {
      expect(ciYaml).toMatch(
        new RegExp(`${jobId}:[\\s\\S]*?if: needs\\.ci-paths-scope\\.outputs\\.run-full-ci == 'true'`, "u"),
      );
    }

    expect(ciYaml).toMatch(
      /codeql:[\s\S]*?if:\s*\|[\s\S]*?github\.event_name != 'pull_request' \|\|[\s\S]*?run-codeql == 'true'/u,
    );
  });

  it("runs fleet-adoption-doc when full CI runs (ci-passed skip contract)", () => {
    const ciYaml = readCiWorkflowYaml();
    expect(ciYaml).toMatch(
      /fleet-adoption-doc:[\s\S]*?if: needs\.ci-paths-scope\.outputs\.run-full-ci == 'true'/u,
    );
    expect(ciYaml).toMatch(
      /FLEET_ADOPTION_BASE_REF:\s*\$\{\{\s*steps\.fleet-adoption-base\.outputs\.ref \|\| github\.event\.pull_request\.base\.sha \|\| github\.event\.merge_group\.base_sha \|\| github\.event\.before\s*\}\}/u,
    );
    expect(ciYaml).toMatch(/id: fleet-adoption-base[\s\S]*?github\.event_name == 'schedule'/u);
  });

  it("calls org agent-files-guard and gates ci-passed on it", () => {
    const ciYaml = readFileSync(new URL(CI_WORKFLOW, import.meta.url), "utf8");
    expect(ciYaml).toContain("agent-files-guard:");
    expect(ciYaml).toContain(
      "osloer-industries/.github/.github/workflows/agent-files-guard.yml@",
    );

    const ciPassedIndex = ciYaml.indexOf("ci-passed:");
    expect(ciPassedIndex).toBeGreaterThan(-1);
    const needsStart = ciYaml.indexOf("needs:", ciPassedIndex);
    const needsEnd = ciYaml.indexOf("if: always()", ciPassedIndex);
    expect(needsStart).toBeGreaterThan(-1);
    expect(needsEnd).toBeGreaterThan(needsStart);
    expect(ciYaml.slice(needsStart, needsEnd)).toContain("- agent-files-guard");
  });
  it("enforces harness approval on pull requests only, so the merge queue never stalls", () => {
    const ciYaml = readCiWorkflowYaml();
    const detect = jobSection(ciYaml, "guardrail-detect");
    expect(detect).toContain("id: guardrail\n        if: github.event_name == 'pull_request'");
    expect(detect).toContain("id: guardrail-waive\n        if: github.event_name != 'pull_request'");

    const approval = jobSection(ciYaml, "harness-approval");
    expect(approval).toContain("if: always() && needs.guardrail-detect.result == 'success'");
    expect(approval).toContain("&& 'harness-approval' || '' }}");
    expect(approval).not.toContain("merge_group");

    const gate = jobSection(ciYaml, "ci-passed");
    expect(gate).toContain("- guardrail-detect");
    expect(gate).toContain("- harness-approval");
  });
});

function jobSection(workflowYaml: string, jobId: string): string {
  const start = workflowYaml.indexOf(`\n  ${jobId}:\n`);
  expect(start, `job ${jobId} missing`).toBeGreaterThan(-1);
  const next = workflowYaml.slice(start + 1).search(/\n {2}[a-z][a-z0-9-]*:\n/);
  return next === -1 ? workflowYaml.slice(start) : workflowYaml.slice(start, start + 1 + next);
}
