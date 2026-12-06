import {FAQ} from "../../content/faq.ts";
import {LEVEL_DEFS} from "../../content/level-defs.ts";
import {SOURCES} from "../../content/links.ts";
import {esc, view} from "../dom.ts";
import {juniorDone, midDone} from "../progress.ts";
import STEPS_BAND from "./steps.html";

function levelPanel(l: (typeof LEVEL_DEFS)[number]): string {
  const open = l.name === "Junior" ? true : l.name === "Mid" ? juniorDone() : midDone();
  return '<div class="lvl' + (open ? "" : " locked") + '">' +
    '<div class="lvl-top"><h3>' + esc(l.name) + '</h3>' +
      '<span class="pill' + (open ? " on" : "") + '">' + (open ? "open" : "locked") + '</span></div>' +
    '<p class="lvl-sub">' + esc(l.sub) + '</p>' +
    '<p class="lvl-text">' + esc(l.text) + '</p>' +
    '<p class="grp">At this level</p>' +
    '<ul class="lvl-has">' + l.has.map((h) => "<li>" + esc(h) + "</li>").join("") + '</ul></div>';
}

function sourceLink(r: (typeof SOURCES)[number]): string {
  return '<a class="readitem" href="' + esc(r.href) + '" target="_blank" rel="noopener">' +
    '<span class="srcpill">' + esc(r.src) + '</span><b>' + esc(r.t) + '</b>' +
    '<p>' + esc(r.why) + '</p></a>';
}

export function viewFaq(): void {
  view().innerHTML =
  '<div class="wrap">' +
    STEPS_BAND +
    '<section class="band">' +
      '<div class="band-head"><h2>What each level means</h2>' +
        '<p>The tracks follow the usual split: fundamentals first, then case studies. ' +
        'These are what the grading is looking for at each one.</p></div>' +
      '<div class="levels">' + LEVEL_DEFS.map(levelPanel).join("") + '</div>' +
    '</section>' +
    '<section class="band">' +
      '<div class="band-head"><h2>Questions</h2></div>' +
      '<div class="faq">' + FAQ.map(function (f, i) {
        return '<details class="fq"' + (i === 0 ? " open" : "") + '><summary>' + esc(f.q) +
          '</summary><p>' + esc(f.a) + '</p></details>';
      }).join("") + '</div>' +
    '</section>' +
    '<section class="band">' +
      '<div class="band-head"><h2>Where this comes from</h2>' +
        '<p>Every exercise links its own reading. These are the sources behind the whole track.</p></div>' +
      '<div class="readlist" style="max-width:78ch">' + SOURCES.map(sourceLink).join("") + '</div>' +
    '</section>' +
  '</div>';
}
