import type {BlockType} from "../../model/types.ts";
import {TYPES} from "../../model/blocks.ts";
import {pasteKey, qs} from "../dom.ts";
import {BH, BW, clampBlock} from "./geometry.ts";
import {live, sync} from "./session.ts";

/** Puts the keyboard back on a block after it moves or appears. */
function focusBlock(id: string): void {
  const n = qs('.blk[data-id="' + id + '"]');
  if (n) n.focus();
}

export function copyBlock(): void {
  const b = live.gr.blocks.filter((x) => x.id === live.sel)[0];
  if (!b) return;
  live.clip = {type: b.type, name: b.name || "", x: b.x, y: b.y};
  live.ok = "Copied " + TYPES[b.type].name + (b.name ? ' "' + b.name + '"' : "") +
    ". Paste with " + pasteKey() + ".";
  sync();
}

export function pasteBlock(): void {
  const c = live.clip;
  if (!c) return;
  let x = c.x + 18, y = c.y + 18, guard = 0;
  while (guard++ < 40 && live.gr.blocks.some((b) => Math.abs(b.x - x) < 12 && Math.abs(b.y - y) < 12)) {
    x += 18; y += 18;
  }
  const nb = {id: "b" + (++live.seq), type: c.type, x, y, ...(c.name ? {name: c.name} : {})};
  clampBlock(nb);
  live.gr.blocks.push(nb);
  live.clip = {type: c.type, name: c.name, x: nb.x, y: nb.y};
  live.sel = nb.id;
  live.selEdge = null;
  sync();
  focusBlock(nb.id);
}

/* The first free slot on a loose grid, so blocks never land on each other. */
export function addBlock(type: BlockType): void {
  const slots: [number, number][] = [];
  [40, 150, 260, 370].forEach((y) => [40, 225, 410, 595].forEach((x) => slots.push([x, y])));
  const free = slots.filter((s) =>
    !live.gr.blocks.some((b) => Math.abs(b.x - s[0]) < BW && Math.abs(b.y - s[1]) < BH))[0];
  const spot = free ||
    [40 + ((live.gr.blocks.length * 23) % 500), 40 + ((live.gr.blocks.length * 37) % 320)];
  const id = "b" + (++live.seq);
  live.gr.blocks.push({id, type, x: spot[0], y: spot[1]});
  live.sel = id;
  live.selEdge = null;
  sync();
}

export function removeBlock(id: string): void {
  live.gr.blocks = live.gr.blocks.filter((b) => b.id !== id);
  live.gr.edges = live.gr.edges.filter((e) => e.from !== id && e.to !== id);
  live.sel = null;
  live.armed = null;
  live.selEdge = null;
  sync();
}

export function connect(from: string, to: string): void {
  if (from === to) {
    live.msg = "A block cannot link to itself.";
    return;
  }
  live.gr.edges.push({from, to, label: ""});
  live.selEdge = live.gr.edges.length - 1;
  live.sel = null;
}

/* An arrow let go over bare canvas is kept, with its far end at the point it
 * was dropped. Nothing is lost to a near miss, and the end can be dragged
 * onto a block whenever you have decided which one. */
export function connectLoose(from: string, x: number, y: number): void {
  live.gr.edges.push({from, to: "", label: "", tx: Math.round(x), ty: Math.round(y)});
  live.selEdge = live.gr.edges.length - 1;
  live.sel = null;
  live.msg = "Arrow left open. Drag its end onto a block to finish it.";
}

/** Pins one end of an arrow to a chosen side of its block, or lets it go. */
export function pinSide(i: number, which: "from" | "to", side: string | null): void {
  const ed = live.gr.edges[i];
  if (!ed) return;
  const k = which === "from" ? "fs" : "ts";
  if (side) ed[k] = side; else delete ed[k];
}

/** Drags the loose end of an unfinished arrow to another bare spot. */
export function moveLoose(i: number, x: number, y: number): void {
  const ed = live.gr.edges[i];
  if (!ed || ed.to) return;
  ed.tx = Math.round(x);
  ed.ty = Math.round(y);
}

/** Moves one end of an existing arrow onto another block. */
export function repoint(i: number, which: "from" | "to", id: string): void {
  const ed = live.gr.edges[i];
  if (!ed || !id) return;
  /* Finishing a loose arrow: the point it ended at is no longer needed. */
  if (which === "to" && !ed.to) {
    if (ed.from === id) { live.msg = "A block cannot link to itself."; return; }
    ed.to = id;
    delete ed.tx;
    delete ed.ty;
    return;
  }
  /* Dropped back on the block it already joins: that is a request to move
   * along it, not to relink, and the side is set by the caller. */
  if ((which === "from" ? ed.from : ed.to) === id) return;
  const from = which === "from" ? id : ed.from;
  const to = which === "to" ? id : ed.to;
  if (from === to) {
    live.msg = "A block cannot link to itself.";
    return;
  }
  const clash = ed.both && live.gr.edges.some((o, n) =>
    n !== i && ((o.from === from && o.to === to) || (o.from === to && o.to === from)));
  if (clash) {
    live.msg = "A two-way link has to be the only arrow between those two blocks.";
    return;
  }
  ed.from = from;
  ed.to = to;
}
