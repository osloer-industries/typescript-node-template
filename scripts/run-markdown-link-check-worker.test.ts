import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";

vi.mock("./markdown-link-check-repo.js", () => ({
  runMarkdownLinkCheckRepo: vi.fn<() => Promise<string[]>>(),
}));

const { runMarkdownLinkCheckRepo } = await import("./markdown-link-check-repo.js");
import {
  isMarkdownLinkCheckWorkerEntry,
  runMarkdownLinkCheckWorkerCli,
} from "./run-markdown-link-check-worker.js";

describe("run-markdown-link-check-worker entry", () => {
  it("detects direct execution", () => {
    const workerAbs = join(mkdtempSync(join(tmpdir(), "md-worker-entry-")), "run-markdown-link-check-worker.ts");
    const workerUrl = pathToFileURL(workerAbs).href;
    expect(isMarkdownLinkCheckWorkerEntry(workerUrl, workerAbs)).toBe(true);
    expect(isMarkdownLinkCheckWorkerEntry(workerUrl, "/other/run-markdown-link-check-worker.ts")).toBe(false);
  });

  it("returns a non-zero exit code when link checking fails", async () => {
    vi.mocked(runMarkdownLinkCheckRepo).mockResolvedValueOnce(["docs/bad.md: missing"]);
    const exitCode = await runMarkdownLinkCheckWorkerCli([]);
    expect(exitCode).toBe(1);
  });
});