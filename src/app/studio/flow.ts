import {state} from "../state.ts";

const NS = "http://www.w3.org/2000/svg";

/* Labels where the answer comes straight back, so the link carries data both ways. */
export const ROUND_TRIP = ["", "reads", "polls", "sends"];

/** Packets move unless the player turned them off, or the system did. */
export function flowOn(): boolean {
  if (state.flow === false) return false;
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  } catch { /* older browser */ }
  return true;
}

/** One dot travelling along a path, as an SVG group that animates itself. */
export function packet(pathId: string, dur: string, back: boolean, delay: number): SVGGElement {
  const g = document.createElementNS(NS, "g");
  const halo = document.createElementNS(NS, "circle");
  halo.setAttribute("r", back ? "4.2" : "5");
  halo.setAttribute("class", "pkt halo");
  const c = document.createElementNS(NS, "circle");
  c.setAttribute("r", back ? "2.4" : "3.1");
  c.setAttribute("class", "pkt" + (back ? " back" : ""));
  g.appendChild(halo);
  g.appendChild(c);

  const m = document.createElementNS(NS, "animateMotion");
  m.setAttribute("dur", dur);
  m.setAttribute("repeatCount", "indefinite");
  m.setAttribute("begin", (delay || 0).toFixed(2) + "s");
  m.setAttribute("calcMode", "linear");
  if (back) {
    m.setAttribute("keyPoints", "1;0");
    m.setAttribute("keyTimes", "0;1");
  }
  const mp = document.createElementNS(NS, "mpath");
  mp.setAttribute("href", "#" + pathId);
  mp.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#" + pathId);
  m.appendChild(mp);
  g.appendChild(m);
  return g;
}
