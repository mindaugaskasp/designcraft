# Designcraft

[![check](https://github.com/mindaugaskasp/designcraft/actions/workflows/check.yml/badge.svg)](https://github.com/mindaugaskasp/designcraft/actions/workflows/check.yml)

Interactive system-design practice. You read a brief with real numbers, draw the
system on a canvas, submit it, and get graded on what you drew and on a short
set of questions about why. The point is to make the design decision yourself
rather than hand the reasoning to an agent.

**Live:** https://mindaugaskasp.github.io/designcraft/

15 exercises, 45 stages, across three tracks. Each exercise runs the same product
through three sizes: make it work, make it scale, and then something changes
around it that you did not cause. A track opens when the one below it is passed.

- **Junior** (10) — caching, availability, read scaling, background work, object
  storage, gateways, counters, long jobs, rate limiting, failing dependencies.
- **Mid** (3) — chat, webhooks, catalogue search.
- **Senior** (2) — carving a service out of a monolith, a ledger that stopped
  balancing.

There is also an optional **Choices** section: five multiple-choice sets on
brokers, exchange types, picking a database, replicas and shards, and REST vs
GraphQL. One of them ends in a drawing task.

## Running it

It is one self-contained HTML file. No build step is needed to look at it:

    python3 -m http.server 8731

then open http://localhost:8731/ . Opening `index.html` straight off disk also
works, except that `file://` and `data:` URLs block `localStorage`, so progress
will not be saved.

## Changing it

`index.html` is generated. Edit the files in `src/`, then:

    npm install
    npm run check

That runs the four steps in order: `typecheck` (TypeScript, no emit), `lint`
(ESLint), `build` (esbuild bundles `src/main.ts` and `src/styles.css` into the
root `index.html`), and `validate` (`node check.ts index.html`). Any one of them
can be run on its own.

Node 24 runs the `.ts` files directly, so there is no compile step to wait on
and the validator imports the same modules the page does.

All four also run in CI on every push (`.github/workflows/check.yml`), which
additionally fails if `index.html` is not what `src/` currently builds — so an
edit to `src/` that was never rebuilt turns the commit red instead of quietly
serving stale code.

The live site is published by that same workflow: the deploy job needs the check
job, so a commit that fails validation never reaches GitHub Pages and the last
good deployment keeps serving. Only `index.html` is published; the sources stay
in the repository.

Two limits are enforced rather than suggested: no file over 400 lines, no
function over 60. When something outgrows them it gets split, not exempted.

`check.ts` is the part worth knowing about. For every stage it asserts that the
reference answer scores three stars at 100% structure, that the stage's starting
graph does not already pass, that a perfect diagram with every question answered
wrong cannot reach three stars, that every option has an explanation and every
question exactly one correct answer, that no block sits off the canvas or
overlaps another, and that each exercise has prep reading and one hint list per
stage. It also runs the hand-written alternative designs in
`scripts/alt-designs.ts` — different from the reference but defensible — and
fails if the grader rejects them.

### What is in src/

| Path | What it holds |
|---|---|
| `index.html` | the page shell: header, nav, footer. A real page, linking `styles.css` and `main.ts`, so it can be opened on its own |
| `styles.css` | all of the CSS |
| `main.ts` | the entry point: theme, then route |
| `model/` | no DOM at all. `types.ts` is every shape the rest is written against; `blocks.ts` the block types; `graph.ts` the read-only questions a check may ask of a diagram; `scoring.ts` the grader; `mermaid.ts`, `levels.ts`, `fundamentals.ts` |
| `content/` | the exercises, one file per exercise under `junior/`, `mid/`, `senior/`, plus `picks/`, the reading links, the glossary and the FAQ. `index.ts` puts them in order |
| `app/` | the page: `state.ts` (localStorage), `progress.ts` (what is unlocked), `router.ts`, `dom.ts`, `theme.ts`, `diagram.ts`, `gloss.ts` |
| `app/studio/` | the canvas editor, split by job: `geometry.ts` (routes and hit points), `edit.ts` (add, link, repoint), `render.ts`/`blocks.ts`/`wires.ts` (painting), `session.ts` (the stage being played, the draft, undo), `keys.ts`, `labels.ts`, `rubric.ts`, `flow.ts` |
| `app/views/` | one file per screen, plus `brief.ts` and `stagebar.ts` shared between them |

Nothing is generated at run time: the canvas markup lives in `canvas.html`
beside the module that uses it, and the build inlines it.

## Progress

Stored in `localStorage` under `designcraft.v2`, per browser and per domain.
Nothing is sent anywhere, and there is no account.
