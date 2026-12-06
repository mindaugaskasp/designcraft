import type {GlossEntry} from "../content/glossary.ts";
import {GLOSS} from "../content/glossary.ts";
import {qsa} from "./dom.ts";

/* Inside these, a term is already code, a control or a heading of its own. */
const SKIP: Record<string, 1> = {
  SCRIPT: 1, STYLE: 1, BUTTON: 1, INPUT: 1, TEXTAREA: 1, SELECT: 1, OPTION: 1,
  CODE: 1, PRE: 1, SVG: 1, S: 1,
};

function skipped(node: Node, root: Element): boolean {
  let p = node.parentNode as Element | null;
  while (p && p !== root) {
    if (SKIP[p.nodeName]) return true;
    const cl = p.classList;
    if (cl && (cl.contains("gl") || cl.contains("blk") || cl.contains("is-gone"))) return true;
    p = p.parentNode as Element | null;
  }
  return false;
}

/** Wraps one match in its term and the button that explains it. */
function annotate(node: Text, g: GlossEntry, at: number, word: string): Text {
  const rest = node.splitText(at);
  rest.nodeValue = (rest.nodeValue || "").slice(word.length);
  const span = document.createElement("span");
  span.className = "gl";
  span.appendChild(document.createTextNode(word));
  const b = document.createElement("button");
  b.type = "button";
  b.className = "gl-i";
  b.textContent = "i";
  b.setAttribute("data-tip", g.tip);
  b.setAttribute("aria-label", g.k + ": " + g.tip);
  span.appendChild(b);
  rest.parentNode?.insertBefore(span, rest);
  return rest;
}

/** Annotates the first mention of each term inside one card. */
export function glossify(root: Element | null): void {
  if (!root || !document.createTreeWalker) return;
  if (root.getAttribute("data-glossed")) return;
  root.setAttribute("data-glossed", "1");

  const seen: Record<string, 1> = {};
  const nodes: Text[] = [];
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let n: Node | null;
  while ((n = w.nextNode())) nodes.push(n as Text);

  nodes.forEach(function (node) {
    if (!node.nodeValue || !node.nodeValue.trim()) return;
    if (skipped(node, root)) return;
    let cur = node;
    GLOSS.forEach(function (g) {
      if (seen[g.k] || !cur.nodeValue) return;
      const m = g.re.exec(cur.nodeValue);
      if (!m) return;
      const before = cur.nodeValue.charAt(m.index - 1);
      if (g.num && (before === "," || before === "." || /\d/.test(before))) return;
      seen[g.k] = 1;
      cur = annotate(cur, g, m.index, m[0]);
    });
  });
}

/** One tip open at a time, anywhere on the page. */
export function startGloss(): void {
  document.addEventListener("click", function (ev) {
    const t = ev.target as Element | null;
    const b = t && t.closest ? t.closest(".gl-i") : null;
    qsa(".gl-i.open").forEach(function (n) { if (n !== b) n.classList.remove("open"); });
    if (b) {
      ev.preventDefault();
      ev.stopPropagation();
      b.classList.toggle("open");
    }
  });
}
