import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export type McpStdioSmokeOptions = {
  serverPath: string;
  expectedTools: readonly string[];
  protocolVersion?: string;
  clientInfo?: { name: string; version: string };
  toolCall?: { name: string; arguments?: Record<string, unknown> };
  nodeExecutable?: string;
  cwd?: string;
  requestTimeoutMs?: number;
};

export function findMissingTools(expected: readonly string[], actual: readonly string[]): string[] {
  const names = new Set(actual);
  return expected.filter((name) => !names.has(name));
}

export function toolsListMatches(expected: readonly string[], actual: readonly string[]): boolean {
  if (actual.length !== expected.length) return false;
  const missing = findMissingTools(expected, actual);
  return missing.length === 0;
}

export function toolNamesFromListResult(result: unknown): string[] {
  if (typeof result !== "object" || result === null) return [];
  const tools = Reflect.get(result, "tools");
  if (!Array.isArray(tools)) return [];
  return tools.flatMap((tool) => {
    if (typeof tool !== "object" || tool === null) return [];
    const name = Reflect.get(tool, "name");
    return typeof name === "string" ? [name] : [];
  });
}

export function isToolCallError(result: unknown): boolean {
  if (typeof result !== "object" || result === null) return false;
  return Reflect.get(result, "isError") === true;
}

export function jsonRpcErrorMessage(errorField: unknown): string {
  if (typeof errorField !== "object" || errorField === null) {
    return "unknown error";
  }
  const message = Reflect.get(errorField, "message");
  return typeof message === "string" ? message : "unknown error";
}

type PendingRequest = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
};

function handleStdoutLine(
  line: string,
  pending: Map<number, PendingRequest>,
  fail: (message: string) => never,
): void {
  if (!line) return;
  let message: unknown;
  try {
    message = JSON.parse(line);
  } catch {
    fail("The server returned an invalid MCP message.");
    return;
  }
  if (typeof message !== "object" || message === null) return;
  const id = Reflect.get(message, "id");
  if (typeof id !== "number") return;
  const waiting = pending.get(id);
  if (!waiting) return;
  clearTimeout(waiting.timeout);
  pending.delete(id);
  const error = Reflect.get(message, "error");
  if (error) {
    waiting.reject(new Error(`MCP request failed: ${jsonRpcErrorMessage(error)}`));
  } else {
    waiting.resolve(Reflect.get(message, "result"));
  }
}

function createStdioClient(server: ChildProcessWithoutNullStreams, requestTimeoutMs: number) {
  let nextId = 1;
  let buffer = "";
  const pending = new Map<number, PendingRequest>();
  let stderr = "";

  function notify(method: string): void {
    server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method })}\n`);
  }

  function request(method: string, params?: Record<string, unknown>): Promise<unknown> {
    const id = nextId++;
    const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params });
    server.stdin.write(`${payload}\n`);
    return new Promise((resolveRequest, rejectRequest) => {
      const timeout = setTimeout(() => {
        pending.delete(id);
        rejectRequest(new Error(`Timed out waiting for ${method}.`));
      }, requestTimeoutMs);
      pending.set(id, { resolve: resolveRequest, reject: rejectRequest, timeout });
    });
  }

  function abort(message: string): void {
    for (const waiting of pending.values()) {
      clearTimeout(waiting.timeout);
      waiting.reject(new Error(message));
    }
    pending.clear();
    server.kill();
  }

  function fail(message: string): never {
    abort(message);
    throw new Error(message);
  }

  function finish(exitCode: number): number {
    server.kill();
    return exitCode;
  }

  server.stdout.setEncoding("utf8");
  server.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    let newline: number;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      handleStdoutLine(buffer.slice(0, newline).trim(), pending, fail);
      buffer = buffer.slice(newline + 1);
    }
  });

  server.stderr.setEncoding("utf8");
  server.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });
  server.on("error", (error: Error) => fail(`Could not start the MCP server: ${error.message}`));
  server.on("exit", (code: number | null) => {
    if (code !== null && pending.size > 0) {
      fail(`The MCP server exited unexpectedly.${stderr ? " Check its local configuration." : ""}`);
    }
  });

  return { request, notify, abort, fail, finish };
}

async function runSmokeSteps(
  client: ReturnType<typeof createStdioClient>,
  options: McpStdioSmokeOptions,
): Promise<void> {
  const {
    expectedTools,
    protocolVersion = "2025-03-26",
    clientInfo = { name: "mcp-stdio-smoke", version: "1.0.0" },
    toolCall,
  } = options;

  await client.request("initialize", {
    protocolVersion,
    capabilities: {},
    clientInfo,
  });
  client.notify("notifications/initialized");

  const toolNames = toolNamesFromListResult(await client.request("tools/list", {}));
  if (!toolsListMatches(expectedTools, toolNames)) {
    const missing = findMissingTools(expectedTools, toolNames);
    throw new Error(
      missing.length > 0
        ? `Missing MCP tools: ${missing.join(", ")}.`
        : "The MCP tool list does not match the expected interface.",
    );
  }

  if (toolCall) {
    const callResult = await client.request("tools/call", {
      name: toolCall.name,
      arguments: toolCall.arguments ?? {},
    });
    if (isToolCallError(callResult)) {
      throw new Error(`Credential-free tool call ${toolCall.name} returned an error.`);
    }
  }
}

export async function runMcpStdioSmoke(options: McpStdioSmokeOptions): Promise<number> {
  const {
    serverPath,
    nodeExecutable = process.execPath,
    cwd,
    requestTimeoutMs = 10_000,
  } = options;

  if (!existsSync(serverPath)) {
    throw new Error(`Missing MCP server entrypoint: ${serverPath}. Run npm run build first.`);
  }

  const server = spawn(nodeExecutable, [serverPath], {
    cwd,
    stdio: ["pipe", "pipe", "pipe"],
  });

  const client = createStdioClient(server, requestTimeoutMs);

  try {
    await runSmokeSteps(client, options);
    return client.finish(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    client.abort(message);
    return 1;
  }
}

export function isScriptEntry(metaUrl: string, argvEntry: string | undefined): boolean {
  return metaUrl === new URL(argvEntry ?? "", "file:").href;
}

/** Default MCP tools exercised by generated `scripts/test-mcp.ts`. */
const defaultProjectMcpSmoke = {
  expectedTools: ["greet"],
  toolCall: { name: "greet", arguments: { name: "smoke" } },
} as const;

export type ProjectMcpSmokeEntryDeps = {
  runSmoke?: typeof runMcpStdioSmoke;
};

/**
 * Run the stdio smoke test for a generated MCP project (`dist/index.js` under `scriptDir/..`).
 */
export async function runProjectMcpSmokeEntry(
  scriptDir: string,
  deps: ProjectMcpSmokeEntryDeps = {},
): Promise<number> {
  const runSmoke = deps.runSmoke ?? runMcpStdioSmoke;
  const root = resolve(scriptDir, "..");
  try {
    const exitCode = await runSmoke({
      serverPath: resolve(root, "dist/index.js"),
      expectedTools: defaultProjectMcpSmoke.expectedTools,
      toolCall: defaultProjectMcpSmoke.toolCall,
    });
    if (exitCode !== 0) {
      process.exitCode = exitCode;
      return exitCode;
    }
    console.log("MCP stdio smoke test passed.");
    return 0;
  } catch {
    process.exitCode = 1;
    return 1;
  }
}

/** Entry used by generated `scripts/test-mcp.ts` (no branching in that file). */
export async function runGeneratedTestMcpCli(
  metaUrl: string,
  argvEntry: string | undefined,
  scriptDir: string,
  deps: ProjectMcpSmokeEntryDeps = {},
): Promise<void> {
  if (!isScriptEntry(metaUrl, argvEntry)) return;
  await runProjectMcpSmokeEntry(scriptDir, deps);
}