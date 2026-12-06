/* Designs that are not the reference answer.
 *
 * Half of them are defensible and must pass; half are wiring nonsense and must
 * not. They exist because a grader that only accepts the reference drawing is a
 * memory test, and one that accepts anything is no test at all. */

import type {BlockType, Node, Edge, Wiring} from "../src/model/types.ts";

export interface AltDesign {
  name: string;
  /** The exercise id and the 0-based stage it is drawn against. */
  id: string;
  stage: number;
  pass: boolean;
  g: Wiring;
}

const B = (t: BlockType, id?: string): Node => ({id: id || t, type: t});
const E = (from: string, to: string, label?: string): Edge => ({from, to, label: label || ""});

export const ALT: AltDesign[] = [
  {name: "flaky-dependency s2: background refresher, checkout never calls the provider",
   id: "flaky-dependency", stage: 1, pass: true,
   g: {blocks: [B("client"), B("service"), B("cache"), B("external"), B("db"), B("worker")],
       edges: [E("client", "service"), E("service", "cache", "reads"),
               E("worker", "external", "sends"), E("external", "worker", "returns"),
               E("worker", "cache", "writes"), E("service", "db", "writes")]}},

  {name: "read-scaling s2: cache plus a well-indexed primary, no replica",
   id: "read-scaling", stage: 1, pass: true,
   g: {blocks: [B("client"), B("service"), B("cache"), B("db"), B("cdn")],
       edges: [E("client", "service"), E("service", "cache", "reads"),
               E("service", "db", "reads"), E("service", "db", "writes"),
               E("service", "cache", "invalidate"), E("cdn", "client", "serves")]}},

  {name: "chat s2: history on a separate HTTP path, sockets only for live delivery",
   id: "chat", stage: 1, pass: true,
   g: {blocks: [B("client"), B("lb"), B("conn"), B("service"), B("cache"), B("db"),
                B("queue"), B("worker"), B("external")],
       edges: [E("client", "lb"), E("lb", "conn"), E("conn", "service"), E("client", "service", "reads"),
               E("service", "client", "returns"), E("service", "db", "writes"),
               E("service", "cache", "reads"), E("service", "queue", "enqueue"),
               E("queue", "worker", "consumes"), E("worker", "external", "sends"),
               E("worker", "conn", "pushes"), E("conn", "client", "serves")]}},

  {name: "async-work s2: worker drawn as polling the queue",
   id: "async-work", stage: 1, pass: true,
   g: {blocks: [B("client"), B("service"), B("db"), B("queue"), B("worker"), B("dlq"), B("external")],
       edges: [E("client", "service"), E("service", "client", "returns"), E("service", "db", "writes"),
               E("service", "queue", "enqueue"), E("worker", "queue", "consumes"),
               E("worker", "external", "sends"), E("worker", "dlq", "on failure")]}},

  {name: "availability s2: sessions in the database already there, no cache",
   id: "availability", stage: 1, pass: true,
   g: {blocks: [B("client"), B("lb"), B("service", "a"), B("service", "b"), B("db")],
       edges: [E("client", "lb"), E("lb", "a"), E("lb", "b"),
               E("a", "db", "reads"), E("b", "db", "writes")]}},

  {name: "read-scaling s2: writes aimed at the replica (wiring error)",
   id: "read-scaling", stage: 1, pass: false,
   g: {blocks: [B("client"), B("service"), B("cache"), B("db"), B("replica")],
       edges: [E("client", "service"), E("service", "cache", "reads"),
               E("service", "replica", "writes"), E("db", "replica", "replicates"),
               E("replica", "db", "replicates"), E("service", "cache", "invalidate")]}},

  {name: "rate-limiting s2: half the fleet skips the shared counter",
   id: "rate-limiting", stage: 1, pass: false,
   g: {blocks: [B("client"), B("lb"), B("service", "a"), B("service", "b"), B("service", "c"),
                B("service", "d"), B("cache"), B("replica")],
       edges: [E("client", "lb"), E("lb", "a"), E("lb", "b"), E("lb", "c"), E("lb", "d"),
               E("a", "cache", "reads"), E("b", "cache", "reads"), E("c", "replica", "reads"),
               E("d", "replica", "reads"), E("a", "client", "429 + Retry-After")]}},

  {name: "long-jobs s2: job status kept in the cache rather than the database",
   id: "long-jobs", stage: 1, pass: true,
   g: {blocks: [B("client"), B("service"), B("db"), B("replica"), B("cache"),
                B("queue"), B("worker"), B("objstore")],
       edges: [E("client", "service"), E("service", "client", "returns"),
               E("client", "service", "polls"), E("service", "queue", "enqueue"),
               E("queue", "worker", "consumes"), E("worker", "replica", "reads"),
               E("worker", "cache", "writes"), E("service", "cache", "reads"),
               E("db", "replica", "replicates"),
               E("worker", "objstore", "writes"), E("objstore", "client", "serves")]}},

  {name: "long-jobs s2: async with no way to ask whether it finished",
   id: "long-jobs", stage: 1, pass: false,
   g: {blocks: [B("client"), B("service"), B("db"), B("queue"), B("worker"), B("objstore")],
       edges: [E("client", "service"), E("service", "client", "returns"), E("service", "queue", "enqueue"),
               E("queue", "worker", "consumes"), E("worker", "db", "reads"),
               E("worker", "objstore", "writes"), E("objstore", "client", "serves")]}},

  {name: "availability s2: a shared store only one of the two instances reads",
   id: "availability", stage: 1, pass: false,
   g: {blocks: [B("client"), B("lb"), B("service", "a"), B("service", "b"), B("cache"), B("db")],
       edges: [E("client", "lb"), E("lb", "a"), E("lb", "b"),
               E("a", "cache", "reads"), E("a", "db", "writes")]}},

  {name: "rate-limiting s2: every component bolted on for no reason",
   id: "rate-limiting", stage: 1, pass: false,
   g: {blocks: [B("client"), B("lb"), B("service", "a"), B("service", "b"), B("cache"), B("replica"),
                B("cdn"), B("objstore"), B("dlq"), B("external"), B("gateway")],
       edges: [E("client", "lb"), E("lb", "a"), E("lb", "b"), E("a", "cache", "reads"),
               E("b", "cache", "reads"), E("a", "replica", "reads"),
               E("a", "client", "429 + Retry-After"), E("cdn", "client", "serves"),
               E("a", "objstore", "writes"), E("a", "external", "sends"),
               E("a", "dlq", "on failure"), E("gateway", "a")]}},
];
