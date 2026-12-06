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

function numberRow(label: string, value: string, was: Record<string, string>, first: boolean): string {
  let cls = "", pre = "";
  if (!first) {
    if (was[label] === undefined) { cls = "is-new"; pre = '<em class="ntag">new</em>'; }
    else if (was[label] !== value) { cls = "is-chg"; pre = '<s>' + esc(was[label]) + '</s>'; }
  }
  return '<li class="' + cls + '"><span>' + esc(label) + '</span><b>' + pre + esc(value) + '</b></li>';
}

/** Stages after the first show which numbers moved, and which no longer apply. */
export function numbersHTML(ch: Challenge, si: number): string {
  const st: Stage = ch.stages[si];
  const prev = si > 0 ? ch.stages[si - 1] : null;
  const was: Record<string, string> = {};
  const seen: Record<string, 1> = {};
  if (prev) prev.numbers.forEach(function (n) { was[n[0]] = n[1]; });

  const out = st.numbers.map(function (n) {
    seen[n[0]] = 1;
    return numberRow(n[0], n[1], was, !prev);
  });
  if (prev) prev.numbers.forEach(function (n) {
    if (seen[n[0]]) return;
    out.push('<li class="is-gone"><span>' + esc(n[0]) + '</span><b>' +
      '<em class="ntag drop">was</em><s>' + esc(n[1]) + '</s></b></li>');
  });
  return '<ul class="numbers">' + out.join("") + '</ul>';
}

/** The old line, struck through, next to the one that replaced it. */
export function changedNote(ch: Challenge, si: number, key: "scale" | "constraint"): string {
  const now = ch.stages[si][key] || "";
  const old = si > 0 ? (ch.stages[si - 1][key] || "") : "";
  return (old && old !== now ? '<s>' + esc(old) + '</s> ' : "") + esc(now);
}
