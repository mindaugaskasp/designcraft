/* ===================== reading material ===================== */

var SOURCES=[
  {t:"System design and architecture",src:"puncsky",href:"https://github.com/puncsky/system-design-and-architecture",
   why:"Theory first, then case studies. The track order here follows it."},
  {t:"The System Design Primer",src:"donnemartin",href:"https://github.com/donnemartin/system-design-primer",
   why:"One long page covering every component you will place on the canvas."},
  {t:"Amazon Builders' Library",src:"AWS",href:"https://aws.amazon.com/builders-library/",
   why:"Short papers on what actually breaks in production, written by people on call for it."},
  {t:"Site Reliability Engineering",src:"Google",href:"https://sre.google/sre-book/table-of-contents/",
   why:"Free book. Read the chapters on SLOs and overload before you argue about nines."},
  {t:"Cloud design patterns",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/patterns/",
   why:"The pattern names used in interviews, each with a diagram and a when-not-to-use."}
];

var PREP={
"short-links":{
  mins:12,
  need:[
    "Cache hit ratio: out of every 100 reads, how many the cache can answer without touching the database.",
    "Cache-aside: look in the cache, read the database when it is not there, then put it in the cache.",
    "Reads and writes grow separately. Count them separately."
  ],
  read:[
    {t:"Cache-Aside",src:"Microsoft",href:MS+"cache-aside",why:"The exact flow you will draw in stage 2."},
    {t:"Caching challenges and strategies",src:"AWS",href:AWS+"caching-challenges-and-strategies/",
     why:"What a cache costs you: stale data, cold starts, and one more thing to run."},
    {t:"HTTP caching",src:"MDN",href:MDN+"HTTP/Guides/Caching",
     why:"A redirect is cacheable. Sometimes the cheapest cache is the one you do not run."}
  ]
},

"availability":{
  mins:14,
  need:[
    "Stateless: any instance can answer any request, because nothing is kept in one process's memory.",
    "What a load balancer health check does when an instance stops answering.",
    "Uptime and redundancy are not the same thing. Two servers is not two nines.",
    "A replica is a second copy of the database that follows the primary, so you can promote it if the primary dies."
  ],
  read:[
    {t:"Health Endpoint Monitoring",src:"Microsoft",href:MS+"health-endpoint-monitoring",
     why:"A balancer can only route around failure it can detect."},
    {t:"Load balancing in the datacenter",src:"Google SRE",href:SRE+"load-balancing-datacenter/",
     why:"How requests get spread, and how that goes wrong."},
    {t:"Reliability pillar",src:"AWS",href:"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html",
     why:"Skim the first pages. It defines the words you will use for the rest of the track."},
    {t:"High availability and replication",src:"PostgreSQL",href:PG+"high-availability.html",
     why:"What a standby copy of the database is, and what promoting one means."}
  ]
},

"photo-storage":{
  mins:12,
  need:[
    "Why the bytes of a file do not belong in a database row.",
    "A presigned upload link: short-lived permission for the client to write one file to storage.",
    "What a CDN caches, and why a file that never changes is the easy case.",
    "How a CDN sits in front of storage: the browser asks the CDN, and the CDN fetches the file once."
  ],
  read:[
    {t:"Valet Key",src:"Microsoft",href:MS+"valet-key",
     why:"The pattern name for letting the client upload directly, with a limited credential."},
    {t:"Presigned URLs",src:"AWS",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html",
     why:"The concrete version of the same idea."},
    {t:"Static Content Hosting",src:"Microsoft",href:MS+"static-content-hosting",
     why:"Serving files from storage and an edge cache instead of from your app."}
  ]
},

"gateway":{
  mins:12,
  need:[
    "What one mobile round trip costs, and why fourteen in a row is far worse than one.",
    "What a gateway does: one public entry point that calls several internal services.",
    "A gateway sits over the services and calls them. It does not replace them, and they keep their own databases."
  ],
  read:[
    {t:"Gateway Aggregation",src:"Microsoft",href:MS+"gateway-aggregation",
     why:"One request in, several out, one response back."},
    {t:"Gateway Routing",src:"Microsoft",href:MS+"gateway-routing",
     why:"The simpler sibling. Know which one the scenario is asking for."},
    {t:"Caching guidance",src:"Microsoft",href:MSB+"caching",
     why:"Where to put a short cache on a composed response."}
  ]
},

"rate-limiting":{
  mins:14,
  need:[
    "Token bucket: one counter per API key that refills over time.",
    "Why a counter in one process's memory is wrong as soon as there are two processes.",
    "What 429 and Retry-After tell a client, and what silence tells it instead."
  ],
  read:[
    {t:"Throttling",src:"Microsoft",href:MS+"throttling",
     why:"The pattern, and the three ways to respond when a caller is over the limit."},
    {t:"429 Too Many Requests",src:"MDN",href:MDN+"HTTP/Reference/Status/429",
     why:"The status code and the header. Two minutes of reading."},
    {t:"Using load shedding to avoid overload",src:"AWS",href:AWS+"using-load-shedding-to-avoid-overload/",
     why:"Rejecting work on purpose is how a service survives a spike."}
  ]
},

"async-work":{
  mins:15,
  need:[
    "Why a slow call to another company inside your request makes your request slow.",
    "Queue and worker: the request puts a job on a queue, and something else does the work.",
    "What retries and a dead-letter queue are for: somewhere for jobs that keep failing."
  ],
  read:[
    {t:"Queue-Based Load Leveling",src:"Microsoft",href:MS+"queue-based-load-leveling",
     why:"The reason to put a queue between a request and slow work."},
    {t:"Competing Consumers",src:"Microsoft",href:MS+"competing-consumers",
     why:"How you add throughput: more workers on the same queue."},
    {t:"Avoiding insurmountable queue backlogs",src:"AWS",href:AWS+"avoiding-insurmountable-queue-backlogs/",
     why:"Queues fail in ways a diagram hides. Read this before you add one everywhere."},
    {t:"Celery: introduction",src:"docs",href:"https://docs.celeryq.dev/en/stable/getting-started/introduction.html",
     why:"Optional. What this looks like in code if you have never wired one up."}
  ]
},

"long-jobs":{
  mins:13,
  need:[
    "Why a 90-second request is killed by a proxy before your code finishes.",
    "Async request-reply: take the job, hand back an id, let the client ask later whether it is done.",
    "A finished file should be downloaded from storage, not sent through your app."
  ],
  read:[
    {t:"Asynchronous Request-Reply",src:"Microsoft",href:MS+"async-request-reply",
     why:"The accept, poll, redirect sequence, with the status codes."},
    {t:"303 See Other",src:"MDN",href:MDN+"HTTP/Reference/Status/303",
     why:"How the poll endpoint points at the finished file."},
    {t:"Presigned URLs",src:"AWS",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html",
     why:"A time-limited download link, so the file never passes through your service."}
  ]
},

"hot-counters":{
  mins:13,
  need:[
    "Write amplification: one user action causing many database writes.",
    "Why many writers incrementing the same row end up queueing on that row.",
    "A view count can be slightly wrong. A payment cannot. Know which one you are holding."
  ],
  read:[
    {t:"Materialized View",src:"Microsoft",href:MS+"materialized-view",
     why:"Keeping a precomputed answer instead of recounting on every read."},
    {t:"Redis documentation",src:"Redis",href:"https://redis.io/docs/latest/",
     why:"Look up INCR. An in-memory counter is one command and no row lock."},
    {t:"Indexes",src:"PostgreSQL",href:PG+"indexes.html",
     why:"Background on what a write to an indexed row actually costs."}
  ]
},

"read-scaling":{
  mins:15,
  need:[
    "A read replica is a copy of the database that follows the primary a short way behind.",
    "Replication lag in practice: someone saves, reloads, and sees the old value.",
    "Two ways cached data goes stale: it expires on a timer, or a write clears it."
  ],
  read:[
    {t:"High availability and replication",src:"PostgreSQL",href:PG+"high-availability.html",
     why:"What replicas are, straight from the database docs. Skim the first section."},
    {t:"Caching guidance",src:"Microsoft",href:MSB+"caching",
     why:"Expiry, invalidation, and where to put the cache."},
    {t:"Caching challenges and strategies",src:"AWS",href:AWS+"caching-challenges-and-strategies/",
     why:"Read the part on stale data. It is the whole exercise."}
  ]
},

"flaky-dependency":{
  mins:15,
  need:[
    "Why a call with no timeout is the worst kind of dependency.",
    "Retry with backoff: wait longer after each attempt, and add randomness so everyone does not retry at the same moment.",
    "A circuit breaker: stop calling a dependency that is clearly down, then try it again later."
  ],
  read:[
    {t:"Timeouts, retries, and backoff with jitter",src:"AWS",href:AWS+"timeouts-retries-and-backoff-with-jitter/",
     why:"The single most useful page on this list. Read all of it."},
    {t:"Circuit Breaker",src:"Microsoft",href:MS+"circuit-breaker",
     why:"The three states and when to move between them."},
    {t:"Retry",src:"Microsoft",href:MS+"retry",
     why:"When a retry helps and when it just multiplies the load."}
  ]
},

"chat":{
  mins:16,
  need:[
    "The difference between polling, server-sent events and WebSockets.",
    "An open connection is state. Fifty thousand of them do not fit next to your request handling.",
    "Fan-out: one message is written once, then delivered to everyone in the room who is connected."
  ],
  read:[
    {t:"The WebSocket API",src:"MDN",href:MDN+"API/WebSockets_API",
     why:"What a persistent connection is and what it costs to hold one."},
    {t:"Server-sent events",src:"MDN",href:MDN+"API/Server-sent_events",
     why:"The simpler option. Often enough, and worth knowing before you reach for sockets."},
    {t:"Publisher-Subscriber",src:"Microsoft",href:MS+"publisher-subscriber",
     why:"How a message reaches every connection server that has someone in that room."},
    {t:"LISTEN / NOTIFY",src:"PostgreSQL",href:PG+"sql-notify.html",
     why:"Optional. Proof that small-scale fan-out needs no new infrastructure."}
  ]
}
};
