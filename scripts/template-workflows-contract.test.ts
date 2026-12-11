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
const CI_WORKFLOW_URL = new URL("../.github/workflows/ci.yml", import.meta.url);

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
    const ciYaml = readFileSync(CI_WORKFLOW_URL, "utf8");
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
    expect(autoMergeYaml).toMatch(/RELEASE_APP_PRIVATE_KEY/u);
    expect(autoMergeYaml).toMatch(/OSLOER_RELEASE_APP_ID/u);
  });

  it("keeps merge-queue caller contract on ci.yml", () => {
    const ciYaml = readFileSync(CI_WORKFLOW_URL, "utf8");
    expect(ciYaml).toContain("merge_group:");
    expect(ciYaml).toContain("types: [checks_requested]");

    const sonarAnalyzeIndex = ciYaml.indexOf("sonar-analyze:");
    expect(sonarAnalyzeIndex).toBeGreaterThan(-1);
    const sonarAnalyzeSection = ciYaml.slice(sonarAnalyzeIndex, sonarAnalyzeIndex + 180);
    expect(sonarAnalyzeSection).toContain("if: github.event_name != 'merge_group'");

    const sonarZeroIndex = ciYaml.indexOf("sonar-zero-open-issues:");
    expect(sonarZeroIndex).toBeGreaterThan(-1);
    const sonarZeroSection = ciYaml.slice(sonarZeroIndex, sonarZeroIndex + 180);
    expect(sonarZeroSection).toContain("if: github.event_name == 'pull_request'");
  });
  it("enforces harness approval on pull requests only, so the merge queue never stalls", () => {
    const ciYaml = readFileSync(CI_WORKFLOW_URL, "utf8");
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
