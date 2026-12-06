import type {Block, Edge, Graph} from "../../model/types.ts";
import {shapeOf} from "../../model/blocks.ts";

/* The canvas is a fixed coordinate space that scales to whatever width it is
 * given, so a diagram looks the same on a laptop and a phone. */
export const BW = 124, BH = 54, CW = 1014, CH = 452;
/* A cylinder is drawn narrower and taller than the box it sits in. */
const CYW = 108, CYH = 64;

export type Side = "t" | "r" | "b" | "l";
export const SIDES: Side[] = ["t", "r", "b", "l"];

export interface EdgeGeom {
  /** The SVG path. */
  d: string;
  mx: number; my: number;
  /** The unit vector across the line, which the label is offset along. */
  ox: number; oy: number;
  off: number;
  lx: number; ly: number;
  a: Block; b: Block;
  rev: boolean;
  both: boolean;
  elbow: boolean;
  bent: boolean;
  /** One end is a bare point on the canvas, not a block. */
  loose?: boolean;
  p1: [number, number];
  p2: [number, number];
}

type Pt = [number, number];

function halfBox(b: Block): Pt {
  return shapeOf(b.type) === "cyl" ? [CYW / 2, CYH / 2] : [BW / 2, BH / 2];
}

export function sidePt(b: Block, side: Side): Pt {
  const hb = halfBox(b), cx = b.x + BW / 2, cy = b.y + BH / 2;
  if (side === "t") return [cx, cy - hb[1]];
  if (side === "b") return [cx, cy + hb[1]];
  if (side === "l") return [cx - hb[0], cy];
  return [cx + hb[0], cy];
}

/** Where a line leaving block `a` towards a point crosses a's edge. */
export function anchorTo(a: Block, px: number, py: number): Pt {
  const ax = a.x + BW / 2, ay = a.y + BH / 2;
  const dx = px - ax, dy = py - ay;
  if (!dx && !dy) return [ax, ay];
  const hb = halfBox(a);
  const s = Math.min(dx ? (hb[0] + 4) / Math.abs(dx) : 1e9, dy ? (hb[1] + 4) / Math.abs(dy) : 1e9);
  return [ax + dx * s, ay + dy * s];
}

export function clampLbl(v: number, max: number): number {
  return Math.max(12, Math.min(max - 12, v));
}

export function clampBlock(b: Block): void {
  b.x = Math.max(4, Math.min(CW - BW - 4, Math.round(b.x)));
  b.y = Math.max(4, Math.min(CH - BH - 4, Math.round(b.y)));
}

/** Every arrow joining the same two blocks, in either direction, in drawing order. */
export function sibIndex(gr: Graph, e: Edge): [number, number] {
  const grp: number[] = [];
  let me = -1;
  gr.edges.forEach(function (o, n) {
    if ((o.from === e.from && o.to === e.to) || (o.from === e.to && o.to === e.from)) {
      if (o === e) me = grp.length;
      grp.push(n);
    }
  });
  return [me < 0 ? 0 : me, grp.length || 1];
}

type Route = {d: string; mx: number; my: number; ox: number; oy: number; p1: Pt; p2: Pt};

/** Two straight runs meeting at a right angle. */
function elbowRoute(a: Block, b: Block, bow: number, bend: Pt | null): Route {
  const ac = [a.x + BW / 2, a.y + BH / 2], bc = [b.x + BW / 2, b.y + BH / 2];
  const dx = bc[0] - ac[0], dy = bc[1] - ac[1];
  if (Math.abs(dx) >= Math.abs(dy)) {
    const p1 = sidePt(a, dx > 0 ? "r" : "l"), p2 = sidePt(b, dx > 0 ? "l" : "r");
    const gx = bend ? bend[0] : (p1[0] + p2[0]) / 2 + bow;
    return {d: "M" + p1[0] + "," + p1[1] + " L" + gx + "," + p1[1] + " L" + gx + "," + p2[1] +
               " L" + p2[0] + "," + p2[1],
            mx: gx, my: (p1[1] + p2[1]) / 2, ox: 1, oy: 0, p1, p2};
  }
  const p1 = sidePt(a, dy > 0 ? "b" : "t"), p2 = sidePt(b, dy > 0 ? "t" : "b");
  const gy = bend ? bend[1] : (p1[1] + p2[1]) / 2 + bow;
  return {d: "M" + p1[0] + "," + p1[1] + " L" + p1[0] + "," + gy + " L" + p2[0] + "," + gy +
             " L" + p2[0] + "," + p2[1],
          mx: (p1[0] + p2[0]) / 2, my: gy, ox: 0, oy: -1, p1, p2};
}

/* An arrow leaves and arrives square to the side it touches, the way a hand
 * draws one. Which side that is depends only on where the other end sits. */
const NORM: Record<Side, Pt> = {t: [0, -1], r: [1, 0], b: [0, 1], l: [-1, 0]};

/** The side the player pinned this end to, if they pinned one. */
export function pinned(v: string | undefined): Side | null {
  return v === "t" || v === "r" || v === "b" || v === "l" ? v : null;
}

/** Which side of a block is nearest a point: what a drop on it means. */
export function nearestSide(a: Block, px: number, py: number): Side {
  const hb = halfBox(a), dx = px - (a.x + BW / 2), dy = py - (a.y + BH / 2);
  if (Math.abs(dx) / hb[0] >= Math.abs(dy) / hb[1]) return dx > 0 ? "r" : "l";
  return dy > 0 ? "b" : "t";
}

function exitSide(a: Block, tx: number, ty: number): Side {
  const hb = halfBox(a), dx = tx - (a.x + BW / 2), dy = ty - (a.y + BH / 2);
  if (Math.abs(dx) / hb[0] >= Math.abs(dy) / hb[1]) return dx > 0 ? "r" : "l";
  return dy > 0 ? "b" : "t";
}

/* Arrows between the same two blocks leave from different spots on the side
 * rather than from one, so they read as two routes and not a split hair. */
function portPt(a: Block, side: Side, slide: number): Pt {
  const p = sidePt(a, side), hb = halfBox(a), n = NORM[side];
  const room = (side === "t" || side === "b" ? hb[0] : hb[1]) - 16;
  const s = Math.max(-room, Math.min(room, slide));
  const along: Pt = side === "t" || side === "b" ? [1, 0] : [0, 1];
  return [p[0] + along[0] * s + n[0] * 4, p[1] + along[1] * s + n[1] * 4];
}

/* How far the handles reach: enough to round the corner, never so far that a
 * short hop balloons. */
function reach(p1: Pt, p2: Pt): number {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  return Math.max(26, Math.min(150, Math.sqrt(dx * dx + dy * dy) * 0.42));
}

function cubic(p1: Pt, c1: Pt, c2: Pt, p2: Pt): Route {
  /* The point and the direction halfway along, for the label to sit beside. */
  const mx = (p1[0] + 3 * c1[0] + 3 * c2[0] + p2[0]) / 8;
  const my = (p1[1] + 3 * c1[1] + 3 * c2[1] + p2[1]) / 8;
  const tx = 0.75 * (c1[0] - p1[0]) + 1.5 * (c2[0] - c1[0]) + 0.75 * (p2[0] - c2[0]);
  const ty = 0.75 * (c1[1] - p1[1]) + 1.5 * (c2[1] - c1[1]) + 0.75 * (p2[1] - c2[1]);
  const tl = Math.sqrt(tx * tx + ty * ty) || 1;
  return {d: "M" + p1[0] + "," + p1[1] + " C" + c1[0] + "," + c1[1] +
             " " + c2[0] + "," + c2[1] + " " + p2[0] + "," + p2[1],
          mx, my, ox: ty / tl, oy: -tx / tl, p1, p2};
}

/** A curve through the point the player dragged the arrow to. */
function bentRoute(a: Block, b: Block, bend: Pt, e: Edge): Route {
  const sa = pinned(e.fs) || exitSide(a, bend[0], bend[1]);
  const sb = pinned(e.ts) || exitSide(b, bend[0], bend[1]);
  const p1 = portPt(a, sa, 0), p2 = portPt(b, sb, 0);
  const k = reach(p1, p2);
  const c1: Pt = [p1[0] + NORM[sa][0] * k, p1[1] + NORM[sa][1] * k];
  const c2: Pt = [p2[0] + NORM[sb][0] * k, p2[1] + NORM[sb][1] * k];
  /* Both handles move together by four thirds of the gap, which is what it
   * takes to pull the halfway point onto the spot under the cursor. */
  const hx = (p1[0] + 3 * c1[0] + 3 * c2[0] + p2[0]) / 8;
  const hy = (p1[1] + 3 * c1[1] + 3 * c2[1] + p2[1]) / 8;
  const dx = (bend[0] - hx) * 4 / 3, dy = (bend[1] - hy) * 4 / 3;
  const r = cubic(p1, [c1[0] + dx, c1[1] + dy], [c2[0] + dx, c2[1] + dy], p2);
  return {...r, mx: bend[0], my: bend[1]};
}

/** The default: square off each block, bowed aside when arrows share a pair. */
function curveRoute(a: Block, b: Block, bow: number, e: Edge): Route {
  const ac: Pt = [a.x + BW / 2, a.y + BH / 2], bc: Pt = [b.x + BW / 2, b.y + BH / 2];
  const sa = pinned(e.fs) || exitSide(a, bc[0], bc[1]);
  const sb = pinned(e.ts) || exitSide(b, ac[0], ac[1]);
  /* Both ends slide the same way, so a there-and-back pair runs as two lanes.
   * Flipping the sign at the far end would hand them the very same two points. */
  const p1 = portPt(a, sa, bow), p2 = portPt(b, sb, bow);
  const k = reach(p1, p2);
  return cubic(p1, [p1[0] + NORM[sa][0] * k, p1[1] + NORM[sa][1] * k],
               [p2[0] + NORM[sb][0] * k, p2[1] + NORM[sb][1] * k], p2);
}

/* An arrow dropped on bare canvas keeps the point it was dropped at, so the
 * work is still there to finish. It is drawn from its block to that point. */
function looseRoute(a: Block, at: Pt, e: Edge): Route {
  const sa = pinned(e.fs) || exitSide(a, at[0], at[1]);
  const p1 = portPt(a, sa, 0);
  const k = reach(p1, at);
  return cubic(p1, [p1[0] + NORM[sa][0] * k, p1[1] + NORM[sa][1] * k], at, at);
}

function looseGeom(a: Block, e: Edge): EdgeGeom {
  const at: Pt = [e.tx as number, e.ty as number];
  const r = looseRoute(a, at, e);
  const off = e.no == null ? 14 : e.no;
  return {
    d: r.d, mx: r.mx, my: r.my, ox: r.ox, oy: r.oy, off,
    lx: clampLbl(r.mx + r.ox * off, CW), ly: clampLbl(r.my + r.oy * off, CH),
    a, b: a, rev: false, both: false, elbow: false, bent: false, loose: true,
    p1: r.p1, p2: at,
  };
}

/** Everything the canvas needs to draw one arrow and place its label. */
export function edgeGeom(gr: Graph, e: Edge): EdgeGeom | null {
  const byId: Record<string, Block> = {};
  gr.blocks.forEach(function (b) { byId[b.id] = b; });
  const a = byId[e.from], b = byId[e.to];
  if (a && !b && e.tx != null && e.ty != null) return looseGeom(a, e);
  if (!a || !b) return null;

  const si = sibIndex(gr, e);
  const bow = (si[0] - (si[1] - 1) / 2) * 26;
  const rev = !e.both && gr.edges.some((o) => o.from === e.to && o.to === e.from);
  const bend: Pt | null = (e.bx != null && e.by != null) ? [e.bx, e.by] : null;

  const r = e.rt === "elbow" ? elbowRoute(a, b, bow, bend)
          : bend ? bentRoute(a, b, bend, e)
          : curveRoute(a, b, bow, e);

  /* The label sits beside the line, not on it, so the arrow and its packet stay clear. */
  const off = (e.no == null ? (bow >= 0 ? 14 : -14) : e.no);
  return {
    d: r.d, mx: r.mx, my: r.my, ox: r.ox, oy: r.oy, off,
    lx: clampLbl(r.mx + r.ox * off, CW), ly: clampLbl(r.my + r.oy * off, CH),
    a, b, rev, both: !!e.both, elbow: e.rt === "elbow", bent: !!bend,
    p1: r.p1, p2: r.p2,
  };
}

export function hyp(g: EdgeGeom): number {
  const dx = g.p2[0] - g.p1[0], dy = g.p2[1] - g.p1[1];
  return Math.sqrt(dx * dx + dy * dy);
}
