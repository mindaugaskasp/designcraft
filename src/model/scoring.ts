import type {BlockType, Check, GraphView, Predicate, Score, ScoredRow, ScoredTrap,
  Stage, Trap, Wiring} from "./types.ts";
import {LINK_LABELS, TYPES} from "./blocks.ts";
import {FUNDAMENTALS} from "./fundamentals.ts";
import {wrap, wrapRelabelled, wrapUnlabelled} from "./graph.ts";

/* Where the stars fall, and what caps them. */
const THREE = 0.92, TWO = 0.70, ONE = 0.45;
/* How much the review questions carry when a stage does not say. */
export const DEFAULT_JUDGE_WEIGHT = 0.28;
/* A row this heavy is required: miss one and one star is the ceiling. */
const CORE_WEIGHT = 2;

/** Passes only while every block on the canvas is one the stage asks for. */
export function onlyTypes(list: BlockType[]): Predicate {
  const set: Record<string, 1> = {};
  list.forEach(function (t) { set[t] = 1; });
  return (g) => g.blocks.every((b) => !!set[b.type]);
}

/* The stage's own traps, with the palette trap in front of them: building what
 * the scenario does not pay for is the trap every stage carries. */
/** Every block type a stage will accept: what it asks for, plus what it tolerates. */
export function stagePalette(st: Stage): BlockType[] {
  return (st.allowed || []).concat(st.tolerated || []);
}

export function stageTraps(st: Stage): Trap[] {
  const t = (st.traps || []).slice();
  if (!st.allowed) return t;
  const allowed = stagePalette(st);
  t.unshift({
    id: "only",
    hard: true,
    label: "Only the blocks this system needs.",
    test: onlyTypes(allowed),
    detail: function (g) {
      const set: Record<string, 1> = {};
      allowed.forEach(function (x) { set[x] = 1; });
      const extra: BlockType[] = [];
      g.blocks.forEach(function (b) {
        if (!set[b.type] && extra.indexOf(b.type) < 0) extra.push(b.type);
      });
      if (!extra.length) return "";
      return "You drew " + extra.map((x) => TYPES[x].name).join(", ") +
        ". Nothing in the scenario asks for " + (extra.length > 1 ? "them" : "it") + ".";
    },
  });
  return t;
}

/* A check that throws reads as failed: a half-drawn diagram is never an error. */
function runCheck(test: Predicate, g: Parameters<Predicate>[0], fallback: boolean): boolean {
  try { return !!test(g); } catch { return fallback; }
}
function runDetail(fn: ((g: Parameters<Predicate>[0]) => string) | undefined,
                   g: Parameters<Predicate>[0]): string {
  if (!fn) return "";
  try { return fn(g) || ""; } catch { return ""; }
}

/* ---------- the two halves of the grade ---------- */

/* A row the player has already drawn the arrow for, and only mislabelled, is
 * the most baffling kind of failure: the canvas looks right. Say which half is
 * wrong, for every check at once, instead of writing it out check by check. */
/* Which words, written on every arrow, would each make this check pass. A
 * handful means the check accepts any of them; a long list means it is a
 * negative check that almost any word satisfies, and naming one would mislead. */
function wordsFor(c: Check, gr: Wiring): string[] {
  const hits: string[] = [];
  LINK_LABELS.forEach(function (w) {
    if (w && runCheck(c.test, wrapRelabelled(gr, w), false)) hits.push(w);
  });
  return hits.length && hits.length <= 3 ? hits : [];
}

function quoted(words: string[]): string {
  const q = words.map((w) => "\u201C" + w + "\u201D");
  return q.length < 2 ? q[0] : q.slice(0, -1).join(", ") + " or " + q[q.length - 1];
}

function nearOf(c: Check, g: GraphView, blind: GraphView, gr: Wiring): string {
  const own = runDetail(c.near, g);
  if (own) return own;
  if (!runCheck(c.test, blind, false)) return "";
  const w = wordsFor(c, gr);
  return w.length
    ? "The arrow is drawn. The word it wants is " + quoted(w) + "."
    : "The arrow is drawn. It is the word on it this is looking for.";
}

function scoreRows(st: Stage, g: GraphView, blind: GraphView, gr: Wiring): ScoredRow[] {
  return st.checks.concat(FUNDAMENTALS).map(function (c) {
    const pass = runCheck(c.test, g, false);
    return {
      id: c.id, label: c.label, why: c.why || "", w: c.w || 1, pass,
      near: pass ? "" : nearOf(c, g, blind, gr),
      core: (c.w || 1) >= CORE_WEIGHT, link: c.link,
    };
  });
}

function scoreTraps(st: Stage, g: Parameters<Predicate>[0]): ScoredTrap[] {
  return stageTraps(st).map(function (c) {
    const pass = runCheck(c.test, g, true);
    return {
      id: c.id, label: c.label, pass, hard: !!c.hard,
      detail: pass ? "" : runDetail(c.detail, g),
    };
  });
}

/** How many of the review questions were answered right. */
function scoreJudge(st: Stage, answers: (number | null)[] | null): {right: number; answered: boolean} {
  const answered = !!answers && answers.length === st.review.length && answers.every((a) => a != null);
  let right = 0;
  if (answers) {
    st.review.forEach(function (q, i) {
      const a = answers[i];
      if (a != null && q.options[a] && q.options[a].ok) right++;
    });
  }
  return {right, answered};
}

/** What the thresholds give, before anything caps it. */
function starsFor(total: number): number {
  if (total >= THREE) return 3;
  if (total >= TWO) return 2;
  if (total >= ONE) return 1;
  return 0;
}

/* The caps. Each one says a design is not finished however well the rest scored:
 * a broken trap is a design fault, and an unanswered deep dive is half a stage. */
function capStars(stars: number, caps:
  {trapsOk: boolean; hardBroken: boolean; coreOk: boolean; answered: boolean}): number {
  let s = stars;
  if (!caps.trapsOk && s > 2) s = 2;
  if (caps.hardBroken && s > 1) s = 1;
  if (!caps.coreOk && s > 1) s = 1;
  if (!caps.answered && s > 1) s = 1;
  return s;
}

/** Grades one diagram, and the review answers if they have all been given. */
export function scoreAll(st: Stage, gr: Wiring, answers: (number | null)[] | null): Score {
  const g = wrap(gr);
  const rows = scoreRows(st, g, wrapUnlabelled(gr), gr);
  const traps = scoreTraps(st, g);

  let got = 0, tot = 0;
  rows.forEach(function (r) { tot += r.w; if (r.pass) got += r.w; });
  const structure = tot ? got / tot : 0;
  const trapsOk = traps.every((t) => t.pass);
  const hardBroken = traps.some((t) => t.hard && !t.pass);
  const coreOk = rows.every((r) => !r.core || r.pass);

  const {right, answered} = scoreJudge(st, answers);
  const judge = st.review.length ? right / st.review.length : 0;
  const jw = (st.judgeWeight == null ? DEFAULT_JUDGE_WEIGHT : st.judgeWeight);
  const total = (1 - jw) * structure + jw * (answered ? judge : 0);
  const stars = capStars(starsFor(total), {trapsOk, hardBroken, coreOk, answered});

  return {
    rows, traps, structure, trapsOk, coreOk, judge, right, answered, total, stars, jw,
    diagramOk: coreOk && !hardBroken && structure >= TWO,
  };
}
