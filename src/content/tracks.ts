import type {TrackNote} from "../model/types.ts";

/* What is written next in each track. An entry comes out of this list when the
 * exercise it names is playable. */
export const TRACKS: TrackNote[] = [
  {name:"Mid",note:"One hard constraint each.",
   items:[
     {t:"Zero-downtime schema change",s:"Add a NOT NULL column to a 400 million row table while the site keeps serving."},
     {t:"Scheduled and recurring work",s:"Nightly billing that must not run twice, must catch up after a six-hour outage, and must not stampede at midnight."},
     {t:"Multi-tenant isolation",s:"One schema, 400 customers. One of them now needs their data held in the EU."},
     {t:"Finding out what broke",s:"Two percent of requests fail and nobody can say which dependency. Logs, traces, an SLO and an alert that means something."}
   ]},
  {name:"Senior",note:"A system already runs. Change it without breaking it.",
   items:[
     {t:"Overselling the last unit",s:"Checkout works and Black Friday oversold 240 items. Add reservation without holding a lock through a ten-minute checkout."},
     {t:"One region, and it went down",s:"You run in one region with a nightly backup in another. The business now wants at most fifteen minutes of data loss. Change what you run, and say who declares the failover."},
     {t:"The event five teams depend on",s:"A field in your order-placed event has to change shape. Five teams consume it and two of them you cannot deploy with."},
     {t:"The bill tripled",s:"Traffic doubled and the bill tripled. The logging pipeline is sixty percent of it. Cut the cost without losing what you need at three in the morning."}
   ]}
];
