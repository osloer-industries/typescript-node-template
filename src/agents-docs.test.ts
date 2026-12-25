import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isRecord } from "./shared/is-record.js";

const adrDirUrl = new URL("../docs/adr/", import.meta.url);
const adrDir = fileURLToPath(adrDirUrl);
const adrIndexMd = readFileSync(new URL("README.md", adrDirUrl), "utf8");

function listAdrMarkdownFilenames(): string[] {
  return readdirSync(adrDir)
    .filter((name) => /^\d{4}-.+\.md$/u.test(name))
    .toSorted((a, b) => a.localeCompare(b));
}

const agentsMd = readFileSync(new URL("../AGENTS.md", import.meta.url), "utf8");
const architectureMd = readFileSync(new URL("../docs/architecture.md", import.meta.url), "utf8");
const packageJson = readFileSync(new URL("../package.json", import.meta.url), "utf8");
const sonarPackageJson = readFileSync(
  new URL("../packages/eslint-sonarjs/package.json", import.meta.url),
  "utf8",
);
const toolingAdrMd = readFileSync(
  new URL("../docs/adr/0009-tooling-and-quality-gate-stack.md", import.meta.url),
  "utf8",
);
const jscpdConfigRaw = readFileSync(new URL("../.jscpd.json", import.meta.url), "utf8");

const INVALID_PACKAGE_JSON = "Invalid package.json";
const AGENTS_CHECK_SCRIPT = "agents:check";

function parsePackageJsonScripts(packageJsonText: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(packageJsonText);
  if (!isRecord(parsed)) throw new Error(INVALID_PACKAGE_JSON);
  const scripts = parsed.scripts;
  if (!isRecord(scripts)) throw new Error("Missing scripts");
  return scripts;
}

function readDevDependencyNames(packageJsonText: string): string[] {
  const parsed: unknown = JSON.parse(packageJsonText);
  if (!isRecord(parsed)) throw new Error(INVALID_PACKAGE_JSON);
  const devDependencies = parsed.devDependencies;
  if (!isRecord(devDependencies)) {
    throw new Error("Missing devDependencies");
  }
  return Object.keys(devDependencies).toSorted((a, b) => a.localeCompare(b));
}

function expectToolingAdrSection(toolingAdr: string, marker: string): void {
  expect(toolingAdr, `missing tooling ADR section marker ${marker}`).toContain(
    `<!-- devDependency: ${marker} -->`,
  );
}

describe("agent documentation contract", () => {
  it("documents operational sections in AGENTS.md", () => {
    expect(agentsMd).toMatch(/## Agent workflow/i);
    expect(agentsMd).toMatch(/org-wide, keep identical across osloer-industries repos/i);
    expect(agentsMd).toMatch(/## Repository map/i);
    expect(agentsMd).toMatch(/## Verification/i);
    expect(agentsMd).toMatch(/## Change recipes/i);
    expect(agentsMd).toMatch(/## Avoid repetition/i);
    expect(agentsMd).toMatch(/## Do not edit without reason/i);
    expect(agentsMd).toMatch(/## Enforced escape-hatch rules/i);
  });

  it("links architecture.md from AGENTS.md", () => {
    expect(agentsMd).toMatch(/docs\/architecture\.md/);
  });

  it("documents ADRs in AGENTS.md", () => {
    expect(agentsMd).toMatch(/docs\/adr\//);
  });

  it("lists every ADR file in docs/adr/README.md", () => {
    for (const filename of listAdrMarkdownFilenames()) {
      expect(adrIndexMd, `missing index entry for ${filename}`).toContain(filename);
    }
  });

  it.each(listAdrMarkdownFilenames())("ADR %s has fleet YAML frontmatter", (filename) => {
    const statusRe = /^(?:proposed|accepted|deprecated|superseded)$/u;
    const dateLineRe = /^created: \d{4}-\d{2}-\d{2}$/mu;
    const updatedLineRe = /^updated: \d{4}-\d{2}-\d{2}$/mu;
    const adrId = filename.slice(0, 4);
    const body = readFileSync(new URL(filename, adrDirUrl), "utf8");
    expect(body).toMatch(/^---\n/u);
    const frontmatterEnd = body.indexOf("\n---\n", 4);
    expect(frontmatterEnd).toBeGreaterThan(0);
    const frontmatter = body.slice(4, frontmatterEnd);
    expect(frontmatter).toContain(`adr: "${adrId}"`);
    expect(frontmatter).toMatch(/^title: .+/mu);
    const statusMatch = /^status: (\S+)/mu.exec(frontmatter);
    expect(statusMatch?.[1]).toMatch(statusRe);
    expect(frontmatter).toMatch(dateLineRe);
    expect(frontmatter).toMatch(updatedLineRe);
    expect(frontmatter).toContain("changelog:\n");
    const frontmatterLines = frontmatter.split("\n");
    expect(
      frontmatterLines.some((line) => /^\s+-\s+date: \d{4}-\d{2}-\d{2}$/u.test(line)),
    ).toBe(true);
    expect(frontmatterLines.some((line) => /^\s+summary: /u.test(line))).toBe(true);
  });

  it("documents every root devDependency in ADR 0009", () => {
    const names = readDevDependencyNames(packageJson);
    expect.assertions(names.length);
    for (const name of names) {
      expectToolingAdrSection(toolingAdrMd, name);
    }
  });

  it("documents every eslint-sonarjs devDependency in ADR 0009", () => {
    const names = readDevDependencyNames(sonarPackageJson);
    expect.assertions(names.length);
    for (const name of names) {
      expectToolingAdrSection(toolingAdrMd, `packages/eslint-sonarjs/${name}`);
    }
  });

  it("points AGENTS.md verification tools at ADR 0009", () => {
    expect(agentsMd).toMatch(/0009-tooling-and-quality-gate-stack\.md/);
  });

  it("links sonar-quality-gate.md from AGENTS.md", () => {
    expect(agentsMd).toMatch(/docs\/sonar-quality-gate\.md/);
  });

  it("does not reference Cursor-only bootstrap paths", () => {
    expect(agentsMd).not.toMatch(/cursor-agent-setup/);
    expect(agentsMd).not.toMatch(/\.cursor\//);
  });

  it("documents .agents/skills as the only shared skills path (ADR 0010 exception)", () => {
    expect(agentsMd).toMatch(/`\.agents\/skills\/<name>\/SKILL\.md`/);
    expect(agentsMd).toMatch(/Do not copy skills into\s+vendor-specific skill folders/);
  });

  it("includes generated skills index markers in AGENTS.md", () => {
    expect(agentsMd).toContain("<!-- agents:skills:begin -->");
    expect(agentsMd).toContain("<!-- agents:skills:end -->");
    expect(agentsMd).toMatch(/npm run agents:index/);
  });

  it("includes agents:check and lint:deps in npm run check:fast", () => {
    const scripts = parsePackageJsonScripts(packageJson);
    const checkFast = Reflect.get(scripts, "check:fast");
    expect(typeof checkFast).toBe("string");
    expect(checkFast).toContain(AGENTS_CHECK_SCRIPT);
    expect(checkFast).toContain("lint:deps");
  });

  it("includes SonarJS, duplication, and knip gates in npm run check", () => {
    const scripts = parsePackageJsonScripts(packageJson);
    const check = Reflect.get(scripts, "check");
    const precommit = Reflect.get(scripts, "precommit");
    expect(typeof check).toBe("string");
    expect(typeof precommit).toBe("string");
    expect(precommit).toContain("lint:suppressions");
    expect(precommit).toContain("lint:sonarjs");
    expect(precommit).toContain("lint:dup");
    expect(check).toContain("check:no-claude-md");
    expect(check).toContain(AGENTS_CHECK_SCRIPT);
    expect(check).toContain("lint:deps");
    expect(check).toContain("npm run precommit");
    expect(precommit).not.toContain(AGENTS_CHECK_SCRIPT);
    expect(check).toContain("lint:knip");
    expect(check).toMatch(/build && npm run lint:knip/);
  });

  it("links MCP and dependency pattern docs from AGENTS.md", () => {
    expect(agentsMd).toMatch(/docs\/mcp-stdio-smoke-test\.md/);
    expect(agentsMd).toMatch(/docs\/mcp-account-data-agents\.md/);
    expect(agentsMd).toMatch(/docs\/playwright-ci-dependencies\.md/);
    expect(agentsMd).toMatch(/docs\/npm-overrides\.md/);
  });

  it("describes layout and setup scenarios in architecture.md", () => {
    expect(architectureMd).toMatch(/`src\//);
    expect(architectureMd).toMatch(/scripts\/setup-lib\.ts/);
    expect(architectureMd).toMatch(/\.test\.ts/);
    for (const scenario of ["plugin", "mcp", "npm-package", "cli"]) {
      expect(architectureMd).toContain(scenario);
    }
  });

  it("links Avoid repetition guidance to .jscpd.json without hardcoding the jscpd threshold", () => {
    expect(agentsMd).toMatch(/## Avoid repetition/i);
    const afterHeading = agentsMd.split("## Avoid repetition")[1];
    if (afterHeading === undefined) {
      throw new Error("missing ## Avoid repetition section");
    }
    const section = afterHeading.split("\n## ")[0] ?? "";
    expect(section).toMatch(/`npm run lint:dup`/);
    expect(section).toContain(".jscpd.json");
    expect(section).not.toMatch(/jscpd enforces \*\*\d+%/u);

    const parsed: unknown = JSON.parse(jscpdConfigRaw);
    if (!isRecord(parsed)) throw new Error("Invalid .jscpd.json");
    const threshold = parsed.threshold;
    expect(typeof threshold).toBe("number");
    expect(section).not.toContain(`**${String(threshold)}%`);
  });
});
