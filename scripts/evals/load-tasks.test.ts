import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertUniqueTaskIds,
  KEBAB_TASK_ID_PATTERN,
  loadTaskDefinition,
  type TaskDefinition,
} from "./load-tasks.js";

const SAMPLE_TASK_ID = "sample-task";

const validTaskJson = `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "Do the thing",
  "input": "hello",
  "counterexamples": ["wrong"]
}`;

function writeMinimalTask(taskRoot: string, id: string, taskJsonBody: string): string {
  const taskDir = join(taskRoot, id);
  mkdirSync(taskDir, { recursive: true });
  writeFileSync(join(taskDir, "task.json"), taskJsonBody, "utf8");
  writeFileSync(
    join(taskDir, "oracle.ts"),
    "export function solve(input) { return input; }\n",
    "utf8",
  );
  writeFileSync(
    join(taskDir, "grader.ts"),
    "export function grade(input, output) { return { pass: input === output, score: 1, reasons: [] }; }\n",
    "utf8",
  );
  return taskDir;
}

describe("load-tasks validation", () => {
  it("rejects unknown keys in task.json", () => {
    const temp = mkdtempSync(join(tmpdir(), "eval-tasks-unknown-key-"));
    try {
      writeMinimalTask(
        temp,
        SAMPLE_TASK_ID,
        `{
  "id": "${SAMPLE_TASK_ID}",
  "instruction": "Do the thing",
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
  "instruction": "Do the thing",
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
});