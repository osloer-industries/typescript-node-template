import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadAllTasks } from "../scripts/evals/load-tasks.js";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));

describe("eval oracle lane", () => {
  it("passes oracle output and rejects counterexamples for every task", async () => {
    const tasks = await loadAllTasks(repoRoot);
    expect(tasks.length).toBeGreaterThan(0);

    for (const task of tasks) {
      const { definition, grader, oracle } = task;
      const oracleOutput = oracle.solve(definition.input);
      const passResult = grader.grade(definition.input, oracleOutput);
      expect(passResult.pass, `${definition.id} oracle must pass`).toBe(true);

      for (const [index, counterexample] of definition.counterexamples.entries()) {
        const failResult = grader.grade(definition.input, counterexample);
        expect(
          failResult.pass,
          `${definition.id} counterexample[${String(index)}] must fail`,
        ).toBe(false);
      }
    }
  });
});