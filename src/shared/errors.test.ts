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
});

describe("assertNever", () => {
  it("is exported for exhaustive default branches", () => {
    expect(assertNever).toBeTypeOf("function");
  });
});