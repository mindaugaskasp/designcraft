/* The two things on `window` the page uses when they happen to be there:
 * Mermaid, loaded from a CDN for the read-only diagrams, and the Claude
 * artifact host's hot-reload hooks. Both are optional at runtime. */

interface MermaidApi {
  initialize(config: Record<string, unknown>): void;
  parse(code: string): Promise<unknown>;
  render(id: string, code: string): Promise<{svg: string}>;
}

interface ClaudeHot {
  ready?(start: (seed: unknown) => void): void;
  data?: unknown;
  snapshot?(take: () => unknown): void;
}

interface Window {
  mermaid?: MermaidApi;
  claude?: {hot?: ClaudeHot};
}
