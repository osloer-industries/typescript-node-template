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

describe("assertNever", () => {
  it("throws when called with an unexpected runtime value", () => {
    const holder: { kind: DemoKind } = { kind: "a" };
    Reflect.set(holder, "kind", "orphan");
    expect(() => {
      switch (holder.kind) {
        case "a":
        case "b":
          return holder.kind;
        default:
          return assertNever(holder.kind);
      }
    }).toThrow(/Unhandled variant: "orphan"/);
  });
});