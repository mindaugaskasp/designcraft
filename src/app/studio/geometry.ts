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

function anchorPt(a: Block, b: Block): Pt {
  return anchorTo(a, b.x + BW / 2, b.y + BH / 2);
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

/** A curve through the point the player dragged the arrow to. */
function bentRoute(a: Block, b: Block, bend: Pt): Route {
  const p1 = anchorTo(a, bend[0], bend[1]), p2 = anchorTo(b, bend[0], bend[1]);
  const kx = 2 * bend[0] - (p1[0] + p2[0]) / 2, ky = 2 * bend[1] - (p1[1] + p2[1]) / 2;
  const vx = p2[0] - p1[0], vy = p2[1] - p1[1], vl = Math.sqrt(vx * vx + vy * vy) || 1;
  return {d: "M" + p1[0] + "," + p1[1] + " Q" + kx + "," + ky + " " + p2[0] + "," + p2[1],
          mx: bend[0], my: bend[1], ox: vy / vl, oy: -vx / vl, p1, p2};
}

/** The default: a gentle curve, bowed aside when arrows share a pair of blocks. */
function curveRoute(a: Block, b: Block, bow: number): Route {
  const p1 = anchorPt(a, b), p2 = anchorPt(b, a);
  const ux = p2[0] - p1[0], uy = p2[1] - p1[1], ul = Math.sqrt(ux * ux + uy * uy) || 1;
  const nx = uy / ul, ny = -ux / ul;
  const cx = (p1[0] + p2[0]) / 2 + nx * bow * 2, cy = (p1[1] + p2[1]) / 2 + ny * bow * 2;
  return {d: "M" + p1[0] + "," + p1[1] + " Q" + cx + "," + cy + " " + p2[0] + "," + p2[1],
          mx: (p1[0] + 2 * cx + p2[0]) / 4, my: (p1[1] + 2 * cy + p2[1]) / 4,
          ox: nx, oy: ny, p1, p2};
}

/** Everything the canvas needs to draw one arrow and place its label. */
export function edgeGeom(gr: Graph, e: Edge): EdgeGeom | null {
  const byId: Record<string, Block> = {};
  gr.blocks.forEach(function (b) { byId[b.id] = b; });
  const a = byId[e.from], b = byId[e.to];
  if (!a || !b) return null;

  const si = sibIndex(gr, e);
  const bow = (si[0] - (si[1] - 1) / 2) * 26;
  const rev = !e.both && gr.edges.some((o) => o.from === e.to && o.to === e.from);
  const bend: Pt | null = (e.bx != null && e.by != null) ? [e.bx, e.by] : null;

  const r = e.rt === "elbow" ? elbowRoute(a, b, bow, bend)
          : bend ? bentRoute(a, b, bend)
          : curveRoute(a, b, bow);

  /* The label sits beside the line, not on it, so the arrow and its packet stay clear. */
  const off = (e.no == null ? (bow >= 0 ? 14 : -14) : e.no);
  return {
    d: r.d, mx: r.mx, my: r.my, ox: r.ox, oy: r.oy, off,
    lx: clampLbl(r.mx + r.ox * off, CW), ly: clampLbl(r.my + r.oy * off, CH),
    a, b, rev, both: !!e.both, elbow: e.rt === "elbow", bent: !!bend, p1: r.p1, p2: r.p2,
  };
}

export function hyp(g: EdgeGeom): number {
  const dx = g.p2[0] - g.p1[0], dy = g.p2[1] - g.p1[1];
  return Math.sqrt(dx * dx + dy * dy);
}
