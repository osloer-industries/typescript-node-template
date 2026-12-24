import { type MockInstance, vi } from "vitest";

export function hookCliTtyDescriptor(): PropertyDescriptor | undefined {
  return Object.getOwnPropertyDescriptor(process.stdin, "isTTY");
}

export function restoreHookCliTty(descriptor: PropertyDescriptor | undefined): void {
  if (descriptor) {
    Object.defineProperty(process.stdin, "isTTY", descriptor);
  }
}

export function forceHookCliTty(): void {
  Object.defineProperty(process.stdin, "isTTY", { configurable: true, value: true });
}

type StreamCapture = {
  output: () => string;
  restore: () => void;
};

function captureStreamWrite(stream: NodeJS.WriteStream): StreamCapture {
  let captured = "";
  const spy: MockInstance = vi.spyOn(stream, "write").mockImplementation((chunk) => {
    captured += String(chunk);
    return true;
  });
  return {
    output: () => captured,
    restore: () => {
      spy.mockRestore();
    },
  };
}

export function captureStdoutWrite(): StreamCapture {
  return captureStreamWrite(process.stdout);
}

export function captureStderrWrite(): StreamCapture {
  return captureStreamWrite(process.stderr);
}