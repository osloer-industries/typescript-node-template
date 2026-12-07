#!/usr/bin/env node
// Tooling rationale: ADR 0009 (docs/adr/0009-tooling-and-quality-gate-stack.md)
import { spawnSync, type SpawnSyncOptions, type SpawnSyncReturns } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runNpm } from "./run-npm.ts";

const pkgDir = path.resolve(fileURLToPath(new URL("../packages/eslint-sonarjs", import.meta.url)));

export function eslintSonarjsInstallMarker(): string {
  return path.join(pkgDir, "node_modules", "eslint", "package.json");
}

export function ensureEslintSonarjsDependencies(runInstall: typeof runNpm = runNpm): string {
  const marker = eslintSonarjsInstallMarker();
  if (!existsSync(marker)) {
    runInstall(["ci", "--ignore-scripts"], { cwd: pkgDir, stdio: "inherit" });
  }
  return marker;
}

export type RunLintSonarjsOptions = {
  runInstall?: typeof runNpm;
  spawn?: typeof spawnSync;
  execPath?: string;
};

export function runLintSonarjs(
  userArgs: readonly string[],
  options: RunLintSonarjsOptions = {},
): SpawnSyncReturns<Buffer | string> {
  const runInstall = options.runInstall ?? runNpm;
  const spawn = options.spawn ?? spawnSync;
  const execPath = options.execPath ?? process.execPath;
  ensureEslintSonarjsDependencies(runInstall);
  const spawnOptions: SpawnSyncOptions = { cwd: pkgDir, stdio: "inherit" };
  return spawn(execPath, ["run.mjs", ...userArgs], spawnOptions);
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const result = runLintSonarjs(process.argv.slice(2));
  process.exit(result.status ?? 1);
}