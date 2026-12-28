import type { SpawnSyncReturns } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";

import { runMarkdownLinkCheckCli } from "./run-markdown-link-check.js";

function spawnSyncSuccess(): SpawnSyncReturns<string> {
  return {
    status: 0,
    signal: null,
    output: [null, "", ""],
    stdout: "",
    stderr: "",
    pid: 0,
  };
}

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn<() => SpawnSyncReturns<string>>(spawnSyncSuccess),
}));

const { spawnSync } = await import("node:child_process");

describe("run-markdown-link-check entry", () => {
  it("spawns the tsx worker with forwarded argv", () => {
    vi.mocked(spawnSync).mockReturnValueOnce(spawnSyncSuccess());
    const exitCode = runMarkdownLinkCheckCli(["--config", ".markdown-link-check.json"]);
    expect(exitCode).toBe(0);
    expect(spawnSync).toHaveBeenCalledWith(
      process.execPath,
      expect.arrayContaining(["--import", "tsx", expect.stringMatching(/run-markdown-link-check-worker\.ts$/)]),
      expect.objectContaining({ stdio: "inherit" }),
    );
    const args = vi.mocked(spawnSync).mock.calls[0]?.[1] ?? [];
    expect(args).toContain("--config");
    expect(args).toContain(".markdown-link-check.json");
  });

  it("throws when spawnSync fails", () => {
    const spawnError = new Error("spawn failed");
    vi.mocked(spawnSync).mockReturnValueOnce({ ...spawnSyncSuccess(), error: spawnError });
    expect(() => runMarkdownLinkCheckCli([])).toThrow(spawnError);
  });

  it("detects the configured worker path next to the entry module", () => {
    const dir = mkdtempSync(join(tmpdir(), "md-link-entry-"));
    const entry = join(dir, "run-markdown-link-check.ts");
    expect(pathToFileURL(entry).href).toMatch(/run-markdown-link-check\.ts$/);
  });
});