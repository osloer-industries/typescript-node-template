export function slugifyBasic(value: string): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  const withHyphens = lower.replaceAll(/[\s_]+/gu, "-");
  const stripped = withHyphens.replaceAll(/[^a-z0-9-]+/gu, "");
  return stripped
    .replaceAll(/-+/gu, "-")
    .replaceAll(/^-+/gu, "")
    .replaceAll(/-+$/gu, "");
}