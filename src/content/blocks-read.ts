import type {BlockType} from "../model/types.ts";
import {AWS, MDN, MS, MSB, PG, SRE} from "./links.ts";

/* A block arrives on the palette the first time a stage allows it, and the
 * canvas only ever says what it is called. This is the rest: what the thing
 * actually is, and the product you would reach for. One entry per block. */

export interface BlockRead {
  /** What it is, in one sentence, for somebody meeting it here. */
  what: string;
  /** What it is called in the wild, when the name on the block is generic. */
  real?: string;
  read: {t: string; src: string; href: string}[];
}

const S3 = "https://docs.aws.amazon.com/AmazonS3/latest/userguide/";
const SQS = "https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/";
const RABBIT = "https://www.rabbitmq.com/tutorials";

export const BLOCK_READ: Record<BlockType, BlockRead> = {
  client: {
    what: "Whoever is calling you: a browser, a phone app, another company's server. You do not control it and you cannot trust what it sends.",
    read: [{t: "HTTP overview", src: "MDN", href: MDN + "HTTP/Guides/Overview"}],
  },
  cdn: {
    what: "Machines in cities near your readers that keep a copy of a file and answer for it. The second person to ask never reaches you. You set how long a copy is kept.",
    real: "CloudFront, Cloudflare, Fastly, Akamai",
    read: [
      {t: "Content delivery networks", src: "Microsoft", href: MSB + "cdn"},
      {t: "HTTP caching", src: "MDN", href: MDN + "HTTP/Guides/Caching"},
    ],
  },
  lb: {
    what: "One address in front of several identical instances. It spreads requests over whichever are healthy, so losing one is not an outage.",
    real: "NGINX, HAProxy, AWS ALB",
    read: [
      {t: "HTTP load balancing", src: "NGINX", href: "https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/"},
      {t: "Load balancing in the datacenter", src: "Google SRE", href: SRE + "load-balancing-datacenter/"},
    ],
  },
  gateway: {
    what: "One front door that calls several services and hands back one answer, so the caller makes one request instead of nine.",
    real: "Kong, AWS API Gateway, or a service you write",
    read: [
      {t: "Gateway Aggregation", src: "Microsoft", href: MS + "gateway-aggregation"},
      {t: "Backends for Frontends", src: "Microsoft", href: MS + "backends-for-frontends"},
    ],
  },
  service: {
    what: "Your own code, running on several interchangeable instances. Keep nothing in one instance's memory that another would need.",
    read: [{t: "Processes", src: "12factor", href: "https://12factor.net/processes"}],
  },
  worker: {
    what: "Your code again, but pulling jobs off a queue instead of answering requests. Nobody is waiting on it, so it can be slow, retry, and run many at once.",
    read: [
      {t: "Competing Consumers", src: "Microsoft", href: MS + "competing-consumers"},
      {t: "Queue-Based Load Leveling", src: "Microsoft", href: MS + "queue-based-load-leveling"},
    ],
  },
  conn: {
    what: "A server that holds connections open so it can push a message the moment it happens, rather than waiting to be asked. Every open connection is memory on one box.",
    real: "WebSockets, or server-sent events for one direction",
    read: [
      {t: "The WebSockets API", src: "MDN", href: MDN + "API/WebSockets_API"},
      {t: "Server-sent events", src: "MDN", href: MDN + "API/Server-sent_events"},
    ],
  },
  cache: {
    what: "A key-value store in memory, in front of something slower. It is allowed to lose everything: whatever it drops, you fetch again.",
    real: "Redis, Memcached",
    read: [
      {t: "Cache-Aside", src: "Microsoft", href: MS + "cache-aside"},
      {t: "Key eviction", src: "Redis", href: "https://redis.io/docs/latest/develop/reference/eviction/"},
      {t: "Caching best practices", src: "Microsoft", href: MSB + "caching"},
    ],
  },
  db: {
    what: "The copy of record. One primary takes the writes, so it is the one place a rule like “never twice” can be enforced.",
    real: "PostgreSQL, MySQL",
    read: [{t: "PostgreSQL documentation", src: "PostgreSQL", href: PG}],
  },
  replica: {
    what: "A follower that copies the primary and answers reads. It is always a little behind, so anything that must be current reads the primary.",
    read: [
      {t: "Hot standby", src: "PostgreSQL", href: PG + "hot-standby.html"},
      {t: "CQRS", src: "Microsoft", href: MS + "cqrs"},
    ],
  },
  standby: {
    what: "A follower kept for one purpose: to be promoted when the primary is gone. It serves nobody until that day, which is what makes it ready.",
    read: [{t: "High availability and replication", src: "PostgreSQL", href: PG + "high-availability.html"}],
  },
  objstore: {
    what: "Where the bytes of a file live. Cheap per gigabyte, addressed by key, no queries. A photo, a video, an export, a backup.",
    real: "S3, GCS, Azure Blob Storage",
    read: [
      {t: "What is Amazon S3?", src: "AWS", href: S3 + "Welcome.html"},
      {t: "Static Content Hosting", src: "Microsoft", href: MS + "static-content-hosting"},
    ],
  },
  index: {
    what: "A second copy of your data, shaped for searching rather than for truth: ranked matches, typos forgiven, fields you can filter on. It is derived, so it can always be rebuilt.",
    real: "Elasticsearch, OpenSearch",
    read: [
      {t: "Elasticsearch reference", src: "Elastic", href: "https://www.elastic.co/guide/en/elasticsearch/reference/current/index.html"},
      {t: "Index Table", src: "Microsoft", href: MS + "index-table"},
    ],
  },
  queue: {
    what: "A line of messages between two bits of your system. The sender is done once the message is in; the reader takes it when it can. Each message goes to exactly one reader.",
    real: "RabbitMQ, SQS, Kafka",
    read: [
      {t: "RabbitMQ tutorials", src: "RabbitMQ", href: RABBIT},
      {t: "Amazon SQS", src: "AWS", href: SQS + "welcome.html"},
      {t: "Kafka documentation", src: "Apache", href: "https://kafka.apache.org/documentation/"},
    ],
  },
  dlq: {
    what: "Where a message goes after it has failed too many times, so one poisonous job stops blocking the queue and a person can look at it.",
    read: [{t: "Dead-letter queues", src: "AWS", href: SQS + "sqs-dead-letter-queues.html"}],
  },
  exchange: {
    what: "Takes one message and puts a copy on every queue bound to it, so five teams each get all of it instead of a fifth each.",
    real: "RabbitMQ exchanges, SNS, a Kafka topic with several consumer groups",
    read: [
      {t: "AMQP concepts", src: "RabbitMQ", href: RABBIT + "/amqp-concepts"},
      {t: "Publisher-Subscriber", src: "Microsoft", href: MS + "publisher-subscriber"},
    ],
  },
  workflow: {
    what: "Owns a job made of several steps, remembers which ones are done, and can wait days between them. When a step fails it knows what to undo.",
    real: "Temporal, AWS Step Functions",
    read: [
      {t: "Understanding Temporal", src: "Temporal", href: "https://docs.temporal.io/evaluate/understanding-temporal"},
      {t: "AWS Step Functions", src: "AWS", href: "https://docs.aws.amazon.com/step-functions/latest/dg/welcome.html"},
    ],
  },
  external: {
    what: "Somebody else's service. It will be slow one day and wrong another, and you cannot deploy a fix. Design for the day it misbehaves.",
    read: [
      {t: "Circuit Breaker", src: "Microsoft", href: MS + "circuit-breaker"},
      {t: "Timeouts, retries and backoff with jitter", src: "AWS", href: AWS + "timeouts-retries-and-backoff-with-jitter/"},
    ],
  },
};
