import {scoreAll} from "../../model/scoring.ts";
import {byId, esc, maybe, plural} from "../dom.ts";
import {glossify} from "../gloss.ts";
import {stageResult} from "../progress.ts";
import {state} from "../state.ts";
import {live} from "./session.ts";

function key(): string {
  return (live.ch ? live.ch.id : "") + ":" + live.si;
}

/** What a stage is graded on stays hidden until the first submission. */
export function revealed(): boolean {
  return !!state.seen[key()];
}

/* The deep dive is the last step: it opens only once a submitted diagram holds up. */
export function deepOpen(): boolean {
  if (!live.ch) return false;
  if (state.deep[key()]) return true;
  const s = stageResult(live.ch.id, live.si);
  return !!(s && s.answers && s.answers.length && s.answers.every((a) => a != null));
}

export function failCount(): number {
  if (!live.ch) return 0;
  const s = stageResult(live.ch.id, live.si);
  return (s && s.fails) || 0;
}

/* Arrows with one end still in mid-air. They sit on the canvas and not in the
 * system, so the panel counts them rather than let one pass for a decision. */
function openEdges(): number {
  return live.gr.edges.filter((e) => !e.to).length;
}

function openRowHTML(): string {
  const n = openEdges();
  if (!n) return "";
  return '<li class="open-row"><span class="dot">!</span><span>' +
    plural(n, "arrow") + ' unfinished, so left out of the grade.</span></li>';
}

function openTally(): string {
  const n = openEdges();
  return n ? " · " + n + " unfinished" : "";
}

function hiddenChecks(rows: number, core: number, traps: number): void {
  byId("checks").innerHTML = openRowHTML() +
    '<li class="hidden-row"><span class="dot">?</span><span>' +
    plural(rows, "check") + ', ' + core + ' of them required. You see them after your first submission.' +
    '</span></li>';
  byId("traps").innerHTML =
    '<li class="hidden-row"><span class="dot">?</span><span>' +
    plural(traps, "thing") + ' this stage is watching you not to do.</span></li>';
  byId("tally").textContent = "after you submit" + openTally();
}

/** What the current diagram passes, as the player draws it. */
export function paintChecks(): void {
  if (!live.st) return;
  const res = scoreAll(live.st, live.gr, null);
  if (!revealed()) {
    hiddenChecks(res.rows.length, res.rows.filter((r) => r.core).length, res.traps.length);
    return;
  }
  byId("checks").innerHTML = openRowHTML() + res.rows.map(function (r) {
    return '<li class="' + (r.pass ? "met " : "") + (r.core ? "core" : "") + '">' +
      '<span class="dot">' + (r.pass ? "✓" : "") + '</span>' +
      '<span>' + esc(r.label) + (r.near ? '<span class="near">' + esc(r.near) + '</span>' : "") +
      '</span></li>';
  }).join("");
  byId("traps").innerHTML = res.traps.map(function (t) {
    return '<li class="avoid ' + (t.pass ? "met" : "broke") + '">' +
      '<span class="dot">' + (t.pass ? "✓" : "×") + '</span><span>' + esc(t.label) +
      (t.detail ? '<span class="near">' + esc(t.detail) + '</span>' : "") + '</span></li>';
  }).join("");
  byId("tally").textContent = Math.round(res.structure * 100) + "%" +
    (res.coreOk ? "" : " · a required row missing") + openTally();
  glossify(byId("checks"));
  glossify(byId("traps"));
}

/* Hints are free, and stay shut until a submitted answer has fallen short.
   Try first, then ask. */
function hintsOpen(): boolean {
  if (!live.ch) return false;
  const r = stageResult(live.ch.id, live.si);
  return !!r && r.stars < 2;
}

export function paintHints(): void {
  const hs = (live.ch && live.ch.hints ? live.ch.hints[live.si] : []) || [];
  const box = maybe("hints"), btn = maybe<HTMLButtonElement>("hintBtn");
  if (!box || !btn) return;
  box.innerHTML = hs.slice(0, live.hints).map(function (h, i) {
    return '<p class="hint"><b>Hint ' + (i + 1) + '.</b> ' + esc(h) + '</p>';
  }).join("");
  if (!hintsOpen() && !live.hints) {
    btn.textContent = "Hints open if a submission misses";
    btn.disabled = true;
    btn.title = "Try it first. If the design does not pass, the hints unlock here.";
    return;
  }
  btn.title = "";
  if (live.hints >= hs.length || !hintsOpen()) {
    btn.textContent = "No hints left";
    btn.disabled = true;
  } else {
    btn.textContent = live.hints ? "Next hint" : "Open a hint";
    btn.disabled = false;
  }
}
