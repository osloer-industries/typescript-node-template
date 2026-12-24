import type { KnipConfig } from "knip";

const config: KnipConfig = {
  "dependency-cruiser": true,
  workspaces: {
    ".": {
      entry: [
        "src/index.ts",
        "scripts/fixture-vitest.config.ts",
        "scripts/**/*.{mjs,ts}",
        "scripts/**/*.d.mts",
        "evals/**/*.ts",
      ],
      project: ["src/**/*.ts", "scripts/**/*.{ts,mjs,d.mts}", "evals/**/*.ts"],
    },
    "packages/eslint-sonarjs": {
      entry: ["**/*.test.mjs"],
      project: ["**/*.{mjs,ts}"],
    },
  },
};

export default config;
