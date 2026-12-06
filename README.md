# Designcraft

[![check](https://github.com/mindaugaskasp/designcraft/actions/workflows/check.yml/badge.svg)](https://github.com/mindaugaskasp/designcraft/actions/workflows/check.yml)

Interactive system-design practice. Read a brief with real numbers, draw the
system on a canvas, submit it, and get graded on what you drew and on a short set
of questions about why. The point is to make the design decision yourself rather
than hand the reasoning to an agent.

**Live:** https://mindaugaskasp.github.io/designcraft/

15 exercises, 45 stages, three tracks. Each exercise runs one product through
three sizes: make it work, make it scale, then something changes that you did not
cause. A track opens when the one below it is passed.

- **Junior** (10) — caching, availability, read scaling, background work, object
  storage, gateways, counters, long jobs, rate limiting, failing dependencies.
- **Mid** (3) — chat, webhooks, catalogue search.
- **Senior** (2) — carving a service out of a monolith, a ledger that stopped
  balancing.

Plus an optional **Choices** section: five multiple-choice sets on brokers,
exchange types, picking a database, replicas and shards, and REST vs GraphQL.
One ends in a drawing task.

## Running it

One self-contained HTML file, no build step needed to look at it:

    python3 -m http.server 8731

Opening `index.html` off disk works too, but `file://` blocks `localStorage`, so
progress is not saved.

## Changing it

`index.html` is generated. Edit `src/`, then:

    npm install
    npm run check

That is typecheck, lint, build (esbuild, into the root `index.html`) and validate
(`node check.ts index.html`); each also runs on its own. Node 24 runs the `.ts`
files directly, so the validator imports the same modules the page does.

CI runs all four on every push and also fails if `index.html` is not what `src/`
builds, so a missed rebuild turns the commit red instead of serving stale code.
The deploy job needs the check job, so only a passing commit reaches Pages. Two
size limits are enforced, not suggested: 400 lines a file, 60 a function.

`check.ts` is the part worth knowing about. Per stage it asserts that the
reference answer scores three stars at 100% structure, that the starting graph
does not already pass, that a perfect diagram with every question wrong cannot
reach three stars, that each question has exactly one right answer and each
option an explanation, and that no block sits off the canvas or overlaps another.
It also scores the hand-written designs in `scripts/alt-designs.ts` — different
from the reference but defensible — and fails if the grader rejects them.

### src/

| Path | What it holds |
|---|---|
| `index.html`, `styles.css`, `main.ts` | the shell, the CSS, the entry point. The shell links the other two so it opens on its own; the build inlines them |
| `model/` | no DOM: `types.ts`, `blocks.ts`, `graph.ts` (what a check may ask of a diagram), `scoring.ts` (the grader), `mermaid.ts`, `levels.ts`, `fundamentals.ts` |
| `content/` | one file per exercise under `junior/`, `mid/`, `senior/`, plus `picks/`, links, glossary, FAQ; `index.ts` orders them |
| `app/` | `state.ts` (localStorage), `progress.ts` (what is unlocked), `router.ts`, `dom.ts`, `theme.ts`, `diagram.ts`, `gloss.ts` |
| `app/studio/` | the canvas editor by job: `geometry.ts`, `edit.ts`, `render.ts`/`blocks.ts`/`wires.ts`, `session.ts`, `keys.ts`, `labels.ts`, `checks.ts`, `flow.ts` |
| `app/views/` | one file per screen, plus `brief.ts` and `stagebar.ts` |

## Progress

Stored in `localStorage` under `designcraft.v2`, per browser and per domain.
Nothing is sent anywhere, and there is no account.
