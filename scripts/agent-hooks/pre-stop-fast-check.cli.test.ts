import { afterEach, describe, expect, it } from "vitest";
import { HOOK_EXIT_OK, HOOK_EXIT_WARN } from "./hook-contract.js";
import {
  captureStderrWrite,
  captureStdoutWrite,
  forceHookCliTty,
  hookCliTtyDescriptor,
  restoreHookCliTty,
} from "./hook-cli-test-helpers.js";
import { runPreStopFastCheckCli } from "./pre-stop-fast-check.js";

describe("runPreStopFastCheckCli", () => {
  const ttyDescriptor = hookCliTtyDescriptor();

  afterEach(() => {
    restoreHookCliTty(ttyDescriptor);
  });

  it("prints success when the runner passes", async () => {
    forceHookCliTty();
    const stdout = captureStdoutWrite();
    const code = await runPreStopFastCheckCli(
      ["--fast-check-strike", "0"],
      () => {
        /* ok */
      },
      "/tmp",
    );
    stdout.restore();
    expect(code).toBe(HOOK_EXIT_OK);
    expect(stdout.output()).toMatch(/check:fast passed/);
  });

  it("prints warn output when the runner fails", async () => {
    forceHookCliTty();
    const stderr = captureStderrWrite();
    const error = Object.assign(new Error("failed"), { stdout: "out", stderr: "err" });
    const code = await runPreStopFastCheckCli(
      ["--fast-check-strike", "0"],
      () => {
        throw error;
      },
      "/tmp",
    );
    stderr.restore();
    expect(code).toBe(HOOK_EXIT_WARN);
    expect(stderr.output()).toMatch(/out/);
    expect(stderr.output()).toMatch(/err/);
  });
});
