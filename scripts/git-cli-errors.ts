/** Shared git child_process error helpers for shrink-only gate scripts. */

export function gitCommandErrorText(error: unknown): string {
  if (!(error instanceof Error)) return "";
  let text = error.message;
  const stderr = Reflect.get(error, "stderr");
  if (typeof stderr === "string") text += stderr;
  return text;
}

export function isNotAGitRepositoryError(error: unknown): boolean {
  return gitCommandErrorText(error).includes("not a git repository");
}