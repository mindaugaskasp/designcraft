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
  return '<p class="grp">' + esc(name) + '</p>' +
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
  '</tbody></table>';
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
    '<div class="facts" style="margin:0 0 20px">' +
      '<div class="fact"><b>' + state.xp + '</b><span>XP</span></div>' +
      '<div class="fact"><b>' + L.cur.name + '</b><span>Rank</span></div>' +
      '<div class="fact"><b>' + JUNIOR.filter(chPassed).length + '/' + JUNIOR.length + '</b><span>Junior done</span></div>' +
      '<div class="fact"><b>' + passedStages() + '/' + totalStages() + '</b><span>Stages</span></div>' +
    '</div>' +
    progressTable("Junior", JUNIOR) +
    progressTable("Mid", MIDS) +
    progressTable("Senior", SENIORS) +
    badgesHTML() +
    '<p style="margin-top:22px"><button class="btn ghost sm" type="button" id="reset">Clear progress</button></p>' +
  '</section></div>';
  bindReset();
}
