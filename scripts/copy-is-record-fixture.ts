import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const isRecordFileName = "is-record.ts";

/** Copies the script shim and canonical `src/shared/is-record.ts` for isolated fixture trees. */
export function copyIsRecordFixture(repoRoot: string, destinationRoot: string): void {
  const scriptsDir = join(destinationRoot, "scripts");
  const sharedDir = join(destinationRoot, "src", "shared");
  mkdirSync(scriptsDir, { recursive: true });
  mkdirSync(sharedDir, { recursive: true });
  cpSync(join(repoRoot, "scripts", isRecordFileName), join(scriptsDir, isRecordFileName));
  cpSync(join(repoRoot, "src", "shared", isRecordFileName), join(sharedDir, isRecordFileName));
}