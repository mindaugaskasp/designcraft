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

    ./build.sh          # concatenates src/ into index.html, checks the syntax
    node check.mjs index.html

Both run in CI on every push (`.github/workflows/check.yml`), which also fails
if `index.html` is not what `src/` currently builds — so an edit to `src/` that
was never rebuilt turns the commit red instead of quietly serving stale code.

The live site is published by that same workflow: the deploy job needs the check
job, so a commit that fails validation never reaches GitHub Pages and the last
good deployment keeps serving. Only `index.html` is published; the sources stay
in the repository.

`check.mjs` is the part worth knowing about. For every stage it asserts that the
reference answer scores three stars at 100% structure, that the stage's starting
graph does not already pass, that a perfect diagram with every question answered
wrong cannot reach three stars, that every option has an explanation and every
question exactly one correct answer, that no block sits off the canvas or
overlaps another, and that each exercise has prep reading and one hint array per
stage. It also runs a set of hand-written alternative designs that are different
from the reference but defensible, and fails if the grader rejects them.

### What is in src/

| File | What it holds |
|---|---|
| `head.html` | the document head, all CSS, the block types and link labels |
| `data.js` | stages 1 and 2 of the Junior and Mid exercises, plus the fundamentals every stage is graded against |
| `stage3.js` | stage 3 of each of those: the thing that changed |
| `scale.js` | the traffic line shown at the top of each stage, and the exercise order |
| `prep.js` | the reading list and "know this first" notes per exercise |
| `picks.js` | the optional Choices sets |
| `tracks-mid-senior.js` | the four newer Mid and Senior exercises, complete with their own hints and prep |
| `engine.js` | everything else: canvas editor, grader, router, views, storage |

The whole thing is one IIFE with no globals and no dependencies.

## Progress

Stored in `localStorage` under `designcraft.v2`, per browser and per domain.
Nothing is sent anywhere, and there is no account.
