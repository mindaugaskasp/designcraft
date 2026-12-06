import type {Challenge, Stage} from "../../model/types.ts";
import {scoreAll} from "../../model/scoring.ts";
import {byId, esc, maybe, qs, view} from "../dom.ts";
import {glossify} from "../gloss.ts";
import {newBlocksHTML} from "./newblocks.ts";
import {stageResult} from "../progress.ts";
import {save, state} from "../state.ts";
import {bindCanvas, canvasHTML} from "../studio/canvas.ts";
import {onKey} from "../studio/keys.ts";
import {paintHints} from "../studio/checks.ts";
import {draftKey, histReset, live, shapeOf, startGraph, sync, syncSubmit} from "../studio/session.ts";
import {conceptHTML, numbersHTML} from "./brief.ts";
import {viewPrep} from "./prep.ts";
import {paintReview, showResult, submit} from "./result.ts";
import {bindStagebar, stagebarHTML} from "./stagebar.ts";

/* Every stage is another thing the people who own this system have asked
 * for. The ones you have built stay on the list, struck through, so the live
 * one reads as a change to something rather than as a fresh brief. */
function asksHTML(ch: Challenge, si: number, st: Stage): string {
  const done = ch.stages.slice(0, si).map(function (s) {
    return '<li class="done"><span class="mk">\u2713</span><span>' + esc(s.ask) + '</span></li>';
  }).join("");
  return '<p class="premise">' + esc(ch.premise) + '</p>' +
    '<p class="grp">What they have asked for</p>' +
    '<ul class="asks">' + done +
      '<li class="now"><span class="mk">\u25b6</span><span><b>' + esc(st.ask) + '</b> ' +
      esc(st.scenario) + '</span></li></ul>';
}

/** What the design has to hold up against: the load, the figures, the limit. */
function requirementsHTML(ch: Challenge, si: number, st: Stage): string {
  return '<section class="req">' +
    '<p class="grp">Constraints</p>' +
    numbersHTML(ch, si) +
    '<p class="note"><b>Constraint.</b> ' + esc(st.constraint) + '</p>' +
    '</section>';
}

/* A later stage opens on the diagram you drew for the one before it, so the
 * canvas says nothing has happened. The figures are the only thing that moved,
 * so light them up once on the way in, and only before you have touched the
 * stage: coming back to your own unfinished work is not news. */
function flashRequirements(ch: Challenge, si: number): void {
  if (si === 0 || stageResult(ch.id, si) || state.drafts[draftKey()]) return;
  qs(".brief .req")?.classList.add("req-new");
}

/** The left column: what you are being asked for and how it is graded. */
function briefHTML(ch: Challenge, si: number, st: Stage, hints: number): string {
  return '<div class="brief card pad">' +
    '<p class="lbl">Stage ' + (si + 1) + ' of ' + ch.stages.length + ' · ' + esc(ch.title) + '</p>' +
    '<h1>' + esc(ch.system) + '</h1>' +
    asksHTML(ch, si, st) +
    requirementsHTML(ch, si, st) +
    newBlocksHTML(ch.id, si) +
    '<details class="fold"><summary>Concepts</summary>' +
      ch.concepts.map(conceptHTML).join("") + '</details>' +
    '<p style="margin:18px 0 0"><button class="btn ghost sm" type="button" id="toPrep">Read first</button></p>' +
    '<details class="fold"><summary>Graded on <em id="tally"></em></summary>' +
      '<ul class="checks" id="checks"></ul>' +
      '<p class="grp">Traps</p><ul class="checks" id="traps"></ul></details>' +
    (hints
      ? '<div style="margin-top:14px;border-top:1px solid var(--line-soft);padding-top:12px">' +
        '<div id="hints"></div><button class="btn ghost sm" type="button" id="hintBtn"></button></div>'
      : "") +
  '</div>';
}

/** The right column: the canvas, your notes, the deep dive and the verdict. */
function studioHTML(st: Stage, si: number): string {
  return '<div class="studio">' +
    canvasHTML() +
    '<div class="card pad notes">' +
      '<div class="notes-top"><span class="lbl">Your notes</span>' +
        '<span class="nhint">Kept in this browser. Nothing here is graded.</span></div>' +
      '<textarea id="notes" spellcheck="false" placeholder="Your working notes."></textarea></div>' +
    '<div class="actions">' +
      '<button class="btn" type="button" id="submit">Submit design</button>' +
      '<button class="btn ghost" type="button" id="resetCode">' +
        esc(resetWords(si).idle) + '</button>' +
      '<span class="spacer"></span>' +
      '<span class="lbl">' + st.xp + ' XP at three stars</span>' +
    '</div>' +
    '<details class="card deep" id="deep"></details>' +
    '<div id="result"></div>' +
  '</div>';
}

/** Picks up the draft, the hints taken and the answers given before. */
function loadStage(ch: Challenge, si: number): void {
  live.ch = ch;
  live.si = si;
  live.st = ch.stages[si];
  live.gr = startGraph(ch, si);
  histReset();
  live.seq = live.gr.blocks.reduce(function (m, b) {
    const n = Number(String(b.id).replace(/\D/g, ""));
    return Math.max(m, n || 0);
  }, 0);
  const prev = stageResult(ch.id, si);
  live.graded = prev && prev.graph ? shapeOf(prev.graph) : "";
  live.hints = prev ? (prev.hints || 0) : 0;
  const same = prev && prev.answers && prev.answers.length === live.st.review.length;
  live.answers = same && prev ? prev.answers.slice() : live.st.review.map(() => null);
  live.sel = null;
  live.selEdge = null;
  live.armed = null;
}

/* The button puts back what the stage opened with, which after stage one is
 * the diagram you finished the stage before with. Saying so is the whole
 * point: "Start over" reads like an empty canvas, and it never was one. */
function resetWords(si: number): {idle: string; sure: string} {
  if (si === 0) return {idle: "Start over", sure: "Clear the canvas?"};
  return {idle: "Back to stage " + si,
    sure: "Replace this with the stage " + si + " diagram?"};
}

/** One click arms it, the second puts the stage's opening diagram back. */
function bindReset(ch: Challenge, si: number): void {
  const rc = byId<HTMLButtonElement>("resetCode");
  const words = resetWords(si);
  rc.addEventListener("click", function () {
    if (rc.dataset.sure !== "1") {
      rc.dataset.sure = "1";
      rc.textContent = words.sure;
      return;
    }
    rc.dataset.sure = "";
    rc.textContent = words.idle;
    delete state.drafts[draftKey()];
    live.gr = startGraph(ch, si);
    live.sel = null;
    live.selEdge = null;
    live.ok = si === 0 ? "Back to the starting canvas. Undo brings it back."
      : "Back to the stage " + si + " diagram. Undo brings yours back.";
    sync();
  });
}

/* Saved a moment after you stop typing, so every keystroke is not a write. */
function bindNotes(): void {
  const nt = byId<HTMLTextAreaElement>("notes");
  nt.value = state.notes[draftKey()] || "";
  let timer: number | undefined;
  nt.addEventListener("input", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      const v = nt.value;
      if (v) state.notes[draftKey()] = v;
      else delete state.notes[draftKey()];
      save();
    }, 400);
  });
}

function bindStage(ch: Challenge, si: number, hintCount: number): void {
  bindStagebar(ch);
  glossify(qs(".brief"));
  const tp = maybe("toPrep");
  if (tp) {
    tp.addEventListener("click", function () {
      viewPrep(ch);
      window.scrollTo(0, 0);
    });
  }
  bindCanvas();
  bindReset(ch, si);
  byId("submit").addEventListener("click", submit);
  syncSubmit();
  const hb = maybe<HTMLButtonElement>("hintBtn");
  if (hb) {
    hb.addEventListener("click", function () {
      if (live.hints >= hintCount) return;
      live.hints++;
      paintHints();
      save();
    });
  }
  bindNotes();
  document.addEventListener("keydown", onKey);
}

/** One stage of one exercise: brief on the left, canvas on the right. */
export function viewChallenge(ch: Challenge, si: number): void {
  if (si < 0) {
    viewPrep(ch);
    return;
  }
  loadStage(ch, si);
  const st = ch.stages[si];
  const hs = (ch.hints ? ch.hints[si] : []) || [];

  view().innerHTML =
    '<div class="wrap">' + stagebarHTML(ch, si) +
      '<div class="play">' + briefHTML(ch, si, st, hs.length) + studioHTML(st, si) + '</div>' +
    '</div>';

  bindStage(ch, si, hs.length);
  flashRequirements(ch, si);
  paintHints();
  paintReview();
  sync();
  const prev = stageResult(ch.id, si);
  if (prev) showResult(scoreAll(st, prev.graph || live.gr, prev.answers || live.answers), 0, true);
}
