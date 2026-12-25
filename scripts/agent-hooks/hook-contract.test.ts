import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { parseHookArgv, parseHookInputJson, readHookInput } from "./hook-contract.js";

function hookStdinFrom(
  chunks: readonly (string | Buffer | number)[],
): Readable {
  const stream = Readable.from(chunks);
  Object.defineProperty(stream, "isTTY", { value: false, configurable: true });
  return stream;
}

function withMockStdin(stream: Readable, run: () => Promise<void>): Promise<void> {
  const original = process.stdin;
  Object.defineProperty(process, "stdin", { value: stream, configurable: true });
  return run().finally(() => {
    Object.defineProperty(process, "stdin", { value: original, configurable: true });
  });
}

describe("parseHookInputJson", () => {
  it("accepts an empty object from whitespace stdin", () => {
    expect(parseHookInputJson("  ")).toEqual({});
  });

  it("rejects malformed JSON", () => {
    expect(() => parseHookInputJson("{")).toThrow(/valid JSON/);
  });

  it("accepts paths and fastCheckStrike", () => {
    expect(
      parseHookInputJson(`{"paths":["src/a.ts","AGENTS.md"],"fastCheckStrike":1}`),
    ).toEqual({ paths: ["src/a.ts", "AGENTS.md"], fastCheckStrike: 1 });
  });

  it("rejects invalid paths", () => {
    expect(() => parseHookInputJson(`{"paths":"AGENTS.md"}`)).toThrow(/paths/);
  });

  it("rejects negative strike", () => {
    expect(() => parseHookInputJson(`{"fastCheckStrike":-1}`)).toThrow(/fastCheckStrike/);
  });
});

describe("parseHookArgv", () => {
  it("parses --paths and --fast-check-strike", () => {
    expect(parseHookArgv(["--paths", "a.ts,b.ts", "--fast-check-strike", "2"])).toEqual({
      paths: ["a.ts", "b.ts"],
      fastCheckStrike: 2,
    });
  });

  it("throws when flag values are missing", () => {
    expect(() => parseHookArgv(["--paths"])).toThrow(/Missing value/);
  });
});

describe("readHookInput", () => {
  it("reads JSON payloads from stdin when argv is empty", async () => {
    const stream = hookStdinFrom(['{"paths":["src/a.ts"]}\n']);
    await withMockStdin(stream, async () => {
      await expect(readHookInput([])).resolves.toEqual({ paths: ["src/a.ts"] });
    });
  });

  it("accepts string and buffer stdin chunks", async () => {
    const stream = hookStdinFrom([" ", Buffer.from('{"fastCheckStrike":0}')]);
    await withMockStdin(stream, async () => {
      await expect(readHookInput([])).resolves.toEqual({ fastCheckStrike: 0 });
    });
  });

  it("rejects unsupported stdin chunk types", async () => {
    const stream = hookStdinFrom([123]);
    await withMockStdin(stream, async () => {
      await expect(readHookInput([])).rejects.toThrow(/Unexpected stdin chunk type/);
    });
  });
});
