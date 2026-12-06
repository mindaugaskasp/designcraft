/* The entry point: apply the theme before the first paint, then route. */

import type {State} from "./model/types.ts";
import {maybe} from "./app/dom.ts";
import {initMermaid} from "./app/diagram.ts";
import {startGloss} from "./app/gloss.ts";
import {route} from "./app/router.ts";
import {load, state} from "./app/state.ts";
import {applySavedTheme, startTheme} from "./app/theme.ts";
import {paintHero} from "./app/views/home.ts";

applySavedTheme();
startGloss();
/* Only the home page has a drawn diagram that needs redrawing on a theme flip. */
startTheme(function () {
  if (maybe("heroStage")) paintHero();
});

function start(seed?: Partial<State>): void {
  load(seed);
  initMermaid();
  window.addEventListener("hashchange", route);
  route();
}

/* On the Claude artifact host, hand the save over so an edit keeps your progress. */
const hot = window.claude && window.claude.hot;
try {
  if (hot && hot.snapshot) hot.snapshot(() => state);
} catch { /* no host */ }

if (hot && hot.ready) hot.ready(start as (seed: unknown) => void);
else start((hot && hot.data as Partial<State>) || {});
