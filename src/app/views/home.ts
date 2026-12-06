import type {LevelDef} from "../../content/level-defs.ts";
import {LEVEL_DEFS} from "../../content/level-defs.ts";
import {TRACKS} from "../../content/tracks.ts";
import {levelFor} from "../../model/levels.ts";
import {draw} from "../diagram.ts";
import {esc, maybe, qsa, view} from "../dom.ts";
import {JUNIOR, MIDS, SENIORS, chPassed, juniorDone, midDone, passedStages, started, totalStages} from "../progress.ts";
import {state} from "../state.ts";

/* The same product at two sizes: what the whole site is about, in one picture. */
const HERO_SMALL = "flowchart LR\n  U([Client]) --> APP[Service]\n  APP --> DB[(Database)]";
const HERO_BIG = "flowchart LR\n  U([Client]) --> CDN{{CDN}}\n  CDN --> LB[Load balancer]\n" +
  "  LB --> APP[Service x6]\n  APP --> CACHE[(Cache)]\n  APP --> REP[(Read replica)]\n" +
  "  APP --> Q[[Queue]]\n  Q --> W[Worker]\n  W --> PG[(Database)]\n  PG --> REP";

let heroStage: "small" | "big" = "small";

/** "11 playable", and what is still being written when anything is. */
function countLine(n: number, soon: number): string {
  return '<p class="lbl">' + n + ' playable' + (soon ? ' · ' + soon + ' being written' : "") + '</p>';
}

function levelCard(l: LevelDef, open: boolean, meta: string, foot: string): string {
  return '<div class="track' + (open ? "" : " locked") + '">' +
    '<div class="track-top"><h3>' + esc(l.name) + '</h3>' +
      '<span class="pill' + (open ? " on" : "") + '">' + (open ? "open" : "locked") + '</span></div>' +
    '<p class="lvl-sub">' + esc(l.sub) + '</p>' +
    meta +
    '<p class="tdesc">' + esc(l.short) + '</p>' +
    '<p class="grp" style="margin:4px 0 0">At this level</p>' +
    '<ul class="lvl-has">' + l.has.map((h) => "<li>" + esc(h) + "</li>").join("") + '</ul>' +
    foot + '</div>';
}

/** The hero diagram, redrawn when the theme or the chosen stage changes. */
export function paintHero(): void {
  const src = heroStage === "small" ? HERO_SMALL : HERO_BIG;
  const note = heroStage === "small"
    ? "<b>Stage 1.</b> Fifty users. Three blocks is the whole system."
    : "<b>Stage 2.</b> Same product, bigger numbers. Each block answers one line in the scenario.";
  const n = maybe("heroNote");
  if (n) n.innerHTML = note;
  qsa("[data-stage]", view()).forEach(function (b) {
    const big = b.getAttribute("data-stage") === "big";
    b.setAttribute("aria-pressed", String(big === (heroStage === "big")));
  });
  draw(src, maybe("heroStage"));
}

function heroHTML(): string {
  return '<div class="hero">' +
    '<div>' +
      '<span class="eyebrow">System design practice</span>' +
      '<h1 class="hero-h">Agents write the code. Someone still has to <em>design the system</em>.</h1>' +
      '<div class="hero-cta">' +
        '<a class="btn" href="#exercises">' + (started() ? "Resume" : "Start the Junior track") + '</a>' +
        '<a class="btn ghost" href="#faq">How it works</a>' +
      '</div>' +
      '<div class="facts">' +
        '<div class="fact"><b>' + JUNIOR.length + '</b><span>Junior exercises</span></div>' +
        '<div class="fact"><b>' + totalStages() + '</b><span>Stages</span></div>' +
        '<div class="fact"><b>' + levelFor(state.xp).cur.name + '</b><span>Your rank</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="card demo">' +
      '<div class="demo-top"><span class="lbl">Same product, different numbers</span>' +
        '<div class="seg" style="margin-left:auto">' +
          '<button type="button" data-stage="small" aria-pressed="' + (heroStage === "small") + '">Stage 1</button>' +
          '<button type="button" data-stage="big" aria-pressed="' + (heroStage === "big") + '">Stage 2</button>' +
        '</div></div>' +
      '<div class="demo-stage" id="heroStage"></div>' +
      '<p class="demo-note" id="heroNote"></p>' +
    '</div>' +
  '</div>';
}

function tracksHTML(): string {
  const done = JUNIOR.filter(chPassed).length;
  const bar = '<div class="track-bar"><i style="width:' + Math.round(done / JUNIOR.length * 100) + '%"></i></div>' +
    '<p class="lbl">' + done + ' of ' + JUNIOR.length + ' passed · ' +
    passedStages() + ' of ' + totalStages() + ' stages</p>';
  return '<section class="band">' +
    '<div class="band-head"><h2>Three tracks</h2><p>What you should be able to do at each one.</p></div>' +
    '<div class="tracks">' +
      levelCard(LEVEL_DEFS[0], true, bar,
        '<a class="btn sm ghost" href="#exercises" style="align-self:flex-start">Open</a>') +
      levelCard(LEVEL_DEFS[1], juniorDone(), countLine(MIDS.length, TRACKS[0].items.length), "") +
      levelCard(LEVEL_DEFS[2], midDone(), countLine(SENIORS.length, TRACKS[1].items.length), "") +
    '</div>' +
  '</section>';
}

export function viewHome(): void {
  view().innerHTML = '<div class="wrap">' + heroHTML() + tracksHTML() + '</div>';
  qsa("[data-stage]", view()).forEach(function (b) {
    b.addEventListener("click", function () {
      heroStage = b.getAttribute("data-stage") === "big" ? "big" : "small";
      paintHero();
    });
  });
  paintHero();
}
