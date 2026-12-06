import type {Wiring} from "./types.ts";
import {SHAPE, TYPES} from "./blocks.ts";
import {expandEdges} from "./graph.ts";

/* Mermaid gives the brackets meaning, so anything that could be read as syntax
 * comes out of a name before it goes in. */
function clean(s: string | undefined): string {
  return String(s || "").replace(/[|[\]{}()"<>]/g, " ").replace(/\s+/g, " ").trim();
}

/** The canvas as Mermaid source, for copying out into a document or a PR. */
export function toMermaid(gr: Wiring): string {
  const out = ["flowchart LR"];
  (gr.blocks || []).forEach(function (b) {
    const sh = SHAPE[b.type] || ["[", "]"];
    out.push("  " + b.id + sh[0] + (clean(b.name) || TYPES[b.type].name) + sh[1]);
  });
  const ids: Record<string, 1> = {};
  (gr.blocks || []).forEach(function (b) { ids[b.id] = 1; });
  expandEdges(gr.edges).filter((e) => ids[e.from] && ids[e.to]).forEach(function (e) {
    out.push("  " + e.from + (e.label ? " -->|" + clean(e.label) + "| " : " --> ") + e.to);
  });
  return out.join("\n");
}
