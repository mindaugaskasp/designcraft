/* The validator. Run it as `node check.ts index.html`.
 *
 * It reads the source modules directly, so what it grades is what the page
 * runs, and it ends in either ALL CHECKS PASS or a list of what is wrong.
 * Every rule here is something that was once wrong in a hand-written exercise. */

import fs from "node:fs";
import type {Challenge, PickSet, Question, ReadItem, Stage, Wiring} from "./src/model/types.ts";
import {LINK_LABELS, TYPES} from "./src/model/blocks.ts";
import {LEVELS} from "./src/model/levels.ts";
import {toMermaid} from "./src/model/mermaid.ts";
import {scoreAll, stagePalette} from "./src/model/scoring.ts";
import {CHALLENGES, PICKS} from "./src/content/index.ts";
import {SOURCES} from "./src/content/links.ts";
import {ALT} from "./scripts/alt-designs.ts";

const BW = 124, BH = 54, CW = 1014, CH = 452;
/** The level Mid I sits at, which the Junior track has to be able to reach. */
const MID_I = 3;

const fails: string[] = [];
const notes: string[] = [];
const bad = (m: string): void => void fails.push(m);
const types = Object.keys(TYPES);

/* ---------- the shape of a diagram ---------- */

/** A placed block. The test fixtures leave the coordinates off. */
type Placed = {id: string; x?: number; y?: number};

/* Two boxes closer than one box apart in both directions sit on top of each
   other on the canvas, whatever the solution says. */
function checkOverlap(where: string, blocks: Placed[]): void {
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i], b = blocks[j];
      if (a.x == null || b.x == null) continue;
      if (Math.abs(a.x - b.x) < BW && Math.abs((a.y || 0) - (b.y || 0)) < BH) {
        bad(`${where}: ${a.id} and ${b.id} overlap`);
      }
    }
  }
}

function checkBlocks(where: string, g: Wiring): Set<string> {
  const ids = new Set<string>();
  for (const b of g.blocks) {
    if (ids.has(b.id)) bad(`${where}: duplicate block id ${b.id}`);
    ids.add(b.id);
    if (!types.includes(b.type)) bad(`${where}: unknown type ${b.type}`);
    const {x = 0, y = 0} = b as Placed;
    if (x < 0 || x > CW - BW || y < 0 || y > CH - BH) bad(`${where}: ${b.id} off canvas (${x},${y})`);
  }
  checkOverlap(where, g.blocks as Placed[]);
  return ids;
}

function checkGraph(where: string, g: Wiring): void {
  const ids = checkBlocks(where, g);
  const pairs = new Set<string>();
  for (const e of g.edges) {
    const k = e.from + ">" + e.to + "|" + (e.label || "");
    if (pairs.has(k)) bad(`${where}: two identical edges ${e.from}->${e.to} "${e.label || ""}"`);
    pairs.add(k);
    if (e.from === e.to) bad(`${where}: self edge on ${e.from}`);
    if (!ids.has(e.from) || !ids.has(e.to)) bad(`${where}: dangling edge ${e.from}->${e.to}`);
    if (!LINK_LABELS.includes(e.label || "")) bad(`${where}: unknown label "${e.label}"`);
  }
}

/* ---------- questions ---------- */

function checkQuestion(at: string, q: Question, strict: boolean): void {
  if (strict && (!q.q || !/\?$/.test(q.q))) bad(`${at}: question should end in a question mark`);
  const opts = q.options || [];
  if (strict && opts.length < 3) bad(`${at}: needs 3+ options`);
  const ok = opts.filter((o) => o.ok).length;
  if (ok !== 1) bad(`${at}: ${ok} correct options, want exactly 1`);
  for (const o of opts) {
    if (!o.t || !o.why) bad(`${at}: option missing text or why`);
    if (strict && /\b(always|never|cannot|impossible)\b/i.test(o.t)) {
      notes.push(`${at}: option uses an absolute: "${o.t}"`);
    }
  }
}

/* ---------- choices sets ---------- */

function checkPickDraw(tag: string, p: PickSet): void {
  const d = p.draw;
  if (!d) return;
  if (!d.name || !d.goal || !d.scenario || !d.constraint) bad(`${tag} draw: missing text`);
  if (!d.allowed || !d.allowed.length) bad(`${tag} draw: needs an allowed list`);
  for (const t of d.allowed || []) if (!types.includes(t)) bad(`${tag} draw: allowed has ${t}`);
  checkGraph(`${tag} draw seed`, d.seed);
  checkGraph(`${tag} draw solution`, d.solution);
  const st: Stage = {
    name: d.name, xp: 0, judgeWeight: 0, ask: d.goal, scenario: d.scenario, numbers: d.numbers,
    constraint: d.constraint, checks: d.checks, traps: d.traps || [], review: [],
    allowed: d.allowed, solution: d.solution, debrief: d.debrief,
  };
  const r = scoreAll(st, d.solution, []);
  if (r.stars !== 3) {
    bad(`${tag} draw: reference scores ${r.stars}* (${Math.round(r.structure * 100)}%)`);
  }
  const empty = scoreAll(st, d.seed, []);
  if (empty.stars > 1) bad(`${tag} draw: the seed alone already scores ${empty.stars}*`);
}

/* Every link is a real one: an exercise that sends you to a dead page teaches
   nothing, and a source nobody named is not a source. */
function checkReading(tag: string, list: ReadItem[], least: number): void {
  if (list.length < least) bad(`${tag}: needs ${least}+ links`);
  for (const r of list) {
    if (!/^https:\/\//.test(r.href)) bad(`${tag}: bad href ${r.href}`);
    if (!r.t || !r.src || !r.why) bad(`${tag}: incomplete read item ${r.href}`);
  }
}

function checkPick(p: PickSet, seen: Set<string>): void {
  const tag = `pick ${p.id}`;
  if (!/^[a-z-]+$/.test(p.id)) bad(`${tag}: bad id`);
  if (seen.has(p.id)) bad(`${tag}: duplicate id`);
  seen.add(p.id);
  if (!p.title || !p.blurb) bad(`${tag}: needs a title and a blurb`);
  if (!(p.mins > 0)) bad(`${tag}: needs mins`);
  checkReading(tag, p.read || [], 2);
  if ((p.questions || []).length < 4) bad(`${tag}: needs 4+ questions`);
  checkPickDraw(tag, p);
  (p.questions || []).forEach((q, qi) => checkQuestion(`${tag} q${qi + 1}`, q, true));
}

/* ---------- prep and hints ---------- */

function checkPrep(ch: Challenge): void {
  const pr = ch.prep;
  if (!pr) {
    bad(`${ch.id}: no prep`);
    return;
  }
  if ((pr.need || []).length < 3) bad(`${ch.id}: prep needs 3+ "know this first"`);
  if ("tips" in pr) {
    bad(`${ch.id}: prep still carries tips; they give the answer away before the stage starts`);
  }
  checkReading(`${ch.id} prep`, pr.read || [], 3);
  if (!pr.mins) bad(`${ch.id}: prep has no time estimate`);
  const hs = ch.hints;
  if (!Array.isArray(hs) || hs.length !== ch.stages.length) {
    bad(`${ch.id}: hints must be one list per stage`);
  }
}

/* ---------- one stage ---------- */

function checkStageText(tag: string, st: Stage): void {
  const words: (keyof Stage)[] = ["name", "ask", "scenario", "constraint", "debrief"];
  for (const k of words) if (!st[k]) bad(`${tag}: missing ${k}`);
  if (!st.numbers || st.numbers.length < 3) bad(`${tag}: needs 3+ numbers`);
  if (!st.checks || st.checks.length < 3) bad(`${tag}: needs 3+ checks`);
  if (!st.review || !st.review.length) bad(`${tag}: needs review questions`);
  if (st.allowed) for (const t of st.allowed) if (!types.includes(t)) bad(`${tag}: allowed has ${t}`);
}

const ids = (list: {id: string; pass: boolean}[]): string =>
  list.filter((x) => !x.pass).map((x) => x.id).join(",") || "none";

/* The reference answer has to be worth three stars, and the diagram the stage
 * starts you on must not already pass, or the stage asks for nothing. */
function checkStageScoring(tag: string, st: Stage, start: Wiring): void {
  const right = st.review.map((q) => q.options.findIndex((o) => o.ok));
  const full = scoreAll(st, st.solution, right);
  if (full.stars !== 3) {
    bad(`${tag}: reference answer scores ${full.stars} stars ` +
        `(structure ${Math.round(full.structure * 100)}%, traps ${ids(full.traps)}, ` +
        `missing ${ids(full.rows)})`);
  }
  const structOnly = scoreAll(st, st.solution, null);
  if (structOnly.structure < 0.999) bad(`${tag}: reference does not pass every check: ${ids(structOnly.rows)}`);

  const s0 = scoreAll(st, start, right);
  if (s0.stars >= 2) bad(`${tag}: the starting graph already passes (${s0.stars} stars)`);

  /* A perfect drawing with every question wrong must not reach three stars:
     the judgement half has to carry weight. */
  const wrong = st.review.map((q) => q.options.findIndex((o) => !o.ok));
  const noJudge = scoreAll(st, st.solution, wrong);
  if (noJudge.stars === 3) bad(`${tag}: 3 stars with every review answer wrong`);
  if (noJudge.stars < 2) notes.push(`${tag}: perfect diagram + all answers wrong = ${noJudge.stars} star`);
}

function checkMermaid(tag: string, st: Stage): void {
  const code = toMermaid(st.solution);
  if (!/^flowchart LR/.test(code)) bad(`${tag}: mermaid output malformed`);
  const body = code.split("\n").slice(1).join("\n")
    .replace(/\[\(|\)\]|\[\[|\]\]|\{\{|\}\}|\(\[|\]\)/g, "");
  if (/[|[\]{}()]{3,}/.test(body)) bad(`${tag}: suspicious mermaid shapes`);
}

function checkStage(ch: Challenge, st: Stage, si: number): void {
  const tag = `${ch.id}/s${si + 1}`;
  checkStageText(tag, st);
  checkGraph(`${tag} solution`, st.solution);
  for (const q of st.review) checkQuestion(`${tag} "${q.q}"`, q, false);
  checkStageScoring(tag, st, si === 0 ? ch.seed : ch.stages[si - 1].solution);
  checkMermaid(tag, st);
}

/* A stage starts from the diagram the stage before it ended on. If its palette
 * has dropped a block that answer contains, the player walks in already broken
 * by the hard "only the blocks this system needs" trap, holding a block they
 * were told to draw and cannot now delete without losing the point of it. */
function checkCarried(ch: Challenge): void {
  ch.stages.forEach(function (st, si) {
    if (si === 0 || !st.allowed) return;
    const allowed = stagePalette(st);
    const seen: Record<string, 1> = {};
    (ch.stages[si - 1].solution.blocks || []).forEach(function (b) {
      if (seen[b.type] || allowed.indexOf(b.type) >= 0) return;
      seen[b.type] = 1;
      bad(`${ch.id}/s${si + 1}: stage ${si} leaves a ${TYPES[b.type].name} on the canvas, ` +
        `and this stage's palette does not allow one`);
    });
  });
}

function checkChallenge(ch: Challenge): number {
  if (!/^[a-z-]+$/.test(ch.id)) bad(`${ch.id}: bad id`);
  if (!ch.system || !ch.premise) bad(`${ch.id}: needs a system name and a premise`);
  if (/[.!?]$/.test(ch.system)) bad(`${ch.id}: the system name is a name, not a sentence`);
  if (!ch.concepts || ch.concepts.length < 2) bad(`${ch.id}: needs concepts`);
  checkGraph(`${ch.id} seed`, ch.seed);
  checkPrep(ch);
  checkCarried(ch);
  let xp = 0;
  ch.stages.forEach(function (st, si) {
    if ((ch.level || "junior") === "junior") xp += st.xp;
    checkStage(ch, st, si);
  });
  return xp;
}

/* ---------- the alternative designs ---------- */

function checkAlt(): void {
  for (const t of ALT) {
    const ch = CHALLENGES.filter((c) => c.id === t.id)[0];
    if (!ch) {
      bad(`ALT "${t.name}": no exercise with id ${t.id}`);
      continue;
    }
    const st = ch.stages[t.stage];
    const right = st.review.map((q) => q.options.findIndex((o) => o.ok));
    const r = scoreAll(st, t.g, right);
    if (t.pass && r.stars < 2) {
      bad(`ALT "${t.name}": scored ${r.stars} stars but should pass. ` +
          `open: ${ids(r.rows)}; traps broken: ${ids(r.traps)}`);
    }
    if (!t.pass && r.stars >= 3) {
      bad(`ALT "${t.name}": scored 3 stars but should not. traps broken: ${ids(r.traps)}`);
    }
    if (!t.pass && r.stars >= 2) {
      bad(`ALT "${t.name}": scored ${r.stars} stars but should not pass. open: ${ids(r.rows)}`);
    }
    notes.push(`ALT ${t.pass ? "ok " : "bad"} ${r.stars}* [${t.name}]`);
  }
}

/* ---------- the built page ---------- */

/* The page the modules are bundled into. Only what the bundle cannot tell us:
   that the shell still has the elements the app writes into. */
function checkBuilt(file: string): void {
  if (!fs.existsSync(file)) {
    bad(`${file} is missing. Run npm run build.`);
    return;
  }
  const html = fs.readFileSync(file, "utf8");
  for (const id of ["view", "nav", "rank", "theme", "themeLabel"]) {
    if (!new RegExp(`id="${id}"`).test(html)) bad(`${file}: no element with id="${id}"`);
  }
  if (/src="main\.ts"|href="styles\.css"/.test(html)) {
    bad(`${file}: the build left a link to a source file; the page has to stand alone`);
  }
  if (!/<style>/.test(html) || !/<script>/.test(html)) {
    bad(`${file}: the CSS and the script must be inline`);
  }
  notes.push(`${file}: ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}

/* ---------- run ---------- */

const seenPicks = new Set<string>();
for (const p of PICKS) checkPick(p, seenPicks);

let juniorXp = 0;
for (const ch of CHALLENGES) juniorXp += checkChallenge(ch);

checkAlt();

if (LEVELS[MID_I].xp > juniorXp) {
  bad(`LEVELS: ${LEVELS[MID_I].name} needs ${LEVELS[MID_I].xp} XP ` +
      `but the Junior track only yields ${juniorXp}`);
}
notes.push(`Junior track total at three stars: ${juniorXp} XP; ${LEVELS[MID_I].name} at ${LEVELS[MID_I].xp}`);
for (const s of SOURCES) if (!/^https:\/\//.test(s.href)) bad(`SOURCES: bad href ${s.href}`);

if (process.argv[2]) checkBuilt(process.argv[2]);

const stages = CHALLENGES.reduce((n, c) => n + c.stages.length, 0);
console.log(`${CHALLENGES.length} exercises, ${stages} stages, ${PICKS.length} choices sets`);
notes.forEach((n) => console.log("  note: " + n));
if (fails.length) {
  console.log("\nFAIL");
  fails.forEach((f) => console.log("  - " + f));
  process.exit(1);
}
console.log("\nALL CHECKS PASS");
