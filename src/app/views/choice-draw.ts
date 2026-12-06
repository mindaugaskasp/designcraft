/* A drawing task on a choices set runs on the same canvas as the exercises,
   with no stars that count and nothing to unlock. */

import type {Challenge, PickSet, Score, Stage} from "../../model/types.ts";
import {toMermaid} from "../../model/mermaid.ts";
import {scoreAll} from "../../model/scoring.ts";
import {byId, esc, maybe, qs, view} from "../dom.ts";
import {draw} from "../diagram.ts";
import {glossify} from "../gloss.ts";
import {save, state} from "../state.ts";
import {bindCanvas, canvasHTML} from "../studio/canvas.ts";
import {onKey} from "../studio/keys.ts";
import {paintChecks} from "../studio/checks.ts";
import {draftKey, histReset, live, startGraph, sync} from "../studio/session.ts";
import {numbersHTML} from "./brief.ts";

/* Built once per set: the same object every visit, so drafts key off one id. */
const cache: Record<string, Challenge> = {};

function pickChallengeOf(p: PickSet): Challenge {
  const found = cache[p.id];
  if (found) return found;
  const d = p.draw as NonNullable<PickSet["draw"]>;
  const stage: Stage = {
    name: d.name, xp: 0, judgeWeight: 0, ask: d.goal, scenario: d.scenario,
    numbers: d.numbers, constraint: d.constraint, allowed: d.allowed,
    checks: d.checks, traps: d.traps || [], review: [], solution: d.solution,
    debrief: d.debrief,
  };
  cache[p.id] = {
    id: "choice-" + p.id, title: p.title, system: d.name, premise: d.goal,
    concepts: [], seed: d.seed, stages: [stage],
  };
  return cache[p.id];
}

function drawFails(p: PickSet): number {
  const r = state.picks[p.id];
  return (r && r.drawFails) || 0;
}

function gapsHTML(res: Score): string {
  const missed = res.rows.filter((r) => !r.pass);
  const broke = res.traps.filter((t) => !t.pass);
  if (!missed.length && !broke.length) {
    return '<p class="note">Every requirement met and no traps broken.</p>';
  }
  return '<p class="grp">Still missing</p><ul class="checks">' +
    broke.map((t) => '<li class="avoid broke"><span class="dot">×</span><span>' + esc(t.label) +
      (t.detail ? '<span class="near">' + esc(t.detail) + '</span>' : "") + '</span></li>').join("") +
    missed.map((r) => '<li><span class="dot"></span><span>' + esc(r.label) +
      (r.why ? '<span class="why">' + esc(r.why) + '</span>' : "") + '</span></li>').join("") +
    '</ul>';
}

function showDrawResult(p: PickSet, res: Score): void {
  const st = live.st as Stage;
  const broke = res.traps.filter((t) => !t.pass).length;
  const showRef = res.diagramOk || drawFails(p) >= 3;
  byId("result").innerHTML =
  '<div class="card pad result' + (res.diagramOk ? " pass" : "") + '">' +
    '<div class="verdict"><h3>' + (res.diagramOk ? "That works" : "Not there yet") + '</h3></div>' +
    '<div class="bd">' +
      '<div><b>' + Math.round(res.structure * 100) + '%</b><span>Structure</span></div>' +
      '<div><b>' + (res.trapsOk ? "clean" : broke + " broken") + '</b><span>Traps</span></div>' +
    '</div>' +
    gapsHTML(res) +
    '<p class="note" style="margin-top:16px">' + esc(st.debrief) + '</p>' +
    (showRef
      ? '<details class="ref"><summary>Reference answer</summary>' +
        '<p class="note">One way to draw it.</p><div class="refstage" id="refstage"></div></details>'
      : "") +
  '</div>';
  const det = qs<HTMLDetailsElement>(".ref");
  if (det) {
    det.addEventListener("toggle", function () {
      if (det.open) draw(toMermaid(st.solution), maybe("refstage"));
    });
  }
  glossify(byId("result"));
}

function submitDraw(p: PickSet): void {
  if (!live.gr.edges.length) return;
  const res = scoreAll(live.st as Stage, live.gr, []);
  const r = state.picks[p.id] || (state.picks[p.id] = {answers: []});
  if (!res.diagramOk) r.drawFails = (r.drawFails || 0) + 1;
  r.drawOk = r.drawOk || res.diagramOk;
  if (live.ch) state.seen[live.ch.id + ":0"] = 1;
  save();
  paintChecks();
  showDrawResult(p, res);
  const el = maybe("result");
  if (el && el.scrollIntoView) el.scrollIntoView({behavior: "smooth", block: "nearest"});
}

function briefHTML(p: PickSet, ch: Challenge, st: Stage): string {
  return '<div class="brief card pad">' +
    '<p class="lbl"><a href="#choice-' + p.id + '">← ' + esc(p.title) + '</a></p>' +
    '<h1>' + esc(st.name) + '</h1>' +
    '<p class="grp">Context</p>' +
    '<p class="goal">' + esc(st.ask) + '</p>' +
    '<p class="scenario">' + esc(st.scenario) + '</p>' +
    '<p class="grp">Requirements</p>' +
    numbersHTML(ch, 0) +
    '<p class="note"><b>Constraint.</b> ' + esc(st.constraint) + '</p>' +
    '<p class="grp">What this is graded on · <span id="tally"></span></p>' +
    '<ul class="checks" id="checks"></ul>' +
    '<p class="grp">Traps</p><ul class="checks" id="traps"></ul>' +
  '</div>';
}

function bindDrawStage(p: PickSet, ch: Challenge): void {
  glossify(qs(".brief"));
  bindCanvas();
  const rc = byId<HTMLButtonElement>("resetCode");
  rc.addEventListener("click", function () {
    if (rc.dataset.sure !== "1") {
      rc.dataset.sure = "1";
      rc.textContent = "Discard this diagram?";
      return;
    }
    rc.dataset.sure = "";
    rc.textContent = "Start over";
    delete state.drafts[draftKey()];
    live.gr = startGraph(ch, 0);
    live.sel = null;
    live.selEdge = null;
    sync();
  });
  byId("submit").addEventListener("click", function () { submitDraw(p); });
  document.addEventListener("keydown", onKey);
}

export function viewPickDraw(p: PickSet): void {
  const ch = pickChallengeOf(p), st = ch.stages[0];
  live.ch = ch;
  live.si = 0;
  live.st = st;
  live.gr = startGraph(ch, 0);
  histReset();
  live.seq = live.gr.blocks.reduce(function (m, b) {
    const n = Number(String(b.id).replace(/\D/g, ""));
    return Math.max(m, n || 0);
  }, 0);
  live.hints = 0;
  live.answers = [];
  live.sel = null;
  live.selEdge = null;
  live.armed = null;

  view().innerHTML =
  '<div class="wrap"><div class="play">' +
    briefHTML(p, ch, st) +
    '<div class="studio">' +
      canvasHTML() +
      '<div class="actions">' +
        '<button class="btn" type="button" id="submit">Submit design</button>' +
        '<button class="btn ghost" type="button" id="resetCode">Start over</button>' +
        '<span class="spacer"></span>' +
        '<span class="lbl">Nothing here counts towards a track</span>' +
      '</div>' +
      '<div id="result"></div>' +
    '</div>' +
  '</div></div>';

  bindDrawStage(p, ch);
  sync();
}
