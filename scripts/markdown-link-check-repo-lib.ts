import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const builtInSkipDirectories = ["node_modules", "dist", "coverage", ".git"] as const;

export type IgnorePattern = { pattern: string };

export type MarkdownLinkCheckConfig = Record<string, unknown> & {
  ignorePatterns?: IgnorePattern[];
  skipDirectories?: string[];
  headers?: Record<string, string>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function shouldIgnoreLink(link: string, ignorePatterns: readonly IgnorePattern[]): boolean {
  return ignorePatterns.some((ignorePattern) => new RegExp(ignorePattern.pattern).test(link));
}

export function githubRequestHeaders(url: string): Record<string, string> | undefined {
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

export function collectMarkdownFiles(dir: string, files: string[], skip: ReadonlySet<string>): void {
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue;
    const absolutePath = join(dir, entry);
    const stats = statSync(absolutePath);
    if (stats.isDirectory()) collectMarkdownFiles(absolutePath, files, skip);
    else if (entry.endsWith(".md")) files.push(absolutePath);
  }
}

export function loadConfig(repoRoot: string, argv: readonly string[]): MarkdownLinkCheckConfig {
  const configArgIndex = argv.indexOf("--config");
  const configPath = configArgIndex >= 0 ? argv[configArgIndex + 1] : ".markdown-link-check.json";
  if (configPath === undefined) {
    throw new Error("Missing path after --config");
  }
  const absoluteConfig = join(repoRoot, configPath);
  const parsed: unknown = JSON.parse(readFileSync(absoluteConfig, "utf8"));
  if (!isRecord(parsed)) {
    throw new Error("Invalid markdown link check config");
  }
  return parsed;
}

export function linkCheckOptionsFromConfig(config: MarkdownLinkCheckConfig): MarkdownLinkCheckConfig {
  const linkCheckOptions = { ...config };
  delete linkCheckOptions.skipDirectories;
  return linkCheckOptions;
}