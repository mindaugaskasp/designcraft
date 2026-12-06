import type {BlockType} from "../../model/types.ts";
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

/* Every block is offered on every stage, so the palette never tells you the
 * answer. Part of the grade is what you left out. */
function paletteHTML(): string {
  return TYPE_GROUPS.map(function (g) {
    return '<div class="palgrp" role="group" aria-label="' + esc(g.name) + '">' +
      '<span class="palgl">' + esc(g.name) + '</span><div class="palrow">' +
      g.types.map(function (t) {
        return '<button class="pal" type="button" data-add="' + t + '" data-fam="' + TYPES[t].fam + '" ' +
          'aria-label="Add ' + esc(TYPES[t].name) + '. ' + esc(TYPES[t].hint) + '">' +
          '<i></i>' + esc(TYPES[t].name) + '</button>';
      }).join("") + '</div></div>';
  }).join("");
}

function bindPalette(): void {
  const pal = byId("palette");
  pal.innerHTML = paletteHTML();
  pal.addEventListener("click", function (e) {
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
