import { describe, expect, it } from "vitest";
import { AppError, assertNever } from "./errors.js";

class SampleExpectedError extends AppError<"SampleExpected"> {
  readonly kind = "SampleExpected";
  readonly code = "TEST_SAMPLE_EXPECTED";
}

describe("AppError", () => {
  it("sets name from the subclass and freezes details", () => {
    const error = new SampleExpectedError("boom", { details: { count: 1 } });
    expect(error.name).toBe("SampleExpectedError");
    expect(error.details).toEqual({ count: 1 });
    expect(Object.isFrozen(error.details)).toBe(true);
  });

  it("serializes redaction-safe fields", () => {
    const error = new SampleExpectedError("boom", { details: { ok: true } });
    expect(error.toJSON()).toEqual({
      name: "SampleExpectedError",
      kind: "SampleExpected",
      code: "TEST_SAMPLE_EXPECTED",
      message: "boom",
      details: { ok: true },
    });
  });

  it("defaults details to an empty frozen record", () => {
    const error = new SampleExpectedError("boom");
    expect(error.details).toEqual({});
    expect(Object.isFrozen(error.details)).toBe(true);
  });

  it("chains adapter causes and omits cause when unset", () => {
    const inner = new Error("inner");
    const withCause = new SampleExpectedError("wrapped", { cause: inner });
    expect(withCause.cause).toBe(inner);

    const withoutCause = new SampleExpectedError("plain");
    expect(withoutCause.cause).toBeUndefined();
  });
});

type DemoKind = "a" | "b";
type Demo = { kind: DemoKind };

function demoLabel(value: Demo): string {
  switch (value.kind) {
    case "a":
      return "a";
    case "b":
      return "b";
    default:
      return assertNever(value.kind);
  }
}

describe("assertNever", () => {
  it("throws when a corrupt runtime kind reaches the default branch", () => {
    const value: Demo = { kind: "a" };
    Reflect.set(value, "kind", "orphan");
    expect(() => demoLabel(value)).toThrow(/Unhandled variant: "orphan"/);
  });
});