import { execFileSync } from "node:child_process";
import {
  collectPinsFromYamlFiles,
  type OrgReusablePinOccurrence,
} from "./org-reusable-pins.ts";

export const WORKFLOW_HARNESS_PREFIXES = [
  ".github/workflows/",
  ".github/actions/",
] as const;

export function isWorkflowHarnessChange(changedPath: string): boolean {
  const normalized = changedPath.replaceAll("\\", "/");
  return WORKFLOW_HARNESS_PREFIXES.some(
    (prefix) => normalized === prefix.slice(0, -1) || normalized.startsWith(prefix),
  );
}

export function isCompositeActionHarnessChange(changedPath: string): boolean {
  const normalized = changedPath.replaceAll("\\", "/");
  const prefix = ".github/actions/";
  return normalized === prefix.slice(0, -1) || normalized.startsWith(prefix);
}

export function isWorkflowYamlPath(changedPath: string): boolean {
  const normalized = changedPath.replaceAll("\\", "/");
  return normalized.startsWith(".github/workflows/") && /\.(?:ya?ml)$/iu.test(normalized);
}

function pinKey(pin: OrgReusablePinOccurrence): string {
  return `${pin.callerPath}\0${pin.reusableName}\0${pin.sha}\0${pin.tag}`;
}

export function orgReusablePinSet(
  pins: ReadonlyArray<OrgReusablePinOccurrence>,
): Set<string> {
  return new Set(pins.map((pin) => pinKey(pin)));
}

export function orgReusablePinsEqual(
  left: ReadonlyArray<OrgReusablePinOccurrence>,
  right: ReadonlyArray<OrgReusablePinOccurrence>,
): boolean {
  const leftSet = orgReusablePinSet(left);
  const rightSet = orgReusablePinSet(right);
  if (leftSet.size !== rightSet.size) {
    return false;
  }
  for (const key of leftSet) {
    if (!rightSet.has(key)) {
      return false;
    }
  }
  return true;
}

export function readGitBlobAtRef(
  ref: string,
  relativePath: string,
  cwd: string,
  gitExecutable: string,
): string {
  try {
    return execFileSync(gitExecutable, ["show", `${ref}:${relativePath}`], {
      cwd,
      encoding: "utf8",
    });
  } catch {
    return "";
  }
}

export function orgReusablePinsForWorkflowAtRef(
  ref: string,
  workflowPath: string,
  cwd: string,
  gitExecutable: string,
): OrgReusablePinOccurrence[] {
  const content = readGitBlobAtRef(ref, workflowPath, cwd, gitExecutable);
  if (content.length === 0) {
    return [];
  }
  return collectPinsFromYamlFiles([{ relativePath: workflowPath, content }]);
}

export function workflowChangeTouchesOrgReusablePins(
  workflowPath: string,
  baseRef: string,
  headRef: string,
  cwd: string,
  gitExecutable: string,
): boolean {
  const basePins = orgReusablePinsForWorkflowAtRef(baseRef, workflowPath, cwd, gitExecutable);
  const headPins = orgReusablePinsForWorkflowAtRef(headRef, workflowPath, cwd, gitExecutable);
  return !orgReusablePinsEqual(basePins, headPins);
}