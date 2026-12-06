import {maybe, qsa} from "../dom.ts";
import {edgeGeom} from "./geometry.ts";
import {live} from "./session.ts";
import {drawBlock} from "./blocks.ts";
import {type Layers, drawEdge} from "./wires.ts";

/** Everything paintCanvas() builds, so it can clear its own work and nothing else. */
const BUILT = ".blk,.wire-lbl,.grip,.canvas-empty";
const BUILT_SVG = "path.wire,path.wire-hit,circle.pkt";

function emptyNote(): HTMLElement {
  const em = document.createElement("div");
  em.className = "canvas-empty";
  em.textContent = "Add a block from the palette above.";
  return em;
}

/** Redraws the whole board from live.gr: arrows first, so blocks sit on top. */
export function paintCanvas(): void {
  const cv = maybe<HTMLElement>("canvas");
  if (!cv) return;
  const svg = document.getElementById("wires") as unknown as SVGElement;
  const pkl = document.getElementById("pkts") as unknown as SVGElement | null;

  qsa(BUILT, cv).forEach((n) => n.remove());
  if (svg) qsa(BUILT_SVG, svg as unknown as HTMLElement).forEach((n) => n.remove());
  if (pkl) pkl.innerHTML = "";

  const layers: Layers = {cv, svg, pkl};
  live.gr.edges.forEach(function (e, i) {
    const g = edgeGeom(live.gr, e);
    if (!g) return;
    drawEdge(layers, g, e, i);
  });

  live.gr.blocks.forEach((b) => drawBlock(cv, b));

  if (!live.gr.blocks.length) cv.appendChild(emptyNote());
}

/**
 * The cheap repaint used while something is being dragged: it moves the arrows
 * already on the board instead of building them again, so the drag stays smooth.
 */
export function paintWiresOnly(): void {
  const svg = document.getElementById("wires");
  if (!svg) return;
  const paths = svg.querySelectorAll("path.wire-hit, path.wire");
  const labels = document.querySelectorAll<HTMLElement>(".wire-lbl");
  live.gr.edges.forEach(function (e, i) {
    const g = edgeGeom(live.gr, e);
    if (!g) return;
    /* drawEdge() appends the hit strip and then the arrow, so they come in pairs. */
    paths[i * 2]?.setAttribute("d", g.d);
    paths[i * 2 + 1]?.setAttribute("d", g.d);
    document.getElementById("pw" + i)?.setAttribute("d", g.d);
    const lbl = labels[i];
    if (lbl) {
      lbl.style.left = g.lx + "px";
      lbl.style.top = g.ly + "px";
    }
  });
}
