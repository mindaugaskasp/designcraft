import {LINK_LABELS, TYPES} from "../../model/blocks.ts";
import {esc, maybe, qs} from "../dom.ts";
import {live, sync} from "./session.ts";

/* The menu drops downwards, unless that would take it past the foot of the
   canvas, where there is nothing to scroll it back into view. It hangs from
   the pill's right edge, so a link near either wall throws it outside the
   canvas, which clips it: slide it back in by however much it overhangs. */
function placeMenu(menu: HTMLDivElement): void {
  menu.classList.remove("up");
  menu.style.transform = "";
  const cv = maybe("canvas");
  if (!cv) return;
  if (menu.getBoundingClientRect().bottom > cv.getBoundingClientRect().bottom) {
    menu.classList.add("up");
  }
  const wall = (cv.closest(".canvas-scroll") || cv).getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const dx = Math.max(0, wall.left + 4 - m.left) - Math.max(0, m.right - wall.right + 4);
  if (dx) menu.style.transform = "translateX(" + Math.round(dx) + "px)";
}

interface Editor {
  box: HTMLSpanElement;
  input: HTMLInputElement;
  more: HTMLButtonElement;
  menu: HTMLDivElement;
}

/* Type anything; the arrow beside it opens the words the exercises use. */
function buildEditor(value: string): Editor {
  const box = document.createElement("span");
  box.className = "wbox";
  const input = document.createElement("input");
  input.type = "text";
  input.className = "wedit";
  input.maxLength = 24;
  input.value = value;
  input.placeholder = "what travels here";
  input.setAttribute("aria-label", "What travels along this link");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "wmore";
  more.textContent = "▾";
  more.title = "Pick from the usual words";
  more.setAttribute("aria-label", "Pick from the usual link labels");
  const menu = document.createElement("div");
  menu.className = "wmenu";
  menu.hidden = true;
  menu.innerHTML = LINK_LABELS
    .map((l) => '<button type="button" data-l="' + esc(l) + '">' + esc(l || "no label") + '</button>')
    .join("");
  box.appendChild(input);
  box.appendChild(more);
  box.appendChild(menu);
  return {box, input, more, menu};
}

/** Stops a click inside the editor from reaching the canvas behind it. */
function swallow(el: Element, events: string[]): void {
  events.forEach((n) => el.addEventListener(n, (ev) => ev.stopPropagation()));
}

/** Label a link in place: double-click the pill and type. */
export function labelInline(i: number): void {
  const ed = live.gr.edges[i];
  if (!ed) return;
  const pill = qs('.canvas .wire-lbl[data-edge="' + i + '"]');
  if (!pill || pill.querySelector(".wedit")) return;
  const lab = pill.querySelector(".wlab");
  if (!lab) return;

  const {box, input, more, menu} = buildEditor(ed.label || "");
  pill.classList.add("editing");
  lab.parentNode?.replaceChild(box, lab);
  input.focus();
  input.select();

  let done = false;
  function close(keep: boolean): void {
    if (done) return;
    done = true;
    if (keep) ed.label = String(input.value || "").trim();
    live.selEdge = i;
    live.sel = null;
    sync();
  }

  swallow(box, ["pointerdown", "click", "dblclick"]);
  more.addEventListener("mousedown", (ev) => ev.preventDefault());
  more.addEventListener("click", function () {
    menu.hidden = !menu.hidden;
    if (!menu.hidden) placeMenu(menu);
    input.focus();
  });
  menu.addEventListener("mousedown", (ev) => ev.preventDefault());
  menu.addEventListener("click", function (ev) {
    const b = (ev.target as Element).closest("[data-l]");
    if (!b) return;
    input.value = b.getAttribute("data-l") || "";
    close(true);
  });
  input.addEventListener("keydown", function (ev) {
    ev.stopPropagation();
    if (ev.key === "Enter") { ev.preventDefault(); close(true); }
    else if (ev.key === "Escape") { ev.preventDefault(); close(false); }
  });
  input.addEventListener("blur", function () {
    setTimeout(function () {
      if (!menu.hidden && document.activeElement !== input) return;
      close(true);
    }, 120);
  });
}

/** Name a block in place: double-click swaps the name line for an input. */
export function nameInline(id: string): void {
  const b = live.gr.blocks.filter((x) => x.id === id)[0];
  if (!b) return;
  const el = qs('.blk[data-id="' + b.id + '"]');
  if (!el || el.querySelector(".bedit")) return;
  const slot = el.querySelector(".bn");
  if (!slot) return;

  const inp = document.createElement("input");
  inp.type = "text";
  inp.className = "bedit";
  inp.maxLength = 28;
  inp.value = b.name || "";
  inp.placeholder = "name it";
  inp.setAttribute("aria-label", "Name for this " + TYPES[b.type].name);
  slot.parentNode?.replaceChild(inp, slot);
  inp.focus();
  inp.select();

  let done = false;
  function close(keep: boolean): void {
    if (done) return;
    done = true;
    if (keep) b.name = inp.value.trim();
    live.sel = b.id;
    live.selEdge = null;
    sync();
  }
  swallow(inp, ["pointerdown", "click", "dblclick"]);
  inp.addEventListener("keydown", function (ev) {
    ev.stopPropagation();
    if (ev.key === "Enter") { ev.preventDefault(); close(true); }
    else if (ev.key === "Escape") { ev.preventDefault(); close(false); }
  });
  inp.addEventListener("blur", () => close(true));
}
