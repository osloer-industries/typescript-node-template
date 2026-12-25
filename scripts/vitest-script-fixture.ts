import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root for Vitest scripts that spawn child processes against fixture dirs. */
export const scriptTestRepoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));

export { copyIsRecordFixture } from "./copy-is-record-fixture.ts";
export { execErrorAppendStreams } from "./exec-error-text.ts";