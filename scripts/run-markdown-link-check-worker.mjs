import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  checkHttpLink,
  isHttpLink,
  isSkippableLink,
  resolveRepositoryLink,
} from "@osloer-industries/markdown-link-check";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const skipDirs = new Set(["node_modules", "dist", "coverage", ".git"]);

const extractModuleUrl = new URL(
  "../node_modules/@osloer-industries/markdown-link-check/extract-markdown-links.mts",
  import.meta.url,
);
const { default: markdownLinkExtractor } = await import(extractModuleUrl.href);

function shouldIgnoreLink(link, ignorePatterns) {
  return ignorePatterns.some((ignorePattern) => new RegExp(ignorePattern.pattern).test(link));
}

function githubRequestHeaders(url) {
  const token = process.env.GITHUB_TOKEN ?? process.env.FLEET_ADOPTION_GITHUB_TOKEN;
  if (token === undefined || token.length === 0 || !url.startsWith("https://github.com/")) {
    return undefined;
  }
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

async function checkMarkdownFileLinks(markdown, markdownFilePath, linkCheckOptions) {
  const ignorePatterns = linkCheckOptions.ignorePatterns ?? [];
  const links = [...new Set(markdownLinkExtractor(markdown))];

  await Promise.all(
    links.map(async (target) => {
      const trimmed = target.trim();
      if (isSkippableLink(trimmed)) return;
      if (shouldIgnoreLink(trimmed, ignorePatterns)) return;

      if (isHttpLink(trimmed)) {
        const headers = githubRequestHeaders(trimmed);
        const perLinkOptions =
          headers === undefined
            ? linkCheckOptions
            : {
                ...linkCheckOptions,
                headers: {
                  ...(typeof linkCheckOptions.headers === "object" && linkCheckOptions.headers !== null
                    ? linkCheckOptions.headers
                    : {}),
                  ...headers,
                },
              };
        await checkHttpLink(trimmed, perLinkOptions);
        return;
      }

      const relativeResult = resolveRepositoryLink(markdownFilePath, trimmed);
      if (!relativeResult.ok) {
        throw new Error(`missing target ${trimmed} (resolved ${relativeResult.resolved})`);
      }
    }),
  );
}

function collectMarkdownFiles(dir, files, skip) {
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue;
    const absolutePath = join(dir, entry);
    const stats = statSync(absolutePath);
    if (stats.isDirectory()) collectMarkdownFiles(absolutePath, files, skip);
    else if (entry.endsWith(".md")) files.push(absolutePath);
  }
}

function loadConfig(argv) {
  const configArgIndex = argv.indexOf("--config");
  const configPath = configArgIndex >= 0 ? argv[configArgIndex + 1] : ".markdown-link-check.json";
  if (configPath === undefined) {
    throw new Error("Missing path after --config");
  }
  const absoluteConfig = join(repoRoot, configPath);
  return JSON.parse(readFileSync(absoluteConfig, "utf8"));
}

function linkCheckOptionsFromConfig(config) {
  const linkCheckOptions = { ...config };
  delete linkCheckOptions.skipDirectories;
  return linkCheckOptions;
}

async function main() {
  const config = loadConfig(process.argv);
  const extraSkip = config.skipDirectories ?? [];
  const skip = new Set([...skipDirs, ...extraSkip]);
  const markdownFiles = [];
  collectMarkdownFiles(repoRoot, markdownFiles, skip);
  markdownFiles.sort((left, right) => left.localeCompare(right));

  const linkCheckOptions = linkCheckOptionsFromConfig(config);
  const failures = [];

  await Promise.all(
    markdownFiles.map(async (filePath) => {
      try {
        const markdown = readFileSync(filePath, "utf8");
        await checkMarkdownFileLinks(markdown, filePath, linkCheckOptions);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`${relative(repoRoot, filePath)}: ${message}`);
      }
    }),
  );

  failures.sort((left, right) => left.localeCompare(right));
  for (const message of failures) {
    console.error(message);
  }
  if (failures.length > 0) {
    process.exit(1);
  }
}

const entry = process.argv[1] ?? "";
let resolvedEntry = entry;
try {
  resolvedEntry = realpathSync(entry);
} catch {
  // argv may be missing on some platforms.
}
if (import.meta.url === pathToFileURL(resolvedEntry).href) {
  await main();
}