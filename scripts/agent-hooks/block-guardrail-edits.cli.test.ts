import { afterEach, describe, expect, it } from "vitest";
import { HOOK_EXIT_BLOCK, HOOK_EXIT_OK } from "./hook-contract.js";
import {
  captureStderrWrite,
  captureStdoutWrite,
  forceHookCliTty,
  hookCliTtyDescriptor,
  restoreHookCliTty,
} from "./hook-cli-test-helpers.js";
import { runBlockGuardrailEditsCli } from "./block-guardrail-edits.js";

describe("runBlockGuardrailEditsCli", () => {
  const ttyDescriptor = hookCliTtyDescriptor();

  afterEach(() => {
    restoreHookCliTty(ttyDescriptor);
  });

  it("returns ok when no paths are supplied", async () => {
    forceHookCliTty();
    const code = await runBlockGuardrailEditsCli([]);
    expect(code).toBe(HOOK_EXIT_OK);
  });

  it("writes ok output for safe paths", async () => {
    forceHookCliTty();
    const stdout = captureStdoutWrite();
    const code = await runBlockGuardrailEditsCli(["--paths", "src/index.ts"]);
    stdout.restore();
    expect(code).toBe(HOOK_EXIT_OK);
    expect(stdout.output()).toMatch(/No guardrail path edits/);
  });

  it("writes block output for guardrail paths", async () => {
    forceHookCliTty();
    const stderr = captureStderrWrite();
    const code = await runBlockGuardrailEditsCli(["--paths", "AGENTS.md"]);
    stderr.restore();
    expect(code).toBe(HOOK_EXIT_BLOCK);
    expect(stderr.output()).toMatch(/Blocked agent edit/);
  });
});
