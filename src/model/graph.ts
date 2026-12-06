import type {BlockType, Edge, GraphView, Node, Wiring} from "./types.ts";

type FlatEdge = {from: string; to: string; label: string};

/* A two-way link is one arrow with one label on the canvas, and two links to
 * the grader. */
export function expandEdges(edges: Edge[] | undefined): FlatEdge[] {
  const out: FlatEdge[] = [];
  (edges || []).forEach(function (e) {
    out.push({from: e.from, to: e.to, label: e.label || ""});
    if (e.both) out.push({from: e.to, to: e.from, label: e.label || ""});
  });
  return out;
}

/** The diagram read once, so every question below is a lookup. */
interface Index {
  blocks: Node[];
  edges: FlatEdge[];
  typeOf(id: string): BlockType | null;
  ids(t: BlockType): string[];
  setOf(t: BlockType): Record<string, 1>;
  reach(startIds: string[], goals: Record<string, 1>, blocked: Record<string, 1>): boolean;
}

function indexOf(gr: Wiring): Index {
  const blocks: Node[] = gr.blocks || [];
  const byId: Record<string, Node> = {};
  blocks.forEach(function (b) { byId[b.id] = b; });
  /* An arrow with a loose end is a thought in progress, not a decision. It is
   * on the canvas and it is not in the system, so grading never sees it. */
  const edges = expandEdges(gr.edges).filter((e) => !!byId[e.from] && !!byId[e.to]);

  const typeOf = (id: string): BlockType | null => (byId[id] ? byId[id].type : null);
  const ids = (t: BlockType): string[] => blocks.filter((b) => b.type === t).map((b) => b.id);

  /* A worker drawn pulling from its queue and a queue drawn pushing to its
   * worker are the same system, so both read as queue to worker. */
  const adj: Record<string, string[]> = {};
  edges.forEach(function (e) {
    let from = e.from, to = e.to;
    if (typeOf(from) === "worker" && (typeOf(to) === "queue" || typeOf(to) === "dlq")) {
      from = e.to;
      to = e.from;
    }
    (adj[from] = adj[from] || []).push(to);
  });

  function reach(startIds: string[], goals: Record<string, 1>, blocked: Record<string, 1>): boolean {
    const seen: Record<string, 1> = {};
    const q: string[] = [];
    startIds.forEach(function (s) { if (!blocked[s]) { seen[s] = 1; q.push(s); } });
    while (q.length) {
      const n = q.shift() as string;
      if (goals[n]) return true;
      for (const m of adj[n] || []) {
        if (seen[m] || blocked[m]) continue;
        seen[m] = 1;
        q.push(m);
      }
    }
    return false;
  }

  function setOf(t: BlockType): Record<string, 1> {
    const s: Record<string, 1> = {};
    ids(t).forEach(function (i) { s[i] = 1; });
    return s;
  }

  return {blocks, edges, typeOf, ids, setOf, reach};
}

/* Does traffic from a arrive at b, allowing balancers on the way?
 *
 * A load balancer is plumbing rather than a decision: putting one in front of
 * the app tier is how the thing is deployed, not a different design. So a
 * check asking whether the caller reaches a service answers yes whether or not
 * somebody drew the balancer they would really have. Nothing else is a
 * permitted hop - going through a cache or a gateway is a design, and the
 * check that cares says so itself.
 *
 * With labels, one arrow along the way has to carry one of them: the word can
 * sit on the arrow into the balancer or on the one out of it. */
function entersQuery(ix: Index): Pick<GraphView, "enters"> {
  const {edges, typeOf} = ix;
  return {
    enters: function (a, b, labels) {
      const want = (l: string): boolean => !labels || labels.indexOf(l) >= 0;
      let front = ix.ids(a).map((id) => ({id, got: false}));
      const seen: Record<string, 1> = {};
      for (let hop = 0; hop < 4 && front.length; hop++) {
        const next: {id: string; got: boolean}[] = [];
        for (const step of front) {
          for (const e of edges) {
            if (e.from !== step.id) continue;
            const got = step.got || want(e.label);
            if (typeOf(e.to) === b && got) return true;
            if (typeOf(e.to) === "lb" && !seen[e.to]) {
              seen[e.to] = 1;
              next.push({id: e.to, got});
            }
          }
        }
        front = next;
      }
      return false;
    },
  };
}

type EdgeQueries = Pick<GraphView,
  "edge" | "edgeCount" | "edgeIn" | "link" | "outTo" | "anyLink" | "labelled" | "orphans">;

/** What is wired to what, by type. */
function edgeQueries(ix: Index): EdgeQueries {
  const {edges, typeOf} = ix;
  return {
    edge: (a, b, label) => edges.some((e) =>
      typeOf(e.from) === a && typeOf(e.to) === b && (label === undefined || e.label === label)),
    edgeCount: (a, b) => edges.filter((e) => typeOf(e.from) === a && typeOf(e.to) === b).length,
    edgeIn: (a, b, labels) => edges.some((e) =>
      typeOf(e.from) === a && typeOf(e.to) === b && labels.indexOf(e.label) >= 0),
    /* Either direction: some links are drawn the other way round and still hold. */
    link: (a, b, labels) => edges.some(function (e) {
      const fwd = typeOf(e.from) === a && typeOf(e.to) === b;
      const rev = typeOf(e.from) === b && typeOf(e.to) === a;
      if (!fwd && !rev) return false;
      return !labels || labels.indexOf(e.label) >= 0;
    }),
    outTo: (id, t) => edges.some((e) => e.from === id && typeOf(e.to) === t),
    anyLink: (id, t) => edges.some((e) =>
      (e.from === id && typeOf(e.to) === t) || (e.to === id && typeOf(e.from) === t)),
    labelled: () => edges.filter((e) => !!e.label).length,
    orphans: function () {
      const touched: Record<string, 1> = {};
      edges.forEach(function (e) { touched[e.from] = 1; touched[e.to] = 1; });
      return ix.blocks.filter((b) => !touched[b.id]).map((b) => b.id);
    },
  };
}

type PathQueries = Pick<GraphView, "path" | "onlyVia">;

/** Where traffic can get to, following the arrows. */
function pathQueries(ix: Index): PathQueries {
  return {
    path: (a, b) => ix.reach(ix.ids(a), ix.setOf(b), {}),
    /* True when b is reachable from a, and not reachable once `via` is removed:
     * the traffic has no way round that tier. */
    onlyVia: function (a, b, via) {
      const goals = ix.setOf(b);
      if (!ix.reach(ix.ids(a), goals, {})) return false;
      return !ix.reach(ix.ids(a), goals, ix.setOf(via));
    },
  };
}

/* The same diagram with the labels rubbed out. Used for one thing only: to
 * tell apart a player who drew the wrong arrow from one who drew the right
 * arrow and put the wrong word on it. Negative checks only get stricter under
 * it, so it never claims a label is the problem when the shape is. */
export function wrapUnlabelled(gr: Wiring): GraphView {
  const ix = indexOf(gr);
  const {edges, typeOf} = ix;
  const base = wrap(gr);
  const any = (a: BlockType, b: BlockType): boolean =>
    edges.some((e) => typeOf(e.from) === a && typeOf(e.to) === b);
  return {
    ...base,
    edge: any,
    edgeIn: any,
    link: (a, b) => any(a, b) || any(b, a),
    enters: (a, b) => base.enters(a, b),
  };
}

/* Wraps a diagram in the questions a check is allowed to ask of it. Checks
 * never touch the blocks directly, so a drawing is graded on what it wires up
 * and never on where the boxes sit. */
export function wrap(gr: Wiring): GraphView {
  const ix = indexOf(gr);
  return {
    blocks: ix.blocks,
    edges: ix.edges,
    type: (id) => ix.typeOf(id),
    has: (t) => ix.ids(t).length > 0,
    count: (t) => ix.ids(t).length,
    everyOf: function (t, fn) {
      const list = ix.blocks.filter((b) => b.type === t);
      return list.length > 0 && list.every((b) => fn(b.id));
    },
    ...edgeQueries(ix),
    ...entersQuery(ix),
    ...pathQueries(ix),
  };
}

/* The same diagram with one chosen word on every arrow. Used to find out which
 * word a check is after, once the arrows themselves are right. */
export function wrapRelabelled(gr: Wiring, label: string): GraphView {
  return wrap({blocks: gr.blocks, edges: (gr.edges || []).map((e) => ({...e, label}))});
}
