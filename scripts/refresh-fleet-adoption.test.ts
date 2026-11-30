import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applyGeneratedSectionsToDoc,
  buildFleetPinsFromFixtureMap,
  buildFleetRepoPins,
  formatGeneratedBlockPreamble,
  ORG_MATRIX_BEGIN,
  ORG_MATRIX_END,
  PIN_SNAPSHOT_BEGIN,
  PIN_SNAPSHOT_END,
  renderGeneratedSections,
  replaceMarkedBlock,
} from "./refresh-fleet-adoption.js";

const FIXTURE_DIR = new URL("./fixtures/fleet-adoption/", import.meta.url);
const TEMPLATE_REPO = "typescript-node-template";
const GENERATED_AT_FIXTURE = "2026-01-15T12:00:00.000Z";
const CI_WORKFLOW_FIXTURE = ".github/workflows/ci.yml";

describe("refresh-fleet-adoption", () => {
  it("formats the generated-at preamble", () => {
    const preamble = formatGeneratedBlockPreamble("2026-03-01T08:15:00.000Z");
    expect(preamble).toContain("Generated at 2026-03-01");
    expect(preamble).toContain("up to one week");
    expect(preamble).toContain("fleet-adoption-refresh.yml");
  });

  it("parses fixture workflows and renders the org reusable matrix", () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const mixedRelease = readFileSync(new URL("homeexchange-release.yml", FIXTURE_DIR), "utf8");
    const mixedSecurity = readFileSync(new URL("mixed-workflow-security.yml", FIXTURE_DIR), "utf8");
    const repos = buildFleetPinsFromFixtureMap({
      [TEMPLATE_REPO]: [{ relativePath: CI_WORKFLOW_FIXTURE, content: templateCi }],
      "homeexchange-mcp": [
        { relativePath: CI_WORKFLOW_FIXTURE, content: templateCi },
        { relativePath: ".github/workflows/release.yml", content: mixedRelease },
        { relativePath: ".github/workflows/security.yml", content: mixedSecurity },
      ],
    });

    const { pinSnapshot, orgMatrix } = renderGeneratedSections(repos, GENERATED_AT_FIXTURE);
    expect(pinSnapshot).toContain("Generated at 2026-01-15");
    expect(pinSnapshot).toContain("typescript-node-template");
    expect(pinSnapshot).toContain("# v0.1.11");
    expect(orgMatrix).toContain("workflow-security.yml");
    expect(orgMatrix).toContain("homeexchange-mcp");
    expect(orgMatrix).toContain("`# v0.1.6`");
    expect(orgMatrix).toContain("`# v0.1.11`");
    expect(orgMatrix).toContain("security.yml");
  });

  it("builds fleet repo pins from a custom fetcher", async () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const pins = await buildFleetRepoPins(async (_owner, repo) => {
      await Promise.resolve();
      if (repo === TEMPLATE_REPO) {
        return [{ relativePath: CI_WORKFLOW_FIXTURE, content: templateCi }];
      }
      return [];
    }, [
      {
        label: TEMPLATE_REPO,
        owner: "osloer-industries",
        repo: TEMPLATE_REPO,
        defaultBranch: "main",
      },
    ]);
    expect(pins[0]?.pins.length).toBeGreaterThan(0);
  });

  it("replaces only marked generated blocks", () => {
    const doc = [
      "# Fleet",
      PIN_SNAPSHOT_BEGIN,
      "old table",
      PIN_SNAPSHOT_END,
      "## Notes",
      ORG_MATRIX_BEGIN,
      "old matrix",
      ORG_MATRIX_END,
      "## Tail",
    ].join("\n");

    const updated = applyGeneratedSectionsToDoc(doc, {
      pinSnapshot: "| Repository | Pin |\n| --- | --- |\n| a | b |",
      orgMatrix: "| Org reusable | a |\n| --- | --- |\n| ci-passed.yml | adopted |",
    });

    expect(updated).toContain("## Notes");
    expect(updated).toContain("## Tail");
    expect(updated).not.toContain("old table");
    expect(updated).not.toContain("old matrix");
    expect(replaceMarkedBlock(doc, PIN_SNAPSHOT_BEGIN, PIN_SNAPSHOT_END, "next")).toContain("next");
  });
});