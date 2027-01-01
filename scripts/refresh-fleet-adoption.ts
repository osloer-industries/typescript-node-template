import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  collectPinsFromYamlFiles,
  compareReleaseTags,
  summarizeRepositoryPins,
  type OrgReusablePinOccurrence,
} from "./org-reusable-pins.ts";

export const FLEET_ADOPTION_DOC = "docs/fleet-adoption.md";

const OSLOER_GITHUB_OWNER = "osloer-industries";

const FLEET_MATRIX_NONE = "*none*";

export const PIN_SNAPSHOT_BEGIN = "<!-- fleet-adoption:pin-snapshot:begin -->";
export const PIN_SNAPSHOT_END = "<!-- fleet-adoption:pin-snapshot:end -->";
export const ORG_MATRIX_BEGIN = "<!-- fleet-adoption:org-reusable-matrix:begin -->";
export const ORG_MATRIX_END = "<!-- fleet-adoption:org-reusable-matrix:end -->";

/** Fleet repositories scanned for org reusable pins (default branches). */
export const FLEET_REPOSITORIES = [
  {
    label: "typescript-node-template",
    owner: OSLOER_GITHUB_OWNER,
    repo: "typescript-node-template",
    defaultBranch: "main",
  },
  { label: "lunch-money", owner: OSLOER_GITHUB_OWNER, repo: "lunch-money", defaultBranch: "main" },
  {
    label: "lunch-money-de-invest-sync",
    owner: OSLOER_GITHUB_OWNER,
    repo: "lunch-money-de-invest-sync",
    defaultBranch: "main",
  },
  { label: "vakt", owner: OSLOER_GITHUB_OWNER, repo: "vakt", defaultBranch: "main" },
  {
    label: "homeexchange-mcp",
    owner: OSLOER_GITHUB_OWNER,
    repo: "homeexchange-mcp",
    defaultBranch: "main",
  },
  {
    label: "coast-fire-visualizer",
    owner: OSLOER_GITHUB_OWNER,
    repo: "coast-fire-visualizer",
    defaultBranch: "main",
  },
  {
    label: "markdown-link-check",
    owner: OSLOER_GITHUB_OWNER,
    repo: "markdown-link-check",
    defaultBranch: "master",
  },
  { label: "osloer-industries/.github", owner: OSLOER_GITHUB_OWNER, repo: ".github", defaultBranch: "main" },
  {
    label: "expat-finance-hub",
    owner: OSLOER_GITHUB_OWNER,
    repo: "expat-finance-hub",
    defaultBranch: "main",
  },
  {
    label: "demo-repository",
    owner: OSLOER_GITHUB_OWNER,
    repo: "demo-repository",
    defaultBranch: "main",
  },
  {
    label: "expat-onboarding-agent",
    owner: OSLOER_GITHUB_OWNER,
    repo: "expat-onboarding-agent",
    defaultBranch: "main",
  },
] as const;

/** Shown when the fleet refresh token cannot read workflow files for a repository. */
export const FLEET_REPO_NOT_READABLE = "*not readable by sync token*";

/** Stable row order for the org reusable × repo pin matrix. */
export const ORG_REUSABLE_MATRIX_ROWS = [
  "workflow-security.yml",
  "agent-files-guard.yml",
  "codeql-javascript-typescript.yml",
  "node-npm-quality.yml",
  "mutation-changed.yml",
  "node-setup-smoke.yml",
  "sonarqube-cloud-node.yml",
  "sonarcloud-zero-issues.yml",
  "ci-passed.yml",
  "semantic-pull-request.yml",
  "dependency-review.yml",
  "release-please.yml",
  "auto-merge.yml",
] as const;

export interface WorkflowFileContent {
  readonly relativePath: string;
  readonly content: string;
}

export interface FleetRepoPins {
  readonly label: string;
  readonly pins: OrgReusablePinOccurrence[];
  readonly readable: boolean;
}

export type WorkflowFetchResult =
  | { readonly access: "ok"; readonly files: WorkflowFileContent[] }
  | { readonly access: "denied" };

export type WorkflowContentFetcher = (
  owner: string,
  repo: string,
  defaultBranch: string,
) => Promise<WorkflowFetchResult>;

function decodeGitHubContent(encoded: unknown): string {
  if (typeof encoded !== "string") {
    throw new TypeError("GitHub contents response missing base64 content.");
  }
  return Buffer.from(encoded, "base64").toString("utf8");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isWorkflowListingEntry(value: unknown): value is { type: string; path: string } {
  if (!isRecord(value)) {
    return false;
  }
  return typeof value.type === "string" && typeof value.path === "string";
}

/** Workflow paths returned from the GitHub API contents listing (no traversal or odd segments). */
const SAFE_GITHUB_WORKFLOW_PATH = /^\.github\/workflows\/[A-Za-z0-9._-]+\.(?:ya?ml)$/u;

export function isSafeGitHubWorkflowPath(path: string): boolean {
  return SAFE_GITHUB_WORKFLOW_PATH.test(path);
}

function hasGitHubFileContent(value: unknown): value is { content: unknown } {
  return isRecord(value) && "content" in value;
}

async function gitHubGetJson(
  token: string,
  path: string,
): Promise<{ kind: "ok"; body: unknown } | { kind: "missing" } | { kind: "denied"; status: number }> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (response.status === 404) {
    return { kind: "missing" };
  }
  if (response.status === 401 || response.status === 403) {
    return { kind: "denied", status: response.status };
  }
  if (!response.ok) {
    throw new Error(`GitHub API ${path} failed: ${response.status} ${response.statusText}`);
  }
  return { kind: "ok", body: await response.json() };
}

export function createGitHubWorkflowFetcher(token: string): WorkflowContentFetcher {
  return async (owner, repo, defaultBranch) => {
    const listingPath = `/repos/${owner}/${repo}/contents/.github/workflows?ref=${encodeURIComponent(defaultBranch)}`;
    const listing = await gitHubGetJson(token, listingPath);
    if (listing.kind === "denied" || listing.kind === "missing") {
      return { access: "denied", files: [] };
    }
    if (!Array.isArray(listing.body)) {
      return { access: "ok", files: [] };
    }
    const workflowEntries = listing.body.filter((entry): entry is { type: string; path: string } => {
      if (!isWorkflowListingEntry(entry)) {
        return false;
      }
      if (entry.type !== "file") {
        return false;
      }
      return isSafeGitHubWorkflowPath(entry.path);
    });

    const fileContents = await Promise.all(
      workflowEntries.map(async (record) => {
        const fileMeta = await gitHubGetJson(
          token,
          `/repos/${owner}/${repo}/contents/${record.path}?ref=${encodeURIComponent(defaultBranch)}`,
        );
        if (fileMeta.kind !== "ok" || !hasGitHubFileContent(fileMeta.body)) {
          return undefined;
        }
        return {
          relativePath: record.path,
          content: decodeGitHubContent(fileMeta.body.content),
        };
      }),
    );

    return {
      access: "ok",
      files: fileContents.filter((file): file is WorkflowFileContent => file !== undefined),
    };
  };
}

export type FleetRepositoryEntry = (typeof FLEET_REPOSITORIES)[number];

export function buildFleetRepoPins(
  fetcher: WorkflowContentFetcher,
  repoEntries: ReadonlyArray<FleetRepositoryEntry> = FLEET_REPOSITORIES,
): Promise<FleetRepoPins[]> {
  return Promise.all(
    repoEntries.map(async (entry) => {
      const fetched = await fetcher(entry.owner, entry.repo, entry.defaultBranch);
      if (fetched.access === "denied") {
        return { label: entry.label, pins: [], readable: false };
      }
      const pins = collectPinsFromYamlFiles(fetched.files);
      return { label: entry.label, pins, readable: true };
    }),
  );
}

export function renderPinSnapshotTable(
  repos: ReadonlyArray<FleetRepoPins>,
  summaries: ReadonlyArray<ReturnType<typeof summarizeRepositoryPins>>,
): string {
  const lines = [
    "| Repository | Org `.github` pin (comment) |",
    "| --- | --- |",
    ...summaries.map((row, index) => {
      const repo = repos[index];
      const pinCell =
        repo !== undefined && !repo.readable ? FLEET_REPO_NOT_READABLE : row.displayPin;
      return `| ${row.label} | ${pinCell} |`;
    }),
  ];
  return lines.join("\n");
}

function cellForReusable(
  pins: ReadonlyArray<OrgReusablePinOccurrence>,
  reusableName: string,
): string {
  const matches = pins.filter((pin) => pin.reusableName === reusableName);
  if (matches.length === 0) {
    return FLEET_MATRIX_NONE;
  }
  const tags = [...new Set(matches.map((pin) => pin.tag))].toSorted(compareReleaseTags);
  if (tags.length === 1) {
    return `\`# ${tags[0] ?? ""}\``;
  }
  const lowest = tags[0] ?? "";
  const tagList = tags.map((tag) => `\`${tag}\``).join(", ");
  return `\`# ${lowest}\` (mixed tags: ${tagList})`;
}

export function renderOrgReusableMatrix(repos: ReadonlyArray<FleetRepoPins>): string {
  const columns = repos.map((repo) => repo.label);
  const header = `| ${["Org reusable", ...columns].join(" | ")} |`;
  const separator = `| ${["---", ...columns.map(() => "---")].join(" | ")} |`;
  const rows = ORG_REUSABLE_MATRIX_ROWS.map((reusable) => {
    const cells = repos.map((repo) =>
      repo.readable ? cellForReusable(repo.pins, reusable) : FLEET_REPO_NOT_READABLE,
    );
    return `| ${[reusable, ...cells].join(" | ")} |`;
  });
  return [header, separator, ...rows].join("\n");
}

export function replaceMarkedBlock(doc: string, begin: string, end: string, body: string): string {
  const start = doc.indexOf(begin);
  const stop = doc.indexOf(end);
  if (start === -1 || stop === -1 || stop <= start) {
    throw new Error(`Missing generated markers ${begin} / ${end} in fleet adoption doc.`);
  }
  const before = doc.slice(0, start + begin.length);
  const after = doc.slice(stop);
  return `${before}\n\n${body.trim()}\n\n${after}`;
}

export function formatGeneratedBlockPreamble(generatedAtIso: string): string {
  const generatedDate = generatedAtIso.slice(0, 10);
  return (
    `*Generated at ${generatedDate}. Fleet pins in this block may lag other repositories by up to one week; ` +
    "only the weekly [`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml) workflow " +
    "updates it from the GitHub API.*"
  );
}

export function renderGeneratedSections(
  repos: ReadonlyArray<FleetRepoPins>,
  generatedAtIso = new Date().toISOString(),
): {
  pinSnapshot: string;
  orgMatrix: string;
} {
  const preamble = formatGeneratedBlockPreamble(generatedAtIso);
  const summaries = repos.map((repo) => summarizeRepositoryPins(repo.label, repo.pins));
  const pinTable = renderPinSnapshotTable(repos, summaries);
  const matrix = renderOrgReusableMatrix(repos);
  return {
    pinSnapshot: `${preamble}\n\n${pinTable}`,
    orgMatrix: `${preamble}\n\n${matrix}`,
  };
}

export function applyGeneratedSectionsToDoc(
  doc: string,
  sections: { pinSnapshot: string; orgMatrix: string },
): string {
  let next = replaceMarkedBlock(doc, PIN_SNAPSHOT_BEGIN, PIN_SNAPSHOT_END, sections.pinSnapshot);
  next = replaceMarkedBlock(next, ORG_MATRIX_BEGIN, ORG_MATRIX_END, sections.orgMatrix);
  return next;
}

export function buildFleetPinsFromFixtureMap(
  fixtureMap: Readonly<Record<string, ReadonlyArray<{ relativePath: string; content: string }>>>,
): FleetRepoPins[] {
  return FLEET_REPOSITORIES.map((entry) => {
    const files = fixtureMap[entry.label] ?? [];
    return { label: entry.label, pins: collectPinsFromYamlFiles([...files]), readable: true };
  });
}

export async function runRefreshFleetAdoptionCli(argv: readonly string[], moduleUrl: string): Promise<number> {
  const checkMode = argv.includes("--check");
  const repoRoot = resolve(dirname(fileURLToPath(moduleUrl)), "..");
  const docPath = resolve(repoRoot, FLEET_ADOPTION_DOC);
  const doc = readFileSync(docPath, "utf8");

  const token = process.env.FLEET_ADOPTION_GITHUB_TOKEN ?? process.env.GITHUB_TOKEN;
  if (!(typeof token === "string" && token.length > 0)) {
    process.stderr.write(
      "Set FLEET_ADOPTION_GITHUB_TOKEN or GITHUB_TOKEN to refresh or check fleet adoption pins.\n",
    );
    return 1;
  }
  const fetcher = createGitHubWorkflowFetcher(token);

  const repos = await buildFleetRepoPins(fetcher);
  const generated = renderGeneratedSections(repos);
  const expectedDoc = applyGeneratedSectionsToDoc(doc, generated);

  if (checkMode) {
    if (expectedDoc !== doc) {
      process.stderr.write(
        `${FLEET_ADOPTION_DOC} generated blocks are out of date. Run: node scripts/refresh-fleet-adoption.ts\n`,
      );
      return 1;
    }
    process.stdout.write(`${FLEET_ADOPTION_DOC} generated blocks are up to date.\n`);
    return 0;
  }

  if (expectedDoc === doc) {
    process.stdout.write(`${FLEET_ADOPTION_DOC} already up to date.\n`);
    return 0;
  }

  writeFileSync(docPath, expectedDoc, "utf8");
  process.stdout.write(`Updated ${FLEET_ADOPTION_DOC} generated blocks.\n`);
  return 0;
}

function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) return false;
  return moduleUrl === pathToFileURL(resolve(argvEntry)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  const code = await runRefreshFleetAdoptionCli(process.argv.slice(2), import.meta.url);
  process.exit(code);
}
