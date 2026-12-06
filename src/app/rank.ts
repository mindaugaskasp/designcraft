import {levelFor} from "../model/levels.ts";
import {byId} from "./dom.ts";
import {state} from "./state.ts";

/** The rank, meter and XP count in the top bar. */
export function renderRank(): void {
  const L = levelFor(state.xp);
  const span = L.next ? (L.next.xp - L.cur.xp) : 1;
  const into = L.next ? (state.xp - L.cur.xp) : span;
  const pct = Math.max(0, Math.min(100, Math.round(into / span * 100)));
  byId("rank").innerHTML =
    '<span class="rank-name">' + L.cur.name + '</span>' +
    '<span class="rank-meter"><i style="width:' + pct + '%"></i></span>' +
    '<span class="rank-xp">' + state.xp + (L.next ? " / " + L.next.xp : "") + ' XP</span>';
}
