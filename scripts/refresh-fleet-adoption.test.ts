import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyGeneratedSectionsToDoc,
  buildFleetPinsFromFixtureMap,
  buildFleetRepoPins,
  createGitHubWorkflowFetcher,
  FLEET_REPO_NOT_READABLE,
  formatGeneratedBlockPreamble,
  isSafeGitHubWorkflowPath,
  ORG_MATRIX_BEGIN,
  ORG_MATRIX_END,
  PIN_SNAPSHOT_BEGIN,
  PIN_SNAPSHOT_END,
  renderGeneratedSections,
  renderOrgReusableMatrix,
  replaceMarkedBlock,
  runRefreshFleetAdoptionCli,
} from "./refresh-fleet-adoption.js";

const FIXTURE_DIR = new URL("./fixtures/fleet-adoption/", import.meta.url);
const TEMPLATE_REPO = "typescript-node-template";
const TEMPLATE_CI_FIXTURE = "template-ci.yml";
const OSLOER_OWNER = "osloer-industries";
const GENERATED_AT_FIXTURE = "2026-01-15T12:00:00.000Z";
const CI_WORKFLOW_FIXTURE = ".github/workflows/ci.yml";
const WORKFLOW_LISTING_SUFFIX = "/contents/.github/workflows?";
const UNEXPECTED_FETCH_INPUT = "unexpected fetch input";

describe("refresh-fleet-adoption", () => {
  it("formats the generated-at preamble", () => {
    const preamble = formatGeneratedBlockPreamble("2026-03-01T08:15:00.000Z");
    expect(preamble).toContain("Generated at 2026-03-01");
    expect(preamble).toContain("up to one week");
    expect(preamble).toContain("fleet-adoption-refresh.yml");
  });

  it("parses fixture workflows and renders the org reusable matrix", () => {
    const templateCi = readFileSync(new URL(TEMPLATE_CI_FIXTURE, FIXTURE_DIR), "utf8");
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
    expect(orgMatrix).toContain("mixed tags");
    expect(orgMatrix).toContain("`v0.1.6`");
    expect(orgMatrix).toContain("`v0.1.11`");
  });

  it("builds fleet repo pins from a custom fetcher", async () => {
    const templateCi = readFileSync(new URL(TEMPLATE_CI_FIXTURE, FIXTURE_DIR), "utf8");
    const pins = await buildFleetRepoPins(async (_owner, repo) => {
      await Promise.resolve();
      if (repo === TEMPLATE_REPO) {
        return { access: "ok", files: [{ relativePath: CI_WORKFLOW_FIXTURE, content: templateCi }] };
      }
      return { access: "ok", files: [] };
    }, [
      {
        label: TEMPLATE_REPO,
        owner: OSLOER_OWNER,
        repo: TEMPLATE_REPO,
        defaultBranch: "main",
      },
    ]);
    expect(pins[0]?.pins.length).toBeGreaterThan(0);
    expect(pins[0]?.readable).toBe(true);
  });

  it("marks repositories the token cannot read", async () => {
    const pins = await buildFleetRepoPins(async () => {
      await Promise.resolve();
      return { access: "denied", files: [] };
    }, [
      {
        label: "demo-repository",
        owner: OSLOER_OWNER,
        repo: "demo-repository",
        defaultBranch: "main",
      },
    ]);
    expect(pins[0]?.readable).toBe(false);
    const matrix = renderOrgReusableMatrix(pins);
    expect(matrix).toContain(FLEET_REPO_NOT_READABLE);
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

  it("rejects missing generated markers", () => {
    expect(() => replaceMarkedBlock("# doc", PIN_SNAPSHOT_BEGIN, PIN_SNAPSHOT_END, "x")).toThrow(/Missing generated markers/u);
  });

  it("validates workflow paths from the GitHub API", () => {
    expect(isSafeGitHubWorkflowPath(CI_WORKFLOW_FIXTURE)).toBe(true);
    expect(isSafeGitHubWorkflowPath(".github/workflows/ci.yaml")).toBe(true);
    expect(isSafeGitHubWorkflowPath("../secret")).toBe(false);
    expect(isSafeGitHubWorkflowPath(".github/workflows/evil/../ci.yml")).toBe(false);
  });

  it("renders matrix cells for missing and mixed pins", () => {
    const templateCi = readFileSync(new URL(TEMPLATE_CI_FIXTURE, FIXTURE_DIR), "utf8");
    const mixedSecurity = readFileSync(new URL("mixed-workflow-security.yml", FIXTURE_DIR), "utf8");
    const repos = buildFleetPinsFromFixtureMap({
      [TEMPLATE_REPO]: [{ relativePath: CI_WORKFLOW_FIXTURE, content: templateCi }],
      vakt: [{ relativePath: ".github/workflows/security.yml", content: mixedSecurity }],
    });
    const matrix = renderOrgReusableMatrix(repos);
    expect(matrix).toContain("*none*");
    expect(matrix).toContain("vakt");
  });
});

describe("createGitHubWorkflowFetcher", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.FLEET_ADOPTION_GITHUB_TOKEN;
    delete process.env.GITHUB_TOKEN;
  });

  it("returns no files when the workflow directory is absent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 404 }))),
    );
    const result = await createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main");
    expect(result).toEqual({ access: "denied", files: [] });
  });

  it("skips unsafe listing entries and decodes workflow content", async () => {
    const yamlBody = [
      "jobs:",
      "  q:",
      "    steps:",
      "      - run: echo",
    ].join("\n");
    const encoded = Buffer.from(yamlBody, "utf8").toString("base64");
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url !== "string") {
          return Promise.reject(new Error(UNEXPECTED_FETCH_INPUT));
        }
        if (url.includes(WORKFLOW_LISTING_SUFFIX)) {
          return Promise.resolve(
            new Response(
              JSON.stringify([
                { type: "dir", path: ".github/workflows/subdir" },
                { type: "file", path: "../../outside.yml" },
                { type: "file", path: ".github/workflows/readme.md" },
                { type: "file", path: CI_WORKFLOW_FIXTURE },
              ]),
              { status: 200 },
            ),
          );
        }
        if (url.includes("ci.yml")) {
          return Promise.resolve(new Response(JSON.stringify({ content: encoded }), { status: 200 }));
        }
        return Promise.resolve(new Response("missing", { status: 404 }));
      }),
    );
    const result = await createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main");
    expect(result.access).toBe("ok");
    if (result.access !== "ok") {
      throw new Error("expected ok access");
    }
    expect(result.files).toHaveLength(1);
    expect(result.files[0]?.relativePath).toBe(CI_WORKFLOW_FIXTURE);
    expect(result.files[0]?.content).toBe(yamlBody);
  });

  it("throws when GitHub file content is not base64 text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url !== "string") {
          return Promise.reject(new Error(UNEXPECTED_FETCH_INPUT));
        }
        if (url.includes(WORKFLOW_LISTING_SUFFIX)) {
          return Promise.resolve(
            new Response(JSON.stringify([{ type: "file", path: CI_WORKFLOW_FIXTURE }]), { status: 200 }),
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ content: 42 }), { status: 200 }));
      }),
    );
    await expect(createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main")).rejects.toThrow(TypeError);
  });

  it("ignores workflow listings that are not arrays", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url !== "string") {
          return Promise.reject(new Error(UNEXPECTED_FETCH_INPUT));
        }
        if (url.includes(WORKFLOW_LISTING_SUFFIX)) {
          return Promise.resolve(new Response(JSON.stringify({ broken: true }), { status: 200 }));
        }
        return Promise.resolve(new Response("missing", { status: 404 }));
      }),
    );
    const result = await createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main");
    expect(result).toEqual({ access: "ok", files: [] });
  });

  it("treats GitHub auth errors as not readable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 403, statusText: "Forbidden" }))),
    );
    const result = await createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main");
    expect(result).toEqual({ access: "denied", files: [] });
  });

  it("surfaces GitHub API errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 500, statusText: "broken" }))),
    );
    await expect(createGitHubWorkflowFetcher("token")(OSLOER_OWNER, "demo", "main")).rejects.toThrow(
      /GitHub API/u,
    );
  });
});

describe("runRefreshFleetAdoptionCli", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.FLEET_ADOPTION_GITHUB_TOKEN;
    delete process.env.GITHUB_TOKEN;
  });

  it("fails when no GitHub token is configured", async () => {
    const code = await runRefreshFleetAdoptionCli([], import.meta.url);
    expect(code).toBe(1);
  });

  it("reports stale generated blocks in check mode", async () => {
    process.env.GITHUB_TOKEN = "test-token";
    vi.stubGlobal(
      "fetch",
      vi.fn((url: unknown) => {
        if (typeof url !== "string") {
          return Promise.reject(new Error(UNEXPECTED_FETCH_INPUT));
        }
        if (url.includes(WORKFLOW_LISTING_SUFFIX)) {
          return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
        }
        return Promise.resolve(new Response("missing", { status: 404 }));
      }),
    );
    const refreshModuleUrl = new URL("./refresh-fleet-adoption.ts", import.meta.url).href;
    const code = await runRefreshFleetAdoptionCli(["--check"], refreshModuleUrl);
    expect(code).toBe(1);
    vi.unstubAllGlobals();
  });
});