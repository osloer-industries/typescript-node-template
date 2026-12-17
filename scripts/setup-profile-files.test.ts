import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { copyTemplateFixture } from "./copy-template-fixture.ts";
import { applySetup, profiles, writeProfileFiles, type SetupScenario } from "./setup-lib.ts";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));

function readWrittenProfileFiles(baseDir: string, scenario: SetupScenario): Record<string, string> {
  const relativePaths = Object.keys(profiles[scenario].files).toSorted((a, b) => a.localeCompare(b));
  const contents: Record<string, string> = {};
  for (const relativePath of relativePaths) {
    contents[relativePath] = readFileSync(join(baseDir, relativePath), "utf8");
  }
  return contents;
}

const setupScenarios: SetupScenario[] = ["cli", "mcp", "npm-package", "plugin"];

describe("writeProfileFiles", () => {
  it("creates parent directories for nested relative paths", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "write-profile-files-nested-"));
    const nestedRelativePath = "src/modules/example/domain/example.ts";
    const expectedContent = "export const example = 1;\n";
    try {
      writeProfileFiles(tempDir, { [nestedRelativePath]: expectedContent });
      expect(readFileSync(join(tempDir, nestedRelativePath), "utf8")).toBe(expectedContent);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe("setup profile generated files", () => {
  for (const scenario of setupScenarios) {
    it(`writes byte-identical output for ${scenario}`, () => {
      const tempDir = mkdtempSync(join(tmpdir(), `setup-profile-files-${scenario}-`));
      try {
        copyTemplateFixture(repoRoot, tempDir);
        applySetup(
          {
            scenario,
            name: `demo-${scenario}`,
            description: "Demo",
            profile: profiles[scenario],
          },
          { runInstall: false, baseDir: tempDir },
        );
        expect(readWrittenProfileFiles(tempDir, scenario)).toMatchSnapshot();
      } finally {
        rmSync(tempDir, { recursive: true, force: true });
      }
    });
  }
});