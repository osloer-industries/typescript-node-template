import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  isCompositeActionHarnessChange,
  isWorkflowHarnessChange,
  isWorkflowYamlPath,
  workflowChangeTouchesOrgReusablePins,
} from "./fleet-adoption-workflow-diff.ts";
import { listChangedPaths as listGitChangedPaths } from "./git-list-changed-paths.ts";

/** Checked-in source of truth for org reusable and template-feature adoption. */
export const FLEET_ADOPTION_DOC_PATH = "docs/fleet-adoption.md";

export { isWorkflowHarnessChange } from "./fleet-adoption-workflow-diff.ts";

const GIT_EXECUTABLE = process.env.FLEET_ADOPTION_GIT_PATH ?? "/usr/bin/git";

export function listChangedPaths(baseRef: string, headRef: string, cwd: string): string[] {
  return listGitChangedPaths(baseRef, headRef, cwd, GIT_EXECUTABLE);
}

export interface FleetAdoptionDocSyncContext {
  readonly changedPaths: readonly string[];
  readonly baseRef: string;
  readonly headRef: string;
  readonly repoRoot: string;
  readonly gitExecutable: string;
}

export function workflowHarnessChangesRequiringFleetDoc(
  context: FleetAdoptionDocSyncContext,
): string[] {
  const requiring: string[] = [];
  for (const changedPath of context.changedPaths) {
    if (isCompositeActionHarnessChange(changedPath)) {
      requiring.push(changedPath);
      continue;
    }
    if (!isWorkflowYamlPath(changedPath)) {
      continue;
    }
    if (
      workflowChangeTouchesOrgReusablePins(
        changedPath,
        context.baseRef,
        context.headRef,
        context.repoRoot,
        context.gitExecutable,
      )
    ) {
      requiring.push(changedPath);
    }
  }
  return requiring.toSorted((left, right) => left.localeCompare(right));
}

export function evaluateFleetAdoptionDocSync(context: FleetAdoptionDocSyncContext): {
  ok: boolean;
  workflowChanges: string[];
  message: string;
} {
  const workflowChanges = workflowHarnessChangesRequiringFleetDoc(context);
  const docUpdated = context.changedPaths.includes(FLEET_ADOPTION_DOC_PATH);

  if (workflowChanges.length === 0) {
    const harnessTouched = context.changedPaths.filter(isWorkflowHarnessChange);
    if (harnessTouched.length === 0) {
      return {
        ok: true,
        workflowChanges,
        message: "No workflow or composite-action path changes detected.",
      };
    }
    return {
      ok: true,
      workflowChanges,
      message:
        `Workflow harness paths changed (${harnessTouched.length}) without org reusable pin ` +
        "or composite-action edits; fleet adoption doc sync not required.",
    };
  }

  if (docUpdated) {
    return {
      ok: true,
      workflowChanges,
      message:
        `Workflow harness paths requiring fleet adoption doc (${workflowChanges.length}) and ` +
        `${FLEET_ADOPTION_DOC_PATH} was updated.`,
    };
  }

  return {
    ok: false,
    workflowChanges,
    message:
      `Workflow harness paths require ${FLEET_ADOPTION_DOC_PATH} (${workflowChanges.length}): ` +
      `${workflowChanges.join(", ")}. ` +
      "Update the adoption table when org reusable pins or composite actions change (AGENTS.md).",
  };
}

export function runFleetAdoptionDocCheckCli(moduleUrl: string, argv: readonly string[]): number {
  const repoRoot = resolve(dirname(fileURLToPath(moduleUrl)), "..");
  const baseRef = argv[0] ?? process.env.FLEET_ADOPTION_BASE_REF;
  const headRef = argv[1] ?? process.env.FLEET_ADOPTION_HEAD_REF ?? "HEAD";
  if (typeof baseRef !== "string" || baseRef.length === 0) {
    throw new Error(
      "Missing base ref. Pass argv[0] or set FLEET_ADOPTION_BASE_REF (e.g. origin/main or pull_request base SHA).",
    );
  }

  const changed = listChangedPaths(baseRef, headRef, repoRoot);
  const result = evaluateFleetAdoptionDocSync({
    changedPaths: changed,
    baseRef,
    headRef,
    repoRoot,
    gitExecutable: GIT_EXECUTABLE,
  });
  process.stdout.write(`${result.message}\n`);
  return result.ok ? 0 : 1;
}

function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) return false;
  return moduleUrl === pathToFileURL(resolve(argvEntry)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  process.exit(runFleetAdoptionDocCheckCli(import.meta.url, process.argv.slice(2)));
}