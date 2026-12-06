import type {Challenge} from "../../model/types.ts";
import {MS, PG, SRE} from "../links.ts";

export const hotCounters: Challenge = {
  id:"hot-counters",title:"Counting page views",tags:["write amplification","batching","good enough"],
  blurb:"One database write per view is fine at 200 a day. At 9,000 a second it takes the database down.",
  system:"Article view counts",
  premise:"A small publication wanted a view count under each article. Two hundred views a day across the whole site.",
  concepts:[
    {name:"Write amplification",text:"One user action becomes one database write, and they all hit the same few rows. At nine thousand a second that is the whole database.",link:{label:"PostgreSQL: Concurrency control",href:PG+"mvcc.html"}},
    {name:"Buffer, then flush",text:"Increment in memory and flush an aggregate on a timer. Nine thousand writes a second becomes one write every few seconds per article.",link:{label:"Azure patterns: Materialized View",href:MS+"materialized-view"}},
    {name:"Exact or good enough",text:"Ask what the number is for. A view count 0.5% low costs nothing. A balance 0.5% low is fraud.",link:{label:"Google SRE: Service level objectives",href:SRE+"service-level-objectives/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Count the views and show the number.",
    scenario:"A small publication wants a view count under each article. Two hundred views a day across the whole site.",
    numbers:[["Page views","200 / day"],["Articles","120"],["Writes","200 / day"],["Accuracy","exact is easy here"]],
    constraint:"One column, one UPDATE. Nothing more.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service.",test:function(g){return g.has("service");}},
      {id:"write",w:2,label:"It writes the increment to the database.",test:function(g){return g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")?"Label that link writes. The increment is a write.":"";}},
      {id:"in",w:2,label:"The view reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"one",w:2,label:"One datastore.",test:function(g){return g.count("db")===1;}}
    ],
    review:[{q:"Why is an UPDATE per view fine here?",options:[
      {t:"Because updating one indexed row is about a millisecond of work.",why:"True per write. What makes it fine is the count: two hundred a day never queue behind each other."},
      {t:"Two hundred writes a day, no contention, and the number is exact for free.",ok:true,why:"Being exact costs nothing at this volume. Later you will have to pay for it."},
      {t:"Because view counts do not need to be accurate.",why:"They do not, but that does not matter yet."}
    ]},
    {q:"Would you index the view count column?",options:[
      {t:"No. Nothing queries by view count, and the index makes every update slower.",ok:true,why:"An index is a read optimisation you pay for on every write. This column is almost all writes."},
      {t:"Yes, so the most-read list sorts quickly.",why:"That is the one query that would use it. At 120 articles, sorting without an index is instant."},
      {t:"Yes. On a table of 120 rows an extra index costs almost nothing.",why:"Almost nothing, paid on every write, in return for nothing: no query sorts or filters by view count."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"}]},
    debrief:"One write per view, exact, and free. What changes next is not the code. It is how many times a second it runs."
  },
  {
    name:"Make it scale",xp:70,
    ask:"Take the counter writes off the primary. Within one per cent of the true number is fine.",
    scenario:"The site took off. Every view still runs the same UPDATE, now 9,000 times a second and contending on a handful of rows. The primary spends more time on counters than on anything else.",
    numbers:[["Page views","780M / month"],["Peak writes","9,000 / s"],["Articles","240,000"],["Hot at any moment","~50"],["Flush to the database","every 10 seconds"],["Count freshness","2 minutes is fine"],["Accuracy needed","within 1%"]],
    constraint:"The count may lag two minutes and be up to 1% off.",
    allowed:["client", "service", "cache", "worker", "db"],
    tolerated:["standby","lb"],
    checks:[
      {id:"buf",w:2,label:"A memory store takes the increment.",test:function(g){return g.has("cache");}},
      {id:"inc",w:2,label:"The service increments there, not in the database.",why:"An increment in memory costs microseconds and takes no row lock.",link:{label:"Concurrency control",href:PG+"mvcc.html"},
        test:function(g){return g.edge("service","cache","writes");},
        near:function(g){return g.edge("service","cache")?"Set that link's label to writes. The increment is a write.":"";}},
      {id:"worker",w:2,label:"Something drains the buffer on a timer.",test:function(g){return g.has("worker");}},
      {id:"drain",w:2,label:"The drain reads the buffer.",test:function(g){return g.edge("worker","cache");}},
      {id:"flush",w:2,label:"The drain writes the aggregate to the database.",why:"One flush per article every few seconds instead of one write per view.",link:{label:"Materialized View",href:MS+"materialized-view"},
        test:function(g){return g.edge("worker","db","writes");}},
      {id:"read",w:1,label:"The article itself still comes from the database.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noperview",label:"The service no longer writes to the database on every view.",test:function(g){return !g.edge("service","db","writes");}},
      {id:"noreplica",label:"No read replica. The problem here is writes.",test:function(g){return !g.has("replica");}}
    ],
    review:[
      {q:"Why is an in-memory increment acceptable now when the UPDATE is not?",options:[
        {t:"An increment in memory is far cheaper than a row update.",why:"True, and it was true last stage too. What changed is that the scenario now allows 1% error and a two-minute lag."},
        {t:"The scenario allows 1% error and a two-minute lag, so the count can sit in memory and flush in batches.",ok:true,why:"The tolerance in the requirements is what pays for the design."},
        {t:"One counter per article is a tiny amount of memory.",why:"It is. Capacity was never the question. What you are allowed to lose is."}
      ]},
      {q:"The memory store restarts and loses the un-flushed counts. Is that acceptable?",options:[
        {t:"Unacceptable. A restart during a traffic peak loses real numbers.",why:"It does lose real numbers. The question is whether the loss is inside the budget you were given, and 10 seconds at 9,000 a second is about 90,000 views against 26 million a day. That is 0.3%."},
        {t:"Up to ten seconds of counts, about 0.3% of a day. Inside the 1% the scenario allows.",ok:true,why:"Know which losses you can afford, and check the arithmetic before you call one affordable."},
        {t:"Nothing is lost. Redis can write its data to disk.",why:"Only if you turn that on, and then every one of 9,000 writes a second pays for durability the scenario says you do not need."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:180},{id:"s2",type:"service",x:230,y:180},
        {id:"s3",type:"cache",x:430,y:50},{id:"s4",type:"worker",x:630,y:50},{id:"s5",type:"db",x:630,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},
        {from:"s4",to:"s3",label:"reads"},{from:"s4",to:"s5",label:"writes"},{from:"s2",to:"s5",label:"reads"}]},
    debrief:"Two questions decide every counter: how fresh must it be, and how exact. Two minutes old and 1% off buys you a counter in memory and a batched write, which is about a thousand times fewer writes."
  },
  {
    name:"Keep it running",xp:105,
    ask:"Make yesterday's count exact and auditable. Advertising bills on it now.",
    scenario:"Advertising now bills on these view counts. Finance needs yesterday's number to be exact and auditable. The live page can stay approximate, but a count that lives only in a memory store and flushes every ten seconds is not something you can invoice against.",
    numbers:[["Page views","780M / month"],["Peak writes","9,000 / s"],["Live page accuracy","within 1% is still fine"],["Billing accuracy","exact"],["Lost on a restart today","up to 10 seconds"],["Monthly invoice value","£400k"]],
    constraint:"The live page keeps its fast approximate counter. Billing needs a different path.",
    allowed:["client","service","cache","worker","db","queue","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"cache",w:2,label:"The page still increments the memory store.",
        why:"Nothing was wrong with the fast path. Do not rebuild it to satisfy finance.",
        link:{label:"Redis documentation",href:"https://redis.io/docs/latest/"},
        test:function(g){return g.edge("service","cache");}},
      {id:"durable",w:2,label:"Views are also recorded somewhere durable before they are counted.",
        why:"You cannot check a number whose inputs were never written down.",
        link:{label:"Event Sourcing",href:MS+"event-sourcing"},
        test:function(g){return g.has("queue")&&g.edge("service","queue");},
        near:function(g){return g.has("queue")?"The log is on the canvas and the page does not write to it.":"";}},
      {id:"agg",w:2,label:"Something aggregates that record into the database.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db");},
        near:function(g){return g.has("queue")&&g.has("worker")?"Nothing turns the durable record into the billing total.":"";}},
      {id:"flush",w:1,label:"The approximate total still reaches the database for the page.",
        test:function(g){return g.edge("worker","cache")||g.edge("worker","db");}},
      {id:"read",w:1,label:"The page can still show a number.",
        test:function(g){return g.edge("service","db")||g.edge("service","cache");}}
    ],
    traps:[
      {id:"nodirect",label:"The page still does not write one row per view.",
        test:function(g){return !g.edge("service","db","writes");}},
      {id:"nocdn",label:"No CDN. A counter is not a static file.",test:function(g){return !g.has("cdn");}}
    ],
    review:[
      {q:"Why not simply make the live counter exact and bill from it?",options:[
        {t:"Exactness on the live path is what cost 9,000 writes a second in the first place.",ok:true,
         why:"Two readers want different things. Serve the cheap one cheaply and the expensive one separately."},
        {t:"Turn on persistence and the live counter is safe enough to bill from.",
         why:"You can, and then all 9,000 writes a second pay for durability that only the monthly invoice needs."},
        {t:"Finance would not trust a memory store.",
         why:"They would trust whatever you can reconcile. The argument is about cost, not reputation."}
      ]},
      {q:"The billing total and the page total will not agree. Is that a bug?",options:[
        {t:"No, as long as you know which one is authoritative and can explain the gap.",ok:true,
         why:"Two numbers with two purposes is normal. Two numbers where nobody knows which to believe is the bug."},
        {t:"Yes. Anyone who compares the invoice with the page will file a bug.",
         why:"They might, and the fix is writing down which number is authoritative, not making both exact."},
        {t:"No, because the difference is under 1%.",
         why:"The tolerance covers the page. It does not make an invoice right."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:180},{id:"s2",type:"service",x:200,y:180},
        {id:"s3",type:"cache",x:390,y:40},{id:"s4",type:"worker",x:600,y:180},
        {id:"s5",type:"db",x:390,y:330},{id:"s6",type:"queue",x:200,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s6",label:"enqueue"},{from:"s6",to:"s4",label:"consumes"},
        {from:"s4",to:"s3",label:"reads"},{from:"s4",to:"s5",label:"writes"},
        {from:"s2",to:"s5",label:"reads"}]},
    debrief:"The system did not change. What the number is used for changed, and that changes the design. A rough number and an exact one are two different things built from the same event."
  }],
  hints:[
    ["One UPDATE per view, straight to the database.","Label that link writes."],
    ["Ask what it costs you to lose the last few seconds of counts. Usually nothing.",
                   "Increment somewhere cheap, flush the total on a timer.","The per-view database write has to disappear completely."],
    ["The live page is fine. Finance needs a different path from the same event.",
                "Write the raw views somewhere durable, and let a worker total them up."]
  ],
  prep:{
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
};
