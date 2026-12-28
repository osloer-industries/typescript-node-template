import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const workerPath = join(dirname(fileURLToPath(import.meta.url)), "run-markdown-link-check-worker.mjs");

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", workerPath, ...process.argv.slice(2)],
  { cwd: repoRoot, stdio: "inherit" },
);

if (result.error !== undefined) {
  throw result.error;
}

process.exit(result.status ?? 1);