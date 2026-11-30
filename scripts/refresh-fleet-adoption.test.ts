import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyGeneratedSectionsToDoc,
  buildFleetPinsFromFixtureMap,
  buildFleetRepoPins,
  createGitHubWorkflowFetcher,
  ORG_MATRIX_BEGIN,
  ORG_MATRIX_END,
  PIN_SNAPSHOT_BEGIN,
  PIN_SNAPSHOT_END,
  renderGeneratedSections,
  replaceMarkedBlock,
} from "./refresh-fleet-adoption.js";

const FIXTURE_DIR = new URL("./fixtures/fleet-adoption/", import.meta.url);

describe("refresh-fleet-adoption", () => {
  it("parses fixture workflows and renders the org reusable matrix", () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const mixedRelease = readFileSync(new URL("homeexchange-release.yml", FIXTURE_DIR), "utf8");
    const mixedSecurity = readFileSync(new URL("mixed-workflow-security.yml", FIXTURE_DIR), "utf8");
    const repos = buildFleetPinsFromFixtureMap({
      "typescript-node-template": [{ relativePath: ".github/workflows/ci.yml", content: templateCi }],
      "homeexchange-mcp": [
        { relativePath: ".github/workflows/ci.yml", content: templateCi },
        { relativePath: ".github/workflows/release.yml", content: mixedRelease },
        { relativePath: ".github/workflows/security.yml", content: mixedSecurity },
      ],
    });

    const { pinSnapshot, orgMatrix } = renderGeneratedSections(repos);
    expect(pinSnapshot).toContain("typescript-node-template");
    expect(pinSnapshot).toContain("# v0.1.11");
    expect(orgMatrix).toContain("workflow-security.yml");
    expect(orgMatrix).toContain("homeexchange-mcp");
    expect(orgMatrix).toContain("`# v0.1.6`");
    expect(orgMatrix).toContain("`# v0.1.11`");
    expect(orgMatrix).toContain("security.yml");
  });

  it("fetches workflow yaml from GitHub contents API", async () => {
    const listing = [
      { type: "file", path: ".github/workflows/ci.yml" },
      { type: "dir", path: ".github/workflows/actions" },
    ];
    const fileBody = {
      content: Buffer.from(
        "uses: osloer-industries/.github/.github/workflows/ci-passed.yml@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v0.1.11",
        "utf8",
      ).toString("base64"),
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => listing })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => fileBody });

    vi.stubGlobal("fetch", fetchMock);

    const fetcher = createGitHubWorkflowFetcher("test-token");
    const files = await fetcher("osloer-industries", "typescript-node-template", "main");
    expect(files).toHaveLength(1);
    expect(files[0]?.content).toContain("ci-passed.yml");

    vi.unstubAllGlobals();
  });

  it("throws when GitHub returns a hard API error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: "Error" }));
    const fetcher = createGitHubWorkflowFetcher("test-token");
    await expect(fetcher("osloer-industries", "typescript-node-template", "main")).rejects.toThrow(
      /500/u,
    );
    vi.unstubAllGlobals();
  });

  it("returns an empty list when the workflows directory is missing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));

    const fetcher = createGitHubWorkflowFetcher("test-token");
    const files = await fetcher("osloer-industries", "missing", "main");
    expect(files).toEqual([]);

    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds fleet repo pins from a custom fetcher", async () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const pins = await buildFleetRepoPins(async (_owner, repo) => {
      if (repo === "typescript-node-template") {
        return [{ relativePath: ".github/workflows/ci.yml", content: templateCi }];
      }
      return [];
    }, [
      {
        label: "typescript-node-template",
        owner: "osloer-industries",
        repo: "typescript-node-template",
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