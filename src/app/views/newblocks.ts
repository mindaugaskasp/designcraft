/* The first stage that lets you place a block is the one that has to explain
 * it. The palette gives a name and seven words; a block you have never met
 * needs the sentence and somewhere to read. Shown once, where it arrives. */

import type {BlockType} from "../../model/types.ts";
import {TYPES} from "../../model/blocks.ts";
import {BLOCK_READ} from "../../content/blocks-read.ts";
import {CHALLENGES} from "../../content/index.ts";
import {esc} from "../dom.ts";
import {stagePassed} from "../progress.ts";

/** The block types this stage is the first in the track to offer. */
export function newBlocks(chId: string, si: number): BlockType[] {
  const seen: Record<string, 1> = {};
  for (const c of CHALLENGES) {
    for (let i = 0; i < c.stages.length; i++) {
      const allowed = c.stages[i].allowed || [];
      if (c.id === chId && i === si) return allowed.filter((t) => !seen[t]);
      allowed.forEach(function (t) { seen[t] = 1; });
    }
  }
  return [];
}

/* A drill sits outside the curriculum, so there is no "first stage to offer
 * this" to go by. New there means new to you: a block no stage you have
 * passed has put on the palette yet. Pass everything and it goes quiet. */
export function unmetBlocks(allowed: BlockType[]): BlockType[] {
  const seen: Record<string, 1> = {};
  CHALLENGES.forEach(function (c) {
    c.stages.forEach(function (s, i) {
      if (stagePassed(c.id, i)) (s.allowed || []).forEach(function (t) { seen[t] = 1; });
    });
  });
  return allowed.filter((t) => !seen[t]);
}

function oneHTML(t: BlockType): string {
  const b = BLOCK_READ[t];
  if (!b) return "";
  return '<div class="nb">' +
    '<p class="nbname">' + esc(TYPES[t].name) +
      (b.real ? '<span>' + esc(b.real) + '</span>' : "") + '</p>' +
    '<p class="nbwhat">' + esc(b.what) + '</p>' +
    '<div class="gapreads">' + b.read.map(function (r) {
      return '<a class="gapread" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
        esc(r.t) + '<span>' + esc(r.src) + '</span></a>';
    }).join("") + '</div></div>';
}

/** The panel itself, for whoever has worked out which blocks are new. */
export function blocksPanelHTML(fresh: BlockType[]): string {
  if (!fresh.length) return "";
  return '<details class="fold" open><summary>New on this canvas · ' +
    fresh.map((t) => esc(TYPES[t].name)).join(", ") + '</summary>' +
    fresh.map(oneHTML).join("") + '</details>';
}

/** Empty when the stage brings nothing new, which most of them do. */
export function newBlocksHTML(chId: string, si: number): string {
  return blocksPanelHTML(newBlocks(chId, si));
}
