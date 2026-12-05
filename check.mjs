import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = process.argv[2];
const html = fs.readFileSync(SRC, 'utf8');

function cut(a, b) {
  const i = html.indexOf(a);
  const j = html.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('marker not found: ' + a + ' / ' + b);
  return html.slice(i, j);
}

const parts = [
  cut('var TYPES={', 'var LEVELS='),
  cut('var LEVELS=[', 'var MS="https'),
  cut('var MS="https', '/* ===================== graph predicates'),
  cut('/* A two-way link is one arrow', '/* ===================== mermaid output'),
  cut('var SHAPE=', '/* ===================== state'),
];

const mod = parts.join('\n') + `
export {TYPES, TYPE_ORDER, LINK_LABELS, LEVELS, CHALLENGES, FUNDAMENTALS, TRACKS, BADGES, HINTS, PREP, SOURCES,
        wrap, stageTraps, scoreAll, toMermaid, onlyTypes, typeNames, PICKS};
`;
const modPath = path.join(here, 'mod3.mjs');
fs.writeFileSync(modPath, mod);
const M = await import('file://' + modPath + '?v=' + Date.now());

const BW = 124, BH = 54, CW = 780, CH = 452;
let fails = [], notes = [];
const bad = (m) => fails.push(m);

const types = Object.keys(M.TYPES);

function checkGraph(where, g) {
  const ids = new Set();
  for (const b of g.blocks) {
    if (ids.has(b.id)) bad(`${where}: duplicate block id ${b.id}`);
    ids.add(b.id);
    if (!types.includes(b.type)) bad(`${where}: unknown type ${b.type}`);
    if (b.x < 0 || b.x > CW - BW || b.y < 0 || b.y > CH - BH)
      bad(`${where}: ${b.id} off canvas (${b.x},${b.y})`);
  }
  for (let i = 0; i < g.blocks.length; i++)
    for (let j = i + 1; j < g.blocks.length; j++) {
      const a = g.blocks[i], b = g.blocks[j];
      if (Math.abs(a.x - b.x) < BW && Math.abs(a.y - b.y) < BH)
        bad(`${where}: ${a.id} and ${b.id} overlap`);
    }
  const pairs = new Set();
  for (const e of g.edges) {
    const k = e.from + '>' + e.to + '|' + (e.label || '');
    if (pairs.has(k)) bad(`${where}: two identical edges ${e.from}->${e.to} "${e.label || ''}"`);
    pairs.add(k);
    if (e.from === e.to) bad(`${where}: self edge on ${e.from}`);
    if (!ids.has(e.from) || !ids.has(e.to)) bad(`${where}: dangling edge ${e.from}->${e.to}`);
    if (!M.LINK_LABELS.includes(e.label || '')) bad(`${where}: unknown label "${e.label}"`);
  }
}

const pickIds = new Set();
for (const p of M.PICKS) {
  const tag = `pick ${p.id}`;
  if (!/^[a-z-]+$/.test(p.id)) bad(`${tag}: bad id`);
  if (pickIds.has(p.id)) bad(`${tag}: duplicate id`);
  pickIds.add(p.id);
  if (!p.title || !p.blurb) bad(`${tag}: needs a title and a blurb`);
  if (!(p.mins > 0)) bad(`${tag}: needs mins`);
  if ((p.read || []).length < 2) bad(`${tag}: needs 2+ links`);
  for (const r of p.read || []) {
    if (!/^https:\/\//.test(r.href)) bad(`${tag}: bad href ${r.href}`);
    if (!r.t || !r.src || !r.why) bad(`${tag}: incomplete read item ${r.href}`);
  }
  if ((p.questions || []).length < 4) bad(`${tag}: needs 4+ questions`);
  if (p.draw) {
    const d = p.draw;
    if (!d.name || !d.goal || !d.scenario || !d.constraint) bad(`${tag} draw: missing text`);
    if (!d.allowed || !d.allowed.length) bad(`${tag} draw: needs an allowed list`);
    for (const t of d.allowed || []) if (!types.includes(t)) bad(`${tag} draw: allowed has ${t}`);
    checkGraph(`${tag} draw seed`, d.seed);
    checkGraph(`${tag} draw solution`, d.solution);
    const st = {name: d.name, xp: 0, judgeWeight: 0, checks: d.checks, traps: d.traps || [],
                review: [], allowed: d.allowed, solution: d.solution};
    const r = M.scoreAll(st, d.solution, []);
    if (r.stars !== 3) bad(`${tag} draw: reference scores ${r.stars}* (${Math.round(r.structure * 100)}%)`);
    const empty = M.scoreAll(st, d.seed, []);
    if (empty.stars > 1) bad(`${tag} draw: the seed alone already scores ${empty.stars}*`);
  }
  (p.questions || []).forEach((q, qi) => {
    const at = `${tag} q${qi + 1}`;
    if (!q.q || !/\?$/.test(q.q)) bad(`${at}: question should end in a question mark`);
    const opts = q.options || [];
    if (opts.length < 3) bad(`${at}: needs 3+ options`);
    const ok = opts.filter((o) => o.ok).length;
    if (ok !== 1) bad(`${at}: ${ok} correct options, want exactly 1`);
    for (const o of opts) {
      if (!o.t || !o.why) bad(`${at}: option missing text or why`);
      if (/\b(always|never|cannot|impossible)\b/i.test(o.t)) notes.push(`${at}: option uses an absolute: "${o.t}"`);
    }
  });
}

let totalXp = 0;

for (const ch of M.CHALLENGES) {
  if (!/^[a-z-]+$/.test(ch.id)) bad(`${ch.id}: bad id`);
  if (!ch.concepts || ch.concepts.length < 2) bad(`${ch.id}: needs concepts`);
  checkGraph(`${ch.id} seed`, ch.seed);

  // prep
  const pr = M.PREP[ch.id];
  if (!pr) bad(`${ch.id}: no PREP entry`);
  else {
    if ((pr.need || []).length < 3) bad(`${ch.id}: prep needs 3+ "know this first"`);
    if ((pr.read || []).length < 3) bad(`${ch.id}: prep needs 3+ links`);
    if (pr.tips) bad(`${ch.id}: prep still carries tips; they give the answer away before the stage starts`);
    for (const r of pr.read || []) {
      if (!/^https:\/\//.test(r.href)) bad(`${ch.id}: bad href ${r.href}`);
      if (!r.t || !r.src || !r.why) bad(`${ch.id}: incomplete read item ${r.href}`);
    }
    if (!pr.mins) bad(`${ch.id}: prep has no time estimate`);
  }

  const hs = M.HINTS[ch.id];
  if (!Array.isArray(hs) || hs.length !== ch.stages.length) bad(`${ch.id}: HINTS must be one array per stage`);

  ch.stages.forEach((st, si) => {
    const tag = `${ch.id}/s${si + 1}`;
    if ((ch.level || 'junior') === 'junior') totalXp += st.xp;
    for (const k of ['name', 'goal', 'scenario', 'constraint', 'debrief'])
      if (!st[k]) bad(`${tag}: missing ${k}`);
    if (!st.numbers || st.numbers.length < 3) bad(`${tag}: needs 3+ numbers`);
    if (!st.scale) bad(`${tag}: missing scale (the traffic this stage targets)`);
    if (!st.checks || st.checks.length < 3) bad(`${tag}: needs 3+ checks`);
    if (!st.review || !st.review.length) bad(`${tag}: needs review questions`);
    if (st.allowed) for (const t of st.allowed) if (!types.includes(t)) bad(`${tag}: allowed has ${t}`);
    checkGraph(`${tag} solution`, st.solution);

    for (const q of st.review) {
      const ok = q.options.filter((o) => o.ok);
      if (ok.length !== 1) bad(`${tag}: "${q.q}" has ${ok.length} correct options`);
      for (const o of q.options) if (!o.why) bad(`${tag}: option without why: ${o.t}`);
    }

    const right = st.review.map((q) => q.options.findIndex((o) => o.ok));
    const full = M.scoreAll(st, st.solution, right);
    if (full.stars !== 3)
      bad(`${tag}: reference answer scores ${full.stars} stars (structure ${Math.round(full.structure * 100)}%, traps ${full.traps.filter((t) => !t.pass).map((t) => t.id).join(',') || 'clean'}, missing ${full.rows.filter((r) => !r.pass).map((r) => r.id).join(',') || 'none'})`);

    const structOnly = M.scoreAll(st, st.solution, null);
    if (structOnly.structure < 0.999) bad(`${tag}: reference misses a rubric row: ${structOnly.rows.filter((r) => !r.pass).map((r) => r.id).join(',')}`);

    // starting point must not already pass
    const start = si === 0 ? ch.seed : ch.stages[si - 1].solution;
    const s0 = M.scoreAll(st, start, right);
    if (s0.stars >= 2) bad(`${tag}: the starting graph already passes (${s0.stars} stars)`);

    // wrong answers everywhere -> structure alone must not reach 3 stars
    const wrong = st.review.map((q) => q.options.findIndex((o) => !o.ok));
    const noJudge = M.scoreAll(st, st.solution, wrong);
    if (noJudge.stars === 3) bad(`${tag}: 3 stars with every review answer wrong`);
    if (noJudge.stars < 2) notes.push(`${tag}: perfect diagram + all answers wrong = ${noJudge.stars} star`);

    // mermaid output sanity
    const code = M.toMermaid(st.solution);
    if (!/^flowchart LR/.test(code)) bad(`${tag}: mermaid output malformed`);
    if (/[|\[\]{}()]{3,}/.test(code.split('\n').slice(1).join('\n').replace(/\[\(|\)\]|\[\[|\]\]|\{\{|\}\}|\(\[|\]\)/g, '')))
      bad(`${tag}: suspicious mermaid shapes`);
  });
}

// ---- designs that are different from the reference but defensible must still pass ----
// and wiring nonsense must not.
const B = (t, id) => ({id: id || t, type: t});
const E = (f, t, l) => ({from: f, to: t, label: l || ''});
const ALT = [
  {name: 'flaky-dependency s2: background refresher, checkout never calls the provider',
   id: 'flaky-dependency', stage: 1, pass: true,
   g: {blocks: [B('client'), B('service'), B('cache'), B('external'), B('db'), B('worker')],
       edges: [E('client','service'), E('service','cache','reads'),
               E('worker','external','sends'), E('external','worker','returns'),
               E('worker','cache','writes'), E('service','db','writes')]}},
  {name: 'read-scaling s2: cache plus a well-indexed primary, no replica',
   id: 'read-scaling', stage: 1, pass: true,
   g: {blocks: [B('client'), B('service'), B('cache'), B('db'), B('cdn')],
       edges: [E('client','service'), E('service','cache','reads'),
               E('service','db','reads'), E('service','db','writes'), E('service','cache','invalidate'),
               E('cdn','client','serves')]}},
  {name: 'chat s2: history on a separate HTTP path, sockets only for live delivery',
   id: 'chat', stage: 1, pass: true,
   g: {blocks: [B('client'), B('lb'), B('conn'), B('service'), B('cache'), B('db'), B('queue'), B('worker'), B('external')],
       edges: [E('client','lb'), E('lb','conn'), E('conn','service'), E('client','service','reads'),
               E('service','client','returns'), E('service','db','writes'), E('service','cache','reads'),
               E('service','queue','enqueue'), E('queue','worker','consumes'), E('worker','external','sends'),
               E('worker','conn','pushes'), E('conn','client','serves')]}},
  {name: 'async-work s2: worker drawn as polling the queue',
   id: 'async-work', stage: 1, pass: true,
   g: {blocks: [B('client'), B('service'), B('db'), B('queue'), B('worker'), B('dlq'), B('external')],
       edges: [E('client','service'), E('service','client','returns'), E('service','db','writes'),
               E('service','queue','enqueue'), E('worker','queue','consumes'), E('worker','external','sends'),
               E('worker','dlq','on failure')]}},
  {name: 'read-scaling s2: writes aimed at the replica (wiring error)',
   id: 'read-scaling', stage: 1, pass: false,
   g: {blocks: [B('client'), B('service'), B('cache'), B('db'), B('replica')],
       edges: [E('client','service'), E('service','cache','reads'),
               E('service','replica','writes'), E('db','replica','replicates'), E('replica','db','replicates'),
               E('service','cache','invalidate')]}},
  {name: 'rate-limiting s2: half the fleet skips the shared counter',
   id: 'rate-limiting', stage: 1, pass: false,
   g: {blocks: [B('client'), B('lb'), B('service','a'), B('service','b'), B('service','c'), B('service','d'),
                B('cache'), B('replica')],
       edges: [E('client','lb'), E('lb','a'), E('lb','b'), E('lb','c'), E('lb','d'),
               E('a','cache','reads'), E('b','cache','reads'), E('c','replica','reads'), E('d','replica','reads'),
               E('a','client','429 + Retry-After')]}},
  {name: 'long-jobs s2: async with no way to ask whether it finished',
   id: 'long-jobs', stage: 1, pass: false,
   g: {blocks: [B('client'), B('service'), B('db'), B('queue'), B('worker'), B('objstore')],
       edges: [E('client','service'), E('service','client','returns'), E('service','queue','enqueue'),
               E('queue','worker','consumes'), E('worker','db','reads'), E('worker','objstore','writes'),
               E('objstore','client','serves')]}},
  {name: 'rate-limiting s2: every component bolted on for no reason',
   id: 'rate-limiting', stage: 1, pass: false,
   g: {blocks: [B('client'), B('lb'), B('service','a'), B('service','b'), B('cache'), B('replica'),
                B('cdn'), B('objstore'), B('dlq'), B('external'), B('gateway')],
       edges: [E('client','lb'), E('lb','a'), E('lb','b'), E('a','cache','reads'), E('b','cache','reads'),
               E('a','replica','reads'), E('a','client','429 + Retry-After'), E('cdn','client','serves'),
               E('a','objstore','writes'), E('a','external','sends'), E('a','dlq','on failure'),
               E('gateway','a')]}},
];
for (const t of ALT) {
  const ch = M.CHALLENGES.find((c) => c.id === t.id);
  const st = ch.stages[t.stage];
  const right = st.review.map((q) => q.options.findIndex((o) => o.ok));
  const r = M.scoreAll(st, t.g, right);
  const open = r.rows.filter((x) => !x.pass).map((x) => x.id).join(',') || 'none';
  const broke = r.traps.filter((x) => !x.pass).map((x) => x.id).join(',') || 'none';
  if (t.pass && r.stars < 2) bad(`ALT "${t.name}": scored ${r.stars} stars but should pass. open: ${open}; traps broken: ${broke}`);
  if (!t.pass && r.stars >= 3) bad(`ALT "${t.name}": scored 3 stars but should not. traps broken: ${broke}`);
  if (!t.pass && !t.trapOnly && r.stars >= 2) bad(`ALT "${t.name}": scored ${r.stars} stars but should not pass. open: ${open}`);
  notes.push(`ALT ${t.pass ? 'ok ' : 'bad'} ${r.stars}* [${t.name}]`);
}

// progression sanity
const maxXp = totalXp;
if (M.LEVELS[3].xp > maxXp) bad(`LEVELS: Mid I needs ${M.LEVELS[3].xp} XP but the Junior track only yields ${maxXp}`);
notes.push(`Junior track total at three stars: ${maxXp} XP; Mid I at ${M.LEVELS[3].xp}`);
for (const s of M.SOURCES) if (!/^https:\/\//.test(s.href)) bad(`SOURCES: bad href ${s.href}`);

console.log(`${M.CHALLENGES.length} exercises, ${M.CHALLENGES.reduce((n, c) => n + c.stages.length, 0)} stages`);
notes.forEach((n) => console.log('  note: ' + n));
if (fails.length) {
  console.log('\nFAIL');
  fails.forEach((f) => console.log('  - ' + f));
  process.exit(1);
}
console.log('\nALL CHECKS PASS');
