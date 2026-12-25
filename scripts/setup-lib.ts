#!/usr/bin/env node

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isRecord } from "./is-record.ts";
import { runNpm } from "./run-npm.ts";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

export type SetupScenario = "plugin" | "mcp" | "npm-package" | "cli";

export interface SetupProfile {
  description: string;
  /** Repo-relative path → file content written by `applySetup`. */
  files: Record<string, string>;
  publishable?: boolean;
  bin?: boolean;
  dependencies?: Record<string, string>;
}

export interface SetupReader {
  question(prompt: string): Promise<string>;
}

const setupLibDir = dirname(fileURLToPath(import.meta.url));
const templateRootDir = resolve(setupLibDir, "..");
const packageJsonFileName = "package.json";

function stringRecordFromUnknown(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      out[key] = entry;
    }
  }
  return out;
}

/** Dev dependencies every generated project keeps (see `pickHarnessDevDependencies`). */
export const harnessDevDependencyKeys = [
  "@types/node",
  "@vitest/coverage-v8",
  "@osloer-industries/markdown-link-check",
  "dependency-cruiser",
  "jscpd",
  "knip",
  "lefthook",
  "markdownlint-cli2",
  "oxlint",
  "oxlint-tsgolint",
  "typescript",
  "vitest",
];

const mcpHarnessDevDependencyKeys = ["fast-check"];

/** Vitest bridge used only by template `src/`; harness scripts keep `fast-check` for MCP contract tests. */
const templateMcpOnlyDevDependencyKeys = ["@fast-check/vitest"];

export function pruneMcpOnlyHarnessDevDependencies(pkg: Record<string, unknown>): void {
  const devDependencies = pkg.devDependencies;
  if (!isRecord(devDependencies)) {
    return;
  }
  for (const key of templateMcpOnlyDevDependencyKeys) {
    Reflect.deleteProperty(devDependencies, key);
  }
}

export function pickHarnessDevDependencies(
  scenario: SetupScenario,
  templateDevDependencies: Record<string, string>,
): Record<string, string> {
  const keys = [...harnessDevDependencyKeys];
  if (scenario === "mcp") {
    keys.push(...mcpHarnessDevDependencyKeys);
  }
  const picked: Record<string, string> = {};
  for (const key of keys) {
    const version = templateDevDependencies[key];
    if (typeof version === "string") {
      picked[key] = version;
    }
  }
  return picked;
}

function readTemplateDevDependencyCatalog(): {
  devDependencies: Record<string, string>;
  overrides: Record<string, string> | undefined;
} {
  const templatePkg: unknown = JSON.parse(
    readFileSync(join(setupLibDir, "..", packageJsonFileName), "utf8"),
  );
  if (!isRecord(templatePkg)) {
    throw new Error("Invalid template package.json");
  }
  const devDependencies = {
    ...stringRecordFromUnknown(templatePkg.devDependencies),
    ...stringRecordFromUnknown(templatePkg.dependencies),
  };
  const overridesField = templatePkg.overrides;
  const overrides = isRecord(overridesField) ? stringRecordFromUnknown(overridesField) : undefined;
  return { devDependencies, overrides };
}

export function applyHarnessDevDependencies(pkg: Record<string, unknown>, scenario: SetupScenario): void {
  const catalog = readTemplateDevDependencyCatalog();
  pkg.devDependencies = pickHarnessDevDependencies(scenario, catalog.devDependencies);
  if (catalog.overrides) {
    pkg.overrides = catalog.overrides;
  }
}

const jsAllowlistRelativePath = "quality/js-allowlist.json";

export function appendJsAllowlistPaths(baseDir: string, relativePaths: readonly string[]): void {
  const allowlistPath = join(baseDir, jsAllowlistRelativePath);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(allowlistPath, "utf8"));
  } catch {
    return;
  }
  const pathsField = isRecord(parsed) ? parsed.paths : undefined;
  if (!Array.isArray(pathsField)) {
    return;
  }
  const merged = new Set(
    pathsField
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.replaceAll("\\", "/")),
  );
  for (const entry of relativePaths) {
    merged.add(entry.replaceAll("\\", "/"));
  }
  const paths = [...merged].toSorted((a, b) => a.localeCompare(b));
  writeFileSync(
    allowlistPath,
    `${JSON.stringify({ version: 1, paths }, null, 2)}\n`,
    "utf8",
  );
}

export const generatedTestMcpScript = `import { runGeneratedTestMcpCli } from "./mcp-stdio-smoke.ts";

await runGeneratedTestMcpCli(import.meta.url, process.argv[1], import.meta.dirname);
`;

const scenariosWithSharedConventions: ReadonlySet<SetupScenario> = new Set(["mcp", "cli", "npm-package"]);

export function writeProfileFiles(baseDir: string, files: Record<string, string>): void {
  for (const [relativePath, content] of Object.entries(files)) {
    const destination = join(baseDir, relativePath);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
  }
}

export function writeSharedConventionFiles(baseDir: string): void {
  const sharedDir = join(baseDir, "src", "shared");
  mkdirSync(sharedDir, { recursive: true });
  for (const fileName of [
    "errors.ts",
    "is-record.ts",
    "result.ts",
    "errors.test.ts",
    "is-record.test.ts",
    "result.test.ts",
  ] as const) {
    const sourcePath = join(templateRootDir, "src", "shared", fileName);
    writeFileSync(join(sharedDir, fileName), readFileSync(sourcePath, "utf8"), "utf8");
  }
}

export function writeMcpSmokeScripts(baseDir: string): void {
  const scriptsDir = join(baseDir, "scripts");
  mkdirSync(scriptsDir, { recursive: true });
  const smokeSource = join(setupLibDir, "mcp-stdio-smoke.ts");
  const smokeDest = join(scriptsDir, "mcp-stdio-smoke.ts");
  if (resolve(smokeSource) !== resolve(smokeDest)) {
    cpSync(smokeSource, smokeDest);
  }
  writeFileSync(join(scriptsDir, "test-mcp.ts"), generatedTestMcpScript);
  const testMcpTestSource = join(setupLibDir, "test-mcp.test.ts");
  const testMcpTestDest = join(scriptsDir, "test-mcp.test.ts");
  if (resolve(testMcpTestSource) !== resolve(testMcpTestDest)) {
    cpSync(testMcpTestSource, testMcpTestDest);
  }
}

export const profiles = {
  plugin: {
    description: "Provider-neutral plugin package",
    files: {
      "src/index.ts": `export interface PluginContext { log(message: string): void; }
export interface Plugin { name: string; activate(context: PluginContext): void; }
export function createPlugin(name: string): Plugin {
  return { name, activate(context) { context.log(\`\${name} activated\`); } };
}
`,
      "src/index.test.ts": `import { describe, expect, it, vi } from "vitest";
import { createPlugin } from "./index.js";
describe("createPlugin", () => { it("activates", () => { const log = vi.fn<(message: string) => void>(); const plugin = createPlugin("example"); plugin.activate({ log }); expect(log).toHaveBeenCalledWith("example activated"); }); });
`,
    },
  },
  mcp: {
    description: "Model Context Protocol stdio server",
    dependencies: { "@modelcontextprotocol/sdk": "1.32.2", "zod": "4.6.7" },
    files: {
      "src/index.ts": `import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { AppError } from "./shared/errors.js";
import { err, ok, type Result } from "./shared/result.js";

export const greetNameSchema = z.string().trim().min(1).default("world");

export class GreetValidationError extends AppError<"GreetValidation"> {
  readonly kind = "GreetValidation";
  readonly code = "GREET_VALIDATION_FAILED";
}

export type ParseGreetNameError = GreetValidationError;

export function parseGreetNameResult(input: unknown): Result<string, ParseGreetNameError> {
  const parsed = greetNameSchema.safeParse(input);
  if (!parsed.success) {
    return err(new GreetValidationError("Invalid greet name"));
  }
  return ok(parsed.data);
}

export function parseGreetName(input: unknown): string {
  const result = parseGreetNameResult(input);
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}

export function createGreetingResult(name: string) { return { content: [{ type: "text" as const, text: \`Hello, \${name}!\` }] }; }
export function handleGreetTool(input: { name: string }) { return createGreetingResult(input.name); }
export function createServer(): McpServer {
  const server = new McpServer({ name: "example-mcp-server", version: "0.1.0" });
  server.registerTool(
    "greet",
    {
      description: "Return a greeting",
      inputSchema: { name: greetNameSchema },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    },
    handleGreetTool,
  );
  return server;
}
export type StdioConnectable = { connect(transport: unknown): Promise<void> };
export async function connectStdio(server: StdioConnectable): Promise<void> { await server.connect(new StdioServerTransport()); }
export async function main(): Promise<void> { await connectStdio(createServer()); }
export function shouldRunMain(metaUrl: string, argvEntry: string): boolean {
  return metaUrl === new URL(argvEntry, "file:").href;
}
export async function runEntry(
  metaUrl: string,
  argvEntry: string,
  startMain: () => Promise<void> = main,
): Promise<void> {
  if (shouldRunMain(metaUrl, argvEntry)) await startMain();
}
await runEntry(import.meta.url, process.argv[1] ?? "");
`,
      "src/index.test.ts": `import { describe, expect, it, vi } from "vitest";
import * as fc from "fast-check";
import { createGreetingResult, createServer, connectStdio, handleGreetTool, parseGreetName, parseGreetNameResult, runEntry, shouldRunMain } from "./index.js";
const sampleGreetName = "Oslo";
const helloSampleGreeting = "Hello, Oslo!";
describe("MCP server", () => {
  it("creates a server", () => expect(createServer()).toBeDefined());
  it("formats responses", () => expect(createGreetingResult(sampleGreetName)).toEqual({ content: [{ type: "text", text: helloSampleGreeting }] }));
  it("handles greet tool input", () => expect(handleGreetTool({ name: sampleGreetName })).toEqual(createGreetingResult(sampleGreetName)));
  it("connectStdio calls connect", async () => {
    const connect = vi.fn<(argument?: unknown) => Promise<void>>().mockResolvedValue(undefined);
    await connectStdio({ connect });
    expect(connect).toHaveBeenCalledOnce();
  });
  const distIndexUrl = "file:///srv/app/dist/index.js";
  it("detects direct execution", () => {
    expect(shouldRunMain(distIndexUrl, distIndexUrl)).toBe(true);
    expect(shouldRunMain(distIndexUrl, "/other/index.js")).toBe(false);
  });
  it("runEntry skips main when not direct", async () => {
    const startMain = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    await runEntry("file:///a.js", "/b.js", startMain);
    expect(startMain).not.toHaveBeenCalled();
  });
  it("runEntry invokes main for a matching argv entry", async () => {
    const startMain = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    await runEntry(distIndexUrl, distIndexUrl, startMain);
    expect(startMain).toHaveBeenCalledOnce();
  });
  it("defaults greet name", () => expect(parseGreetName(undefined)).toBe("world"));
  it("trims greet name", () => expect(parseGreetName("  Oslo  ")).toBe("Oslo"));
  it("returns validation error for empty greet name", () => {
    expect(parseGreetNameResult("   ")).toMatchObject({
      ok: false,
      error: { kind: "GreetValidation", code: "GREET_VALIDATION_FAILED" },
    });
  });
  it("property-tests greet handler for non-empty trimmed names", () => {
    fc.assert(
      fc.property(fc.string().filter((value) => value.trim().length >= 1), (value) => {
        const trimmed = value.trim();
        expect(parseGreetName(value)).toBe(trimmed);
        expect(handleGreetTool({ name: trimmed })).toEqual(createGreetingResult(trimmed));
      }),
    );
  });
});
`,
    },
  },
  "npm-package": {
    description: "Publishable npm library",
    publishable: true,
    dependencies: { "zod": "4.6.7" },
    files: {
      "src/index.ts": `import { z } from "zod";
import { AppError } from "./shared/errors.js";
import { err, ok, type Result } from "./shared/result.js";

const slugInputSchema = z.string();

export class SlugInputError extends AppError<"SlugInput"> {
  readonly kind = "SlugInput";
  readonly code = "SLUG_INPUT_INVALID";
}

export type SlugifyError = SlugInputError;

export function slugifyResult(value: unknown): Result<string, SlugifyError> {
  const parsed = slugInputSchema.safeParse(value);
  if (!parsed.success) {
    return err(new SlugInputError("Slug input must be a string"));
  }
  const slug = parsed.data.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return ok(slug);
}

export function slugify(value: string): string {
  const result = slugifyResult(value);
  if (!result.ok) {
    throw result.error;
  }
  return result.value;
}
`,
      "src/index.test.ts": `import { describe, expect, it } from "vitest";
import { slugify, slugifyResult } from "./index.js";
describe("slugify", () => {
  it("normalizes text", () => expect(slugify(" Hello, TypeScript! ")).toBe("hello-typescript"));
  it("returns empty for symbols only", () => expect(slugify("!!!")).toBe(""));
  it("handles unicode letters", () => expect(slugify("Cafe Ole")).toBe("cafe-ole"));
  it("returns SlugInput for non-string input", () => {
    expect(slugifyResult(42)).toMatchObject({
      ok: false,
      error: { kind: "SlugInput", code: "SLUG_INPUT_INVALID" },
    });
  });
});
`,
    },
  },
  cli: {
    description: "Command-line application",
    publishable: true,
    bin: true,
    dependencies: { "zod": "4.6.7" },
    files: {
      "src/index.ts": `#!/usr/bin/env node
import { z } from "zod";
import { AppError } from "./shared/errors.js";
import { err, ok, type Result } from "./shared/result.js";

const firstArgSchema = z.string().trim().min(1).optional();

export class GreetingArgError extends AppError<"GreetingArg"> {
  readonly kind = "GreetingArg";
  readonly code = "CLI_GREETING_ARG_INVALID";
}

export type ParseGreetingArgsError = GreetingArgError;

export function parseGreetingArgsResult(args: readonly string[]): Result<string, ParseGreetingArgsError> {
  const first = args[0];
  if (first === undefined) return ok("world");
  const parsed = firstArgSchema.safeParse(first);
  if (!parsed.success) {
    return err(new GreetingArgError("Greeting argument failed validation"));
  }
  if (parsed.data === undefined) return ok("world");
  return ok(parsed.data);
}

export function parseGreetingArgs(args: readonly string[]): string {
  const result = parseGreetingArgsResult(args);
  if (!result.ok) {
    return "world";
  }
  return result.value;
}

export function formatGreeting(args: readonly string[]): string { return \`Hello, \${parseGreetingArgs(args)}!\`; }
export function runCli(argv: readonly string[]): void { console.log(formatGreeting(argv)); }
export function shouldRunCli(metaUrl: string, argvEntry: string): boolean {
  return metaUrl === new URL(argvEntry, "file:").href;
}
export function runEntry(
  argv: readonly string[],
  metaUrl: string,
  argvEntry: string,
  startCli: (args: readonly string[]) => void = runCli,
): void {
  if (shouldRunCli(metaUrl, argvEntry)) startCli(argv);
}
runEntry(process.argv.slice(2), import.meta.url, process.argv[1] ?? "");
`,
      "src/index.test.ts": `import { describe, expect, it, vi } from "vitest";
import { formatGreeting, parseGreetingArgs, parseGreetingArgsResult, runCli, runEntry, shouldRunCli } from "./index.js";
const sampleName = "Oslo";
const helloSample = "Hello, Oslo!";
const helloWorld = "Hello, world!";
describe("formatGreeting", () => {
  it("uses an argument", () => expect(formatGreeting([sampleName])).toBe(helloSample));
  it("has a default", () => expect(formatGreeting([])).toBe(helloWorld));
  it("falls back for whitespace", () => expect(formatGreeting(["   "])).toBe(helloWorld));
});
describe("parseGreetingArgs", () => {
  it("trims a valid argument", () => expect(parseGreetingArgs(["  Oslo  "])).toBe(sampleName));
  it("surfaces validation errors via Result", () => {
    expect(parseGreetingArgsResult([""])).toMatchObject({
      ok: false,
      error: { kind: "GreetingArg", code: "CLI_GREETING_ARG_INVALID" },
    });
  });
});
describe("runCli", () => {
  it("prints a greeting", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    runCli([sampleName]);
    expect(log).toHaveBeenCalledWith(helloSample);
    log.mockRestore();
  });
});
describe("runEntry", () => {
  it("detects direct execution", () => {
    const distIndexUrl = "file:///srv/app/dist/index.js";
    expect(shouldRunCli(distIndexUrl, distIndexUrl)).toBe(true);
    expect(shouldRunCli(distIndexUrl, "/other/index.js")).toBe(false);
  });
  it("skips cli when not direct", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    runEntry(["Oslo"], "file:///a.js", "/b.js");
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
  it("runEntry invokes cli for a matching argv entry", () => {
    const startCli = vi.fn<(args: readonly string[]) => void>();
    runEntry(["Oslo"], "file:///srv/app/dist/index.js", "/srv/app/dist/index.js", startCli);
    expect(startCli).toHaveBeenCalledWith(["Oslo"]);
  });
});
`,
    },
  },
} satisfies Record<SetupScenario, SetupProfile>;

function isSetupScenario(value: string): value is SetupScenario {
  return Object.hasOwn(profiles, value);
}

export type ParsedSetupFlagValue = string | boolean | undefined;

export type ParsedSetupArgs = Record<string, ParsedSetupFlagValue>;

export function parseArgs(args: readonly string[]): ParsedSetupArgs {
  const values: ParsedSetupArgs = {};
  for (let i = 0; i < args.length; i += 1) {
    const argument = args[i];
    if (argument === "--yes") values.yes = true;
    else if (argument === "--verify") values.verify = true;
    else if (argument === "--no-verify") values.noVerify = true;
    else if (argument?.startsWith("--")) {
      const value = args[i + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${argument}`);
      values[argument.slice(2)] = value;
      i += 1;
    }
  }
  return values;
}

export function packageName(value: string): string {
  if (!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(value)) throw new Error(`Invalid npm package name: ${value}`);
  return value;
}

export function shouldVerifyAfterSetup(parsed: {
  noVerify?: boolean;
  verify?: boolean;
  yes?: boolean;
}): boolean {
  if (parsed.noVerify) return false;
  if (parsed.verify) return true;
  return Boolean(parsed.yes);
}

export function assertNodeEngine(nodeVersion: string, engines: string | undefined): void {
  if (!engines) return;
  const major = Number(nodeVersion.split(".")[0]);
  const minMatch = />=\s*(\d+)/.exec(engines);
  const maxMatch = /<\s*(\d+)/.exec(engines);
  if (!minMatch && !maxMatch) return;
  const minMajor = minMatch ? Number(minMatch[1]) : undefined;
  const maxExclusive = maxMatch ? Number(maxMatch[1]) : undefined;
  if (minMajor !== undefined && major < minMajor) {
    throw new Error(
      `Node.js ${minMajor}+ is required (${engines}). Found ${nodeVersion}. Use .nvmrc or .node-version.`,
    );
  }
  if (maxExclusive !== undefined && major >= maxExclusive) {
    throw new Error(
      `Node.js must be below ${maxExclusive} (${engines}). Found ${nodeVersion}. Use .nvmrc or .node-version.`,
    );
  }
}

export function assertKnownScenario(scenario: string | undefined): SetupScenario {
  if (typeof scenario !== "string" || !isSetupScenario(scenario)) {
    throw new Error(`Unknown scenario: ${typeof scenario === "string" ? scenario : ""}`);
  }
  return scenario;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export interface ResolvedSetupSelection {
  scenario: SetupScenario;
  name: string;
  description: string;
  profile: SetupProfile;
}

export async function resolveSetupOptions(
  parsed: ParsedSetupArgs,
  reader: SetupReader | undefined,
): Promise<ResolvedSetupSelection> {
  const scenario = assertKnownScenario(
    optionalString(parsed.scenario) ?? await reader?.question(`Scenario (${Object.keys(profiles).join(", ")}): `)
  );
  const rawName = optionalString(parsed.name) ?? await reader?.question("npm package name: ") ?? "";
  const name = packageName(rawName);
  const profile = profiles[scenario];
  const answer = optionalString(parsed.description) ?? await reader?.question(`Description [${profile.description}]: `);
  return { scenario, name, description: answer || profile.description, profile };
}

export function configureHarnessDevDependencies(
  pkg: Record<string, unknown>,
  scenario: SetupScenario,
  baseDir: string,
): void {
  if (resolve(baseDir) !== templateRootDir) {
    applyHarnessDevDependencies(pkg, scenario);
    return;
  }
  pruneMcpOnlyHarnessDevDependencies(pkg);
}

function dropDevDependenciesDuplicatingProduction(pkg: Record<string, unknown>): void {
  if (
    typeof pkg.dependencies !== "object" ||
    pkg.dependencies === null ||
    typeof pkg.devDependencies !== "object" ||
    pkg.devDependencies === null
  ) {
    return;
  }
  const devDependencies = pkg.devDependencies;
  const dependencies = pkg.dependencies;
  if (!isRecord(devDependencies) || !isRecord(dependencies)) {
    return;
  }
  for (const name of Object.keys(dependencies)) {
    Reflect.deleteProperty(devDependencies, name);
  }
}

export function pruneConsumerAgentsGuidance(baseDir: string): void {
  const agentsPath = join(baseDir, "AGENTS.md");
  const text = readFileSync(agentsPath, "utf8");
  const pruned = text
    .split(/\r?\n/u)
    .filter((line) => !line.includes("test:mutation") && !line.includes("stryker.config.mjs"))
    .join("\n");
  writeFileSync(agentsPath, pruned.endsWith("\n") ? pruned : `${pruned}\n`);
}

export function applySetup(
  selected: ResolvedSetupSelection,
  options: { runInstall?: boolean; baseDir?: string } = {},
): void {
  const baseDir = options.baseDir ?? ".";
  const pkgRaw: unknown = JSON.parse(readFileSync(join(baseDir, packageJsonFileName), "utf8"));
  if (!isRecord(pkgRaw)) {
    throw new Error("Invalid package.json");
  }
  const pkg: Record<string, unknown> = pkgRaw;
  configureHarnessDevDependencies(pkg, selected.scenario, baseDir);
  let scripts: Record<string, string>;
  if (isRecord(pkg.scripts)) {
    scripts = stringRecordFromUnknown(pkg.scripts);
  } else {
    scripts = {};
  }
  pkg.scripts = scripts;
  if (resolve(baseDir) !== templateRootDir) {
    delete scripts["test:mutation"];
    pruneConsumerAgentsGuidance(baseDir);
  }
  pkg.name = selected.name;
  pkg.description = selected.description;
  pkg.private = !selected.profile.publishable;
  pkg.keywords = ["typescript", "nodejs", selected.scenario];
  if (selected.profile.publishable) scripts.prepublishOnly = "npm run check";
  else delete scripts.prepublishOnly;
  if (selected.profile.bin) {
    pkg.bin = { [selected.name.replace(/^@[^/]+\//, "")]: "./dist/index.js" };
  } else {
    delete pkg.bin;
  }
  if (selected.profile.dependencies) pkg.dependencies = selected.profile.dependencies;
  else delete pkg.dependencies;
  dropDevDependenciesDuplicatingProduction(pkg);
  if (selected.scenario === "mcp") {
    scripts["test:mcp"] = "npm run build && node scripts/test-mcp.ts";
  } else {
    delete scripts["test:mcp"];
  }
  writeFileSync(join(baseDir, packageJsonFileName), `${JSON.stringify(pkg, null, 2)}\n`);
  writeProfileFiles(baseDir, selected.profile.files);
  if (scenariosWithSharedConventions.has(selected.scenario)) {
    writeSharedConventionFiles(baseDir);
  }
  writeFileSync(
    join(baseDir, "SETUP.md"),
    `# Setup result\n\nScenario: ${selected.scenario}\n\nPackage: ${selected.name}\n\nUpdate repository URLs in \`package.json\`, then remove this file.\n`
  );
  if (selected.scenario === "mcp") {
    writeMcpSmokeScripts(baseDir);
  }
  if (options.runInstall !== false) {
    runNpm(["install", "--save-exact", "--ignore-scripts"], { cwd: baseDir, stdio: "inherit" });
  }
}

export async function runSetupCli(argv: readonly string[]): Promise<void> {
  const parsed = parseArgs(argv);
  const pkg: unknown = JSON.parse(readFileSync(packageJsonFileName, "utf8"));
  let engines: string | undefined;
  if (isRecord(pkg)) {
    const enginesField = pkg.engines;
    if (isRecord(enginesField) && typeof enginesField.node === "string") {
      engines = enginesField.node;
    }
  }
  assertNodeEngine(process.versions.node, engines);
  const reader = parsed.yes ? undefined : createInterface({ input: stdin, output: stdout });
  try {
    const selected = await resolveSetupOptions(parsed, reader);
    applySetup(selected, { runInstall: true });
    console.log(`Configured ${selected.name} as a ${selected.scenario} project.`);
    if (shouldVerifyAfterSetup(parsed)) {
      runNpm(["run", "check"], { stdio: "inherit" });
      if (selected.scenario === "mcp") {
        runNpm(["run", "test:mcp"], { stdio: "inherit" });
      }
      if (selected.profile.publishable) {
        runNpm(["pack", "--dry-run"], { stdio: "inherit" });
      }
    }
  } finally {
    reader?.close();
  }
}
