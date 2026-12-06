import {byId, maybe} from "./dom.ts";
import {resetMermaid} from "./diagram.ts";

const KEY = "designcraft.theme";

/** Applies the saved choice before the first paint, so there is no flash. */
export function applySavedTheme(): void {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
  } catch { /* storage off */ }
}

function isDark(): boolean {
  const cur = document.documentElement.getAttribute("data-theme");
  return cur ? cur === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function paintButton(): void {
  const b = maybe("theme"), l = maybe("themeLabel");
  if (!b || !l) return;
  l.textContent = isDark() ? "Use light mode" : "Use dark mode";
  b.setAttribute("aria-label", l.textContent);
}

/** Wires the footer button and follows the system setting while it is unset. */
export function startTheme(onChange: () => void): void {
  paintButton();
  byId("theme").addEventListener("click", function () {
    const next = isDark() ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(KEY, next); } catch { /* storage off */ }
    paintButton();
    resetMermaid();
    onChange();
  });
  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
      paintButton();
      resetMermaid();
      onChange();
    });
  } catch { /* older Safari */ }
}
