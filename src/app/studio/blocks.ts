import type {Block} from "../../model/types.ts";
import {TYPES, shapeOf} from "../../model/blocks.ts";
import {esc, qs, qsa} from "../dom.ts";
import {connect, connectLoose, removeBlock} from "./edit.ts";
import {CH, CW, SIDES, type Side, clampBlock, sidePt} from "./geometry.ts";
import {nameInline} from "./labels.ts";
import {live, sync} from "./session.ts";
import {paintWiresOnly} from "./render.ts";

const NS = "http://www.w3.org/2000/svg";

function scaleOf(cv: HTMLElement): {r: DOMRect; sx: number; sy: number} {
  const r = cv.getBoundingClientRect();
  return {r, sx: CW / r.width, sy: CH / r.height};
}

function handleHTML(b: Block, sd: Side): string {
  return '<button class="handle' + (live.armed === b.id ? " armed" : "") + '" type="button" ' +
    'data-side="' + sd + '"' + (sd === "r" ? "" : ' tabindex="-1" aria-hidden="true"') +
    ' title="Drag to another block to link them" aria-label="Link from ' +
    esc(TYPES[b.type].name) + '"></button>';
}

function blockEl(b: Block): HTMLElement {
  const el = document.createElement("div");
  el.className = "blk" + (live.sel === b.id ? " sel" : "");
  el.setAttribute("data-fam", TYPES[b.type].fam);
  el.setAttribute("data-shape", shapeOf(b.type));
  el.setAttribute("data-id", b.id);
  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", TYPES[b.type].name + (b.name ? ", named " + b.name : ", unnamed") +
    ". Arrow keys move it, Delete removes it, double-click names it.");
  el.title = b.name ? b.name + "\nDouble-click to rename"
                    : "Double-click to name this " + TYPES[b.type].name.toLowerCase();
  el.style.left = b.x + "px";
  el.style.top = b.y + "px";
  el.innerHTML =
    '<span class="bt">' + esc(TYPES[b.type].name) + '</span>' +
    '<span class="bn' + (b.name ? "" : " ph") + '">' + esc(b.name || "") + '</span>' +
    '<button class="kill" type="button" aria-label="Remove ' + esc(TYPES[b.type].name) + '">×</button>' +
    SIDES.map((sd) => handleHTML(b, sd)).join("");
  return el;
}

/** A click on the body selects, or finishes a link that was started elsewhere. */
function bindSelect(el: HTMLElement, b: Block): void {
  el.addEventListener("click", function (ev) {
    const t = ev.target as Element;
    if (t.closest(".handle") || t.closest(".kill")) return;
    if (live.armed && live.armed !== b.id) {
      connect(live.armed, b.id);
      live.armed = null;
      sync();
      return;
    }
    live.sel = b.id;
    live.selEdge = null;
    sync();
    const n = qs('.blk[data-id="' + b.id + '"]');
    if (n) n.focus();
  });
  el.addEventListener("keydown", function (ev) {
    if ((ev.key === "Enter" || ev.key === " ") && live.armed && live.armed !== b.id) {
      ev.preventDefault();
      connect(live.armed, b.id);
      live.armed = null;
      sync();
    }
  });
  el.addEventListener("dblclick", function (ev) {
    const t = ev.target as Element;
    if (t.closest(".handle") || t.closest(".kill")) return;
    ev.preventDefault();
    ev.stopPropagation();
    nameInline(b.id);
  });
}

/** Dragging the body moves the block, with the arrows following live. */
function bindDrag(cv: HTMLElement, el: HTMLElement, b: Block): void {
  el.addEventListener("pointerdown", function (ev) {
    const t = ev.target as Element;
    if (t.closest(".handle") || t.closest(".kill") || t.closest(".bedit")) return;
    ev.preventDefault();
    const {r, sx, sy} = scaleOf(cv);
    const ox = (ev.clientX - r.left) * sx - b.x, oy = (ev.clientY - r.top) * sy - b.y;
    let moved = false;
    el.classList.add("drag");
    try { el.setPointerCapture(ev.pointerId); } catch { /* no capture */ }
    function mv(e2: PointerEvent): void {
      moved = true;
      b.x = (e2.clientX - r.left) * sx - ox;
      b.y = (e2.clientY - r.top) * sy - oy;
      clampBlock(b);
      el.style.left = b.x + "px";
      el.style.top = b.y + "px";
      paintWiresOnly();
    }
    function up(): void {
      el.removeEventListener("pointermove", mv);
      el.removeEventListener("pointerup", up);
      el.classList.remove("drag");
      if (!moved) return;
      live.sel = b.id;
      live.selEdge = null;
      sync();
    }
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", up);
  });
}

/** Keyboard and click: arm this block, then pick the one it points to. */
function arm(b: Block): void {
  live.armed = (live.armed === b.id ? null : b.id);
  live.sel = null;
  sync();
  const n = qs('.blk[data-id="' + b.id + '"] .handle[data-side="r"]');
  if (n) n.focus();
}

/** Dragging a side dot onto another block links them. */
function bindHandleDrag(cv: HTMLElement, h: HTMLElement, b: Block, side: Side): void {
  h.addEventListener("pointerdown", function (ev) {
    ev.preventDefault();
    ev.stopPropagation();
    cv.classList.add("linking");
    const {r, sx, sy} = scaleOf(cv);
    const rub = document.createElementNS(NS, "path");
    rub.setAttribute("class", "wire sel");
    rub.setAttribute("marker-end", "url(#ahs)");
    (document.getElementById("wires") as unknown as SVGElement).appendChild(rub);
    const sp = sidePt(b, side);
    let moved = false;
    try { h.setPointerCapture(ev.pointerId); } catch { /* no capture */ }
    function mv(e2: PointerEvent): void {
      moved = true;
      const x = (e2.clientX - r.left) * sx, y = (e2.clientY - r.top) * sy;
      rub.setAttribute("d", "M" + sp[0] + "," + sp[1] + " L" + x + "," + y);
    }
    function up(e2: PointerEvent): void {
      h.removeEventListener("pointermove", mv);
      h.removeEventListener("pointerup", up);
      cv.classList.remove("linking");
      rub.remove();
      if (!moved) {
        live.armed = (live.armed === b.id ? null : b.id);
        sync();
        return;
      }
      const under = document.elementFromPoint(e2.clientX, e2.clientY);
      const target = under && under.closest ? under.closest(".blk") : null;
      const id = target && target.getAttribute("data-id");
      if (id && id !== b.id) connect(b.id, id);
      else if (!id) {
        connectLoose(b.id, (e2.clientX - r.left) * sx, (e2.clientY - r.top) * sy);
      }
      live.armed = null;
      sync();
    }
    h.addEventListener("pointermove", mv);
    h.addEventListener("pointerup", up);
  });
}

function bindHandles(cv: HTMLElement, el: HTMLElement, b: Block): void {
  qsa(".handle", el).forEach(function (h) {
    const side = (h.getAttribute("data-side") || "r") as Side;
    h.addEventListener("click", function (ev) {
      /* detail 0 is the keyboard pressing the button, not a mouse click. */
      if (ev.detail !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      arm(b);
    });
    h.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      ev.stopPropagation();
      arm(b);
    });
    bindHandleDrag(cv, h, b, side);
  });
}

/** Builds one block and everything you can do to it. */
export function drawBlock(cv: HTMLElement, b: Block): void {
  const el = blockEl(b);
  const kill = el.querySelector(".kill");
  if (kill) {
    kill.addEventListener("click", function (ev) {
      ev.stopPropagation();
      removeBlock(b.id);
    });
  }
  bindSelect(el, b);
  bindDrag(cv, el, b);
  bindHandles(cv, el, b);
  cv.appendChild(el);
}
