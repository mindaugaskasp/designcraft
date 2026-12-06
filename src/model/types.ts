/* The shapes everything else is written against: what a diagram is, what an
 * exercise is, and what is kept in the browser between visits. */

export type BlockType =
  | "client" | "cdn" | "lb" | "gateway"
  | "service" | "worker" | "conn"
  | "db" | "replica" | "standby" | "cache" | "objstore" | "index"
  | "exchange" | "queue" | "dlq" | "workflow"
  | "external";

export type Tier = "junior" | "mid" | "senior";

/** What the grader needs of a block: nothing about where it sits. */
export interface Node {
  id: string;
  type: BlockType;
  name?: string;
}

/** A block on the canvas. */
export interface Block extends Node {
  x: number;
  y: number;
}

export interface Edge {
  from: string;
  to: string;
  label?: string;
  /** One arrow, two links to the grader. */
  both?: boolean;
  /** "elbow" draws the arrow at a right angle instead of as a curve. */
  rt?: "elbow";
  /** A point the player dragged the arrow through. */
  bx?: number;
  by?: number;
  /** How far the label sits off the line. */
  no?: number;
  /** A colour from the family palette: "edge", "app", "data", "msg", "ext". */
  c?: string;
  /** A loose end: `to` is "" and the arrow finishes at this point instead. */
  tx?: number;
  ty?: number;
  /** The side of each block the arrow is pinned to: "t", "r", "b" or "l".
   *  Unset means whichever side faces the other end. */
  fs?: string;
  ts?: string;
}

/** A diagram as the grader reads it: identity and wiring, no coordinates. */
export interface Wiring {
  blocks: Node[];
  edges: Edge[];
}

/** A diagram as the canvas holds it. */
export interface Graph extends Wiring {
  blocks: Block[];
}

/** The read-only questions a check can ask about a diagram. */
export interface GraphView {
  blocks: Node[];
  edges: Required<Pick<Edge, "from" | "to" | "label">>[];
  type(id: string): BlockType | null;
  has(t: BlockType): boolean;
  count(t: BlockType): number;
  edge(a: BlockType, b: BlockType, label?: string): boolean;
  edgeCount(a: BlockType, b: BlockType): number;
  edgeIn(a: BlockType, b: BlockType, labels: string[]): boolean;
  /** Traffic from a arrives at b, through balancers if there are any. */
  enters(a: BlockType, b: BlockType, labels?: string[]): boolean;
  link(a: BlockType, b: BlockType, labels?: string[]): boolean;
  everyOf(t: BlockType, fn: (id: string) => boolean): boolean;
  outTo(id: string, t: BlockType): boolean;
  anyLink(id: string, t: BlockType): boolean;
  path(a: BlockType, b: BlockType): boolean;
  onlyVia(a: BlockType, b: BlockType, via: BlockType): boolean;
  orphans(): string[];
  labelled(): number;
}

export type Predicate = (g: GraphView) => boolean;

/** One thing a stage is graded on. Weight 2 or more makes it required. */
export interface Check {
  id: string;
  label: string;
  test: Predicate;
  w?: number;
  why?: string;
  /** Shown when the row fails and the diagram is close. */
  near?: (g: GraphView) => string;
  /** Where to read about this one, offered while the row is still missing. */
  link?: {label: string; href: string};
}

/** A check you pass by not doing something. */
export interface Trap {
  id: string;
  label: string;
  test: Predicate;
  /** A broken hard trap caps the stage at one star. */
  hard?: boolean;
  detail?: (g: GraphView) => string;
}

export interface Option {
  t: string;
  why: string;
  ok?: boolean;
}

export interface Question {
  q: string;
  options: Option[];
  /** A snippet the question is about, shown under it as code. */
  code?: string;
}

export interface Concept {
  name: string;
  text: string;
  link?: {label: string; href: string};
}

export interface ReadItem {
  t: string;
  src: string;
  href: string;
  why: string;
}

export interface Prep {
  mins: number;
  need: string[];
  read: ReadItem[];
}

export interface Stage {
  name: string;
  xp: number;
  /** What the people who asked for this want next, in their words. */
  ask: string;
  scenario: string;
  /** Label and value, shown as the figures the stage is designed for. */
  numbers: [string, string][];
  constraint: string;
  checks: Check[];
  review: Question[];
  solution: Graph;
  debrief: string;
  /** How much of the score the review questions carry. Defaults to 0.28. */
  judgeWeight?: number;
  /** Everything else on the canvas breaks the hard trap. */
  allowed?: BlockType[];
  /* Blocks this stage does not ask for and will not punish. The scoping trap
   * is for over-building, not for a habit any competent engineer would bring
   * to a system this size: a failover copy of the database and a balancer in
   * front of the app tier are the two that come up everywhere.
   * Nothing listed here is ever rewarded and no check looks for it, so a
   * diagram that only adds one is a diagram that passed. A stage whose brief
   * says to build the smallest thing has none, and a block is still
   * introduced and still graded wherever `allowed` names it. */
  tolerated?: BlockType[];
  traps?: Trap[];
}

export interface Challenge {
  id: string;
  title: string;
  /** The thing being built, as its owners would name it. */
  system: string;
  /** Who wanted it and roughly how big they said it would be. */
  premise: string;
  stages: Stage[];
  seed: Graph;
  concepts: Concept[];
  /** Junior when left out. */
  level?: Tier;
  tags?: string[];
  blurb?: string;
  /** One list of hints per stage. A choices task has none. */
  hints?: string[][];
  prep?: Prep;
}

export interface PickDraw {
  name: string;
  goal: string;
  scenario: string;
  numbers: [string, string][];
  constraint: string;
  allowed: BlockType[];
  checks: Check[];
  seed: Graph;
  solution: Graph;
  debrief: string;
  traps?: Trap[];
}

/** A choices set: questions about picking between tools, outside the tracks. */
export interface PickSet {
  id: string;
  title: string;
  blurb: string;
  mins: number;
  read: ReadItem[];
  questions: Question[];
  draw?: PickDraw;
}

export interface Level {
  xp: number;
  name: string;
}

export interface Badge {
  mark: string;
  name: string;
  desc: string;
  test: (s: State) => boolean;
}

export interface TrackNote {
  name: string;
  note: string;
  items: {t: string; s: string}[];
}

/* ---------- what a submission leaves behind ---------- */

export interface StageResult {
  fails: number;
  stars: number;
  xp: number;
  hints: number;
  answers: (number | null)[];
  judge: number;
  graph: Graph;
}

export interface PickResult {
  answers: (number | null)[];
  done?: boolean;
  drawFails?: number;
  drawOk?: boolean;
}

export interface State {
  xp: number;
  results: Record<string, {stages: Record<number, StageResult>}>;
  drafts: Record<string, Graph>;
  notes: Record<string, string>;
  seen: Record<string, 1>;
  deep: Record<string, 1>;
  picks: Record<string, PickResult>;
  flags: {sized: boolean};
  /** Undefined and true both mean the packets move. */
  flow?: boolean;
}

/* ---------- what scoring gives back ---------- */

export interface ScoredRow {
  id: string;
  label: string;
  why: string;
  w: number;
  pass: boolean;
  near: string;
  core: boolean;
  link?: {label: string; href: string};
}

export interface ScoredTrap {
  id: string;
  label: string;
  pass: boolean;
  hard: boolean;
  detail: string;
}

export interface Score {
  rows: ScoredRow[];
  traps: ScoredTrap[];
  structure: number;
  trapsOk: boolean;
  coreOk: boolean;
  judge: number;
  right: number;
  answered: boolean;
  total: number;
  stars: number;
  jw: number;
  /** Enough of a system to open the deep dive. */
  diagramOk: boolean;
}
