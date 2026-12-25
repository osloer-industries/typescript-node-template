import { describe, expect, it } from "vitest";
import { execErrorAppendStreams, execErrorText } from "./exec-error-text.ts";

describe("execErrorText helpers", () => {
  it("returns non-Error values as strings", () => {
    expect(execErrorText("plain-failure")).toBe("plain-failure");
  });

  it("leaves the message unchanged when streams are absent", () => {
    expect(execErrorAppendStreams(new Error("boom"), "boom")).toBe("boom");
    expect(execErrorAppendStreams("not-a-record", "base")).toBe("base");
    expect(execErrorAppendStreams({ stdout: 0, stderr: false }, "base")).toBe("base");
  });

  it("appends stderr when stdout is missing or empty", () => {
    expect(execErrorAppendStreams({ stderr: "err" }, "base")).toBe("base\nerr");
    expect(execErrorAppendStreams({ stdout: "", stderr: "err" }, "base")).toBe("base\nerr");
  });

  it("appends stdout and stderr from Error-like records", () => {
    const error = Object.assign(new Error("boom"), { stdout: "out\n", stderr: "err\n" });
    expect(execErrorText(error)).toBe("boom\nout\n\nerr\n");
  });
});