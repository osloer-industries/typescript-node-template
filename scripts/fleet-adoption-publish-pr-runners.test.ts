import type { ExecFileSyncOptions } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:child_process", () => ({
  execFileSync: vi.fn<(file: string, args: readonly string[], options?: ExecFileSyncOptions) => string | Buffer>(),
}));

const { execFileSync } = await import("node:child_process");
const {
  createGhCommandRunner,
  createGitCommandRunner,
  runFleetAdoptionPublishPrCli,
} = await import("./fleet-adoption-publish-pr.js");

const SAMPLE_REPOSITORY = "osloer-industries/typescript-node-template";
const moduleUrl = new URL("./fleet-adoption-publish-pr.ts", import.meta.url).href;

function gitDiffQuietArgs(args: readonly string[]): boolean {
  return args[0] === "diff" && args.includes("--quiet");
}

describe("createGitCommandRunner", () => {
  afterEach(() => {
    vi.mocked(execFileSync).mockReset();
  });

  it("runs git with inherited stdio", () => {
    vi.mocked(execFileSync).mockReturnValue("");
    const git = createGitCommandRunner("/repo", "git");
    git.run(["push", "origin", "main"]);
    expect(execFileSync).toHaveBeenCalledWith("git", ["push", "origin", "main"], {
      cwd: "/repo",
      stdio: "inherit",
    });
  });

  it("captures stdout on success", () => {
    vi.mocked(execFileSync).mockReturnValue("clean\n");
    const git = createGitCommandRunner("/repo", "git");
    expect(git.capture(["status"])).toEqual({ status: 0, stdout: "clean\n" });
  });

  it("captures non-zero exit status from git", () => {
    const err = Object.assign(new Error("git diff"), { status: 1, stdout: "" });
    vi.mocked(execFileSync).mockImplementation(() => {
      throw err;
    });
    const git = createGitCommandRunner("/repo", "git");
    expect(git.capture(["diff", "--quiet", "--", "docs/fleet-adoption.md"])).toEqual({
      status: 1,
      stdout: "",
    });
  });

  it("rethrows unexpected exec errors", () => {
    vi.mocked(execFileSync).mockImplementation(() => {
      throw new Error("spawn failed");
    });
    const git = createGitCommandRunner("/repo", "git");
    expect(() => git.capture(["status"])).toThrow("spawn failed");
  });
});

describe("createGhCommandRunner", () => {
  afterEach(() => {
    vi.mocked(execFileSync).mockReset();
  });

  it("captures gh command stdout", () => {
    vi.mocked(execFileSync).mockReturnValue("[]");
    const gh = createGhCommandRunner("/repo", "gh");
    expect(gh.capture(["pr", "list"])).toBe("[]");
    expect(execFileSync).toHaveBeenCalledWith("gh", ["pr", "list"], {
      cwd: "/repo",
      encoding: "utf8",
    });
  });
});

describe("runFleetAdoptionPublishPrCli with mocked git/gh", () => {
  afterEach(() => {
    vi.mocked(execFileSync).mockReset();
    vi.unstubAllEnvs();
  });

  it("returns 0 when the fleet adoption doc has no diff", () => {
    vi.stubEnv("GITHUB_REPOSITORY", SAMPLE_REPOSITORY);
    vi.stubEnv("GH_TOKEN", "token");
    vi.mocked(execFileSync).mockImplementation((_file, args) => {
      if (args === undefined || !gitDiffQuietArgs(args)) {
        throw new Error("unexpected git/gh invocation in test");
      }
      return "";
    });
    expect(runFleetAdoptionPublishPrCli(moduleUrl)).toBe(0);
  });
});