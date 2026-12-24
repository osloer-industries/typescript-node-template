// Mutation tests only exercise `src/`; Stryker must not run harness or integration suites.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["scripts/vitest-global-setup.mjs"],
    isolate: true,
    fileParallelism: false,
    include: ["src/**/*.test.ts"],
  },
});