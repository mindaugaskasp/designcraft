/* What a submission did not get. A missing row is the moment the player is
 * most likely to read something, so every one of them ends in somewhere to
 * read: what this diagram got wrong, why the row is there, the check's own
 * source when it has one, and the exercise's reading underneath either way. */

import type {ReadItem, Score} from "../../model/types.ts";
import {esc} from "../dom.ts";

function rowLink(l: {label: string; href: string} | undefined): string {
  if (!l) return "";
  return '<a class="rowread" href="' + esc(l.href) + '" target="_blank" rel="noopener">' +
    esc(l.label) + '</a>';
}

function footHTML(read: ReadItem[]): string {
  if (!read.length) return "";
  return '<p class="grp">Where to read about this</p>' +
    '<div class="gapreads">' + read.slice(0, 4).map(function (r) {
      return '<a class="gapread" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
        esc(r.t) + '<span>' + esc(r.src) + '</span></a>';
    }).join("") + '</div>';
}

export function gapsHTML(res: Score, read: ReadItem[]): string {
  const missed = res.rows.filter((r) => !r.pass);
  const broke = res.traps.filter((t) => !t.pass);
  if (!missed.length && !broke.length) {
    return '<p class="note">Every requirement met and no traps broken.</p>';
  }
  return '<p class="grp">Still missing</p><ul class="checks">' +
    broke.map((t) => '<li class="avoid broke"><span class="dot">×</span><span>' + esc(t.label) +
      (t.detail ? '<span class="near">' + esc(t.detail) + '</span>' : "") + '</span></li>').join("") +
    missed.map((r) => '<li><span class="dot"></span><span>' + esc(r.label) +
      (r.near ? '<span class="near">' + esc(r.near) + '</span>' : "") +
      (r.why ? '<span class="why">' + esc(r.why) + '</span>' : "") +
      rowLink(r.link) + '</span></li>').join("") +
    '</ul>' + footHTML(read);
}
