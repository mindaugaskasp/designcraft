import type {Challenge, PickSet} from "../model/types.ts";
import {shortLinks} from "./junior/short-links.ts";
import {availability} from "./junior/availability.ts";
import {readScaling} from "./junior/read-scaling.ts";
import {asyncWork} from "./junior/async-work.ts";
import {photoStorage} from "./junior/photo-storage.ts";
import {gateway} from "./junior/gateway.ts";
import {hotCounters} from "./junior/hot-counters.ts";
import {longJobs} from "./junior/long-jobs.ts";
import {rateLimiting} from "./junior/rate-limiting.ts";
import {flakyDependency} from "./junior/flaky-dependency.ts";
import {openDoors} from "./junior/open-doors.ts";
import {chat} from "./mid/chat.ts";
import {webhooks} from "./mid/webhooks.ts";
import {search} from "./mid/search.ts";
import {tenants} from "./mid/tenants.ts";
import {feed} from "./mid/feed.ts";
import {schemaChange} from "./mid/schema-change.ts";
import {recurring} from "./mid/recurring.ts";
import {observability} from "./mid/observability.ts";
import {strangler} from "./senior/strangler.ts";
import {ledger} from "./senior/ledger.ts";
import {saga} from "./senior/saga.ts";
import {whoReadIt} from "./senior/who-read-it.ts";
import {marketplace} from "./senior/marketplace.ts";
import {streaming} from "./senior/streaming.ts";
import {twoSystems} from "./senior/two-systems.ts";
import {oversell} from "./senior/oversell.ts";
import {oneRegion} from "./senior/one-region.ts";
import {eventChange} from "./senior/event-change.ts";
import {theBill} from "./senior/the-bill.ts";
import {broker} from "./picks/broker.ts";
import {exchanges} from "./picks/exchanges.ts";
import {pickdb} from "./picks/pickdb.ts";
import {scaledata} from "./picks/scaledata.ts";
import {apis} from "./picks/apis.ts";
import {restapi} from "./picks/restapi.ts";
import {containers} from "./picks/containers.ts";
import {breaches} from "./picks/breaches.ts";
import {replication} from "./picks/replication.ts";
import {indexes} from "./picks/indexes.ts";
import {bigtables} from "./picks/bigtables.ts";
import {orm} from "./picks/orm.ts";
import {solid} from "./picks/solid.ts";
import {dry} from "./picks/dry.ts";
import {bigo} from "./picks/bigo.ts";

/* The running order. Each exercise assumes the ones before it: a block is
 * introduced once and then reused, so queue and worker arrive in async-work,
 * the replica in availability, and object storage in photo-storage. The last
 * junior ones are the hardest to get right.
 *
 * An exercise's tier is its own `level` field; the tracks are read off this
 * one list rather than kept as three. */
export const CHALLENGES: Challenge[] = [
  shortLinks,
  availability,
  readScaling,
  asyncWork,
  photoStorage,
  gateway,
  hotCounters,
  longJobs,
  rateLimiting,
  flakyDependency,
  openDoors,
  chat,
  webhooks,
  search,
  tenants,
  feed,
  schemaChange,
  recurring,
  observability,
  strangler,
  ledger,
  saga,
  whoReadIt,
  marketplace,
  streaming,
  twoSystems,
  oversell,
  oneRegion,
  eventChange,
  theBill,
];

/* Optional sets on picking between tools. No stars, no XP, no unlocks. */
export const PICKS: PickSet[] = [
  broker,
  exchanges,
  pickdb,
  scaledata,
  apis,
  restapi,
  replication,
  indexes,
  bigtables,
  orm,
  solid,
  dry,
  bigo,
  containers,
  breaches,
];
