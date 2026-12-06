import type {LearningGroup} from "../../content/learning.ts";
import {LEARNING} from "../../content/learning.ts";
import {esc, view} from "../dom.ts";
import {readsHTML} from "./reads.ts";

function groupHTML(g: LearningGroup): string {
  return '<p class="grp">' + esc(g.name) + '</p>' +
    '<p class="note" style="margin:0 0 12px">' + esc(g.note) + '</p>' +
    readsHTML(g.items, true);
}

/** Standing reading: the long version of what the exercises ask you to decide. */
export function viewLearning(): void {
  view().innerHTML =
  '<div class="wrap"><section class="band">' +
    '<div class="band-head"><h2>Learning</h2>' +
      '<p>The long version of what the exercises give you five minutes for. ' +
      'Each stage has its own reading too, on its prep page.</p></div>' +
    LEARNING.map(groupHTML).join("") +
  '</section></div>';
}
