#!/usr/bin/env node

import { runSetupCli } from "./setup-lib.ts";

export function isSetupEntry(metaUrl: string, argvEntry: string): boolean {
  return metaUrl === new URL(argvEntry, "file:").href;
}

export async function runSetupEntry(
  metaUrl: string,
  argvEntry: string,
  argv: readonly string[],
  runCli: (args: readonly string[]) => Promise<void> = runSetupCli,
): Promise<void> {
  if (isSetupEntry(metaUrl, argvEntry)) {
    await runCli(argv);
  }
}

const entry = process.argv[1] ?? "";
await runSetupEntry(import.meta.url, entry, process.argv.slice(2));
