// Tooling rationale: ADR 0009 (docs/adr/0009-tooling-and-quality-gate-stack.md)
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["scripts/vitest-global-setup.mjs"],
    isolate: true,
    fileParallelism: false,
    include: [
      "src/**/*.test.ts",
      "scripts/**/*.test.ts",
      "scripts/**/*.test.mjs",
      "scripts/**/*.e2e.test.ts",
      "evals/**/*.test.ts",
      "evals/**/*.eval.test.ts",
      "packages/eslint-sonarjs/**/*.test.mjs",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      include: [
        "src/**/*.ts",
        "scripts/**/*.mjs",
        "scripts/**/*.ts",
        "evals/**/*.ts",
        "packages/eslint-sonarjs/eslint.config.mjs",
        "packages/eslint-sonarjs/run.mjs",
        "packages/eslint-sonarjs/list-enabled-rules.mjs",
        "packages/eslint-sonarjs/sonarjs-rules.mjs",
      ],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.spec.ts",
        "scripts/**/*.test.ts",
        "scripts/**/*.test.mjs",
        "evals/**/*.test.ts",
        "evals/**/*.eval.test.ts",
        "scripts/vitest-global-setup.mjs",
        "packages/**/*.test.mjs",
      ],
      thresholds: { branches: 80, functions: 80, lines: 80, statements: 80 },
    },
  },
});
