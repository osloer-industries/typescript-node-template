import { describe, expect, it } from "vitest";
import {
  assertUniformOrgReusablePin,
  collectPinsFromYamlFiles,
  summarizeRepositoryPins,
} from "./org-reusable-pins.js";

describe("org-reusable-pins", () => {
  it("rejects mixed org reusable SHAs", () => {
    const pins = collectPinsFromYamlFiles([
      {
        relativePath: ".github/workflows/ci.yml",
        content:
          "uses: osloer-industries/.github/.github/workflows/ci-passed.yml@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v0.1.11",
      },
      {
        relativePath: ".github/workflows/release.yml",
        content:
          "uses: osloer-industries/.github/.github/workflows/release-please.yml@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb # v0.1.10",
      },
    ]);
    expect(() => assertUniformOrgReusablePin(pins)).toThrow(/SHA mismatch/u);
  });

  it("summarizes uniform pins and mixed files", () => {
    const uniform = summarizeRepositoryPins(
      "demo",
      collectPinsFromYamlFiles([
        {
          relativePath: ".github/workflows/ci.yml",
          content:
            "uses: osloer-industries/.github/.github/workflows/ci-passed.yml@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v0.1.11",
        },
      ]),
    );
    expect(uniform.displayPin).toContain("aaaaaaaa");
    expect(uniform.displayPin).toContain("v0.1.11");

    const mixed = summarizeRepositoryPins(
      "demo",
      collectPinsFromYamlFiles([
        {
          relativePath: ".github/workflows/ci.yml",
          content:
            "uses: osloer-industries/.github/.github/workflows/ci-passed.yml@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v0.1.11",
        },
        {
          relativePath: ".github/workflows/release.yml",
          content:
            "uses: osloer-industries/.github/.github/workflows/release-please.yml@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb # v0.1.10",
        },
      ]),
    );
    expect(mixed.displayPin).toContain("release.yml");
  });
});