import {qs} from "../dom.ts";
import {clampBlock} from "./geometry.ts";
import {copyBlock, pasteBlock, removeBlock} from "./edit.ts";
import {live, redoStep, sync, undoStep} from "./session.ts";

/** Where the keyboard is, and so which shortcuts apply. */
interface Focus {
  onBlock: boolean;
  onBoard: boolean;
  onEditor: boolean;
  typing: boolean;
}

function focusNow(): Focus {
  const ae = document.activeElement as HTMLElement | null;
  const onBlock = !!(ae && ae.classList && ae.classList.contains("blk"));
  const onBoard = onBlock || ae === document.body || !!(ae && ae.id === "canvas");
  const onLabel = !!(ae && ae.closest && ae.closest(".wire-lbl"));
  const tag = ae && ae.tagName;
  const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!(ae && ae.isContentEditable);
  return {onBlock, onBoard, onEditor: onBoard || onLabel, typing};
}

/* Undo and redo work anywhere on the board or on a label, but never while a
   field has the keyboard: there the browser's own undo belongs to the text. */
function history(k: string, e: KeyboardEvent, f: Focus): boolean {
  if (!f.onEditor || f.typing) return false;
  if (k === "z") {
    if (e.shiftKey) redoStep(); else undoStep();
    return true;
  }
  if (k === "y") {
    redoStep();
    return true;
  }
  return false;
}

function clipboard(k: string, f: Focus): boolean {
  if (k === "c" && f.onBlock && live.sel) { copyBlock(); return true; }
  if (k === "v" && f.onBoard && live.clip) { pasteBlock(); return true; }
  if (k === "d" && f.onBlock && live.sel) { copyBlock(); pasteBlock(); return true; }
  return false;
}

/** Returns true when the shortcut was handled here. */
function shortcut(e: KeyboardEvent, f: Focus): boolean {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return false;
  const k = (e.key || "").toLowerCase();
  return history(k, e, f) || clipboard(k, f);
}

/** Arrow keys nudge the selected block; Shift makes the step bigger. */
function nudge(e: KeyboardEvent): void {
  const b = live.gr.blocks.filter((x) => x.id === live.sel)[0];
  if (!b) return;
  const d = e.shiftKey ? 26 : 13;
  if (e.key === "ArrowLeft") b.x -= d;
  if (e.key === "ArrowRight") b.x += d;
  if (e.key === "ArrowUp") b.y -= d;
  if (e.key === "ArrowDown") b.y += d;
  clampBlock(b);
  sync();
  const n = qs('.blk[data-id="' + b.id + '"]');
  if (n) n.focus();
}

export function onKey(e: KeyboardEvent): void {
  if (!live.ch || !document.getElementById("canvas")) return;
  if (e.key === "Escape") {
    live.armed = null; live.sel = null; live.selEdge = null;
    sync();
    return;
  }
  const f = focusNow();
  if (shortcut(e, f)) { e.preventDefault(); return; }

  if ((e.key === "Delete" || e.key === "Backspace") && f.onEditor && !f.typing) {
    e.preventDefault();
    if (live.selEdge != null && live.gr.edges[live.selEdge]) {
      live.gr.edges.splice(live.selEdge, 1);
      live.selEdge = null; live.sel = null;
      sync();
    } else if (live.sel) {
      removeBlock(live.sel);
    }
    return;
  }

  if (f.onBlock && /^Arrow/.test(e.key) && live.sel) {
    e.preventDefault();
    nudge(e);
  }
}
