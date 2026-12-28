import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  builtInSkipDirectories,
  collectMarkdownFiles,
  githubRequestHeaders,
  linkCheckOptionsFromConfig,
  loadConfig,
  shouldIgnoreLink,
} from "./markdown-link-check-repo-lib.js";
import { checkMarkdownFileLinks, runMarkdownLinkCheckRepo } from "./markdown-link-check-repo.js";

const exampleHttpsUrl = "https://example.com";
const githubRepoUrl = "https://github.com/org/repo";
const markdownLinkConfigName = ".markdown-link-check.json";
const reusablesPmDirectory = "reusables-pm";
const emptyConfigName = "empty-config.json";
const templateRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("markdown-link-check-repo", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("matches ignore patterns", () => {
    const patterns = [{ pattern: "^mailto:" }, { pattern: "^https://example\\.com/" }];
    expect(shouldIgnoreLink("mailto:a@b.c", patterns)).toBe(true);
    expect(shouldIgnoreLink("https://example.com/x", patterns)).toBe(true);
    expect(shouldIgnoreLink("https://other.com", patterns)).toBe(false);
  });

  it("adds GitHub API headers when a token is set", () => {
    vi.stubEnv("GITHUB_TOKEN", "tok");
    const headers = githubRequestHeaders(githubRepoUrl);
    expect(headers?.Authorization).toBe("Bearer tok");
    expect(githubRequestHeaders(exampleHttpsUrl)).toBeUndefined();
  });

  it("skips configured directories when collecting markdown files", () => {
    const root = mkdtempSync(join(tmpdir(), "md-link-collect-"));
    writeFileSync(join(root, "ok.md"), "# ok");
    mkdirSync(join(root, reusablesPmDirectory));
    writeFileSync(join(root, reusablesPmDirectory, "skip.md"), "[x](missing.yml)");
    const skip = new Set<string>([...builtInSkipDirectories, reusablesPmDirectory]);
    const files: string[] = [];
    collectMarkdownFiles(root, files, skip);
    expect(files).toEqual([join(root, "ok.md")]);
  });

  it("strips skipDirectories from link-check options", () => {
    const options = linkCheckOptionsFromConfig({
      skipDirectories: [reusablesPmDirectory],
      timeout: "1s",
    });
    expect(options.skipDirectories).toBeUndefined();
    expect(options.timeout).toBe("1s");
  });

  it("loads config relative to the repository root", () => {
    const root = mkdtempSync(join(tmpdir(), "md-link-config-"));
    writeFileSync(join(root, markdownLinkConfigName), JSON.stringify({ timeout: "5s" }));
    const config = loadConfig(root, ["--config", markdownLinkConfigName]);
    expect(config.timeout).toBe("5s");
  });

  it("checks repository-relative and HTTP links via the fork", async () => {
    const checkHttpLink = vi
      .fn<(url: string, options: Record<string, unknown>) => Promise<void>>()
      .mockResolvedValue(undefined);
    const fork = {
      checkHttpLink,
      isHttpLink: (url: string) => url.startsWith("https://"),
      isSkippableLink: (url: string) => url.startsWith("#"),
      resolveRepositoryLink: (_from: string, target: string) =>
        target === "./ok.md" ? { ok: true, resolved: target } : { ok: false, resolved: "/missing" },
    };
    const extract = vi.fn<(markdown: string) => string[]>().mockReturnValue([
      "#skip",
      "mailto:a@b.c",
      exampleHttpsUrl,
      "./ok.md",
    ]);

    await checkMarkdownFileLinks("# sample", "/repo/readme.md", { ignorePatterns: [{ pattern: "^mailto:" }] }, {
      extract,
      fork,
    });

    vi.stubEnv("GITHUB_TOKEN", "tok");
    await checkMarkdownFileLinks(
      "[gh](https://github.com/org/repo)",
      "/repo/readme.md",
      { headers: { "X-Custom": "1" } },
      { extract: () => [githubRepoUrl], fork },
    );
    const githubCall = checkHttpLink.mock.calls.find(([url]) => url === githubRepoUrl);
    expect(githubCall?.[1]?.headers).toMatchObject({
      Authorization: "Bearer tok",
      "X-Custom": "1",
    });
    expect(checkHttpLink).toHaveBeenCalledWith(exampleHttpsUrl, expect.any(Object));
    await expect(
      checkMarkdownFileLinks("[x](./bad.md)", "/repo/bad.md", {}, { extract: () => ["./bad.md"], fork }),
    ).rejects.toThrow(/missing target/);
    await expect(
      checkMarkdownFileLinks("[ok](./ok.md)", join(templateRoot, "README.md"), {}, { extract: () => ["./ok.md"], fork }),
    ).resolves.toBeUndefined();
  });

  it("loads the org fork and resolves a template-relative link", async () => {
    await expect(
      checkMarkdownFileLinks("[agents](./AGENTS.md)", join(templateRoot, "README.md"), {}),
    ).resolves.toBeUndefined();
  }, 60_000);

  it("collects per-file link-check failures under the repository root", async () => {
    const root = mkdtempSync(join(tmpdir(), "md-link-run-"));
    writeFileSync(join(root, emptyConfigName), "{}");
    writeFileSync(join(root, "bad.md"), "# bad\n");
    const checkFile = vi
      .fn<typeof checkMarkdownFileLinks>()
      .mockRejectedValueOnce(new Error("missing target ./does-not-exist.md (resolved /tmp/missing)"));
    const failures = await runMarkdownLinkCheckRepo(root, ["--config", emptyConfigName], checkFile);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/bad\.md: missing target/);
  });
});