import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  assertUniformOrgReusablePin,
  collectPinsFromYamlFiles,
  summarizeRepositoryPins,
} from "./org-reusable-pins.js";

const FIXTURE_DIR = new URL("./fixtures/fleet-adoption/", import.meta.url);
const CI_WORKFLOW_PATH = ".github/workflows/ci.yml";
const RELEASE_WORKFLOW_PATH = ".github/workflows/release.yml";

describe("org-reusable-pins", () => {
  it("rejects mixed org reusable SHAs", () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const mixedRelease = readFileSync(new URL("homeexchange-release.yml", FIXTURE_DIR), "utf8");
    const pins = collectPinsFromYamlFiles([
      { relativePath: CI_WORKFLOW_PATH, content: templateCi },
      { relativePath: RELEASE_WORKFLOW_PATH, content: mixedRelease },
    ]);
    expect(() => assertUniformOrgReusablePin(pins)).toThrow(/SHA mismatch/u);
  });

  it("summarizes uniform pins and mixed files", () => {
    const templateCi = readFileSync(new URL("template-ci.yml", FIXTURE_DIR), "utf8");
    const mixedRelease = readFileSync(new URL("homeexchange-release.yml", FIXTURE_DIR), "utf8");

    const uniform = summarizeRepositoryPins(
      "demo",
      collectPinsFromYamlFiles([{ relativePath: CI_WORKFLOW_PATH, content: templateCi }]),
    );
    expect(uniform.displayPin).toContain("aaaaaaaa");
    expect(uniform.displayPin).toContain("v0.1.11");

    const mixed = summarizeRepositoryPins(
      "demo",
      collectPinsFromYamlFiles([
        { relativePath: CI_WORKFLOW_PATH, content: templateCi },
        { relativePath: RELEASE_WORKFLOW_PATH, content: mixedRelease },
      ]),
    );
    expect(mixed.displayPin).toContain("release.yml");
  });
});