import { slugifyBasic } from "./slugify-lib.js";

export function solve(input: unknown): string {
  if (typeof input !== "string") {
    throw new TypeError("slugify-basic expects a string input");
  }
  return slugifyBasic(input);
}