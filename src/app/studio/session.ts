import type {BlockType, Challenge, Graph, Stage} from "../../model/types.ts";
import {TYPES} from "../../model/blocks.ts";
import {toMermaid} from "../../model/mermaid.ts";
import {byId, clone, esc, maybe, plural} from "../dom.ts";
import {stageResult} from "../progress.ts";
import {save, state} from "../state.ts";
import {paintCanvas} from "./render.ts";
import {deepOpen, paintChecks} from "./checks.ts";

export interface Clip {
  type: BlockType;
  name: string;
  x: number;
  y: number;
}

/** The stage being played: one at a time, so one object holds it. */
export interface Live {
  ch: Challenge | null;
  si: number;
  st: Stage | null;
  gr: Graph;
  /** The selected block, and the selected arrow by index. */
  sel: string | null;
  selEdge: number | null;
  /** The block a link is being drawn from. */
  armed: string | null;
  hints: number;
  answers: (number | null)[];
  /** The highest block number used, so new ids never clash. */
  seq: number;
  /** One-shot lines for the status bar, cleared as they are shown. */
  msg: string | null;
  ok: string | null;
  clip: Clip | null;
  /** The shape last submitted, so an unchanged diagram is not resubmitted. */
  graded: string;
}

export const live: Live = {
  ch: null, si: 0, st: null, gr: {blocks: [], edges: []},
  sel: null, selEdge: null, armed: null, hints: 0, answers: [], seq: 0,
  msg: null, ok: null, clip: null, graded: "",
};

/* What the grader can see: types and labelled links, never a position. Two
 * diagrams with the same shape would score the same, so submitting the second
 * one is not worth a click. */
export function shapeOf(gr: Graph): string {
  const t: Record<string, string> = {};
  (gr.blocks || []).forEach(function (b) { t[b.id] = b.type; });
  const es = (gr.edges || []).map(function (e) {
    return t[e.from] + ">" + t[e.to] + ":" + (e.label || "") + (e.both ? "+" : "");
  });
  return (gr.blocks || []).map((b) => b.type).sort().join(",") + "|" + es.sort().join(",");
}

export function draftKey(): string {
  return (live.ch ? live.ch.id : "") + ":" + live.si;
}

/** What a stage opens with: your draft, else where the last stage left you. */
export function startGraph(ch: Challenge, i: number): Graph {
  const d = state.drafts[ch.id + ":" + i];
  if (d) return clone(d);
  if (i === 0) return clone(ch.seed);
  const prev = stageResult(ch.id, i - 1);
  if (prev && prev.graph) return clone(prev.graph);
  return clone(ch.stages[i - 1].solution);
}

/* ---------- undo and redo ---------- */

const HISTORY_DEPTH = 60;
let histU: string[] = [];
let histR: string[] = [];
let histLast: string | null = null;

export function histReset(): void {
  histU = [];
  histR = [];
  histLast = JSON.stringify(live.gr);
}

/* sync() runs after every change, so the value it finds here is the one before it. */
function histTrack(): void {
  const now = JSON.stringify(live.gr);
  if (now === histLast) return;
  if (histLast != null) {
    histU.push(histLast);
    if (histU.length > HISTORY_DEPTH) histU.shift();
    histR = [];
  }
  histLast = now;
}

function histStep(from: string[], to: string[], word: string): void {
  if (!from.length) {
    live.msg = "Nothing to " + word + ".";
    sync();
    return;
  }
  const next = from.pop() as string;
  to.push(JSON.stringify(live.gr));
  live.gr = JSON.parse(next) as Graph;
  histLast = next;
  live.sel = null;
  live.selEdge = null;
  live.armed = null;
  live.ok = word === "undo" ? "Undone." : "Redone.";
  sync();
}

export function undoStep(): void { histStep(histU, histR, "undo"); }
export function redoStep(): void { histStep(histR, histU, "redo"); }

/* ---------- the status line under the canvas ---------- */

function statusLine(): {cls: string; text: string} {
  if (live.ok) {
    const text = live.ok;
    live.ok = null;
    return {cls: "status ok", text};
  }
  if (live.msg) {
    const text = live.msg;
    live.msg = null;
    return {cls: "status bad", text};
  }
  if (live.armed) {
    const an = live.gr.blocks.filter((b) => b.id === live.armed)[0];
    return {cls: "status arm", text: "Linking from " + (an ? TYPES[an.type].name : "a block") +
      ". Click the block it points to, or press Enter on it. Esc cancels."};
  }
  if (!live.gr.blocks.length) return {cls: "status", text: "Add a block from the palette to start."};
  if (!live.gr.edges.length) {
    return {cls: "status", text: "Drag a dot on the edge of one block onto another block to link them."};
  }
  return {cls: "status ok",
          text: plural(live.gr.edges.length, "link") + " drawn · drag an arrow to move its route"};
}

/** Enabled once there is something to grade. */
/* The deep dive is the last step of a stage, and answering it is not drawing.
 * While it is open with answers missing and the diagram has not moved since it
 * was graded, this button has nothing to do: the one in the deep dive has. */
export function syncSubmit(): void {
  const b = maybe<HTMLButtonElement>("submit");
  if (!b) return;
  const joined = live.gr.edges.filter((e) => !!e.to);
  if (!joined.length) {
    b.disabled = true;
    b.title = "Link at least two blocks first";
    return;
  }
  const waiting = deepOpen() && live.answers.some((a) => a == null) &&
    shapeOf(live.gr) === live.graded;
  b.disabled = waiting;
  b.title = waiting ? "Answer the deep dive below, or change the diagram" : "";
}

/** Saves the draft and repaints everything the canvas feeds. */
export function sync(): void {
  if (!live.ch) return;
  histTrack();
  state.drafts[draftKey()] = clone(live.gr);
  save();
  paintCanvas();
  paintChecks();
  syncSubmit();
  const open = live.gr.edges.filter((e) => !e.to).length;
  byId("counts").textContent =
    plural(live.gr.blocks.length, "block") + " · " +
    plural(live.gr.edges.length - open, "link") +
    (open ? " · " + open + " unfinished" : "");
  byId("mmd").textContent = toMermaid(live.gr);
  const s = statusLine();
  const el = byId("status");
  el.className = s.cls;
  el.innerHTML = '<span class="sdot"></span><span>' + esc(s.text) + '</span>';
}
