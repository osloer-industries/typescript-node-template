import { isRecord } from "./is-record.ts";

export function execErrorAppendStreams(error: unknown, message: string): string {
  if (!isRecord(error)) {
    return message;
  }
  let text = message;
  const stdout = error.stdout;
  const stderr = error.stderr;
  if (typeof stdout === "string" && stdout.length > 0) {
    text += `\n${stdout}`;
  }
  if (typeof stderr === "string" && stderr.length > 0) {
    text += `\n${stderr}`;
  }
  return text;
}

export function execErrorText(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  return execErrorAppendStreams(error, error.message);
}