import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { copyTemplateFixture } from "./copy-template-fixture.ts";
import {
  appendJsAllowlistPaths,
  applySetup,
  assertKnownScenario,
  configureHarnessDevDependencies,
  harnessDevDependencyKeys,
  parseArgs,
  packageName,
  pickHarnessDevDependencies,
  profiles,
  resolveSetupOptions,
} from "./setup-lib.ts";
import { isRecord } from "./is-record.ts";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const packageJsonFileName = "package.json";
const invalidPackageJsonMessage = "Invalid package.json";
const invalidDevDependenciesMessage = "Invalid devDependencies";
const invalidDependenciesMessage = "Invalid dependencies";
const invalidScriptsMessage = "Invalid scripts";
const invalidBinFieldMessage = "Invalid bin field";

function expectRecord(value: unknown, message: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(message);
  }
  return value;
}
const jsAllowlistRelativePath = "quality/js-allowlist.json";
const generatedMjsPath = "scripts/generated.mjs";
const seedMjsPath = "scripts/seed.mjs";

function packageJsonPathIn(dir: string): string {
  return join(dir, packageJsonFileName);
}

function readPackageField(packageJsonPath: string, field: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(packageJsonPath, "utf8"));
  if (!isRecord(parsed)) throw new Error(invalidPackageJsonMessage);
  return parsed[field];
}

describe("parseArgs", () => {
  it("accepts scenario flags", () => {
    expect(parseArgs(["--scenario", "cli", "--name", "demo-cli", "--yes"])).toEqual({
      yes: true,
      scenario: "cli",
      name: "demo-cli"
    });
  });

  it("throws when a flag value is missing", () => {
    expect(() => parseArgs(["--scenario"])).toThrow("Missing value for --scenario");
  });
});

describe("packageName", () => {
  it("accepts scoped names", () => {
    expect(packageName("@acme/demo")).toBe("@acme/demo");
  });

  it("rejects invalid names", () => {
    expect(() => packageName("Bad Name")).toThrow("Invalid npm package name");
  });
});

describe("assertKnownScenario", () => {
  it("returns known scenarios", () => {
    expect(assertKnownScenario("mcp")).toBe("mcp");
  });

  it("throws for unknown scenarios", () => {
    expect(() => assertKnownScenario("unknown")).toThrow("Unknown scenario: unknown");
  });
});

const demoPluginName = "demo-plugin";

describe("resolveSetupOptions", () => {
  it("resolves unattended options", async () => {
    const selected = await resolveSetupOptions(
      { yes: true, scenario: "plugin", name: demoPluginName, description: "Demo" },
      undefined
    );
    expect(selected.scenario).toBe("plugin");
    expect(selected.name).toBe(demoPluginName);
    expect(selected.description).toBe("Demo");
  });

  it("uses the profile description when omitted", async () => {
    const selected = await resolveSetupOptions(
      { yes: true, scenario: "plugin", name: demoPluginName },
      undefined
    );
    expect(selected.description).toBe(profiles.plugin.description);
  });

  it("prompts for missing fields", async () => {
    const reader = {
      question: vi
        .fn<(prompt: string) => Promise<string>>()
        .mockResolvedValueOnce("plugin")
        .mockResolvedValueOnce(demoPluginName)
        .mockResolvedValueOnce("")
    };
    const selected = await resolveSetupOptions({}, reader);
    expect(selected.scenario).toBe("plugin");
    expect(selected.name).toBe(demoPluginName);
    expect(selected.description).toBe(profiles.plugin.description);
  });
});

const fastCheckPackageName = "fast-check";
const fastCheckVitestPackageName = "@fast-check/vitest";

describe("configureHarnessDevDependencies", () => {
  it("prunes MCP-only deps for in-repo non-mcp setup", () => {
    const pkg = {
      devDependencies: {
        [fastCheckVitestPackageName]: "0.5.0",
        "fast-check": "4.10.2",
        vitest: "5.0.2",
      },
    };
    configureHarnessDevDependencies(pkg, "npm-package", repoRoot);
    expect(pkg.devDependencies).not.toHaveProperty(fastCheckVitestPackageName);
    expect(pkg.devDependencies?.["fast-check"]).toBe("4.10.2");
    expect(pkg.devDependencies?.vitest).toBe("5.0.2");
  });

  it("drops @fast-check/vitest for in-repo mcp setup", () => {
    const pkg = {
      devDependencies: {
        [fastCheckVitestPackageName]: "0.5.0",
        "fast-check": "4.10.2",
      },
    };
    configureHarnessDevDependencies(pkg, "mcp", repoRoot);
    expect(pkg.devDependencies).not.toHaveProperty(fastCheckVitestPackageName);
    expect(pkg.devDependencies?.["fast-check"]).toBe("4.10.2");
  });
});

describe("pickHarnessDevDependencies", () => {
  it("omits MCP-only tooling for non-mcp scenarios", () => {
    const template = { knip: "6.45.1", [fastCheckPackageName]: "4.10.2", vitest: "5.0.2" };
    const picked = pickHarnessDevDependencies("plugin", template);
    expect(picked).toMatchObject({ knip: "6.45.1", vitest: "5.0.2" });
    expect(picked).not.toHaveProperty(fastCheckPackageName);
  });

  it("retains MCP harness deps for the mcp scenario", () => {
    const template = { knip: "6.45.1", [fastCheckPackageName]: "4.10.2", vitest: "5.0.2" };
    const picked = pickHarnessDevDependencies("mcp", template);
    expect(picked[fastCheckPackageName]).toBe("4.10.2");
  });

  it("lists the shared harness keys", () => {
    expect(harnessDevDependencyKeys).toContain("knip");
    expect(harnessDevDependencyKeys).toContain("dependency-cruiser");
    expect(harnessDevDependencyKeys).not.toContain("@swc/core");
    expect(harnessDevDependencyKeys).not.toContain(fastCheckPackageName);
  });
});

describe("applySetup metadata", () => {
  it("throws when package.json is not a JSON object", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-invalid-pkg-"));
    try {
      writeFileSync(join(tempDir, packageJsonFileName), "null\n", "utf8");
      expect(() =>
        applySetup(
          {
            scenario: "plugin",
            name: demoPluginName,
            description: "Demo",
            profile: profiles.plugin,
          },
          { runInstall: false, baseDir: tempDir },
        ),
      ).toThrow(new RegExp(invalidPackageJsonMessage));
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("prunes harness-only mutation guidance from AGENTS.md for consumer setup", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-agents-prune-"));
    try {
      copyTemplateFixture(repoRoot, tempDir);
      applySetup(
        {
          scenario: "plugin",
          name: "demo-plugin",
          description: "Demo",
          profile: profiles.plugin,
        },
        { runInstall: false, baseDir: tempDir },
      );
      const agentsMd = readFileSync(join(tempDir, "AGENTS.md"), "utf8");
      expect(agentsMd).not.toMatch(/test:mutation/);
      expect(agentsMd).not.toMatch(/stryker\.config\.mjs/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("removes dependencies for the plugin scenario", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-plugin-meta-"));
    try {
      copyTemplateFixture(repoRoot, tempDir);
      applySetup(
        {
          scenario: "plugin",
          name: demoPluginName,
          description: "Demo",
          profile: profiles.plugin
        },
        { runInstall: false, baseDir: tempDir }
      );
      expect(readPackageField(packageJsonPathIn(tempDir), "private")).toBe(true);
      expect(readPackageField(packageJsonPathIn(tempDir), "dependencies")).toBeUndefined();
      const devDependencies = expectRecord(
        readPackageField(packageJsonPathIn(tempDir), "devDependencies"),
        invalidDevDependenciesMessage,
      );
      expect(devDependencies.knip).toBeDefined();
      expect(devDependencies["fast-check"]).toBeUndefined();
      expect(devDependencies["@fast-check/vitest"]).toBeUndefined();
      const scripts = expectRecord(
        readPackageField(join(tempDir, packageJsonFileName), "scripts"),
        invalidScriptsMessage,
      );
      expect(scripts["test:mutation"]).toBeUndefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("drops devDependencies that duplicate production dependencies", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-dedupe-deps-"));
    try {
      copyTemplateFixture(repoRoot, tempDir);
      applySetup(
        {
          scenario: "mcp",
          name: "demo-mcp",
          description: "Demo MCP",
          profile: profiles.mcp,
        },
        { runInstall: false, baseDir: tempDir },
      );
      const devDependencies = expectRecord(
        readPackageField(packageJsonPathIn(tempDir), "devDependencies"),
        invalidDevDependenciesMessage,
      );
      const dependencies = expectRecord(
        readPackageField(packageJsonPathIn(tempDir), "dependencies"),
        invalidDependenciesMessage,
      );
      expect(dependencies["@modelcontextprotocol/sdk"]).toBeDefined();
      expect(devDependencies["@modelcontextprotocol/sdk"]).toBeUndefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("merges paths into an existing JS allowlist", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-allowlist-merge-"));
    try {
      mkdirSync(join(tempDir, "quality"), { recursive: true });
      writeFileSync(
        join(tempDir, jsAllowlistRelativePath),
        `${JSON.stringify({ version: 1, paths: [seedMjsPath] }, null, 2)}\n`,
        "utf8",
      );
      appendJsAllowlistPaths(tempDir, [generatedMjsPath, seedMjsPath]);
      const parsed: unknown = JSON.parse(readFileSync(join(tempDir, jsAllowlistRelativePath), "utf8"));
      const paths = isRecord(parsed) ? parsed.paths : undefined;
      expect(paths).toEqual([generatedMjsPath, seedMjsPath]);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("ignores appendJsAllowlistPaths when the allowlist shape is invalid", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-allowlist-bad-"));
    try {
      mkdirSync(join(tempDir, "quality"), { recursive: true });
      writeFileSync(join(tempDir, jsAllowlistRelativePath), '{"version":1}\n', "utf8");
      appendJsAllowlistPaths(tempDir, [generatedMjsPath]);
      const parsed: unknown = JSON.parse(readFileSync(join(tempDir, jsAllowlistRelativePath), "utf8"));
      const paths = isRecord(parsed) ? parsed.paths : undefined;
      expect(paths).toBeUndefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("writes shared Result and AppError modules for convention scenarios", () => {
    const withShared = mkdtempSync(join(tmpdir(), "setup-shared-conventions-"));
    const pluginOnly = mkdtempSync(join(tmpdir(), "setup-plugin-no-shared-"));
    try {
      copyTemplateFixture(repoRoot, withShared);
      applySetup(
        {
          scenario: "npm-package",
          name: "demo-lib",
          description: "Demo lib",
          profile: profiles["npm-package"],
        },
        { runInstall: false, baseDir: withShared },
      );
      expect(readFileSync(join(withShared, "src/shared/errors.ts"), "utf8")).toContain("abstract class AppError");
      expect(readFileSync(join(withShared, "src/shared/result.ts"), "utf8")).toContain("export const ok");

      copyTemplateFixture(repoRoot, pluginOnly);
      rmSync(join(pluginOnly, "src/shared"), { recursive: true, force: true });
      applySetup(
        {
          scenario: "plugin",
          name: "demo-plugin-2",
          description: "Demo",
          profile: profiles.plugin,
        },
        { runInstall: false, baseDir: pluginOnly },
      );
      expect(existsSync(join(pluginOnly, "src/shared/errors.ts"))).toBe(false);
    } finally {
      rmSync(withShared, { recursive: true, force: true });
      rmSync(pluginOnly, { recursive: true, force: true });
    }
  });

  it("adds MCP smoke scripts for the mcp scenario", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-mcp-scripts-"));
    try {
      copyTemplateFixture(repoRoot, tempDir);
      applySetup(
        {
          scenario: "mcp",
          name: "demo-mcp",
          description: "Demo MCP",
          profile: profiles.mcp
        },
        { runInstall: false, baseDir: tempDir }
      );
      const scripts = expectRecord(
        readPackageField(packageJsonPathIn(tempDir), "scripts"),
        invalidScriptsMessage,
      );
      const testMcpScript = scripts["test:mcp"];
      expect(typeof testMcpScript).toBe("string");
      expect(testMcpScript).toMatch(/scripts\/test-mcp\.mjs/);
      expect(readFileSync(join(tempDir, "scripts/test-mcp.mjs"), "utf8")).toContain(
        "runGeneratedTestMcpCli"
      );
      expect(readFileSync(join(tempDir, "scripts/mcp-stdio-smoke.mjs"), "utf8")).toContain("runMcpStdioSmoke");
      expect(readFileSync(join(tempDir, "scripts/test-mcp.test.mjs"), "utf8")).toContain("runGeneratedTestMcpCli");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("configures publishable bin packages", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "setup-bin-"));
    try {
      copyTemplateFixture(repoRoot, tempDir);
      applySetup(
        {
          scenario: "cli",
          name: "@acme/demo-cli",
          description: "Demo CLI",
          profile: profiles.cli
        },
        { runInstall: false, baseDir: tempDir }
      );
      const packageJsonPath = packageJsonPathIn(tempDir);
      expect(readPackageField(packageJsonPath, "private")).toBe(false);
      const bin = expectRecord(readPackageField(packageJsonPath, "bin"), invalidBinFieldMessage);
      expect(bin["demo-cli"]).toBe("./dist/index.js");
      const dependencies = expectRecord(
        readPackageField(packageJsonPath, "dependencies"),
        invalidDependenciesMessage,
      );
      expect(dependencies.zod).toBeDefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
