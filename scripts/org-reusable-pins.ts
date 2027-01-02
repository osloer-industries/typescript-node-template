/** Matches org reusable workflow `uses:` lines with SHA + `# vX.Y.Z` comment. */
export const ORG_REUSABLE_USES_PATTERN =
  /osloer-industries\/\.github\/\.github\/workflows\/([^\s@]+)@([0-9a-f]{40})\s*#\s*(v[^\s]+)/gu;

export interface OrgReusablePin {
  readonly workflowFile: string;
  readonly reusableName: string;
  readonly sha: string;
  readonly tag: string;
  readonly sourceYaml: string;
}

export interface OrgReusablePinOccurrence extends OrgReusablePin {
  readonly callerPath: string;
}

const ORG_REUSABLE_LINE_USES =
  /^\s*uses:\s*osloer-industries\/\.github\/\.github\/workflows\/([^\s@]+)@([0-9a-f]{40})\s*#\s*(v[^\s]+)/u;

/** Active workflow lines only (not YAML comments). */
export function parseOrgReusablePinLine(line: string): OrgReusablePin | undefined {
  const trimmed = line.trimStart();
  if (trimmed.startsWith("#")) {
    return undefined;
  }
  const match = ORG_REUSABLE_LINE_USES.exec(line);
  if (match === null) {
    return undefined;
  }
  const reusableName = match[1] ?? "";
  const sha = match[2] ?? "";
  const tag = match[3] ?? "";
  if (reusableName.length === 0 || sha.length === 0 || tag.length === 0) {
    return undefined;
  }
  return { workflowFile: reusableName, reusableName, sha, tag, sourceYaml: "" };
}

export function parseOrgReusablePinsFromYaml(
  yaml: string,
  callerPath: string,
): OrgReusablePinOccurrence[] {
  const pins: OrgReusablePinOccurrence[] = [];
  for (const line of yaml.split(/\r?\n/u)) {
    const parsed = parseOrgReusablePinLine(line);
    if (parsed === undefined) {
      continue;
    }
    pins.push({
      callerPath,
      ...parsed,
      sourceYaml: callerPath,
    });
  }
  return pins;
}

export function collectPinsFromYamlFiles(
  files: ReadonlyArray<{ relativePath: string; content: string }>,
): OrgReusablePinOccurrence[] {
  const all: OrgReusablePinOccurrence[] = [];
  for (const file of files) {
    all.push(...parseOrgReusablePinsFromYaml(file.content, file.relativePath));
  }
  return all;
}

function releaseTagParts(tag: string): [number, number, number] {
  const stripped = tag.replace(/^v/u, "");
  const parts = stripped.split(".");
  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  const patch = Number(parts[2]);
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    throw new TypeError(`Invalid org reusable tag for comparison: ${tag}`);
  }
  return [major, minor, patch];
}

export function compareReleaseTags(left: string, right: string): number {
  const [lMajor, lMinor, lPatch] = releaseTagParts(left);
  const [rMajor, rMinor, rPatch] = releaseTagParts(right);
  if (lMajor !== rMajor) {
    return lMajor - rMajor;
  }
  if (lMinor !== rMinor) {
    return lMinor - rMinor;
  }
  return lPatch - rPatch;
}

export function assertUniformOrgReusablePin(pins: ReadonlyArray<OrgReusablePinOccurrence>): {
  sha: string;
  tag: string;
} {
  if (pins.length === 0) {
    throw new Error("Expected at least one osloer-industries/.github reusable pin in workflow files.");
  }
  const first = pins[0];
  if (first === undefined) {
    throw new Error("Expected at least one osloer-industries/.github reusable pin in workflow files.");
  }
  for (const pin of pins) {
    if (pin.sha !== first.sha) {
      throw new Error(
        `Org reusable SHA mismatch: ${pin.callerPath} uses ${pin.sha}, expected ${first.sha} (from ${first.callerPath}).`,
      );
    }
    if (pin.tag !== first.tag) {
      throw new Error(
        `Org reusable tag mismatch: ${pin.callerPath} uses ${pin.tag}, expected ${first.tag} (from ${first.callerPath}).`,
      );
    }
    if (!/^[0-9a-f]{40}$/u.test(pin.sha)) {
      throw new Error(`Invalid org reusable SHA on ${pin.callerPath}: ${pin.sha}`);
    }
    if (!/^v\d+\.\d+\.\d+$/u.test(pin.tag)) {
      throw new Error(`Invalid org reusable tag comment on ${pin.callerPath}: ${pin.tag}`);
    }
  }
  return { sha: first.sha, tag: first.tag };
}

export interface RepoPinSummary {
  readonly label: string;
  readonly pins: ReadonlyArray<OrgReusablePinOccurrence>;
  readonly displayPin: string;
}

function shaForTag(pins: ReadonlyArray<OrgReusablePinOccurrence>, tag: string): string {
  const shas = [...new Set(pins.filter((pin) => pin.tag === tag).map((pin) => pin.sha))];
  if (shas.length !== 1) {
    return shas.toSorted((left, right) => left.localeCompare(right))[0] ?? "";
  }
  return shas[0] ?? "";
}

export function summarizeRepositoryPins(
  label: string,
  pins: ReadonlyArray<OrgReusablePinOccurrence>,
): RepoPinSummary {
  if (pins.length === 0) {
    return { label, pins, displayPin: "*none*" };
  }

  const uniqueTags = [...new Set(pins.map((pin) => pin.tag))].toSorted(compareReleaseTags);
  const uniqueShas = [...new Set(pins.map((pin) => pin.sha))];

  if (uniqueTags.length === 1 && uniqueShas.length === 1) {
    const tag = uniqueTags[0] ?? "";
    const sha = uniqueShas[0] ?? "";
    return { label, pins, displayPin: `\`${sha}\` (\`# ${tag}\`)` };
  }

  const lowestTag = uniqueTags[0] ?? "";
  const lowestSha = shaForTag(pins, lowestTag);
  const tagList = uniqueTags.map((tag) => `\`${tag}\``).join(", ");
  return {
    label,
    pins,
    displayPin: `\`${lowestSha}\` (\`# ${lowestTag}\`) (mixed tags: ${tagList})`,
  };
}

export const TEMPLATE_CALLER_WORKFLOWS = [
  ".github/workflows/ci.yml",
  ".github/workflows/dependency-review.yml",
  ".github/workflows/pr-title.yml",
  ".github/workflows/release.yml",
  ".github/workflows/auto-merge.yml",
] as const;