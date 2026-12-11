import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FLEET_ADOPTION_DOC } from "./refresh-fleet-adoption.ts";

export const FLEET_ADOPTION_PINS_BRANCH_PREFIX = "chore/fleet-adoption-pins-";

export const FLEET_ADOPTION_REFRESH_PR_TITLE =
  "chore: refresh fleet adoption org reusable pin tables";

export const FLEET_ADOPTION_REFRESH_PR_BODY =
  "Automated refresh of generated blocks in `docs/fleet-adoption.md` " +
  "(pin snapshot and org reusable matrix). Requires @osloer-industries/platform review (guardrail file).";

export interface GhPullRequestHead {
  readonly number: number;
  readonly headRefName: string;
}

export function utcDateStamp(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function fleetAdoptionPinsBranchName(date: Date): string {
  return `${FLEET_ADOPTION_PINS_BRANCH_PREFIX}${utcDateStamp(date)}`;
}

export function parsePullRequestNumberFromUrl(url: string): number {
  const trimmed = url.trim();
  const match = /\/pull\/(\d+)\s*$/u.exec(trimmed);
  if (match?.[1] === undefined) {
    throw new Error(`Cannot parse pull request number from URL: ${url}`);
  }
  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Pull request number out of range in URL: ${url}`);
  }
  return parsed;
}

/** `gh pr create` prints the new pull request URL on success (often the only stdout line). */
export function parsePullRequestNumberFromGhCreateOutput(output: string): number {
  const lines = output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const lastLine = lines.at(-1);
  if (lastLine === undefined) {
    throw new Error("gh pr create produced no output; expected a pull request URL.");
  }
  return parsePullRequestNumberFromUrl(lastLine);
}

export function isStaleFleetAdoptionPinsHead(headRefName: string, currentBranch: string): boolean {
  return (
    headRefName.startsWith(FLEET_ADOPTION_PINS_BRANCH_PREFIX) && headRefName !== currentBranch
  );
}

export function filterStaleFleetAdoptionPullRequestNumbers(
  openPullRequests: readonly GhPullRequestHead[],
  currentBranch: string,
): number[] {
  return openPullRequests
    .filter((entry) => isStaleFleetAdoptionPinsHead(entry.headRefName, currentBranch))
    .map((entry) => entry.number);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseGhPullRequestHead(value: unknown): GhPullRequestHead | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const { number, headRefName } = value;
  if (typeof headRefName !== "string") {
    return undefined;
  }
  if (typeof number !== "number" || !Number.isInteger(number) || number < 1) {
    return undefined;
  }
  return { number, headRefName };
}

export function parseGhPullRequestListJson(json: string): GhPullRequestHead[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("gh pr list returned invalid JSON.");
  }
  if (!Array.isArray(parsed)) {
    throw new TypeError("gh pr list JSON must be an array.");
  }
  const entries: GhPullRequestHead[] = [];
  for (const item of parsed) {
    const head = parseGhPullRequestHead(item);
    if (head === undefined) {
      throw new Error("gh pr list entry missing number or headRefName.");
    }
    entries.push(head);
  }
  return entries;
}

export interface GitCommandRunner {
  run(args: readonly string[]): void;
  capture(args: readonly string[]): { status: number; stdout: string };
}

export interface GhCommandRunner {
  capture(args: readonly string[]): string;
}

export function createGitCommandRunner(cwd: string, gitExecutable: string): GitCommandRunner {
  return {
    run(args) {
      execFileSync(gitExecutable, args, { cwd, stdio: "inherit" });
    },
    capture(args) {
      try {
        const stdout = execFileSync(gitExecutable, args, { cwd, encoding: "utf8" });
        return { status: 0, stdout };
      } catch (error: unknown) {
        if (
          typeof error === "object" &&
          error !== null &&
          "status" in error &&
          typeof error.status === "number"
        ) {
          const stdout =
            "stdout" in error && typeof error.stdout === "string" ? error.stdout : "";
          return { status: error.status, stdout };
        }
        throw error;
      }
    },
  };
}

export function createGhCommandRunner(cwd: string, ghExecutable: string): GhCommandRunner {
  return {
    capture(args) {
      return execFileSync(ghExecutable, args, { cwd, encoding: "utf8" });
    },
  };
}

export interface FleetAdoptionPublishPrDeps {
  readonly repository: string;
  readonly pushToken: string;
  readonly branchName: string;
  readonly git: GitCommandRunner;
  readonly gh: GhCommandRunner;
}

export function runFleetAdoptionPublishPr(deps: FleetAdoptionPublishPrDeps): number {
  const docPath = FLEET_ADOPTION_DOC;
  const diff = deps.git.capture(["diff", "--quiet", "--", docPath]);
  if (diff.status === 0) {
    process.stdout.write(`${docPath} already matches fleet workflow pins.\n`);
    return 0;
  }

  deps.git.run(["config", "user.name", "github-actions[bot]"]);
  deps.git.run(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
  deps.git.run(["checkout", "-b", deps.branchName]);
  deps.git.run(["add", docPath]);
  deps.git.run(["-c", "commit.gpgsign=false", "commit", "-m", FLEET_ADOPTION_REFRESH_PR_TITLE]);

  const remoteUrl = `https://x-access-token:${deps.pushToken}@github.com/${deps.repository}.git`;
  deps.git.run(["remote", "set-url", "origin", remoteUrl]);
  deps.git.run(["push", "origin", deps.branchName]);

  const createOutput = deps.gh.capture([
    "pr",
    "create",
    "--repo",
    deps.repository,
    "--base",
    "main",
    "--head",
    deps.branchName,
    "--title",
    FLEET_ADOPTION_REFRESH_PR_TITLE,
    "--body",
    FLEET_ADOPTION_REFRESH_PR_BODY,
  ]);
  const newPullRequestNumber = parsePullRequestNumberFromGhCreateOutput(createOutput);
  process.stdout.write(
    `Opened pull request #${String(newPullRequestNumber)} from ${deps.branchName}.\n`,
  );

  const listJson = deps.gh.capture([
    "pr",
    "list",
    "--repo",
    deps.repository,
    "--state",
    "open",
    "--json",
    "number,headRefName",
  ]);
  const openPullRequests = parseGhPullRequestListJson(listJson);
  const staleNumbers = filterStaleFleetAdoptionPullRequestNumbers(
    openPullRequests,
    deps.branchName,
  );
  const supersedeComment =
    `Superseded by #${String(newPullRequestNumber)} ` +
    "(weekly fleet adoption pin refresh; no force-push updates).";

  for (const staleNumber of staleNumbers) {
    deps.gh.capture([
      "pr",
      "close",
      String(staleNumber),
      "--repo",
      deps.repository,
      "--comment",
      supersedeComment,
    ]);
    process.stdout.write(`Closed superseded pull request #${String(staleNumber)}.\n`);
  }

  return 0;
}

export function runFleetAdoptionPublishPrCli(moduleUrl: string): number {
  const repoRoot = resolve(dirname(fileURLToPath(moduleUrl)), "..");
  const repository = process.env.GITHUB_REPOSITORY;
  const pushToken = process.env.GITHUB_PUSH_TOKEN ?? process.env.GH_TOKEN;
  if (typeof repository !== "string" || repository.length === 0) {
    throw new Error("GITHUB_REPOSITORY is required.");
  }
  if (typeof pushToken !== "string" || pushToken.length === 0) {
    throw new Error("GITHUB_PUSH_TOKEN or GH_TOKEN is required.");
  }

  readFileSync(resolve(repoRoot, FLEET_ADOPTION_DOC), "utf8");

  const gitExecutable = process.env.FLEET_ADOPTION_GIT_PATH ?? "git";
  const ghExecutable = process.env.GH_PATH ?? "gh";
  const now = new Date();
  return runFleetAdoptionPublishPr({
    repository,
    pushToken,
    branchName: fleetAdoptionPinsBranchName(now),
    git: createGitCommandRunner(repoRoot, gitExecutable),
    gh: createGhCommandRunner(repoRoot, ghExecutable),
  });
}

function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) return false;
  return moduleUrl === pathToFileURL(resolve(argvEntry)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  process.exit(runFleetAdoptionPublishPrCli(import.meta.url));
}