import type {Edge} from "../../model/types.ts";
import {TYPES} from "../../model/blocks.ts";
import {CH, CW, clampLbl, type EdgeGeom, hyp, nearestSide} from "./geometry.ts";
import {moveLoose, pinSide, repoint} from "./edit.ts";
import {flowOn, packet, ROUND_TRIP} from "./flow.ts";
import {labelInline} from "./labels.ts";
import {live, sync} from "./session.ts";
/* Moving an arrow repaints the wires without rebuilding the canvas. */
import {paintWiresOnly} from "./render.ts";

const NS = "http://www.w3.org/2000/svg";
/* A drag ends in a click the browser still sends: ignore just that one. */
let lblDragEnd = 0;
/* Below this, a pointer move is a click with a shaky hand. */
const DRAG_SLOP = 3;

/** Canvas units per screen pixel, so a drag moves what is under the finger. */
function scaleOf(cv: HTMLElement): {r: DOMRect; sx: number; sy: number} {
  const r = cv.getBoundingClientRect();
  return {r, sx: CW / r.width, sy: CH / r.height};
}

function svgPath(d: string, cls: string): SVGPathElement {
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", d);
  p.setAttribute("class", cls);
  return p;
}

/** A wide invisible strip over the arrow: drag it to route the arrow by hand. */
function bendStrip(cv: HTMLElement, g: EdgeGeom, e: Edge, i: number): SVGPathElement {
  const hit = svgPath(g.d, "wire-hit");
  hit.addEventListener("pointerdown", function (ev) {
    if (ev.button) return;
    ev.stopPropagation();
    const {r, sx, sy} = scaleOf(cv);
    const x0 = ev.clientX, y0 = ev.clientY;
    let moved = false;
    try { hit.setPointerCapture(ev.pointerId); } catch { /* no capture */ }
    function mv(e2: PointerEvent): void {
      const dx = (e2.clientX - x0) * sx, dy = (e2.clientY - y0) * sy;
      if (!moved && Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP) return;
      if (!moved) { moved = true; cv.classList.add("bending"); }
      e.bx = Math.max(6, Math.min(CW - 6, (e2.clientX - r.left) * sx));
      e.by = Math.max(6, Math.min(CH - 6, (e2.clientY - r.top) * sy));
      paintWiresOnly();
    }
    function up(): void {
      hit.removeEventListener("pointermove", mv);
      hit.removeEventListener("pointerup", up);
      cv.classList.remove("bending");
      live.selEdge = i;
      live.sel = null;
      sync();
    }
    hit.addEventListener("pointermove", mv);
    hit.addEventListener("pointerup", up);
  });
  return hit;
}

/* The five families the palette is already grouped by, so a coloured route
 * means something: the edge path, the data path, the messaging path. */
export const WIRE_COLOURS = ["", "edge", "app", "data", "msg", "ext"];
const COLOUR_NAME: Record<string, string> = {
  "": "plain", edge: "blue", app: "violet", data: "green", msg: "amber", ext: "red",
};

export function colourClass(e: Edge): string {
  return e.c && WIRE_COLOURS.indexOf(e.c) > 0 ? " c-" + e.c : "";
}

function arrow(g: EdgeGeom, e: Edge, i: number): SVGPathElement {
  const sel = live.selEdge === i;
  const pa = svgPath(g.d, "wire" + colourClass(e) + (g.loose ? " open" : "") +
    (sel ? " sel" : ""));
  pa.setAttribute("id", "w" + i);
  pa.setAttribute("marker-end", sel ? "url(#ahs)" : "url(#ah)");
  if (e.both) pa.setAttribute("marker-start", sel ? "url(#ahbs)" : "url(#ahb)");
  return pa;
}

/* The motion path is copied into the overlay, so the dots sit above the labels. */
function addPackets(pkl: SVGElement, g: EdgeGeom, e: Edge, i: number): void {
  const guide = svgPath(g.d, "");
  guide.setAttribute("id", "pw" + i);
  guide.setAttribute("fill", "none");
  guide.setAttribute("stroke", "none");
  pkl.appendChild(guide);
  const secs = 1.1 + Math.min(1.9, hyp(g) / 440);
  const dur = secs.toFixed(2) + "s";
  pkl.appendChild(packet("pw" + i, dur, false, (i % 3) * 0.35));
  if (e.both || (ROUND_TRIP.indexOf(e.label || "") >= 0 && !g.rev)) {
    pkl.appendChild(packet("pw" + i, dur, true, (i % 3) * 0.35 + secs / 2));
  }
}

function toolButton(cls: string, text: string, title: string, label: string,
                    onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.textContent = text;
  b.title = title;
  b.setAttribute("aria-label", label);
  b.addEventListener("click", function (ev) {
    ev.stopPropagation();
    onClick();
    live.sel = null;
    sync();
  });
  return b;
}

/** Reverse, two-way, route and remove, shown on the selected arrow's pill. */
function pillTools(e: Edge, i: number, an: string, bn: string): HTMLDivElement {
  const tools = document.createElement("div");
  tools.className = "wtools";

  const swap = toolButton("wswap", "⇄", "Point this arrow the other way",
    "Reverse the link between " + an + " and " + bn, function () {
      const t = e.from; e.from = e.to; e.to = t;
      if (e.no != null) e.no = -e.no;
      live.selEdge = i;
    });

  const both = toolButton("wboth" + (e.both ? " on" : ""), "↔",
    e.both ? "Make this one way again" : "Make this a two-way link",
    e.both ? "Make the link from " + an + " to " + bn + " one way"
           : "Make the link between " + an + " and " + bn + " two way", function () {
      if (e.both) { e.both = false; }
      else if (live.gr.edges.some((o, n) => n !== i && o.from === e.to && o.to === e.from)) {
        live.msg = "There is already an arrow going back the other way. Remove it first.";
      } else { e.both = true; }
      live.selEdge = i;
    });
  both.setAttribute("aria-pressed", e.both ? "true" : "false");

  const bent = (e.bx != null && e.by != null);
  const route = toolButton("wroute" + (e.rt === "elbow" || bent ? " on" : ""), bent ? "─" : "⌐",
    bent ? "Put this arrow back on its own route"
         : e.rt === "elbow" ? "Draw this as a straight line" : "Draw this at a right angle",
    bent ? "Reset the route of the link between " + an + " and " + bn
         : "Right-angle route for the link between " + an + " and " + bn, function () {
      if (bent) { delete e.bx; delete e.by; }
      else if (e.rt === "elbow") delete e.rt;
      else e.rt = "elbow";
      delete e.no;
      live.selEdge = i;
    });
  route.setAttribute("aria-pressed", (e.rt === "elbow" || bent) ? "true" : "false");

  const next = WIRE_COLOURS[(WIRE_COLOURS.indexOf(e.c || "") + 1) % WIRE_COLOURS.length];
  const tint = toolButton("wtint" + colourClass(e), "●",
    "Colour this arrow " + COLOUR_NAME[next],
    "Colour the link between " + an + " and " + bn + " " + COLOUR_NAME[next], function () {
      if (next) { e.c = next; } else { delete e.c; }
      live.selEdge = i;
    });

  const kill = toolButton("wkill", "×", "Remove this arrow",
    "Remove the link between " + an + " and " + bn, function () {
      live.gr.edges.splice(i, 1);
      live.selEdge = null;
    });

  [swap, both, route, tint, kill].forEach((b) => tools.appendChild(b));
  return tools;
}

/** Dragging the pill moves the label across the arrow, never along it. */
function bindPillDrag(cv: HTMLElement, pill: HTMLElement, g: EdgeGeom, e: Edge, i: number): void {
  pill.addEventListener("pointerdown", function (ev) {
    const t = ev.target as Element;
    if (t.closest(".wtools") || t.closest(".wedit")) return;
    const {sx, sy} = scaleOf(cv);
    const x0 = ev.clientX, y0 = ev.clientY, off0 = g.off;
    let moved = false;
    try { pill.setPointerCapture(ev.pointerId); } catch { /* no capture */ }
    function mv(e2: PointerEvent): void {
      const dx = (e2.clientX - x0) * sx, dy = (e2.clientY - y0) * sy;
      if (!moved && Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP) return;
      if (!moved) { moved = true; pill.classList.add("dragging"); }
      const d = dx * g.ox + dy * g.oy;
      e.no = Math.max(-72, Math.min(72, off0 + d));
      pill.style.left = clampLbl(g.mx + g.ox * e.no, CW) + "px";
      pill.style.top = clampLbl(g.my + g.oy * e.no, CH) + "px";
    }
    function up(): void {
      pill.removeEventListener("pointermove", mv);
      pill.removeEventListener("pointerup", up);
      pill.classList.remove("dragging");
      if (!moved) return;
      lblDragEnd = Date.now();
      live.selEdge = i;
      live.sel = null;
      sync();
    }
    pill.addEventListener("pointermove", mv);
    pill.addEventListener("pointerup", up);
  });
}

function labelButton(g: EdgeGeom, e: Edge, i: number): HTMLButtonElement {
  const an = TYPES[g.a.type].name, bn = TYPES[g.b.type].name;
  const txt = e.label || "";
  const ends = e.both ? an + " and " + bn + ", both ways" : an + " to " + bn;
  const lab = document.createElement("button");
  lab.type = "button";
  lab.className = "wlab";
  lab.textContent = txt || "name it";
  lab.setAttribute("aria-label", "Link, " + ends + (txt ? ", labelled " + txt : ", unlabelled") +
    ". Double-click to type a label.");
  lab.title = ends + (txt ? ": " + txt : "") + "\nDouble-click to type a label";
  lab.addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (Date.now() - lblDragEnd < 300) return;
    if (live.selEdge === i) { labelInline(i); return; }
    live.selEdge = i;
    live.sel = null;
    sync();
  });
  lab.addEventListener("dblclick", function (ev) {
    ev.stopPropagation();
    ev.preventDefault();
    labelInline(i);
  });
  return lab;
}

/** The label, its tools, and everything you can do to an arrow by hand. */
function labelPill(cv: HTMLElement, g: EdgeGeom, e: Edge, i: number): HTMLElement {
  const pill = document.createElement("div");
  pill.className = "wire-lbl" + colourClass(e) + (live.selEdge === i ? " sel" : "");
  pill.setAttribute("data-edge", String(i));
  pill.style.left = g.lx + "px";
  pill.style.top = g.ly + "px";
  pill.appendChild(labelButton(g, e, i));
  pill.appendChild(pillTools(e, i, TYPES[g.a.type].name, TYPES[g.b.type].name));

  /* Selecting an arrow widens its pill, so the second click of a double-click
     can land on a tool button. Catch it on the way down instead. */
  pill.addEventListener("click", function (ev) {
    if (ev.detail < 2) return;
    if ((ev.target as Element).closest(".wbox")) return;
    ev.stopPropagation();
    ev.preventDefault();
    labelInline(i);
  }, true);
  bindPillDrag(cv, pill, g, e, i);
  return pill;
}

/** The two ends of the selected arrow, draggable onto another block. */
function endGrips(cv: HTMLElement, g: EdgeGeom, i: number): HTMLElement[] {
  return ([["from", g.p1], ["to", g.p2]] as const).map(function ([which, at]) {
    const grip = document.createElement("button");
    grip.type = "button";
    grip.className = "grip";
    grip.style.left = at[0] + "px";
    grip.style.top = at[1] + "px";
    grip.title = "Drag onto another block to move this end";
    grip.setAttribute("aria-label",
      "Move the " + (which === "from" ? "start" : "end") + " of this link to another block");
    grip.addEventListener("pointerdown", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      const {r, sx, sy} = scaleOf(cv);
      const anchor = which === "from" ? g.p2 : g.p1;
      const rub = svgPath("", "wire sel");
      rub.setAttribute("marker-end", "url(#ahs)");
      (document.getElementById("wires") as unknown as SVGElement).appendChild(rub);
      cv.classList.add("linking");
      grip.classList.add("dragging");
      let moved = false;
      try { grip.setPointerCapture(ev.pointerId); } catch { /* no capture */ }
      function mv(e2: PointerEvent): void {
        moved = true;
        const x = (e2.clientX - r.left) * sx, y = (e2.clientY - r.top) * sy;
        rub.setAttribute("d", "M" + anchor[0] + "," + anchor[1] + " L" + x + "," + y);
      }
      function up(e2: PointerEvent): void {
        grip.removeEventListener("pointermove", mv);
        grip.removeEventListener("pointerup", up);
        cv.classList.remove("linking");
        grip.classList.remove("dragging");
        rub.remove();
        if (!moved) { sync(); return; }
        const x = (e2.clientX - r.left) * sx, y = (e2.clientY - r.top) * sy;
        const under = document.elementFromPoint(e2.clientX, e2.clientY);
        const target = under && under.closest ? under.closest(".blk") : null;
        const id = target && target.getAttribute("data-id");
        if (id) {
          const blk = live.gr.blocks.find((bl) => bl.id === id);
          repoint(i, which, id);
          /* Where on the block you let go is which side it joins. */
          if (blk) pinSide(i, which, nearestSide(blk, x, y));
        } else if (which === "to" && !live.gr.edges[i].to) {
          moveLoose(i, x, y);
        } else {
          /* Let go over bare canvas: unpin, and let the layout choose again. */
          pinSide(i, which, null);
          live.msg = "Drop an end on a block to join it, or on its edge to pick a side.";
        }
        sync();
      }
      grip.addEventListener("pointermove", mv);
      grip.addEventListener("pointerup", up);
    });
    return grip;
  });
}

/** The three layers an arrow is drawn across. */
export interface Layers {
  /** The canvas, which holds the blocks, the label pills and the grips. */
  cv: HTMLElement;
  /** The SVG under them, which holds the lines. */
  svg: SVGElement;
  /** The overlay above them, which holds the moving packets. */
  pkl: SVGElement | null;
}

/** Draws one arrow: the line, its packets, its label and its grips. */
export function drawEdge(l: Layers, g: EdgeGeom, e: Edge, i: number): void {
  const cv = l.cv;
  l.svg.appendChild(bendStrip(cv, g, e, i));
  l.svg.appendChild(arrow(g, e, i));
  if (flowOn() && l.pkl) addPackets(l.pkl, g, e, i);

  const pill = labelPill(cv, g, e, i);
  cv.appendChild(pill);
  /* Now it has a size, keep the whole pill on the canvas. */
  const hw = pill.offsetWidth / 2 + 3, hh = pill.offsetHeight / 2 + 3;
  pill.style.left = Math.max(hw, Math.min(CW - hw, g.lx)) + "px";
  pill.style.top = Math.max(hh, Math.min(CH - hh, g.ly)) + "px";

  if (live.selEdge === i) endGrips(cv, g, i).forEach((grip) => cv.appendChild(grip));
}
