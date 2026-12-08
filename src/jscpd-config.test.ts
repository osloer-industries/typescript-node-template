import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const jscpdConfigRaw = readFileSync(new URL("../.jscpd.json", import.meta.url), "utf8");
const lefthookYml = readFileSync(new URL("../lefthook.yml", import.meta.url), "utf8");

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

describe(".jscpd.json contract", () => {
  it("scopes jscpd to source, tests, docs, and workflows with Sonar-aligned threshold", () => {
    const parsed: unknown = JSON.parse(jscpdConfigRaw);
    if (!isJsonRecord(parsed)) throw new Error("Invalid .jscpd.json");
    const format = parsed.format;
    expect(format).toEqual(["typescript", "javascript", "markdown", "yaml", "bash"]);
    const path = parsed.path;
    expect(path).toEqual(
      expect.arrayContaining([
        "src",
        "scripts",
        "packages",
        "docs",
        ".agents",
        ".github/workflows",
        "AGENTS.md",
        "README.md",
      ]),
    );
    expect(parsed.threshold).toBe(3);
    expect(parsed.mode).toBe("strict");
    expect(parsed.minLines).toBe(8);
    expect(parsed.minTokens).toBe(70);
    const ignore = parsed.ignore;
    expect(ignore).toEqual(
      expect.arrayContaining([
        "**/node_modules/**",
        "**/dist/**",
        "**/coverage/**",
        "**/package-lock.json",
      ]),
    );
  });

  it("runs npm run precommit from lefthook (includes lint:dup)", () => {
    expect(lefthookYml).toContain("precommit:");
    expect(lefthookYml).toContain("npm run precommit");
  });
});