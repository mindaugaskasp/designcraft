import type {Challenge} from "../model/types.ts";
import {CHALLENGES} from "../content/index.ts";
import {esc, qsa, view} from "./dom.ts";
import {chOpen, lockReason, stageResult, stageUnlocked} from "./progress.ts";
import {renderRank} from "./rank.ts";
import {state} from "./state.ts";
import {onKey} from "./studio/keys.ts";
import {live} from "./studio/session.ts";
import {pickById, viewPick, viewPicks} from "./views/choices.ts";
import {viewPickDraw} from "./views/choice-draw.ts";
import {viewExercises} from "./views/exercises.ts";
import {viewFaq} from "./views/faq.ts";
import {viewLearning} from "./views/learning.ts";
import {viewHome} from "./views/home.ts";
import {viewProgress} from "./views/progress.ts";
import {viewChallenge} from "./views/stage.ts";

/** Marks the nav item the current page belongs to. */
function paintNav(h: string, onChallenge: boolean): void {
  qsa("#nav a").forEach(function (a) {
    const href = a.getAttribute("href");
    const on = href === "#" + h || (onChallenge && href === "#exercises") ||
      (h.indexOf("choice") === 0 && href === "#choices");
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function lockedHTML(ch: Challenge): string {
  const lk = lockReason(ch);
  return '<div class="wrap"><section class="band"><div class="card pad">' +
    '<h2>Locked</h2><p class="note">Pass <b>' + esc(lk.need) +
    '</b> first. Each exercise assumes the ones before it.</p>' +
    '<p style="margin-top:14px"><a class="btn sm" href="#' +
      (lk.go ? lk.go.id : "exercises") + '">' + (lk.go ? "Go there" : "Back to exercises") + '</a></p>' +
    '</div></section></div>';
}

/** An exercise opens on prep the first time, then on the stage you reached. */
function openChallenge(ch: Challenge): void {
  let si = 0;
  for (let i = 0; i < ch.stages.length; i++) if (stageUnlocked(ch, i)) si = i;
  const touched = !!state.drafts[ch.id + ":0"] || !!stageResult(ch.id, 0);
  viewChallenge(ch, touched ? si : -1);
}

/** The choices routes: the set, or its drawing task. */
function routeChoice(h: string): boolean {
  if (h === "choices") {
    viewPicks();
    return true;
  }
  if (/^choice-.+-draw$/.test(h)) {
    const p = pickById(h.slice(7, -5));
    if (p && p.draw) {
      viewPickDraw(p);
      return true;
    }
  }
  if (h.indexOf("choice-") === 0) {
    const p = pickById(h.slice(7));
    if (p) {
      viewPick(p);
      return true;
    }
  }
  return false;
}

export function route(): void {
  const h = (location.hash || "#home").replace(/^#/, "");
  const ch = CHALLENGES.filter((c) => c.id === h)[0] || null;
  paintNav(h, !!ch);
  /* Each view adds its own key handling, so drop the one the last view left. */
  document.removeEventListener("keydown", onKey);
  live.ch = null;

  if (ch && !chOpen(ch)) view().innerHTML = lockedHTML(ch);
  else if (ch) openChallenge(ch);
  else if (!routeChoice(h)) {
    if (h === "exercises") viewExercises();
    else if (h === "progress") viewProgress();
    else if (h === "learning") viewLearning();
    else if (h === "faq") viewFaq();
    else {
      if (h !== "home" && h !== "") location.replace("#home");
      viewHome();
    }
  }
  window.scrollTo(0, 0);
  renderRank();
}
