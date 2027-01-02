import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Kebab-case task id: lowercase words separated by single hyphens. */
export const KEBAB_TASK_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/u;

const TASK_JSON_KEYS = new Set(["id", "instruction", "input", "counterexamples", "tags"]);

export interface GradeResult {
  readonly pass: boolean;
  readonly score: number;
  readonly reasons: readonly string[];
}

export interface TaskDefinition {
  readonly id: string;
  readonly instruction: string;
  readonly input: unknown;
  readonly counterexamples: readonly unknown[];
  readonly tags?: readonly string[];
}

export interface TaskOracleModule {
  readonly solve: (input: unknown) => unknown;
}

export interface TaskGraderModule {
  readonly grade: (input: unknown, output: unknown) => GradeResult;
}

export interface LoadedTask {
  readonly definition: TaskDefinition;
  readonly directory: string;
  readonly oracle: TaskOracleModule;
  readonly grader: TaskGraderModule;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJsonRecord(raw: string, context: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${context}: invalid JSON (${message})`, { cause: error });
  }
  if (!isRecord(parsed)) {
    throw new Error(`${context}: task.json must be a JSON object`);
  }
  return parsed;
}

function readNonEmptyString(record: Record<string, unknown>, key: string, context: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${context}: "${key}" must be a non-empty string`);
  }
  return value;
}

function readUnknownArray(record: Record<string, unknown>, key: string, context: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new TypeError(`${context}: "${key}" must be an array`);
  }
  return value;
}

function readOptionalStringArray(
  record: Record<string, unknown>,
  key: string,
  context: string,
): string[] | undefined {
  if (!Object.hasOwn(record, key)) {
    return undefined;
  }
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new TypeError(`${context}: "${key}" must be an array of strings when present`);
  }
  const strings: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || entry.length === 0) {
      throw new Error(`${context}: "${key}" must contain only non-empty strings`);
    }
    strings.push(entry);
  }
  return strings;
}

function assertNoUnknownKeys(record: Record<string, unknown>, context: string): void {
  for (const key of Object.keys(record)) {
    if (!TASK_JSON_KEYS.has(key)) {
      throw new Error(`${context}: unknown key "${key}" in task.json (allowed: ${[...TASK_JSON_KEYS].join(", ")})`);
    }
  }
}

function assertKebabTaskId(id: string, context: string): void {
  if (!KEBAB_TASK_ID_PATTERN.test(id)) {
    throw new Error(
      `${context}: task id "${id}" must match kebab-case (${KEBAB_TASK_ID_PATTERN.source})`,
    );
  }
}

function assertDirectoryNameMatchesId(directoryName: string, id: string, context: string): void {
  if (directoryName !== id) {
    throw new Error(
      `${context}: directory name "${directoryName}" must match task.json id "${id}"`,
    );
  }
}

function parseTaskDefinition(raw: string, directoryName: string, taskJsonPath: string): TaskDefinition {
  const context = taskJsonPath;
  const record = parseJsonRecord(raw, context);
  assertNoUnknownKeys(record, context);

  const id = readNonEmptyString(record, "id", context);
  assertKebabTaskId(id, context);
  assertDirectoryNameMatchesId(directoryName, id, context);

  const instruction = readNonEmptyString(record, "instruction", context);
  if (!Object.hasOwn(record, "input")) {
    throw new Error(`${context}: "input" is required`);
  }
  const input = record["input"];
  const counterexamples = readUnknownArray(record, "counterexamples", context);
  const tags = readOptionalStringArray(record, "tags", context);

  const base: TaskDefinition = {
    id,
    instruction,
    input,
    counterexamples,
  };
  if (tags !== undefined) {
    return { ...base, tags };
  }
  return base;
}

function assertRequiredFile(taskDir: string, fileName: string): void {
  const filePath = join(taskDir, fileName);
  if (!existsSync(filePath)) {
    throw new Error(`Task ${taskDir}: missing required file ${fileName}`);
  }
}

type TaskCallable = (input: unknown, output?: unknown) => unknown;

function isTaskCallable(value: unknown): value is TaskCallable {
  return typeof value === "function";
}

function readCallableExport(
  moduleExports: Record<string, unknown>,
  exportName: string,
  context: string,
): TaskCallable {
  const value = moduleExports[exportName];
  if (!isTaskCallable(value)) {
    throw new Error(`${context}: must export function ${exportName}()`);
  }
  return value;
}

async function importTaskModule(taskDir: string, fileName: string): Promise<Record<string, unknown>> {
  const moduleUrl = pathToFileURL(join(taskDir, fileName)).href;
  const imported: unknown = await import(moduleUrl);
  if (!isRecord(imported)) {
    throw new Error(`Task ${taskDir}: ${fileName} did not export a module object`);
  }
  return imported;
}

export function discoverTaskDirectories(tasksRoot: string): string[] {
  if (!existsSync(tasksRoot)) {
    return [];
  }
  return readdirSync(tasksRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(tasksRoot, entry.name))
    .toSorted((a, b) => a.localeCompare(b));
}

export function loadTaskDefinition(taskDir: string): TaskDefinition {
  const directoryName = basename(taskDir);
  const taskJsonPath = join(taskDir, "task.json");
  if (!existsSync(taskJsonPath)) {
    throw new Error(`Task ${taskDir}: missing task.json`);
  }
  assertRequiredFile(taskDir, "oracle.ts");
  assertRequiredFile(taskDir, "grader.ts");
  const raw = readFileSync(taskJsonPath, "utf8");
  return parseTaskDefinition(raw, directoryName, taskJsonPath);
}

export async function loadTaskModules(taskDir: string): Promise<{
  readonly oracle: TaskOracleModule;
  readonly grader: TaskGraderModule;
}> {
  const oracleMod = await importTaskModule(taskDir, "oracle.ts");
  const graderMod = await importTaskModule(taskDir, "grader.ts");
  const solve = readCallableExport(oracleMod, "solve", `${taskDir}/oracle.ts`);
  const gradeFn = readCallableExport(graderMod, "grade", `${taskDir}/grader.ts`);

  const grade = (input: unknown, output: unknown): GradeResult => {
    const result: unknown = gradeFn(input, output);
    if (!isRecord(result)) {
      throw new Error(`${taskDir}/grader.ts: grade() must return an object`);
    }
    const pass = result["pass"];
    const score = result["score"];
    const reasons = result["reasons"];
    if (typeof pass !== "boolean") {
      throw new TypeError(`${taskDir}/grader.ts: grade().pass must be a boolean`);
    }
    if (typeof score !== "number" || Number.isNaN(score)) {
      throw new TypeError(`${taskDir}/grader.ts: grade().score must be a number`);
    }
    if (!Array.isArray(reasons) || !reasons.every((r) => typeof r === "string")) {
      throw new Error(`${taskDir}/grader.ts: grade().reasons must be string[]`);
    }
    return { pass, score, reasons };
  };

  return {
    oracle: { solve: (input: unknown) => solve(input) },
    grader: { grade },
  };
}

export function assertUniqueTaskIds(definitions: readonly TaskDefinition[]): void {
  const seenIds = new Set<string>();
  for (const definition of definitions) {
    if (seenIds.has(definition.id)) {
      throw new Error(`Duplicate eval task id "${definition.id}" under evals/tasks`);
    }
    seenIds.add(definition.id);
  }
}

export function loadAllTaskDefinitions(repoRoot: string): TaskDefinition[] {
  const tasksRoot = resolve(repoRoot, "evals/tasks");
  const directories = discoverTaskDirectories(tasksRoot);
  const definitions: TaskDefinition[] = [];

  for (const taskDir of directories) {
    definitions.push(loadTaskDefinition(taskDir));
  }

  assertUniqueTaskIds(definitions);
  return definitions;
}

export async function loadAllTasks(repoRoot: string): Promise<LoadedTask[]> {
  const tasksRoot = resolve(repoRoot, "evals/tasks");
  const directories = discoverTaskDirectories(tasksRoot);
  const loaded = await Promise.all(
    directories.map(async (taskDir) => {
      const definition = loadTaskDefinition(taskDir);
      const { oracle, grader } = await loadTaskModules(taskDir);
      return { definition, directory: taskDir, oracle, grader };
    }),
  );

  assertUniqueTaskIds(loaded.map((task) => task.definition));

  return loaded;
}