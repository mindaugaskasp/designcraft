import type {Challenge} from "../../model/types.ts";
import {AWS, MS} from "../links.ts";

/* ---------------------------------------------------------------- MID */
export const webhooks: Challenge = {
  id:"webhooks",level:"mid",title:"Webhooks",tags:["idempotency","retries","queues"],
  blurb:"The payment provider sends the same charge event three times. The customer gets credited once.",
  system:"Payment events",
  premise:"You sell through one payment provider. When a card is charged they POST an event to a URL you give them, two thousand a day.",
  concepts:[
    {name:"At least once",text:"A provider that retries will send you the same event again. Receiving it twice is normal traffic, not a bug to report.",
     link:{label:"Azure patterns: Retry",href:MS+"retry"}},
    {name:"Idempotent handling",text:"Doing the work twice leaves the same result as doing it once. You get there by storing the event id and looking it up before you act on it.",
     link:{label:"AWS: Making retries safe with idempotent APIs",href:AWS+"making-retries-safe-with-idempotent-APIs/"}},
    {name:"Answer first, work second",text:"The provider waits a few seconds and then gives up. Write the event down, answer, then do the slow part where nobody is waiting.",
     link:{label:"Azure patterns: Queue-based load levelling",href:MS+"queue-based-load-leveling"}}
  ],
  seed:{blocks:[{id:"b1",type:"external",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Take the delivery",xp:45,judgeWeight:0.45,
    ask:"Credit the customer's account when a charge event arrives.",
    scenario:"You sell through one payment provider. When a card is charged they POST an event to a URL you give them. Your job is to credit the customer's account. Two thousand events a day, almost all of them the first and only delivery of that charge.",
    numbers:[["Events","2,000 / day"],["Peak","3 / s"],["Crediting an account","40 ms"],["Provider timeout","10 s"],["Repeat deliveries","~1 in 200"],["Provider retries","up to 5"]],
    constraint:"Answer the provider inside its ten second timeout.",
    allowed:["external","service","db"],
    tolerated:["standby","lb"],
    checks:[
      {id:"recv",w:2,label:"A service receives the event.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"The provider posts to that service.",test:function(g){return g.enters("external","service");}},
      {id:"store",w:2,label:"The event is written to the database.",
        test:function(g){return g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")?"Label that link writes. The charge has to survive a restart.":"";}},
      {id:"ack",w:1,label:"Your service answers the provider.",
        why:"No answer inside ten seconds reads as a failure on their side, and they send it again.",
        link:{label:"Stripe: webhooks",href:"https://docs.stripe.com/webhooks"},
        test:function(g){return g.edge("service","external");}}
    ],
    review:[
      {q:"Three events a second, forty milliseconds of work. Why is one service and one database the whole answer here?",options:[
        {t:"The work arrives as fast as you can do it, and there is nothing to protect anyone from.",ok:true,
         why:"Three events a second against forty milliseconds of work is twelve percent of one process. A queue here buys you a second thing to run and nothing else."},
        {t:"Payment events are small, so they do not need a queue.",
         why:"Size is not what makes a queue worth having. A slow step or a burst is."},
        {t:"The provider already retries, so you can afford to drop events.",
         why:"Their retries are a safety net for the network, not a reason to lose a charge you accepted."}
      ]},
      {q:"The same charge event arrives twice. What stops the account being credited twice?",options:[
        {t:"Every event carries an id from the provider. You store it, and a repeat of an id you already hold does no work.",ok:true,
         why:"That one stored id is what makes a repeat delivery boring. It is cheap to add on day one and awkward to add later."},
        {t:"The provider only repeats an event when the first delivery failed.",
         why:"They repeat when they did not get a clean answer, which includes answers you sent that never arrived."},
        {t:"Crediting twice in the same second is caught by the database.",
         why:"Only if you asked it to. Two identical inserts in two separate requests both succeed unless something is unique."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"external",x:40,y:180},{id:"s2",type:"service",x:250,y:180},
        {id:"s3",type:"db",x:490,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"Three blocks. The only thing here that will matter later is that you wrote down the provider's event id, because that is what makes the second delivery of the same charge harmless."
  },
  {
    name:"Stop the double credit",xp:95,
    ask:"Credit a charge once, however many times the provider sends it, and answer them quickly.",
    scenario:"Crediting an account now calls your billing code and takes 900 ms. The provider times out at ten seconds and resends what it thinks failed, so four percent of deliveries are repeats. Twice last month a customer was credited three times for one charge.",
    numbers:[["Events","40,000 / day"],["Peak","120 / s"],["Crediting an account","900 ms"],["Repeat deliveries","4%"],["Provider timeout","10 s"],["Credit step failures","0.5%"]],
    constraint:"Answer in under a second. A repeat of an event id you already hold changes nothing.",
    allowed:["external","service","db","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"recv",w:2,label:"A service receives the event.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"The provider posts to that service.",test:function(g){return g.enters("external","service");}},
      {id:"store",w:2,label:"The event is written down as it arrives.",test:function(g){return g.edge("service","db","writes");}},
      {id:"seen",w:2,label:"The service checks the event id against what it already holds.",
        why:"A repeat has to be recognised before any work starts, not after.",
        link:{label:"Idempotent APIs",href:AWS+"making-retries-safe-with-idempotent-APIs/"},
        test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","db")?"Nothing on the canvas looks the event id up. Add the read.":"";}},
      {id:"ack",w:1,label:"Your service answers the provider.",test:function(g){return g.edge("service","external");}},
      {id:"split",w:2,label:"Receiving and crediting are separate steps.",
        why:"900 ms of billing work inside a request you have to answer in one second is how you end up timing out and being resent.",
        link:{label:"Queue-based load levelling",href:MS+"queue-based-load-leveling"},
        test:function(g){return g.edge("service","queue","enqueue");},
        near:function(g){return g.has("queue")?"The queue is drawn and nothing is put on it.":"";}},
      {id:"work",w:2,label:"A worker does the crediting.",test:function(g){return g.link("queue","worker");}},
      {id:"result",w:2,label:"The worker writes the result.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"dead",w:1,label:"An event that keeps failing leaves the queue.",
        why:"Half a percent of 40,000 is 200 a day. One of them at the head of the queue holds up the rest.",
        link:{label:"Retry",href:MS+"retry"},
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}}
    ],
    traps:[
      {id:"noqdirect",label:"The provider posts to your service, not into your queue.",
        test:function(g){return !g.edge("external","queue");}}
    ],
    review:[
      {q:"Why write the event down before putting it on the queue, rather than after?",options:[
        {t:"The stored event is what you compare the next delivery against, and it is the copy that survives if the queue loses the job.",ok:true,
         why:"The database is the record of what you accepted. The queue is only the list of work left to do."},
        {t:"Queues cannot hold the whole event body, so it has to be stored first.",
         why:"Most can hold it comfortably. The reason to store it is the record, not the size."},
        {t:"Writing it first makes the worker faster, because the body is already there.",
         why:"A small saving, and not the point. The point is having a record that outlives the job."}
      ]},
      {q:"The credit step fails on event 8841 eleven times in a row. What should happen?",options:[
        {t:"After a few tries it moves to a dead-letter queue, where someone can look at it, and the rest of the queue keeps moving.",ok:true,
         why:"A job that will not succeed has to get out of the way of the ones that will. Retrying it forever is an outage with extra steps."},
        {t:"The worker keeps retrying it, because the charge really happened and must be credited.",
         why:"It must be credited, and it is already written down. Blocking 200 other events while you retry does not help it along."},
        {t:"The service stops answering the provider so they resend it later.",
         why:"That turns one broken event into every event being resent, and the provider gets slower and angrier."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"external",x:20,y:180},{id:"s2",type:"service",x:190,y:180},
        {id:"s3",type:"db",x:400,y:40},{id:"s4",type:"queue",x:360,y:330},
        {id:"s5",type:"worker",x:540,y:330},{id:"s6",type:"dlq",x:560,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},{from:"s4",to:"s5",label:"consumes"},
        {from:"s5",to:"s3",label:"writes"},{from:"s5",to:"s6",label:"on failure"}]},
    debrief:"The receiving side got boring: look the id up, write it down, answer. Everything that can be slow or fail moved behind the queue, where a retry costs nothing and a hopeless event can step aside."
  },
  {
    name:"Keep it running",xp:140,
    ask:"Take six hours of replayed events in four minutes without crediting anyone twice.",
    scenario:"Their outage ended at 06:12 and they replayed six hours of events in four minutes. Some you had already processed. Some arrived out of order, so a refund landed before the charge it refunds. One worker at 900 ms an event would need thirty hours to drain it.",
    numbers:[["Replayed events","120,000"],["Delivered over","4 minutes"],["Crediting an account","900 ms"],["One worker drains in","30 hours"],["Acceptable delay","1 hour"],["Out of order","~1,100 events"]],
    constraint:"The provider will not slow down and will not re-order. The queue is your only buffer.",
    allowed:["external","service","db","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"recv",w:2,label:"The receiving service and the queue are still there.",test:function(g){return g.has("service")&&g.has("queue");}},
      {id:"seen",w:2,label:"The service still checks the event id before anything else.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")&&!g.edge("service","db","reads")?
          "One link to the database is not enough here. It needs a reads and a writes.":"";}},
      {id:"ack",w:1,label:"The provider still gets an answer.",test:function(g){return g.edge("service","external");}},
      {id:"split",w:2,label:"Events still go on the queue instead of being credited in the request.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"many",w:2,label:"More than one worker consumes the queue.",
        why:"Thirty hours of work and a one hour target. This limit is yours, not theirs, so you can buy your way out of it.",
        link:{label:"Competing Consumers",href:MS+"competing-consumers"},
        test:function(g){return g.count("worker")>=2&&g.link("queue","worker");},
        near:function(g){return g.count("worker")===1?"One worker drains this in thirty hours. Draw the others.":"";}},
      {id:"order",w:2,label:"A worker reads the account's current state before it applies an event.",
        why:"A refund that arrives before its charge can only be spotted by looking at what you already have.",
        link:{label:"Idempotent APIs",href:AWS+"making-retries-safe-with-idempotent-APIs/"},
        test:function(g){return g.edge("worker","db","reads");}},
      {id:"result",w:2,label:"Workers write the result.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"back",w:2,label:"An event that cannot be applied yet gets another try later.",
        why:"The refund is not broken. It is early. Dropping it loses money and holding it at the head of the queue stops everything else.",
        link:{label:"Retry",href:MS+"retry"},
        test:function(g){return g.edge("dlq","queue")||g.edge("dlq","worker")||g.edge("dlq","service");},
        near:function(g){return g.has("dlq")?"Nothing leaves the dead-letter queue. Who applies those 1,100 events?":"";}},
      {id:"dead",w:1,label:"Failing events still leave the main queue.",test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}}
    ],
    traps:[
      {id:"noqdirect",label:"The provider still posts to your service, not into your queue.",
        test:function(g){return !g.edge("external","queue");}}
    ],
    review:[
      {q:"Thirty hours of work, a one hour target, 900 ms an event. How many workers?",options:[
        {t:"Around thirty, and you can turn them off again when the backlog is gone.",ok:true,
         why:"Thirty hours into one hour is thirty times the throughput. The limit is your own capacity, so adding consumers actually moves it."},
        {t:"Two or three. Beyond that they fight over the same rows.",
         why:"They might, and that is a reason to design the write, not a reason to accept twenty-nine hours of delay."},
        {t:"One is enough once the queue is empty, so leave it and let it catch up.",
         why:"Thirty hours of catch-up means the afternoon's events are a day late too."}
      ]},
      {q:"Thirty workers now run at once and the same event id is delivered twice in the same second. What keeps the account correct?",options:[
        {t:"The event id is unique in the database, so the second insert loses and that worker stops.",ok:true,
         why:"Checking first and then writing is two steps, and thirty workers will land between them. The uniqueness has to be enforced where the write happens."},
        {t:"Each worker checks whether the event id was already handled before it starts.",
         why:"Both workers check, both see nothing, both proceed. The check alone is not enough once there are thirty of them."},
        {t:"The queue delivers each event to one worker only.",
         why:"True of one message. This is the same event delivered twice by the provider, so it is two messages."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"external",x:16,y:50},{id:"s2",type:"service",x:190,y:50},
        {id:"s3",type:"db",x:600,y:40},{id:"s4",type:"queue",x:190,y:190},
        {id:"s5",type:"worker",x:380,y:190},{id:"s6",type:"worker",x:380,y:310},
        {id:"s7",type:"dlq",x:600,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"consumes"},{from:"s4",to:"s6",label:"consumes"},
        {from:"s5",to:"s3",label:"reads"},{from:"s5",to:"s3",label:"writes"},
        {from:"s6",to:"s3",label:"reads"},{from:"s6",to:"s3",label:"writes"},
        {from:"s5",to:"s7",label:"on failure"},{from:"s7",to:"s4",label:"enqueue"}]},
    debrief:"Someone else's outage became your four minute flood. The queue absorbed it, more workers drained it, and the two unique things in the design did the rest: an event id that can only be written once, and a way back into the queue for events that arrived too early."
  }],
  hints:[
  ["Three blocks. The provider, your service, the database.",
   "Two thousand a day is three an hour per minute of work. Read the numbers before you add a queue."],
  ["Look the event id up before you do anything with it.",
   "Nine hundred milliseconds of work inside a request you must answer in one second. Move the work, not the receiving."],
  ["One worker, thirty hours, one hour allowed. That ratio is the answer to how many.",
   "A refund that arrives before its charge is not a failure. It needs a way back into the queue."]
],
  prep:{
  mins:14,
  need:[
    "At least once delivery: the sender retries until it gets a clean answer, so the same event can arrive more than once.",
    "Idempotency: doing the same operation twice leaves the same result as doing it once.",
    "A unique constraint in the database is what makes a duplicate check hold when several workers run at the same time.",
    "Dead-letter queue: where a job goes after it has failed enough times, so the rest of the queue keeps moving."
  ],
  read:[
    {t:"Making retries safe with idempotent APIs",src:"AWS",href:AWS+"making-retries-safe-with-idempotent-APIs/",
     why:"Why the event id has to be stored, and where the check actually has to live."},
    {t:"Queue-based load levelling",src:"Microsoft",href:MS+"queue-based-load-leveling",
     why:"The shape of stage 2: answer fast, do the work behind a queue."},
    {t:"Webhooks",src:"Stripe",href:"https://docs.stripe.com/webhooks",
     why:"A real provider's rules: timeouts, retries, ordering and what they expect back."},
    {t:"Retry",src:"Microsoft",href:MS+"retry",why:"What the other side is doing to you, and when it gives up."}
  ]
},
};
