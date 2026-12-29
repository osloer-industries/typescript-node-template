import type { AppError } from "./errors.js";

export type Result<T, E extends AppError = AppError> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E extends AppError>(error: E): Result<never, E> => ({ ok: false, error });

/** Wrap a promise from an adapter; `toError` maps the unknown rejection into a typed error. */
export async function fromPromise<T, E extends AppError>(
  promise: Promise<T>,
  toError: (cause: unknown) => E,
): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause: unknown) {
    return err(toError(cause));
  }
}