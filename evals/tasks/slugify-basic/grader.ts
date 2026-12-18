import { slugifyBasic } from "./slugify-lib.js";

export function grade(
  input: unknown,
  output: unknown,
): { pass: boolean; score: number; reasons: string[] } {
  if (typeof input !== "string") {
    return { pass: false, score: 0, reasons: ["input must be a string"] };
  }
  if (typeof output !== "string") {
    return { pass: false, score: 0, reasons: ["output must be a string"] };
  }
  const expected = slugifyBasic(input);
  if (output === expected) {
    return { pass: true, score: 1, reasons: [] };
  }
  return {
    pass: false,
    score: 0,
    reasons: [`expected slug ${JSON.stringify(expected)} but got ${JSON.stringify(output)}`],
  };
}