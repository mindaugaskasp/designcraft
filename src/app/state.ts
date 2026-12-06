import type {State} from "../model/types.ts";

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
