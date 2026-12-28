declare module "@osloer-industries/markdown-link-check" {
  export function checkHttpLink(url: string, options: Record<string, unknown>): Promise<void>;
  export function isHttpLink(url: string): boolean;
  export function isSkippableLink(url: string): boolean;
  export function resolveRepositoryLink(
    markdownFilePath: string,
    target: string,
  ): { ok: boolean; resolved: string };
}