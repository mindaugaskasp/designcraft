/* One reading link, drawn the same way wherever it appears: on a stage's prep,
   under a choices set, in the FAQ's sources and on the Learning page. */

import type {ReadItem} from "../../model/types.ts";
import {esc} from "../dom.ts";

export function readHTML(r: ReadItem): string {
  return '<a class="readitem" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
    '<span class="srcpill">' + esc(r.src) + '</span><b>' + esc(r.t) + '</b>' +
    '<p>' + esc(r.why) + '</p></a>';
}

/** `cols` lets a long list use the width instead of running down the page. */
export function readsHTML(list: ReadItem[], cols?: boolean): string {
  return '<div class="reads' + (cols ? " cols" : "") + '">' + list.map(readHTML).join("") + '</div>';
}
