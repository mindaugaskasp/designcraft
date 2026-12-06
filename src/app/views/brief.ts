import type {Challenge, Concept, Stage} from "../../model/types.ts";
import {esc} from "../dom.ts";

/** A concept title is the way out to the reading on it. */
export function conceptHTML(k: Concept): string {
  const head = k.link
    ? '<a class="chead" href="' + esc(k.link.href) + '" target="_blank" rel="noopener" title="' +
      esc(k.link.label) + '">' + esc(k.name) + '<span class="cout" aria-hidden="true">↗</span>' +
      '<span class="sr">, opens ' + esc(k.link.label) + '</span></a>'
    : '<b>' + esc(k.name) + '</b>';
  return '<div class="concept">' + head + '<p>' + esc(k.text) + '</p></div>';
}

/* A row marks itself only when a figure that was already there has moved, and
 * keeps the old value under it. A figure this stage introduces is not a change
 * to anything, and a page where every row is marked marks nothing. */
function numberRow(label: string, value: string, before: string | undefined): string {
  const moved = before !== undefined && before !== value;
  return '<li class="' + (moved ? "moved" : "") + '">' +
    '<span>' + esc(label) + '</span><b>' + esc(value) +
    (moved ? '<s>was ' + esc(before) + '</s>' : "") + '</b></li>';
}

/** The figures the design has to hold up against. */
export function numbersHTML(ch: Challenge, si: number): string {
  const st: Stage = ch.stages[si];
  const prev = si > 0 ? ch.stages[si - 1] : null;
  const was: Record<string, string> = {};
  if (prev) prev.numbers.forEach(function (n) { was[n[0]] = n[1]; });
  const here: Record<string, 1> = {};

  const rows = st.numbers.map(function (n) {
    here[n[0]] = 1;
    return numberRow(n[0], n[1], prev ? was[n[0]] : n[1]);
  });
  /* Figures the stage before had and this one does not: one quiet line, not a
     row each, because they are no longer something to design against. */
  const dropped = prev ? prev.numbers.filter((n) => !here[n[0]]).map((n) => n[0]) : [];
  return '<ul class="numbers">' + rows.join("") + '</ul>' +
    (dropped.length
      ? '<p class="dropped">No longer in play: ' + esc(dropped.join(", ")) + '.</p>'
      : "");
}
