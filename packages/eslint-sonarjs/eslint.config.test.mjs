import { describe, expect, it } from "vitest";

import sonarjsConfig from "./eslint.config.mjs";
import { buildSonarjsFlatRules } from "./sonarjs-rules.mjs";

describe("eslint.config.mjs", () => {
  it("applies buildSonarjsFlatRules to TS and JS blocks", () => {
    const expectedRules = buildSonarjsFlatRules();
    const tsBlock = sonarjsConfig.find((block) => block.name === "sonarjs/shift-left-ts");
    const jsBlock = sonarjsConfig.find((block) => block.name === "sonarjs/shift-left-js");
    expect(tsBlock?.rules).toEqual(expectedRules);
    expect(jsBlock?.rules).toEqual(expectedRules);
    expect(tsBlock?.rules?.["no-await-in-loop"]).toBe("error");
  });
});