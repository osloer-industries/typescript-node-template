/** Serializable, redaction-safe detail values carried by an error. */
export type ErrorDetails = Readonly<Record<string, string | number | boolean | null>>;

export interface AppErrorOptions {
  readonly cause?: unknown;
  readonly details?: ErrorDetails;
}

/**
 * Base class for every *expected* failure returned in a `Result`.
 * Subclasses set a string-literal `kind` (the discriminant) and a stable `code`.
 */
export abstract class AppError<K extends string = string> extends Error {
  abstract readonly kind: K;
  abstract readonly code: string;
  readonly details: ErrorDetails;

  constructor(message: string, options: AppErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = new.target.name;
    this.details = Object.freeze({ ...options.details });
  }

  toJSON(): { name: string; kind: K; code: string; message: string; details: ErrorDetails } {
    return { name: this.name, kind: this.kind, code: this.code, message: this.message, details: this.details };
  }
}

/** Exhaustiveness guard for `switch (error.kind)`; reaching it is a defect, so it throws. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`);
}