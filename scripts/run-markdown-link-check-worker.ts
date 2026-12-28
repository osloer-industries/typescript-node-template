import { realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runMarkdownLinkCheckRepo } from "./markdown-link-check-repo.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

export function isMarkdownLinkCheckWorkerEntry(entryHref: string, entryPath: string): boolean {
  return entryHref === pathToFileURL(entryPath).href;
}

export async function runMarkdownLinkCheckWorkerCli(argv: readonly string[]): Promise<number> {
  const failures = await runMarkdownLinkCheckRepo(repoRoot, argv);
  for (const message of failures) {
    console.error(message);
  }
  return failures.length > 0 ? 1 : 0;
}

const entry = process.argv[1] ?? "";
let resolvedEntry = entry;
try {
  resolvedEntry = realpathSync(entry);
} catch {
  // argv may be missing on some platforms.
}

if (isMarkdownLinkCheckWorkerEntry(import.meta.url, resolvedEntry)) {
  const exitCode = await runMarkdownLinkCheckWorkerCli(process.argv);
  process.exit(exitCode);
}