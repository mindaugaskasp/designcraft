import type {Badge, Challenge} from "../../model/types.ts";
import {levelFor} from "../../model/levels.ts";
import {BADGES} from "../badges.ts";
import {esc, maybe, starStr, view} from "../dom.ts";
import {JUNIOR, MIDS, SENIORS, chOpen, chPassed, passedStages, stageResult, totalStages} from "../progress.ts";
import {renderRank} from "../rank.ts";
import {clearAll, state} from "../state.ts";

function stageCells(c: Challenge): string {
  return c.stages.map(function (_st, si) {
    const r = stageResult(c.id, si);
    const cell = r
      ? '<span class="' + (r.stars >= 2 ? "st-ok" : "st-no") + '">' + starStr(r.stars) + '</span>'
      : '<span class="st-none">–</span>';
    return '<td>' + cell + '</td>';
  }).join("");
}

function progressTable(name: string, list: Challenge[]): string {
  if (!list.length) return "";
  const done = list.filter(chPassed).length;
  return '<div class="card ptrack">' +
  '<div class="ptrack-top"><span class="ptrack-name">' + esc(name) + '</span>' +
    '<span class="ptrack-count">' + done + ' of ' + list.length + ' passed</span></div>' +
  '<table class="ptable"><thead><tr><th>Exercise</th>' +
    list[0].stages.map((st, si) => '<th title="' + esc(st.name) + '">S' + (si + 1) + '</th>').join("") +
    '<th>XP</th></tr></thead><tbody>' +
    list.map(function (c) {
      const xp = c.stages.reduce(function (n, _st, si) {
        const r = stageResult(c.id, si);
        return n + (r ? r.xp : 0);
      }, 0);
      const title = chOpen(c)
        ? '<a href="#' + c.id + '">' + esc(c.title) + '</a>'
        : esc(c.title) + ' <span class="st-none">locked</span>';
      return '<tr' + (chPassed(c) ? ' class="row-done"' : '') + '>' +
        '<td>' + title + '</td>' + stageCells(c) + '<td>' + (xp || '') + '</td></tr>';
    }).join("") +
  '</tbody></table></div>';
}

/** How far through the current rank you are, for the meter on the tile. */
function rankPct(L: ReturnType<typeof levelFor>): number {
  if (!L.next) return 100;
  const span = L.next.xp - L.cur.xp;
  return Math.max(0, Math.min(100, Math.round((state.xp - L.cur.xp) / span * 100)));
}

/* A badge whose test throws reads as not earned: a badge is never an error. */
function badgeOn(b: Badge): boolean {
  try { return !!b.test(state); } catch { return false; }
}

function badgesHTML(): string {
  return '<p class="grp">Badges</p><div class="badges">' +
    BADGES.map(function (b) {
      const on = badgeOn(b);
      return '<div class="badge' + (on ? "" : " off") + '"><span class="badge-mark">' + esc(b.mark) + '</span>' +
        '<span><b>' + esc(b.name) + '</b><small>' + esc(b.desc) + '</small></span></div>';
    }).join("") + '</div>';
}

/** Clearing is behind a second click: there is no undo and no copy elsewhere. */
function bindReset(): void {
  const rb = maybe<HTMLButtonElement>("reset");
  if (!rb) return;
  rb.addEventListener("click", function () {
    if (rb.dataset.sure !== "1") {
      rb.dataset.sure = "1";
      rb.textContent = "Clear everything? Click again";
      return;
    }
    clearAll();
    renderRank();
    viewProgress();
  });
}

export function viewProgress(): void {
  const L = levelFor(state.xp);
  view().innerHTML =
  '<div class="wrap"><section class="band">' +
    '<div class="band-head"><h2>Progress</h2><p>Stored in this browser only.</p></div>' +
    '<div class="facts tiles">' +
      '<div class="fact"><b>' + state.xp + '</b><span>XP</span></div>' +
      '<div class="fact"><b>' + esc(L.cur.name) + '</b><span>Rank</span>' +
        '<div class="fmeter"><div style="width:' + rankPct(L) + '%"></div></div>' +
        '<small>' + (L.next ? (L.next.xp - state.xp) + ' XP to ' + esc(L.next.name) : "Top rank") + '</small>' +
      '</div>' +
      '<div class="fact"><b>' + JUNIOR.filter(chPassed).length + '/' + JUNIOR.length + '</b><span>Junior done</span></div>' +
      '<div class="fact"><b>' + passedStages() + '/' + totalStages() + '</b><span>Stages</span></div>' +
    '</div>' +
    '<div class="ptracks">' +
      progressTable("Junior", JUNIOR) +
      progressTable("Mid", MIDS) +
      progressTable("Senior", SENIORS) +
    '</div>' +
    badgesHTML() +
    '<p style="margin-top:22px"><button class="btn ghost sm" type="button" id="reset">Clear progress</button></p>' +
  '</section></div>';
  bindReset();
}
