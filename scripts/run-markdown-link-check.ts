import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const workerPath = join(dirname(fileURLToPath(import.meta.url)), "run-markdown-link-check-worker.ts");

export function runMarkdownLinkCheckCli(argv: readonly string[]): number {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", workerPath, ...argv],
    { cwd: repoRoot, stdio: "inherit" },
  );

  if (result.error !== undefined) {
    throw result.error;
  }

  return result.status ?? 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exit(runMarkdownLinkCheckCli(process.argv.slice(2)));
}