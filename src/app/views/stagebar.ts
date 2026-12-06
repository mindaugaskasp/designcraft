import type {Challenge} from "../../model/types.ts";
import {esc, qsa, view} from "../dom.ts";
import {chPassed, stagePassed, stageUnlocked} from "../progress.ts";
import {live} from "../studio/session.ts";
import {viewChallenge} from "./stage.ts";
import {viewPrep} from "./prep.ts";

function tabHTML(ch: Challenge, si: number, i: number): string {
  const s = ch.stages[i];
  const pass = stagePassed(ch.id, i), open = stageUnlocked(ch, i);
  return '<button type="button" class="stab' + (i === si ? " on" : "") + (open ? "" : " off") +
    '" data-stage="' + i + '"' + (open ? "" : ' disabled title="Pass stage 1 first"') + '>' +
    '<span class="stab-n">Stage ' + (i + 1) + '</span>' +
    '<span class="stab-t">' + esc(s.name) + '</span>' +
    (pass ? '<span class="stab-ok">✓</span>' : "") + '</button>';
}

/** Prep plus one tab per stage, with si = -1 meaning prep is showing. */
export function stagebarHTML(ch: Challenge, si: number): string {
  return '<div class="stagebar">' +
    '<a class="crumb" href="#exercises">← Junior track</a>' +
    '<div class="stagetabs">' +
      '<button type="button" class="stab' + (si < 0 ? " on" : "") + '" data-stage="-1">' +
        '<span class="stab-n">Prep</span><span class="stab-t">Read first</span></button>' +
      ch.stages.map((_s, i) => tabHTML(ch, si, i)).join("") +
    '</div>' +
    (chPassed(ch) ? '<span class="done-pill">Completed</span>' : "") +
  '</div>';
}

export function bindStagebar(ch: Challenge): void {
  qsa(".stab", view()).forEach(function (b) {
    b.addEventListener("click", function () {
      const i = Number(b.getAttribute("data-stage"));
      if (i < 0) {
        viewPrep(ch);
        window.scrollTo(0, 0);
        return;
      }
      if (!stageUnlocked(ch, i)) return;
      viewChallenge(ch, i);
      window.scrollTo(0, 0);
    });
  });
}

/** Swaps the bar in place, so a pass shows its tick without redrawing the stage. */
export function refreshStagebar(): void {
  if (!live.ch) return;
  const bar = view().querySelector(".stagebar");
  if (!bar) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = stagebarHTML(live.ch, live.si);
  const next = tmp.firstChild;
  if (!next) return;
  bar.replaceWith(next);
  bindStagebar(live.ch);
}
