import type {BlockType} from "./types.ts";

export type Family = "edge" | "app" | "data" | "msg" | "ext";

export interface BlockKind {
  name: string;
  fam: Family;
  hint: string;
}

/* Every block a player can place. The family decides its colour, the hint is
 * what the palette button says it is for. */
export const TYPES: Record<BlockType, BlockKind> = {
  client:  {name: "Client",           fam: "edge",   hint: "Browser or caller"},
  cdn:     {name: "CDN",              fam: "edge",   hint: "Edge cache for static bytes"},
  lb:      {name: "Load balancer",    fam: "edge",   hint: "One front door: spreads requests, and can terminate TLS or cache"},
  service: {name: "Service",          fam: "app",    hint: "Your application"},
  worker:  {name: "Worker",           fam: "app",    hint: "Consumes jobs"},
  gateway: {name: "Gateway",          fam: "edge",   hint: "One front door, calls several services"},
  conn:    {name: "Socket server",    fam: "app",    hint: "Holds the open connections and pushes messages to them"},
  cache:   {name: "Cache",            fam: "data",   hint: "Redis or Memcached"},
  db:      {name: "Database",         fam: "data",   hint: "Primary, takes writes"},
  replica: {name: "Read replica",     fam: "data",   hint: "Follower, reads only"},
  standby: {name: "Failover replica", fam: "data",   hint: "Follows the primary and waits to take over. No reads."},
  objstore:{name: "Object store",     fam: "data",   hint: "S3 or equivalent"},
  index:   {name: "Search index",     fam: "data",   hint: "Elasticsearch or OpenSearch: a copy of the data built for searching"},
  queue:   {name: "Queue",            fam: "msg",    hint: "SQS, Kafka, jobs table"},
  dlq:     {name: "Dead-letter queue",fam: "msg",    hint: "DLQ: where failed jobs land"},
  exchange:{name: "Exchange",         fam: "msg",    hint: "Routes one message to the queues bound to it"},
  workflow:{name: "Workflow engine",  fam: "msg",    hint: "Temporal or Step Functions: owns a job of many steps and remembers which ones are done"},
  external:{name: "External API",     fam: "ext",    hint: "A third party"},
};

/* How the palette is laid out: the order a system is usually read in. */
export type GroupIcon = "globe" | "server" | "cylinder" | "queue" | "cloud";

export const TYPE_GROUPS: {name: string; icon: GroupIcon; types: BlockType[]}[] = [
  {name: "Edge", icon: "globe", types: ["client", "cdn", "lb", "gateway"]},
  {name: "Services", icon: "server", types: ["service", "worker", "conn"]},
  {name: "Storage", icon: "cylinder", types: ["db", "replica", "standby", "cache", "objstore", "index"]},
  {name: "Messaging", icon: "queue", types: ["exchange", "queue", "dlq", "workflow"]},
  {name: "External", icon: "cloud", types: ["external"]},
];

/* The words a link can carry. Anything may be typed; these are the ones the
 * exercises grade on, offered in the label menu. */
export const LINK_LABELS = ["", "reads", "writes", "invalidate", "enqueue", "consumes", "replicates",
  "uploads", "serves", "presigned URL", "sends", "on failure", "429 + Retry-After", "returns",
  "subscribes", "pushes", "polls", "job status", "health check", "fan-out", "batched"];

export type ShapeName = "stadium" | "hex" | "cyl" | "sub" | "rect";

/* The Mermaid brackets each block exports as. */
export const SHAPE: Record<BlockType, [string, string]> = {
  client: ["([", "])"], cdn: ["{{", "}}"], lb: ["[", "]"], service: ["[", "]"], worker: ["[", "]"],
  gateway: ["{{", "}}"],
  cache: ["[(", ")]"], db: ["[(", ")]"], replica: ["[(", ")]"], standby: ["[(", ")]"],
  objstore: ["[(", ")]"], index: ["[(", ")]"],
  queue: ["[[", "]]"], dlq: ["[[", "]]"], workflow: ["[[", "]]"],
  exchange: ["{{", "}}"], external: ["[", "]"], conn: ["[", "]"],
};

/* The canvas silhouette for each Mermaid shape, so a block looks like what it
 * exports as. */
const SHAPE_CLASS: Record<string, ShapeName> = {
  "([": "stadium", "{{": "hex", "[(": "cyl", "[[": "sub", "[": "rect",
};

export function shapeOf(type: BlockType): ShapeName {
  const sh = SHAPE[type] || ["[", "]"];
  return SHAPE_CLASS[sh[0]] || "rect";
}
