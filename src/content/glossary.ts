/* The short jargon a junior has not met yet, explained where it is used.
 * One entry per term; only the first mention inside a card is annotated. */

export interface GlossEntry {
  k: string;
  re: RegExp;
  tip: string;
  /** A bare number only counts when it is not part of a bigger one. */
  num?: boolean;
}

export const GLOSS: GlossEntry[] = [
 {k:"p99",re:/\bp99\b/,tip:"The slowest 1 request in 100. A p99 of 80 ms means 99 of every 100 requests finish faster than 80 ms."},
 {k:"p50",re:/\bp50\b/,tip:"The middle request. Half finish faster than this, half slower."},
 {k:"req/s",re:/\breq\/s\b/,tip:"Requests per second: how many requests arrive each second."},
 {k:"TTL",re:/\bTTL\b/,tip:"Time to live: how long a cached value is kept before it is thrown away and read again."},
 {k:"hit ratio",re:/\bhit ratio\b/i,tip:"Out of every 100 reads, how many the cache answers on its own without touching the database."},
 {k:"429",re:/\b429\b/,num:true,tip:"The HTTP status for too many requests. It tells the caller it is over the limit and should slow down."},
 {k:"Retry-After",re:/\bRetry-After\b/i,tip:"An HTTP header the server sends with a 429, saying how many seconds to wait before trying again."},
 {k:"303",re:/\b303\b/,num:true,tip:"The HTTP status that sends the caller to another URL to fetch instead."},
 {k:"DLQ",re:/\bDLQ\b/,tip:"Dead-letter queue: where a job is parked after it has failed too many times, so a person can look at it."},
 {k:"presigned",re:/\bpresigned\b/i,tip:"A link with permission and an expiry built into it, letting whoever holds it read or write one file in storage directly."},
 {k:"egress",re:/\begress\b/i,tip:"Bytes leaving your provider's network. Most clouds bill you for them."},
 {k:"CDN",re:/\bCDN\b/,tip:"Content delivery network: machines in cities near your readers that keep a copy of a file and answer for it, so most requests never reach you. You set how long a copy is kept."},
 {k:"edge cache",re:/\bedge cache\b/i,tip:"The copy a CDN holds close to the reader. A hit is answered there; a miss is fetched from you once and then held."},
 {k:"origin",re:/\borigin\b/i,tip:"What a CDN fetches from when it has no copy: your storage, or your servers."},
 {k:"fan-out",re:/\bfan-out\b/i,tip:"Delivering one message to many recipients."},
 {k:"stateless",re:/\bstateless\b/i,tip:"Any instance can answer any request, because nothing is kept in one process's memory."},
 {k:"sticky sessions",re:/\bsticky sessions\b/i,tip:"The load balancer keeps sending the same user back to the same instance, so that instance's memory still has their session."},
 {k:"backlog",re:/\bbacklog\b/i,tip:"Work piled up in a queue because it is arriving faster than it is being handled."},
 {k:"nines",re:/\bnines\b/i,tip:"Shorthand for uptime. Three nines is 99.9%, about 43 minutes down a month; four nines is about 4 minutes."},
 {k:"idempotent",re:/\bidempotent\b/i,tip:"Doing it twice has the same effect as doing it once."},
 {k:"replication lag",re:/\breplication lag\b/i,tip:"How far behind the primary a replica is, measured in time. Usually milliseconds, sometimes seconds."},
 {k:"INCR",re:/\bINCR\b/,tip:"The Redis command that adds one to a counter in a single step no other client can interrupt."},
 {k:"bytea",re:/\bbytea\b/,tip:"A PostgreSQL column type that stores raw bytes, such as a whole file."}
];
