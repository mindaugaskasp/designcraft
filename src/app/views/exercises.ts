import type {Challenge, TrackNote} from "../../model/types.ts";
import {TRACKS} from "../../content/tracks.ts";
import {esc, starHTML, view} from "../dom.ts";
import {JUNIOR, MIDS, SENIORS, chOpen, chPassed, chStars, prevInTier, stageResult} from "../progress.ts";

function stagePips(c: Challenge): string {
  return c.stages.map(function (st, si) {
    const r = stageResult(c.id, si);
    return '<span class="pip' + (r && r.stars >= 2 ? " on" : "") + '" title="' + esc(st.name) + '">' +
      (si + 1) + '</span>';
  }).join("");
}

function chCard(c: Challenge, n: number): string {
  const open = chOpen(c), passed = chPassed(c);
  const prev = prevInTier(c);
  const why = prev ? "Locked. Finish “" + prev.title + "” first."
                   : "Locked until the whole Junior track is passed.";
  const mark = passed ? '<span class="done-pill">Completed</span>'
    : open ? '<span class="stars">' + starHTML(chStars(c), c.stages.length * 3) + '</span>'
           : '<span class="lockmark" aria-hidden="true">✕</span>';
  const inner =
    '<div class="ch-top"><div class="ch-no">' + (n < 10 ? "0" : "") + n + '</div>' +
      '<h3>' + esc(c.title) + '</h3>' + mark + '</div>' +
    '<p class="ch-brief">' + esc(open ? (c.blurb || "") : why) + '</p>' +
    '<div class="ch-meta">' + (c.tags || []).map((t) => '<span class="tag">' + esc(t) + '</span>').join("") +
      '<span class="pips" style="margin-left:auto">' + stagePips(c) + '</span></div>';
  return open
    ? '<a class="ch' + (passed ? " ch-done" : "") + '" href="#' + c.id + '">' + inner + '</a>'
    : '<div class="ch ch-locked">' + inner + '</div>';
}

function soonHTML(t: TrackNote): string {
  return '<p class="grp">Written next</p>' +
    '<ul class="soon">' + t.items.map(function (i) {
      return '<li><b>' + esc(i.t) + '</b><span>' + esc(i.s) + '</span></li>';
    }).join("") + '</ul>';
}

function grid(list: Challenge[]): string {
  if (!list.length) return "";
  return '<div class="grid">' + list.map((c, i) => chCard(c, i + 1)).join("") + '</div>';
}

export function viewExercises(): void {
  view().innerHTML =
  '<div class="wrap">' +
    '<section class="band">' +
      '<div class="band-head"><h2>Junior track</h2>' +
        '<p>Three stages each. Two stars on all three opens the next exercise.</p></div>' +
      grid(JUNIOR) +
    '</section>' +
    '<section class="band">' +
      '<div class="band-head"><h2>Mid track</h2>' +
        '<p>' + esc(TRACKS[0].note) + ' Opens when all ' + JUNIOR.length + ' Junior exercises are passed.</p></div>' +
      grid(MIDS) + soonHTML(TRACKS[0]) +
    '</section>' +
    '<section class="band">' +
      '<div class="band-head"><h2>Senior track</h2>' +
        '<p>' + esc(TRACKS[1].note) + ' Opens when the Mid track is passed.</p></div>' +
      grid(SENIORS) + soonHTML(TRACKS[1]) +
    '</section>' +
  '</div>';
}
