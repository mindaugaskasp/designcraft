import type {Graph, State} from "../model/types.ts";
import {TYPES} from "../model/blocks.ts";

/* Everything a player has done lives under one key in this browser, and
 * nowhere else. The version is in the name: an incompatible shape later gets a
 * new key rather than a migration. */
const KEY = "designcraft.v2";

function empty(): State {
  return {xp: 0, results: {}, drafts: {}, notes: {}, seen: {}, deep: {}, picks: {},
          flags: {sized: false}};
}

export const state: State = empty();

/** Reads the saved progress, or the snapshot a host handed back on reload. */
export function load(seed?: Partial<State>): void {
  let data: Partial<State> | null = (seed && seed.xp !== undefined) ? seed : null;
  if (!data) {
    try { data = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<State> | null; }
    catch { data = null; }
  }
  if (!data || typeof data !== "object") return;
  state.xp = +(data.xp as number) || 0;
  state.results = data.results || {};
  state.drafts = data.drafts || {};
  state.seen = data.seen || {};
  state.deep = data.deep || {};
  state.picks = data.picks || {};
  state.flags = data.flags || {sized: false};
  state.notes = data.notes || {};
  state.flow = data.flow;
  pruneSaved();
}

/* A block type can be dropped between versions. A saved diagram that still has
 * one would be unpaintable and ungradeable, so it loses that block and every
 * arrow touching it. The rest of the drawing is kept. */
function prune(gr: Graph | undefined): void {
  if (!gr || !gr.blocks) return;
  const gone: Record<string, 1> = {};
  gr.blocks = gr.blocks.filter(function (b) {
    if (TYPES[b.type]) return true;
    gone[b.id] = 1;
    return false;
  });
  if (!Object.keys(gone).length) return;
  gr.edges = (gr.edges || []).filter((e) => !gone[e.from] && !gone[e.to]);
}

function pruneSaved(): void {
  Object.keys(state.drafts).forEach((k) => prune(state.drafts[k]));
  Object.keys(state.results).forEach(function (id) {
    const stages = state.results[id].stages || {};
    Object.keys(stages).forEach((si) => prune(stages[Number(si)].graph));
  });
}

/** Saving is best effort: a browser with storage off still plays. */
export function save(): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
}

/** Throws away every result, draft and note. */
export function clearAll(): void {
  Object.assign(state, empty());
  save();
}
