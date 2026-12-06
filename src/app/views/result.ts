import type {Challenge, Question, Score, Stage, Wiring} from "../../model/types.ts";
import {toMermaid} from "../../model/mermaid.ts";
import {DEFAULT_JUDGE_WEIGHT, scoreAll} from "../../model/scoring.ts";
import {byId, clone, esc, maybe, plural, qs, starHTML} from "../dom.ts";
import {draw} from "../diagram.ts";
import {glossify} from "../gloss.ts";
import {gapsHTML} from "./gaps.ts";
import {MIDS, SENIORS, chPassed, stagePassed, tier, tierOf} from "../progress.ts";
import {renderRank} from "../rank.ts";
import {save, state} from "../state.ts";
import {deepOpen, failCount, paintChecks, paintHints, revealed} from "../studio/checks.ts";
import {live, shapeOf, sync, syncSubmit} from "../studio/session.ts";
import {refreshStagebar} from "./stagebar.ts";
import {viewChallenge} from "./stage.ts";

/** XP won by the last submission, shown on its card. */
let lastDelta = 0;

/** Writes the submission into the save, keeping your best of each stage. */
function commit(res: Score): void {
  const ch = live.ch as Challenge, si = live.si, st = live.st as Stage;
  const earned = res.stars >= 2 ? Math.round(st.xp * res.stars / 3) : 0;
  const r = state.results[ch.id] || (state.results[ch.id] = {stages: {}});
  if (!r.stages) r.stages = {};
  const prev = r.stages[si];
  lastDelta = Math.max(0, earned - (prev ? prev.xp : 0));
  r.stages[si] = {
    fails: ((prev && prev.fails) || 0) + (res.diagramOk ? 0 : 1),
    stars: Math.max(res.stars, prev ? prev.stars : 0),
    xp: Math.max(earned, prev ? prev.xp : 0),
    hints: live.hints,
    answers: live.answers.slice(),
    judge: res.answered ? res.judge : (prev ? prev.judge : 0),
    graph: clone(live.gr),
  };
  state.xp += lastDelta;
  state.seen[ch.id + ":" + si] = 1;
  if (res.diagramOk) state.deep[ch.id + ":" + si] = 1;
  if (si === 0 && res.trapsOk && res.stars >= 2) state.flags.sized = true;
  save();
  renderRank();
  refreshStagebar();
  paintChecks();
}

function verdictOf(res: Score): string {
  if (!res.answered && res.diagramOk) return "Diagram accepted";
  if (res.stars === 3) return "Right-sized";
  if (res.stars === 2) return "Passed, with a gap";
  if (res.stars === 1) return res.coreOk ? "Half a system" : "A required piece is missing";
  return "Not a system yet";
}

/** What the pass opened: the next stage, the next exercise, or the next track. */
function unlockHTML(res: Score, ch: Challenge, si: number): string {
  if (res.stars < 2) return "";
  const nextStage = si + 1 < ch.stages.length;
  if (nextStage) {
    if (!stagePassed(ch.id, si)) return "";
    return '<div class="unlock">Stage ' + (si + 2) + ' is open. It starts from the system you just built.' +
      ' <button class="btn sm" type="button" id="goNext">Go to stage ' + (si + 2) + '</button></div>';
  }
  if (!chPassed(ch)) return "";
  const tl = tier(tierOf(ch)), ti = tl.indexOf(ch);
  const nextCh = ti + 1 < tl.length ? tl[ti + 1] : null;
  if (nextCh) {
    return '<div class="unlock">Exercise complete. <a class="btn sm" href="#' + nextCh.id + '">Next: ' +
      esc(nextCh.title) + '</a></div>';
  }
  if (tierOf(ch) === "junior" && MIDS.length) {
    return '<div class="unlock">That is the whole Junior track. <a class="btn sm" href="#' + MIDS[0].id +
      '">Start Mid: ' + esc(MIDS[0].title) + '</a></div>';
  }
  if (tierOf(ch) === "mid" && SENIORS.length) {
    return '<div class="unlock">That is the whole Mid track. <a class="btn sm" href="#' + SENIORS[0].id +
      '">Start Senior: ' + esc(SENIORS[0].title) + '</a></div>';
  }
  return '<div class="unlock">That is every exercise written so far. More are on the way.</div>';
}

function deepNoteHTML(res: Score): string {
  if (res.answered) return "";
  return '<div class="unlock" style="border-color:var(--warn);background:var(--warn-soft)">' +
    (res.diagramOk
      ? '<b>The deep dive is open.</b> It is the last step of this stage. ' +
        'Answer it below and submit again for your grade.'
      : '<b>The deep dive opens once a submitted diagram meets the requirements.</b> ' +
        'Until then one star is the ceiling.') +
    '</div>';
}

/* The reference answer stays shut until you have passed, or tried three times. */
function refHTML(res: Score): string {
  if (!(res.diagramOk || res.stars >= 2 || failCount() >= 3)) return "";
  return '<details class="ref"><summary>Reference answer</summary>' +
    '<p class="note">One way to draw it. The grader checks the decisions, not the layout.</p>' +
    '<div class="refstage" id="refstage"></div>' +
    '<button class="btn ghost sm" type="button" id="loadRef" style="margin-top:10px">' +
    'Load onto the canvas</button></details>';
}

function scoreBarHTML(res: Score, st: Stage): string {
  const broke = res.traps.filter((t) => !t.pass).length;
  return '<div class="bd">' +
    '<div><b>' + Math.round(res.structure * 100) + '%</b><span>Structure</span></div>' +
    '<div><b>' + (res.answered ? res.right + "/" + st.review.length : "—") + '</b>' +
      '<span>Deep dive · ' + Math.round(res.jw * 100) + '%</span></div>' +
    '<div><b>' + (res.trapsOk ? "clean" : broke + " broken") + '</b><span>Traps</span></div>' +
  '</div>';
}

/* An unfinished arrow was on the canvas when this was graded, and the grader
 * never saw it. Said here so nobody reads the verdict wondering why. */
function openNoteHTML(gr: Wiring): string {
  const n = (gr.edges || []).filter((e) => !e.to).length;
  if (!n) return "";
  return '<div class="unlock" style="border-color:var(--warn);background:var(--warn-soft)">' +
    '<b>' + plural(n, "arrow") + ' left unfinished.</b> ' +
    (n === 1 ? "It was" : "They were") + ' not graded. Join the open end to a block ' +
    'and submit again.</div>';
}

function bindResult(ch: Challenge, si: number, st: Stage): void {
  const gn = maybe("goNext");
  if (gn) {
    gn.addEventListener("click", function () {
      viewChallenge(ch, si + 1);
      window.scrollTo(0, 0);
    });
  }
  const det = qs<HTMLDetailsElement>(".ref");
  if (det) {
    det.addEventListener("toggle", function () {
      if (det.open) draw(toMermaid(st.solution), maybe("refstage"));
    });
  }
  const lr = maybe<HTMLButtonElement>("loadRef");
  if (lr) {
    lr.addEventListener("click", function () {
      if (lr.dataset.sure !== "1") {
        lr.dataset.sure = "1";
        lr.textContent = "This replaces your diagram. Click again";
        return;
      }
      live.gr = clone(st.solution);
      live.sel = null;
      live.selEdge = null;
      sync();
      window.scrollTo({top: 0, behavior: "smooth"});
    });
  }
}

/* Nothing has been submitted yet, so there is no verdict to lead with. The
 * card still appears, holding the one thing that is true: a deep dive exists,
 * it is worth this much, and a diagram has to hold up before it opens. */
export function showWaiting(): void {
  const el = maybe("result");
  if (!el || !live.st) return;
  el.innerHTML = '<div class="card pad result waiting">' +
    '<details class="deep" id="deep"></details></div>';
  paintReview();
}

/** The verdict card. `quiet` marks a result carried over from a past visit. */
export function showResult(res: Score, delta: number, quiet: boolean,
  gr: Wiring = live.gr): void {
  const ch = live.ch as Challenge, st = live.st as Stage, si = live.si;
  const opening = !res.answered && res.diagramOk;

  byId("result").innerHTML =
  '<div class="card pad result' + (res.stars >= 2 ? " pass" : "") + '">' +
    '<div class="verdict">' + (opening ? "" : '<span class="bigstars">' + starHTML(res.stars) + '</span>') +
      '<h3>' + verdictOf(res) + '</h3>' +
      (delta > 0 ? '<span class="xp-won">+' + delta + ' XP</span>' : "") + '</div>' +
    scoreBarHTML(res, st) +
    openNoteHTML(gr) +
    unlockHTML(res, ch, si) +
    deepNoteHTML(res) +
    gapsHTML(res, (ch.prep && ch.prep.read) || []) +
    '<details class="deep" id="deep"></details>' +
    '<p class="note" style="margin-top:16px">' + esc(st.debrief) + '</p>' +
    refHTML(res) +
    (quiet ? '<p class="lbl">Your last result. Change the canvas and submit again to beat it.</p>' : "") +
  '</div>';

  paintReview();
  bindResult(ch, si, st);
  glossify(byId("result"));
}

/** Grades what is on the canvas and writes the result down. */
export function submit(): void {
  if (!live.gr.edges.length) {
    byId("result").innerHTML =
      '<div class="card pad result" style="border-left-color:var(--warn)"><h3>Nothing to grade</h3>' +
      '<p class="note">Link at least two blocks first.</p></div>';
    return;
  }
  const res = scoreAll(live.st as Stage, live.gr, deepOpen() ? live.answers : null);
  live.graded = shapeOf(live.gr);
  commit(res);
  paintHints();
  showResult(res, lastDelta, false);
  syncSubmit();
  /* The deep dive is the next thing to do the moment it opens, so go there
   * rather than to the verdict whose headline the player has already read. */
  const to = maybe(deepOpen() && !res.answered ? "deep" : "result");
  if (to && to.scrollIntoView) to.scrollIntoView({behavior: "smooth", block: "nearest"});
}

/* ---------- the deep dive ---------- */

function questionHTML(q: Question, qi: number, showWhy: boolean): string {
  return '<div class="q"><h4>' + esc(q.q) + '</h4>' +
    (q.code ? '<pre class="qcode"><code>' + esc(q.code) + '</code></pre>' : "") +
    q.options.map(function (o, oi) {
    const chosen = live.answers[qi] === oi;
    let cls = "opt";
    if (showWhy) {
      cls += " locked";
      if (o.ok) cls += " right";
      else if (chosen) cls += " wrong";
    }
    return '<label class="' + cls + '"><input type="radio" name="q' + qi + '" value="' + oi + '"' +
      (chosen ? " checked" : "") + '>' +
      '<span>' + esc(o.t) + ((showWhy && (o.ok || chosen)) ? '<span class="exp">' + esc(o.why) + '</span>' : "") +
      '</span></label>';
  }).join("") + '</div>';
}

function bindAnswers(box: HTMLElement): void {
  box.addEventListener("change", function (e) {
    const t = e.target as HTMLInputElement;
    if (!t.name || !/^q\d+$/.test(t.name)) return;
    live.answers[Number(t.name.slice(1))] = Number(t.value);
    const r = live.ch ? state.results[live.ch.id] : null;
    if (r && r.stages && r.stages[live.si]) r.stages[live.si].answers = live.answers.slice();
    save();
    const tag = box.querySelector("summary em");
    const left = box.querySelector(".deep-send .lbl");
    const send = maybe<HTMLButtonElement>("sendAnswers");
    const n = live.answers.filter((a) => a == null).length;
    if (tag) tag.textContent = n ? n + " left" : "all answered";
    if (left) left.textContent = n ? n + " still to answer" : "";
    if (send) send.disabled = n > 0;
    syncSubmit();
  });
}

/** The questions under the canvas: the judgement half of the grade. */
export function paintReview(): void {
  const st = live.st;
  const box = maybe<HTMLDetailsElement>("deep");
  if (!box || !st) return;
  const pct = Math.round((st.judgeWeight || DEFAULT_JUDGE_WEIGHT) * 100);
  if (!deepOpen()) {
    box.open = false;
    box.innerHTML = '<summary>Deep dive \u00b7 ' + pct + '% of the score</summary>' +
      '<div class="deep-body"><p class="lbl" style="margin:0">' +
      'Opens once a submitted diagram meets the requirements.</p></div>';
    return;
  }
  const all = live.answers.every((a) => a != null);
  const left = live.answers.filter((a) => a == null).length;
  /* Opened for the player the first time it is available, and theirs after. */
  if (box.dataset.armed !== "1") {
    box.open = true;
    box.dataset.armed = "1";
  }
  box.innerHTML =
    '<summary>Deep dive \u00b7 answer why this approach works \u00b7 ' + pct + '% of the score' +
    (all ? "" : '<em>' + left + ' left</em>') + '</summary>' +
    '<div class="deep-body">' +
    st.review.map((q, qi) => questionHTML(q, qi, revealed() && all)).join("") +
    '<div class="deep-send"><button class="btn" type="button" id="sendAnswers"' +
    (all ? "" : " disabled") + '>Submit answers</button>' +
    (all ? "" : '<span class="lbl">' + left + ' still to answer</span>') + '</div>' +
    '</div>';

  bindAnswers(box);
  const send = maybe<HTMLButtonElement>("sendAnswers");
  if (send) send.addEventListener("click", submit);
  glossify(box);
}
