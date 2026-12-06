/* Optional sets: no stars, no XP, no unlocks. They sit outside the tracks on purpose. */

import type {PickSet, ReadItem} from "../../model/types.ts";
import {PICKS} from "../../content/index.ts";
import {byId, esc, maybe, view} from "../dom.ts";
import {glossify} from "../gloss.ts";
import {save, state} from "../state.ts";

export function pickById(id: string): PickSet | null {
  return PICKS.filter((p) => p.id === id)[0] || null;
}

function pickAnswers(p: PickSet): (number | null)[] {
  const r = state.picks[p.id];
  return (r && r.answers) || [];
}

function pickRight(p: PickSet): number {
  const a = pickAnswers(p);
  return p.questions.filter(function (q, i) {
    const pickIdx = a[i];
    return pickIdx != null && q.options[pickIdx] && q.options[pickIdx].ok;
  }).length;
}

function pickAnswered(p: PickSet): number {
  const a = pickAnswers(p);
  return p.questions.filter((_q, i) => a[i] != null).length;
}

/** True once the set has been checked, which is when the answers show. */
function pickChecked(p: PickSet): boolean {
  const r = state.picks[p.id];
  return !!(r && r.done);
}

function pickCard(p: PickSet): string {
  const done = pickAnswered(p), tot = p.questions.length, right = pickRight(p);
  const tail = pickChecked(p)
    ? '<span class="' + (right === tot ? "scored" : "") + '">' + right + ' / ' + tot + ' right</span>'
    : (done ? '<span>' + done + ' / ' + tot + ' answered</span>' : "");
  return '<a class="card pad pickcard" href="#choice-' + p.id + '">' +
    '<h3>' + esc(p.title) + '</h3>' +
    '<p>' + esc(p.blurb) + '</p>' +
    '<div class="pickmeta"><span>' + p.mins + ' min</span><span>' + tot + ' questions</span>' +
      (p.draw ? '<span>+ one to draw</span>' : "") + tail +
    '</div></a>';
}

export function viewPicks(): void {
  view().innerHTML =
  '<div class="wrap"><section class="band">' +
    '<div class="band-head"><h2>Choices</h2>' +
      '<p>Short sets on picking between tools. Nothing here is graded or unlocks anything.</p></div>' +
    '<div class="grid">' + PICKS.map(pickCard).join("") + '</div>' +
  '</section></div>';
}

/* A fixed rotation per question, so the right answer is not always written first.
   The stored value stays the option's own index, so saved answers survive. */
function pickOrder(p: PickSet, qi: number): number[] {
  const n = p.questions[qi].options.length, shift = (qi + p.id.length) % n;
  const out: number[] = [];
  for (let k = 0; k < n; k++) out.push((k + shift) % n);
  return out;
}

function pickQuestionHTML(p: PickSet, qi: number, reveal: boolean): string {
  const q = p.questions[qi], chosen = pickAnswers(p)[qi];
  return '<div class="q" data-q="' + qi + '"><h4>' + esc(q.q) + '</h4>' +
    pickOrder(p, qi).map(function (oi) {
      const o = q.options[oi];
      let cls = "opt";
      if (reveal) {
        cls += " locked";
        if (o.ok) cls += " right";
        else if (chosen === oi) cls += " wrong";
      }
      return '<label class="' + cls + '"><input type="radio" name="pq' + qi + '" value="' + oi + '"' +
        (chosen === oi ? " checked" : "") + (reveal ? " disabled" : "") + '>' +
        '<span>' + esc(o.t) +
        ((reveal && (o.ok || chosen === oi)) ? '<span class="exp">' + esc(o.why) + '</span>' : "") +
        '</span></label>';
    }).join("") + '</div>';
}

function readsHTML(list: ReadItem[]): string {
  return '<div class="reads">' + list.map(function (r) {
    return '<a class="readitem" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
      '<span class="srcpill">' + esc(r.src) + '</span><b>' + esc(r.t) + '</b>' +
      '<p>' + esc(r.why) + '</p></a>';
  }).join("") + '</div>';
}

function drawCardHTML(p: PickSet): string {
  if (!p.draw) return "";
  return '<div class="card pad" style="margin-top:18px"><p class="grp" style="margin-top:0">Draw it</p>' +
    '<p class="note">' + esc(p.draw.goal) + '</p>' +
    '<p style="margin-top:14px"><a class="btn sm" href="#choice-' + p.id + '-draw">' +
    'Open the canvas</a></p></div>';
}

function bindPick(p: PickSet, reveal: boolean): void {
  const tot = p.questions.length;
  const box = byId("pickbox");
  const btn = maybe<HTMLButtonElement>("pickSubmit");
  function tally(): void {
    const done = pickAnswered(p);
    byId("picktally").textContent = reveal
      ? pickRight(p) + " of " + tot + " right"
      : (done < tot ? (tot - done) + " still to answer" : "all answered");
    if (btn) btn.disabled = done < tot;
  }
  tally();
  box.addEventListener("change", function (ev) {
    const t = ev.target as HTMLInputElement;
    if (!t.name || !/^pq\d+$/.test(t.name)) return;
    const r = state.picks[p.id] || (state.picks[p.id] = {answers: []});
    r.answers[Number(t.name.slice(2))] = Number(t.value);
    save();
    tally();
  });
  if (btn) {
    btn.addEventListener("click", function () {
      const r = state.picks[p.id] || (state.picks[p.id] = {answers: []});
      r.done = true;
      save();
      viewPick(p);
      const b = maybe("pickbox");
      if (b && b.scrollIntoView) b.scrollIntoView({behavior: "smooth", block: "start"});
    });
  }
  byId("pickReset").addEventListener("click", function () {
    delete state.picks[p.id];
    save();
    viewPick(p);
    window.scrollTo(0, 0);
  });
  glossify(box);
}

/** One choices set: the questions, then the reading behind them. */
export function viewPick(p: PickSet): void {
  const reveal = pickChecked(p);
  view().innerHTML =
  '<div class="wrap">' +
    '<section class="band">' +
      '<p class="lbl"><a href="#choices">← Choices</a></p>' +
      '<div class="band-head"><h2>' + esc(p.title) + '</h2><p>' + esc(p.blurb) + '</p></div>' +
      '<div class="card pad" id="pickbox">' +
        p.questions.map((_q, qi) => pickQuestionHTML(p, qi, reveal)).join("") +
      '</div>' +
      '<div class="actions">' +
        (reveal ? "" : '<button class="btn" type="button" id="pickSubmit">Check answers</button>') +
        '<button class="btn ghost" type="button" id="pickReset">Start over</button>' +
        '<span class="spacer"></span><span class="lbl" id="picktally"></span>' +
      '</div>' +
      drawCardHTML(p) +
      '<div class="card pad" style="margin-top:18px"><p class="grp" style="margin-top:0">Read more</p>' +
        readsHTML(p.read) + '</div>' +
    '</section>' +
  '</div>';
  bindPick(p, reveal);
}
