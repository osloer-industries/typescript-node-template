import { describe, expect, it } from "vitest";
import { AppError } from "./errors.js";
import { err, fromPromise, ok } from "./result.js";

class AdapterFailure extends AppError<"AdapterFailure"> {
  readonly kind = "AdapterFailure";
  readonly code = "TEST_ADAPTER_FAILURE";
}

describe("Result helpers", () => {
  it("wraps success and failure", () => {
    expect(ok(1)).toEqual({ ok: true, value: 1 });
    const failure = new AdapterFailure("nope");
    expect(err(failure)).toEqual({ ok: false, error: failure });
  });

  it("maps promise rejections through toError", async () => {
    const success = await fromPromise(Promise.resolve("ok"), () => new AdapterFailure("unused"));
    expect(success).toEqual({ ok: true, value: "ok" });

    const failure = await fromPromise(Promise.reject(new Error("cause")), (cause) => {
      expect(cause).toBeInstanceOf(Error);
      return new AdapterFailure("adapter blew up", { cause });
    });
    expect(failure).toMatchObject({
      ok: false,
      error: { message: "adapter blew up" },
    });
  });
});