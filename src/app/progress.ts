import type {Challenge, StageResult, Tier} from "../model/types.ts";
import {CHALLENGES} from "../content/index.ts";
import {state} from "./state.ts";

/** Two stars is a pass. */
const PASS_STARS = 2;

export function stageResult(id: string, i: number): StageResult | null {
  const r = state.results[id];
  return (r && r.stages && r.stages[i]) || null;
}

export function stagePassed(id: string, i: number): boolean {
  const r = stageResult(id, i);
  return !!r && r.stars >= PASS_STARS;
}

export function chPassed(ch: Challenge): boolean {
  return ch.stages.every((_st, i) => stagePassed(ch.id, i));
}

export function tierOf(c: Challenge): Tier {
  return c.level || "junior";
}

export function tier(name: Tier): Challenge[] {
  return CHALLENGES.filter((c) => tierOf(c) === name);
}

export const JUNIOR = tier("junior");
export const MIDS = tier("mid");
export const SENIORS = tier("senior");

export function juniorDone(): boolean {
  return JUNIOR.every(chPassed);
}

export function midDone(): boolean {
  return MIDS.length > 0 && MIDS.every(chPassed);
}

/* An exercise opens when the one before it in its own track is passed.
   A track opens when the one below it is finished. */
export function chOpen(c: Challenge): boolean {
  const t = tierOf(c);
  const list = tier(t), i = list.indexOf(c);
  if (t !== "junior" && !juniorDone()) return false;
  if (t === "senior" && !midDone()) return false;
  return i <= 0 || chPassed(list[i - 1]);
}

/** What is actually in the way, asked in the order chOpen decides it. A senior
 *  exercise shut behind the Mid track must not blame the senior one before it. */
export function lockReason(c: Challenge): {need: string; go: Challenge | null} {
  const t = tierOf(c);
  if (t !== "junior" && !juniorDone()) return {need: "the whole Junior track", go: null};
  if (t === "senior" && !midDone()) return {need: "the whole Mid track", go: null};
  const prev = prevInTier(c);
  return {need: prev ? "\u201C" + prev.title + "\u201D" : "the exercise before it", go: prev};
}

export function prevInTier(c: Challenge): Challenge | null {
  const list = tier(tierOf(c)), i = list.indexOf(c);
  return i > 0 ? list[i - 1] : null;
}

export function stageUnlocked(ch: Challenge, i: number): boolean {
  return i === 0 || stagePassed(ch.id, i - 1);
}

export function passedStages(): number {
  let n = 0;
  CHALLENGES.forEach((c) => c.stages.forEach((_st, i) => { if (stagePassed(c.id, i)) n++; }));
  return n;
}

export function totalStages(): number {
  let n = 0;
  CHALLENGES.forEach((c) => { n += c.stages.length; });
  return n;
}

/* Anything at all done here before: a submitted stage, earned XP, or a diagram
   left half-drawn. Enough to call the next visit a resumption. */
export function started(): boolean {
  if (state.xp > 0) return true;
  const any = (o: object) => Object.keys(o).length > 0;
  return any(state.results || {}) || any(state.drafts || {}) || any(state.picks || {});
}

export function chStars(ch: Challenge): number {
  let n = 0;
  ch.stages.forEach(function (_st, i) {
    const r = stageResult(ch.id, i);
    if (r) n += r.stars;
  });
  return n;
}
