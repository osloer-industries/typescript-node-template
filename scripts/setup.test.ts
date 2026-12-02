import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
} from "./setup-lib.mjs";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const packageJsonFileName = "package.json";
const jsAllowlistRelativePath = "quality/js-allowlist.json";
const generatedMjsPath = "scripts/generated.mjs";
const seedMjsPath = "scripts/seed.mjs";

function packageJsonPathIn(dir: string): string {
  return join(dir, packageJsonFileName);
}

function readPackageField(packageJsonPath: string, field: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(packageJsonPath, "utf8"));
  if (typeof parsed !== "object" || parsed === null) throw new Error("Invalid package.json");
  return Reflect.get(parsed, field);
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
      const devDependencies = readPackageField(packageJsonPathIn(tempDir), "devDependencies");
      if (typeof devDependencies !== "object" || devDependencies === null) {
        throw new Error("Invalid devDependencies");
      }
      expect(Reflect.get(devDependencies, "knip")).toBeDefined();
      expect(Reflect.get(devDependencies, "fast-check")).toBeUndefined();
      expect(Reflect.get(devDependencies, "@fast-check/vitest")).toBeUndefined();
      const scripts = readPackageField(join(tempDir, "package.json"), "scripts");
      if (typeof scripts !== "object" || scripts === null) throw new Error("Invalid scripts");
      expect(Reflect.get(scripts, "test:mutation")).toBeUndefined();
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
      const devDependencies = readPackageField(packageJsonPathIn(tempDir), "devDependencies");
      const dependencies = readPackageField(packageJsonPathIn(tempDir), "dependencies");
      if (typeof devDependencies !== "object" || devDependencies === null) {
        throw new Error("Invalid devDependencies");
      }
      if (typeof dependencies !== "object" || dependencies === null) {
        throw new Error("Invalid dependencies");
      }
      expect(Reflect.get(dependencies, "@modelcontextprotocol/sdk")).toBeDefined();
      expect(Reflect.get(devDependencies, "@modelcontextprotocol/sdk")).toBeUndefined();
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
      const paths =
        typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "paths") : undefined;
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
      const paths =
        typeof parsed === "object" && parsed !== null ? Reflect.get(parsed, "paths") : undefined;
      expect(paths).toBeUndefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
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
      const scripts = readPackageField(packageJsonPathIn(tempDir), "scripts");
      if (typeof scripts !== "object" || scripts === null) throw new Error("Invalid scripts");
      expect(Reflect.get(scripts, "test:mcp")).toMatch(/scripts\/test-mcp\.mjs/);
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
      const bin = readPackageField(packageJsonPath, "bin");
      if (typeof bin !== "object" || bin === null) throw new Error("Invalid bin field");
      expect(Reflect.get(bin, "demo-cli")).toBe("./dist/index.js");
      const dependencies = readPackageField(packageJsonPath, "dependencies");
      if (typeof dependencies !== "object" || dependencies === null) throw new Error("Invalid dependencies");
      expect(Reflect.get(dependencies, "zod")).toBeDefined();
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
