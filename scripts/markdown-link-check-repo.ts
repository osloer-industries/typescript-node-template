import { readFileSync } from "node:fs";
import { relative } from "node:path";

import {
  builtInSkipDirectories,
  collectMarkdownFiles,
  githubRequestHeaders,
  linkCheckOptionsFromConfig,
  loadConfig,
  shouldIgnoreLink,
  type MarkdownLinkCheckConfig,
} from "./markdown-link-check-repo-lib.js";

type MarkdownLinkExtractor = (markdown: string) => string[];

type MarkdownLinkCheckFork = {
  checkHttpLink: (url: string, options: Record<string, unknown>) => Promise<void>;
  isHttpLink: (url: string) => boolean;
  isSkippableLink: (url: string) => boolean;
  resolveRepositoryLink: (markdownFilePath: string, target: string) => { ok: boolean; resolved: string };
};

export type MarkdownLinkCheckTestDeps = {
  extract: MarkdownLinkExtractor;
  fork: MarkdownLinkCheckFork;
};

let markdownLinkExtractorPromise: Promise<MarkdownLinkExtractor> | undefined;
let markdownLinkCheckForkPromise: Promise<MarkdownLinkCheckFork> | undefined;

async function markdownLinkExtractor(): Promise<MarkdownLinkExtractor> {
  if (markdownLinkExtractorPromise === undefined) {
    const modulePath = new URL(
      "../node_modules/@osloer-industries/markdown-link-check/extract-markdown-links.mts",
      import.meta.url,
    );
    markdownLinkExtractorPromise = import(modulePath.href).then(
      (module: { default: MarkdownLinkExtractor }) => module.default,
    );
  }
  return markdownLinkExtractorPromise;
}

async function markdownLinkCheckFork(): Promise<MarkdownLinkCheckFork> {
  if (markdownLinkCheckForkPromise === undefined) {
    markdownLinkCheckForkPromise = import("@osloer-industries/markdown-link-check").then((module) => ({
      checkHttpLink: module.checkHttpLink,
      isHttpLink: module.isHttpLink,
      isSkippableLink: module.isSkippableLink,
      resolveRepositoryLink: module.resolveRepositoryLink,
    }));
  }
  return markdownLinkCheckForkPromise;
}

export async function checkMarkdownFileLinks(
  markdown: string,
  markdownFilePath: string,
  linkCheckOptions: MarkdownLinkCheckConfig,
  testDeps?: MarkdownLinkCheckTestDeps,
): Promise<void> {
  const ignorePatterns = linkCheckOptions.ignorePatterns ?? [];
  const extract = testDeps?.extract ?? (await markdownLinkExtractor());
  const fork = testDeps?.fork ?? (await markdownLinkCheckFork());
  const links = [...new Set(extract(markdown))];

  await Promise.all(
    links.map(async (target) => {
      const trimmed = target.trim();
      if (fork.isSkippableLink(trimmed)) return;
      if (shouldIgnoreLink(trimmed, ignorePatterns)) return;

      if (fork.isHttpLink(trimmed)) {
        const headers = githubRequestHeaders(trimmed);
        const perLinkOptions =
          headers === undefined
            ? linkCheckOptions
            : {
                ...linkCheckOptions,
                headers: {
                  ...linkCheckOptions.headers,
                  ...headers,
                },
              };
        await fork.checkHttpLink(trimmed, perLinkOptions);
        return;
      }

      const relativeResult = fork.resolveRepositoryLink(markdownFilePath, trimmed);
      if (!relativeResult.ok) {
        throw new Error(`missing target ${trimmed} (resolved ${relativeResult.resolved})`);
      }
    }),
  );
}

export async function runMarkdownLinkCheckRepo(
  repoRoot: string,
  argv: readonly string[],
  checkFile: typeof checkMarkdownFileLinks = checkMarkdownFileLinks,
): Promise<string[]> {
  const config = loadConfig(repoRoot, argv);
  const extraSkip = config.skipDirectories ?? [];
  const skip = new Set<string>([...builtInSkipDirectories, ...extraSkip]);
  const markdownFiles: string[] = [];
  collectMarkdownFiles(repoRoot, markdownFiles, skip);
  markdownFiles.sort((left, right) => left.localeCompare(right));

  const linkCheckOptions = linkCheckOptionsFromConfig(config);
  const failures: string[] = [];

  await Promise.all(
    markdownFiles.map(async (filePath) => {
      try {
        const markdown = readFileSync(filePath, "utf8");
        await checkFile(markdown, filePath, linkCheckOptions);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${relative(repoRoot, filePath)}: ${message}`);
      }
    }),
  );

  failures.sort((left, right) => left.localeCompare(right));
  return failures;
}

export {
  builtInSkipDirectories,
  collectMarkdownFiles,
  githubRequestHeaders,
  linkCheckOptionsFromConfig,
  loadConfig,
  shouldIgnoreLink,
} from "./markdown-link-check-repo-lib.js";
export type { IgnorePattern, MarkdownLinkCheckConfig } from "./markdown-link-check-repo-lib.js";