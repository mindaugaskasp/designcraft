import type {BlockType} from "../../model/types.ts";
import type {GroupIcon} from "../../model/blocks.ts";
import {TYPE_GROUPS, TYPES} from "../../model/blocks.ts";
import {toMermaid} from "../../model/mermaid.ts";
import {byId, esc} from "../dom.ts";
import {save, state} from "../state.ts";
import {addBlock} from "./edit.ts";
import {live, sync} from "./session.ts";
import {paintCanvas} from "./render.ts";
import CANVAS_HTML from "./canvas.html";

/** The canvas card: static markup, filled in by the functions below. */
export function canvasHTML(): string {
  return CANVAS_HTML;
}

/* The shape each group is drawn as on a whiteboard: a cylinder is a store, a
 * divided box is a queue, a cloud is somebody else's system. */
const GROUP_ART: Record<GroupIcon, string> = {
  globe: '<circle cx="7" cy="7" r="5.2"/><path d="M1.8 7h10.4M7 1.8c1.5 1.6 1.5 8.8 0 10.4' +
    'M7 1.8c-1.5 1.6-1.5 8.8 0 10.4"/>',
  server: '<rect x="1.8" y="2.4" width="10.4" height="4" rx="1"/>' +
    '<rect x="1.8" y="7.6" width="10.4" height="4" rx="1"/><path d="M4 4.4h.01M4 9.6h.01"/>',
  cylinder: '<path d="M2.4 3.6c0-1 2.1-1.8 4.6-1.8s4.6.8 4.6 1.8v6.8c0 1-2.1 1.8-4.6 1.8' +
    's-4.6-.8-4.6-1.8z"/><path d="M11.6 3.6c0 1-2.1 1.8-4.6 1.8s-4.6-.8-4.6-1.8"/>',
  queue: '<rect x="1.4" y="4" width="11.2" height="6" rx="1"/><path d="M5.1 4v6M8.9 4v6"/>',
  cloud: '<path d="M4.3 11h5.6a2.9 2.9 0 0 0 .3-5.8A3.9 3.9 0 0 0 3 5.6a2.7 2.7 0 0 0 1.3 5.4z"/>',
};

function tabHTML(g: typeof TYPE_GROUPS[number], i: number, at: number): string {
  return '<button class="paltab" type="button" data-grp="' + i + '" ' +
    'aria-pressed="' + (i === at) + '">' +
    '<svg viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" ' +
    'stroke-width="1.2" stroke-linejoin="round">' + GROUP_ART[g.icon] + '</svg>' +
    esc(g.name) + '</button>';
}

/* Every block is offered on every stage, so the palette never tells you the
 * answer. Part of the grade is what you left out. The groups are tabs, so the
 * bar stays two lines however many blocks a group holds. */
function paletteHTML(at: number): string {
  return '<div class="paltabs" role="group" aria-label="Block groups">' +
    TYPE_GROUPS.map((g, i) => tabHTML(g, i, at)).join("") + '</div>' +
    '<div class="palrow">' + TYPE_GROUPS[at].types.map(function (t) {
      return '<button class="pal" type="button" data-add="' + t + '" data-fam="' + TYPES[t].fam + '" ' +
        'aria-label="Add ' + esc(TYPES[t].name) + '. ' + esc(TYPES[t].hint) + '">' +
        '<i></i>' + esc(TYPES[t].name) + '</button>';
    }).join("") + '</div>';
}

function bindPalette(): void {
  const pal = byId("palette");
  let at = 0;
  pal.innerHTML = paletteHTML(at);
  pal.addEventListener("click", function (e) {
    const tab = (e.target as Element).closest("[data-grp]");
    if (tab) {
      at = Number(tab.getAttribute("data-grp"));
      pal.innerHTML = paletteHTML(at);
      return;
    }
    const b = (e.target as Element).closest("[data-add]");
    if (!b) return;
    addBlock(b.getAttribute("data-add") as BlockType);
  });
}

function bindFlowToggle(): void {
  const ft = byId("flowTog");
  ft.title = "Show data moving along the links";
  ft.setAttribute("aria-pressed", String(state.flow !== false));
  ft.addEventListener("click", function () {
    state.flow = state.flow === false;
    save();
    ft.setAttribute("aria-pressed", String(state.flow !== false));
    paintCanvas();
  });
}

function bindCopyMermaid(): void {
  const btn = byId<HTMLButtonElement>("copyMmd");
  btn.addEventListener("click", function () {
    try {
      navigator.clipboard.writeText(toMermaid(live.gr)).then(function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy"; }, 1400);
      }, function () { btn.textContent = "Select the text instead"; });
    } catch { btn.textContent = "Select the text instead"; }
  });
}

/** Clicking the bare canvas drops whatever was selected. */
function bindBackground(): void {
  const cv = byId("canvas");
  cv.addEventListener("pointerdown", function (e) {
    const t = e.target as Element;
    if (t === cv || t.tagName === "svg") {
      live.sel = null;
      live.selEdge = null;
      live.armed = null;
      sync();
    }
  });
}

/** Wires up the canvas card once it is in the page. */
export function bindCanvas(): void {
  bindPalette();
  bindFlowToggle();
  bindCopyMermaid();
  bindBackground();
}
