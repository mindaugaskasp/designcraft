import type {Challenge, Prep, ReadItem} from "../../model/types.ts";
import {byId, esc, view} from "../dom.ts";
import {stageResult, stageUnlocked} from "../progress.ts";
import {state} from "../state.ts";
import {live} from "../studio/session.ts";
import {conceptHTML} from "./brief.ts";
import {bindStagebar, stagebarHTML} from "./stagebar.ts";
import {viewChallenge} from "./stage.ts";

const NO_PREP: Prep = {mins: 12, need: [], read: []};

function readHTML(r: ReadItem): string {
  return '<a class="readitem" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
    '<span class="srcpill">' + esc(r.src) + '</span><b>' + esc(r.t) + '</b>' +
    '<p>' + esc(r.why) + '</p></a>';
}

/** The furthest stage that is open, so prep sends you where you left off. */
function furthest(ch: Challenge): number {
  let go = 0;
  for (let i = 0; i < ch.stages.length; i++) if (stageUnlocked(ch, i)) go = i;
  return go;
}

function goLabel(ch: Challenge, go: number): string {
  const seen = state.drafts[ch.id + ":" + go] || stageResult(ch.id, go);
  if (seen) return "Back to stage " + (go + 1);
  return "Start stage " + (go + 1) + " · " + esc(ch.stages[go].name);
}

/** What to read before the exercise: the background, not the answer. */
export function viewPrep(ch: Challenge): void {
  live.ch = null;
  const pr = ch.prep || NO_PREP;
  const go = furthest(ch);
  view().innerHTML =
  '<div class="wrap">' +
    stagebarHTML(ch, -1) +
    '<section class="band" style="padding-top:0">' +
      '<div class="band-head"><span class="eyebrow">Prep · about ' + (pr.mins || 12) + ' minutes</span>' +
        '<h2>' + esc(ch.title) + '</h2>' +
        '<p class="prep-lead">' + esc(ch.blurb) + '</p></div>' +
      '<div class="card pad" style="display:grid;gap:22px">' +
        '<div><p class="grp" style="margin-top:0">Before you start</p>' +
          '<ul class="need">' + pr.need.map((n) => "<li>" + esc(n) + "</li>").join("") + '</ul></div>' +
        '<div><p class="grp">Reading</p><div class="readlist">' +
          pr.read.map(readHTML).join("") + '</div></div>' +
        '<div><p class="grp">Concepts in play</p>' +
          ch.concepts.map(conceptHTML).join("") + '</div>' +
        '<div class="prep-go"><button class="btn" type="button" id="prepGo">' +
          goLabel(ch, go) + '</button></div>' +
      '</div>' +
    '</section>' +
  '</div>';

  bindStagebar(ch);
  byId("prepGo").addEventListener("click", function () {
    viewChallenge(ch, go);
    window.scrollTo(0, 0);
  });
}
