/* The small amount of DOM the rest of the app is allowed to assume. */

/** An element the page is built with. Missing means the shell is broken. */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error("missing element #" + id);
  return el as T;
}

/** An element that is only on some screens. */
export function maybe<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function qs<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null {
  return root.querySelector(sel) as T | null;
}

export function qsa<T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] {
  return Array.prototype.slice.call(root.querySelectorAll(sel)) as T[];
}

/** The element every screen is drawn into. */
export function view(): HTMLElement {
  return byId("view");
}

export function esc(s: unknown): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function clone<T>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T;
}

export function plural(n: number, w: string): string {
  return n + " " + w + (n === 1 ? "" : "s");
}

export function starHTML(n: number, of = 3): string {
  let s = "";
  for (let i = 0; i < of; i++) s += (i < n ? "<b>◆</b>" : "◇");
  return s;
}

export function starStr(n: number): string {
  let s = "";
  for (let i = 0; i < 3; i++) s += (i < n ? "◆" : "◇");
  return s;
}

export function isMac(): boolean {
  return /Mac|iPhone|iPad/.test((navigator.platform || "") + " " + (navigator.userAgent || ""));
}

export function pasteKey(): string {
  return isMac() ? "⌘V" : "Ctrl+V";
}

/** Scrolls an element into view if the browser can. */
export function scrollTo(el: Element | null, block: ScrollLogicalPosition = "nearest"): void {
  if (el && el.scrollIntoView) el.scrollIntoView({behavior: "smooth", block});
}
