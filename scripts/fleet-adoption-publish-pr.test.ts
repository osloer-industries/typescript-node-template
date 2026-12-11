import { describe, expect, it, vi } from "vitest";
import {
  FLEET_ADOPTION_PINS_BRANCH_PREFIX,
  filterStaleFleetAdoptionPullRequestNumbers,
  fleetAdoptionPinsBranchName,
  parseGhPullRequestListJson,
  isStaleFleetAdoptionPinsHead,
  parsePullRequestNumberFromGhCreateOutput,
  parsePullRequestNumberFromUrl,
  runFleetAdoptionPublishPr,
  runFleetAdoptionPublishPrCli,
  utcDateStamp,
} from "./fleet-adoption-publish-pr.js";
import { FLEET_ADOPTION_DOC } from "./refresh-fleet-adoption.js";

const SAMPLE_REPOSITORY = "osloer-industries/typescript-node-template";

describe("fleet-adoption-publish-pr helpers", () => {
  it("formats UTC date stamps and branch names", () => {
    const date = new Date("2026-12-07T12:34:56.000Z");
    expect(utcDateStamp(date)).toBe("2026-12-07");
    expect(fleetAdoptionPinsBranchName(date)).toBe(
      `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-12-07`,
    );
  });

  it("parses pull request numbers from GitHub URLs", () => {
    expect(
      parsePullRequestNumberFromUrl(`https://github.com/${SAMPLE_REPOSITORY}/pull/42`),
    ).toBe(42);
    expect(parsePullRequestNumberFromUrl("https://github.com/o/r/pull/1\n")).toBe(1);
  });

  it("rejects invalid pull request URLs", () => {
    expect(() => parsePullRequestNumberFromUrl("https://github.com/o/r/issues/1")).toThrow(
      /Cannot parse pull request number/u,
    );
    expect(() => parsePullRequestNumberFromUrl("https://github.com/o/r/pull/0")).toThrow(
      /out of range/u,
    );
  });

  it("rejects empty gh pr create stdout", () => {
    expect(() => parsePullRequestNumberFromGhCreateOutput("   \n")).toThrow(/no output/u);
  });

  it("parses gh pr create stdout", () => {
    const output = `https://github.com/${SAMPLE_REPOSITORY}/pull/99\n`;
    expect(parsePullRequestNumberFromGhCreateOutput(output)).toBe(99);
    expect(
      parsePullRequestNumberFromGhCreateOutput(
        `Creating pull request for chore/fleet-adoption-pins-2026-12-07 into main in ${SAMPLE_REPOSITORY}\n\nhttps://github.com/${SAMPLE_REPOSITORY}/pull/100\n`,
      ),
    ).toBe(100);
  });

  it("detects stale fleet adoption pin branches", () => {
    const current = `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-12-07`;
    const older = `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-11-30`;
    expect(isStaleFleetAdoptionPinsHead(older, current)).toBe(true);
    expect(isStaleFleetAdoptionPinsHead(current, current)).toBe(false);
    expect(isStaleFleetAdoptionPinsHead("feature/foo", current)).toBe(false);
  });

  it("parses gh pr list JSON", () => {
    const json = JSON.stringify([
      { number: 1, headRefName: "main" },
      { number: 2, headRefName: `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-01-01` },
    ]);
    expect(parseGhPullRequestListJson(json)).toEqual([
      { number: 1, headRefName: "main" },
      { number: 2, headRefName: `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-01-01` },
    ]);
    expect(() => parseGhPullRequestListJson("{")).toThrow(/invalid JSON/u);
    expect(() => parseGhPullRequestListJson('{"number":1}')).toThrow(/array/u);
  });

  it("filters open pull requests to supersede", () => {
    const current = `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-12-07`;
    const stale = filterStaleFleetAdoptionPullRequestNumbers(
      [
        { number: 10, headRefName: `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-11-30` },
        { number: 11, headRefName: current },
        { number: 12, headRefName: "dependabot/npm_and_yarn/foo" },
      ],
      current,
    );
    expect(stale).toEqual([10]);
  });

  it("rejects malformed gh pr list entries", () => {
    expect(() =>
      parseGhPullRequestListJson(JSON.stringify([{ number: 1, headRefName: "ok" }, { number: 0 }])),
    ).toThrow(/headRefName/u);
    expect(() => parseGhPullRequestListJson(JSON.stringify([null]))).toThrow(/headRefName/u);
    expect(() =>
      parseGhPullRequestListJson(JSON.stringify([{ number: 1, headRefName: 2 }])),
    ).toThrow(/headRefName/u);
  });
});

describe("runFleetAdoptionPublishPr", () => {
  it("exits early when the fleet adoption doc has no diff", () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const gitRun = vi.fn<(args: readonly string[]) => void>();
    const gitCapture = vi
      .fn<(args: readonly string[]) => { status: number; stdout: string }>()
      .mockReturnValue({ status: 0, stdout: "" });
    const ghCapture = vi.fn<(args: readonly string[]) => string>();

    expect(
      runFleetAdoptionPublishPr({
        repository: SAMPLE_REPOSITORY,
        pushToken: "token",
        branchName: fleetAdoptionPinsBranchName(new Date("2026-12-07T00:00:00.000Z")),
        git: { run: gitRun, capture: gitCapture },
        gh: { capture: ghCapture },
      }),
    ).toBe(0);
    expect(gitRun).not.toHaveBeenCalled();
    expect(ghCapture).not.toHaveBeenCalled();
    expect(stdout).toHaveBeenCalledWith(`${FLEET_ADOPTION_DOC} already matches fleet workflow pins.\n`);
    stdout.mockRestore();
  });

  it("pushes, opens a pull request, and closes stale refresh branches", () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const gitRun = vi.fn<(args: readonly string[]) => void>();
    const gitCapture = vi
      .fn<(args: readonly string[]) => { status: number; stdout: string }>()
      .mockReturnValueOnce({ status: 1, stdout: "" })
      .mockImplementation(() => ({ status: 0, stdout: "" }));
    const ghCapture = vi
      .fn<(args: readonly string[]) => string>()
      .mockReturnValueOnce(`https://github.com/${SAMPLE_REPOSITORY}/pull/50\n`)
      .mockReturnValueOnce(
        JSON.stringify([
          { number: 40, headRefName: `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-11-01` },
          { number: 50, headRefName: `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}2026-12-07` },
        ]),
      )
      .mockReturnValueOnce("");

    const branch = fleetAdoptionPinsBranchName(new Date("2026-12-07T00:00:00.000Z"));
    expect(
      runFleetAdoptionPublishPr({
        repository: SAMPLE_REPOSITORY,
        pushToken: "secret-token",
        branchName: branch,
        git: { run: gitRun, capture: gitCapture },
        gh: { capture: ghCapture },
      }),
    ).toBe(0);

    expect(gitRun).toHaveBeenCalledWith([
      "remote",
      "set-url",
      "origin",
      `https://x-access-token:secret-token@github.com/${SAMPLE_REPOSITORY}.git`,
    ]);
    expect(ghCapture.mock.calls[1]?.[0]).toEqual([
      "pr",
      "list",
      "--repo",
      SAMPLE_REPOSITORY,
      "--state",
      "open",
      "--json",
      "number,headRefName",
    ]);
    expect(ghCapture.mock.calls[2]?.[0]?.[2]).toBe("40");
    stdout.mockRestore();
  });
});

describe("runFleetAdoptionPublishPrCli", () => {
  const moduleHref = new URL("./fleet-adoption-publish-pr.ts", import.meta.url).href;

  it("requires GITHUB_REPOSITORY", () => {
    vi.stubEnv("GITHUB_REPOSITORY", "");
    vi.stubEnv("GITHUB_PUSH_TOKEN", "");
    vi.stubEnv("GH_TOKEN", "");
    try {
      expect(() => runFleetAdoptionPublishPrCli(moduleHref)).toThrow(/GITHUB_REPOSITORY/u);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires GITHUB_PUSH_TOKEN or GH_TOKEN when repository is set", () => {
    vi.stubEnv("GITHUB_REPOSITORY", SAMPLE_REPOSITORY);
    vi.stubEnv("GITHUB_PUSH_TOKEN", "");
    vi.stubEnv("GH_TOKEN", "");
    try {
      expect(() => runFleetAdoptionPublishPrCli(moduleHref)).toThrow(/GITHUB_PUSH_TOKEN|GH_TOKEN/u);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});