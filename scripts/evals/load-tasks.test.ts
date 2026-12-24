import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  assertUniqueTaskIds,
  discoverTaskDirectories,
  KEBAB_TASK_ID_PATTERN,
  loadAllTaskDefinitions,
  loadAllTasks,
  loadTaskDefinition,
  loadTaskModules,
  type TaskDefinition,
} from "./load-tasks.js";

const repoRoot = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const INSTRUCTION_TEXT = "Do the thing";

const SAMPLE_TASK_ID = "sample-task";
const DEFAULT_ORACLE_SOURCE = "export function solve(input) { return input; }\n";
const DEFAULT_GRADER_SOURCE =
  "export function grade(input, output) { return { pass: input === output, score: 1, reasons: [] }; }\n";

const validTaskJson = `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": ["wrong"]
}`;

function writeMinimalTask(taskRoot: string, id: string, taskJsonBody: string): string {
  const taskDir = join(taskRoot, id);
  mkdirSync(taskDir, { recursive: true });
  writeFileSync(join(taskDir, "task.json"), taskJsonBody, "utf8");
  writeFileSync(join(taskDir, "oracle.ts"), DEFAULT_ORACLE_SOURCE, "utf8");
  writeFileSync(join(taskDir, "grader.ts"), DEFAULT_GRADER_SOURCE, "utf8");
  return taskDir;
}

function writeTaskFiles(
  taskDir: string,
  options: {
    readonly taskJson: string;
    readonly oracleSource?: string;
    readonly graderSource?: string;
  },
): void {
  mkdirSync(taskDir, { recursive: true });
  writeFileSync(join(taskDir, "task.json"), options.taskJson, "utf8");
  writeFileSync(
    join(taskDir, "oracle.ts"),
    options.oracleSource ?? DEFAULT_ORACLE_SOURCE,
    "utf8",
  );
  writeFileSync(
    join(taskDir, "grader.ts"),
    options.graderSource ?? DEFAULT_GRADER_SOURCE,
    "utf8",
  );
}

async function withTempTask(
  sources: {
    readonly taskJson: string;
    readonly oracleSource?: string;
    readonly graderSource?: string;
  },
  run: (taskDir: string) => Promise<void>,
): Promise<void> {
  const temp = mkdtempSync(join(tmpdir(), "eval-tasks-modules-"));
  try {
    const taskDir = join(temp, SAMPLE_TASK_ID);
    writeTaskFiles(taskDir, sources);
    await run(taskDir);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

describe("load-tasks discovery", () => {
  it("loads repository tasks from disk", () => {
    const definitions = loadAllTaskDefinitions(repoRoot);
    expect(definitions.some((task) => task.id === "slugify-basic")).toBe(true);
  });

  it("loads repository task modules", async () => {
    const tasks = await loadAllTasks(repoRoot);
    expect(tasks.length).toBeGreaterThan(0);
  });

  it("returns an empty list when the tasks root is missing", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-empty-root-"));
    try {
      expect(discoverTaskDirectories(join(temp, "evals/tasks"))).toEqual([]);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
});

describe("load-tasks validation", () => {
  it("rejects unknown keys in task.json", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-unknown-key-"));
    try {
      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": [],
  "extra": true
}`,
      );
      expect(() => loadTaskDefinition(join(temp, SAMPLE_TASK_ID))).toThrow(/unknown key "extra"/u);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it("rejects non-kebab task ids", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-bad-id-"));
    try {
      writeMinimalTask(
        temp,
        "Bad_Id",
        `{
  "id": "Bad_Id",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": []
}`,
      );
      expect(() => loadTaskDefinition(join(temp, "Bad_Id"))).toThrow(/kebab-case/u);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it("rejects duplicate task ids across directories", () => {
    const first: TaskDefinition = {
      id: "dup-task",
      instruction: "a",
      input: 1,
      counterexamples: [],
    };
    const second: TaskDefinition = { ...first };
    expect(() => assertUniqueTaskIds([first, second])).toThrow(/Duplicate eval task id "dup-task"/u);
  });

  it("rejects missing oracle.ts and grader.ts", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-missing-"));
    try {
      const taskDir = join(temp, SAMPLE_TASK_ID);
      mkdirSync(taskDir, { recursive: true });
      writeFileSync(join(taskDir, "task.json"), validTaskJson, "utf8");
      expect(() => loadTaskDefinition(taskDir)).toThrow(/missing required file oracle\.ts/u);

      writeFileSync(join(taskDir, "oracle.ts"), "export function solve() {}\n", "utf8");
      expect(() => loadTaskDefinition(taskDir)).toThrow(/missing required file grader\.ts/u);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it("documents kebab-case pattern with lowercase starting letter", () => {
    expect(KEBAB_TASK_ID_PATTERN.test("slugify-basic")).toBe(true);
    expect(KEBAB_TASK_ID_PATTERN.test("1bad")).toBe(false);
  });

  it("rejects missing task.json and schema errors", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-schema-"));
    try {
      const taskDir = join(temp, SAMPLE_TASK_ID);
      mkdirSync(taskDir, { recursive: true });
      expect(() => loadTaskDefinition(taskDir)).toThrow(/missing task\.json/u);

      writeTaskFiles(taskDir, { taskJson: "{not-json" });
      expect(() => loadTaskDefinition(taskDir)).toThrow(/invalid JSON/u);

      writeTaskFiles(taskDir, { taskJson: "[]" });
      expect(() => loadTaskDefinition(taskDir)).toThrow(/must be a JSON object/u);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });

  it("rejects directory and field mismatches in task.json", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-field-"));
    try {
      writeMinimalTask(
        temp,
        "dir-mismatch",
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": []
}`,
      );
      expect(() => loadTaskDefinition(join(temp, "dir-mismatch"))).toThrow(/directory name/u);

      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "",
  "input": "hello",
  "counterexamples": []
}`,
      );
      expect(() => loadTaskDefinition(join(temp, SAMPLE_TASK_ID))).toThrow(/instruction/u);

      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "counterexamples": []
}`,
      );
      expect(() => loadTaskDefinition(join(temp, SAMPLE_TASK_ID))).toThrow(/"input" is required/u);

      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": "nope",
  "tags": ["ok"]
}`,
      );
      expect(() => loadTaskDefinition(join(temp, SAMPLE_TASK_ID))).toThrow(/counterexamples/u);

      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "${INSTRUCTION_TEXT}",
  "input": "hello",
  "counterexamples": [],
  "tags": ["", "ok"]
}`,
      );
      expect(() => loadTaskDefinition(join(temp, SAMPLE_TASK_ID))).toThrow(/tags/u);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
});

describe("load-tasks modules", () => {
  it("validates oracle exports", async () => {
    await withTempTask(
      { taskJson: validTaskJson, oracleSource: "export const solve = 1;\n" },
      async (taskDir) => {
        await expect(loadTaskModules(taskDir)).rejects.toThrow(/must export function solve/u);
      },
    );
  });

  it("validates grader return shape", async () => {
    await withTempTask(
      {
        taskJson: validTaskJson,
        oracleSource: DEFAULT_ORACLE_SOURCE,
        graderSource: "export function grade() { return null; }\n",
      },
      async (taskDir) => {
        const { grader } = await loadTaskModules(taskDir);
        expect(() => grader.grade("a", "b")).toThrow(/must return an object/u);
      },
    );

    await withTempTask(
      {
        taskJson: validTaskJson,
        oracleSource: DEFAULT_ORACLE_SOURCE,
        graderSource: "export function grade() { return { pass: 'no', score: 1, reasons: [] }; }\n",
      },
      async (taskDir) => {
        const { grader } = await loadTaskModules(taskDir);
        expect(() => grader.grade("a", "b")).toThrow(/grade\(\)\.pass must be a boolean/u);
      },
    );

    await withTempTask(
      {
        taskJson: validTaskJson,
        oracleSource: DEFAULT_ORACLE_SOURCE,
        graderSource: "export function grade() { return { pass: true, score: '1', reasons: [] }; }\n",
      },
      async (taskDir) => {
        const { grader } = await loadTaskModules(taskDir);
        expect(() => grader.grade("a", "b")).toThrow(/grade\(\)\.score must be a number/u);
      },
    );

    await withTempTask(
      {
        taskJson: validTaskJson,
        oracleSource: DEFAULT_ORACLE_SOURCE,
        graderSource: "export function grade() { return { pass: true, score: 1, reasons: [1] }; }\n",
      },
      async (taskDir) => {
        const { grader } = await loadTaskModules(taskDir);
        expect(() => grader.grade("a", "b")).toThrow(/grade\(\)\.reasons must be string/u);
      },
    );

    await withTempTask(
      {
        taskJson: validTaskJson,
        oracleSource: DEFAULT_ORACLE_SOURCE,
        graderSource: "export function grade() { return { pass: true, score: Number.NaN, reasons: [] }; }\n",
      },
      async (taskDir) => {
        const { grader } = await loadTaskModules(taskDir);
        expect(() => grader.grade("a", "b")).toThrow(/grade\(\)\.score must be a number/u);
      },
    );
  });
});