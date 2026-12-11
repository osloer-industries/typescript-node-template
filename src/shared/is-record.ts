/** Narrow unknown JSON values to a string-keyed record (excludes `null`). */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}