import { type ExecFileSyncOptions } from "node:child_process";
import type { PathLike } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    existsSync: vi.fn<(path: PathLike) => boolean>(),
  };
});

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn<typeof import("node:child_process").spawnSync>(),
}));

vi.mock("./run-npm.ts", () => ({
  runNpm: vi.fn<(args: readonly string[], options?: ExecFileSyncOptions) => void>(),
}));

const { existsSync } = await import("node:fs");
const { spawnSync } = await import("node:child_process");
const { runNpm } = await import("./run-npm.ts");
const { ensureEslintSonarjsDependencies, eslintSonarjsInstallMarker, runLintSonarjs } = await import(
  "./lint-sonarjs.ts",
);

describe("eslintSonarjsInstallMarker", () => {
  it("points at nested eslint package.json", () => {
    expect(eslintSonarjsInstallMarker()).toMatch(
      /packages[/\\]eslint-sonarjs[/\\]node_modules[/\\]eslint[/\\]package\.json$/,
    );
  });
});

describe("ensureEslintSonarjsDependencies", () => {
  afterEach(() => {
    vi.mocked(existsSync).mockReset();
    vi.mocked(runNpm).mockReset();
  });

  it("runs npm ci when eslint is not installed", () => {
    vi.mocked(existsSync).mockReturnValue(false);
    const marker = ensureEslintSonarjsDependencies(runNpm);
    expect(runNpm).toHaveBeenCalledWith(["ci", "--ignore-scripts"], expect.objectContaining({ stdio: "inherit" }));
    expect(marker).toMatch(/eslint[/\\]package\.json$/);
  });

  it("skips install when marker exists", () => {
    vi.mocked(existsSync).mockReturnValue(true);
    ensureEslintSonarjsDependencies(runNpm);
    expect(runNpm).not.toHaveBeenCalled();
  });
});

describe("runLintSonarjs", () => {
  afterEach(() => {
    vi.mocked(existsSync).mockReset();
    vi.mocked(spawnSync).mockReset();
  });

  it("delegates to nested run.mjs after ensuring deps", () => {
    vi.mocked(existsSync).mockReturnValue(true);
    vi.mocked(spawnSync).mockReturnValue({
      status: 0,
      pid: 1,
      output: [],
      stdout: "",
      stderr: "",
      signal: null,
    });
    const result = runLintSonarjs(["scripts/setup.ts"], { execPath: "/node" });
    expect(spawnSync).toHaveBeenCalledWith(
      "/node",
      ["run.mjs", "scripts/setup.ts"],
      expect.objectContaining({ stdio: "inherit" }),
    );
    expect(result.status).toBe(0);
  });
});