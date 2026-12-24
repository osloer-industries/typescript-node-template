/** Shared git child_process error helpers for shrink-only gate scripts. */

import { isRecord } from "./is-record.ts";

export function gitCommandErrorText(error: unknown): string {
  if (!(error instanceof Error)) return "";
  let text = error.message;
  const stderr = isRecord(error) ? error["stderr"] : undefined;
  if (typeof stderr === "string") text += stderr;
  return text;
}

export function isNotAGitRepositoryError(error: unknown): boolean {
  return gitCommandErrorText(error).includes("not a git repository");
}