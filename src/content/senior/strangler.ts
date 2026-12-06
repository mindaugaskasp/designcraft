import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

/* ------------------------------------------------------------- SENIOR */
export const strangler: Challenge = {
  id:"strangler",level:"senior",title:"Carving orders out",tags:["migration","service boundaries","no downtime"],
  blurb:"One app, one database, forty engineers. Move orders into their own service without a night of downtime.",
  system:"Order platform",
  premise:"One application, one database, four hundred tables, forty engineers. Orders are a third of the code and most of the incidents.",
  concepts:[
    {name:"Strangler fig",text:"You do not rewrite the app. You put something in front of it, move one route at a time, and delete what is left over when nothing calls it.",
     link:{label:"Azure patterns: Strangler Fig",href:MS+"strangler-fig"}},
    {name:"The front door comes first",text:"Routes can only move if callers do not know where they go. That is one address in front of both the old app and the new service.",
     link:{label:"Azure patterns: Gateway Routing",href:MS+"gateway-routing"}},
    {name:"Nobody reads another service's tables",text:"The moment the new service reads the monolith's tables, you have two services and one schema, which is the monolith with extra network calls.",
     link:{label:"Martin Fowler: Strangler Fig Application",href:"https://martinfowler.com/bliki/StranglerFigApplication.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"One front door",xp:50,judgeWeight:0.45,
    ask:"Make it possible to move a route later, without asking any caller to change.",
    scenario:"One application, one database, four hundred tables. Orders are about a third of the code and most of the incidents. Three partners, an iOS app and the website all call your URLs directly, and you cannot ask any of them to change.",
    numbers:[["Requests","900 / s"],["App instances","6"],["Order endpoints","38"],["Callers you control","2 of 5"],["Tables","410"],["Deploys","12 / day"]],
    constraint:"No caller changes a URL. Nothing reaches the app except through the new front door.",
    allowed:["client","gateway","service","db"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"One front door takes every request.",
        why:"A route can only be moved if the caller does not know where it goes.",
        link:{label:"Gateway Routing",href:MS+"gateway-routing"},
        test:function(g){return g.has("gateway")&&g.edge("client","gateway");}},
      {id:"mono",w:2,label:"The existing app sits behind it.",test:function(g){return g.edge("gateway","service");}},
      {id:"only",w:2,label:"Nothing reaches the app except through the front door.",
        why:"One caller still going direct is one route you can never move.",
        link:{label:"Gateway Routing",href:MS+"gateway-routing"},
        test:function(g){return g.onlyVia("client","service","gateway");},
        near:function(g){return g.edge("client","service")?"There is still a line from a caller straight to the app.":"";}},
      {id:"write",w:2,label:"The app still owns its database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"read",w:1,label:"...and reads it.",test:function(g){return g.edge("service","db","reads");}}
    ],
    review:[
      {q:"Nothing has moved yet. What did this step buy the migration?",options:[
        {t:"One place where a route can be pointed somewhere else without any caller knowing.",ok:true,
         why:"Every later step in this migration is a routing change. This is the thing that makes them routing changes."},
        {t:"A place to add caching and rate limits for the whole app.",
         why:"A real benefit of a front door, and not what this migration needs it for."},
        {t:"Load balancing across the six app instances.",
         why:"You already had that. A gateway in front of a balancer is about addresses, not spreading load."}
      ]},
      {q:"A partner calls the order endpoints directly, bypassing the front door. Why is that worth fixing before anything moves?",options:[
        {t:"When the route moves, that partner keeps hitting the old code, and you get two behaviours with no warning.",ok:true,
         why:"A migration with one caller outside the gate is a migration you cannot finish or roll back cleanly."},
        {t:"Direct calls skip authentication.",
         why:"Depends what the app does. Even with authentication in the app, the route problem stays."},
        {t:"Direct calls overload the app instances.",
         why:"They are the same requests either way. The problem is where they land, not how many there are."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"gateway",x:230,y:190},
        {id:"s3",type:"service",x:430,y:190},{id:"s4",type:"db",x:620,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s3",to:"s4",label:"writes"},{from:"s3",to:"s4",label:"reads"},
        {from:"s2",to:"s1",label:"returns"}]},
    debrief:"Four blocks and nothing has moved. What you have is an address that belongs to you rather than to your callers, which is the only reason the next two stages are possible at all."
  },
  {
    name:"Move the reads",xp:110,
    ask:"Order reads come from the new service. Writes stay where they are.",
    scenario:"The orders team has a service and an empty database. Order reads are 420 a second and order writes are 55. You are not allowed a night of downtime, a shared table, or a transaction that spans both databases.",
    numbers:[["Order reads","420 / s"],["Order writes","55 / s"],["Rows to copy","48M"],["Lag budget","2 s"],["Downtime allowed","none"],["Teams involved","2"]],
    constraint:"Writes stay in the old app. Neither service touches the other's database.",
    allowed:["client","gateway","service","db","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"The front door is still the only way in.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&g.onlyVia("client","service","gateway");}},
      {id:"two",w:2,label:"A second service with a database of its own.",
        why:"Its own database is what makes it a service. Sharing one makes it a second copy of the monolith.",
        link:{label:"Strangler Fig Application",href:"https://martinfowler.com/bliki/StranglerFigApplication.html"},
        test:function(g){return g.count("service")>=2&&g.count("db")>=2;}},
      {id:"route",w:2,label:"The front door sends order reads to the new service.",
        test:function(g){return g.edgeCount("gateway","service")>=2;},
        near:function(g){return g.count("service")>=2?"Both services are drawn and the front door only talks to one of them.":"";}},
      {id:"write",w:2,label:"The old app still takes the writes.",test:function(g){return g.edge("service","db","writes");}},
      {id:"events",w:2,label:"The old app publishes what changed.",
        why:"The new database has to learn about an order somehow, and reading the old tables is the one thing you ruled out.",
        link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"copy",w:2,label:"A worker writes those changes into the new database.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"serve",w:1,label:"The new service reads its own database.",test:function(g){return g.edge("service","db","reads");}}
    ],
    traps:[
      {id:"nodirect",label:"No caller reaches either service directly.",
        test:function(g){return !g.edge("client","service");}}
    ],
    review:[
      {q:"Why not let the new orders service read the monolith's order tables while the copy is built?",options:[
        {t:"Then the monolith cannot change those tables without breaking the new service, which is the coupling the whole migration is meant to remove.",ok:true,
         why:"Two services and one schema is the worst of both: a network call between them and a change that still has to be coordinated."},
        {t:"Cross-database reads would be too slow at 420 a second.",
         why:"They might be fine. Speed is not the objection; the shared schema is."},
        {t:"The orders team does not have credentials for that database.",
         why:"An access control detail, and easily granted. That would be solving the wrong problem."}
      ]},
      {q:"The copy runs two seconds behind. A customer places an order and immediately opens their order list. What do they see?",options:[
        {t:"Possibly nothing, until the event is applied. The write path and the read path are now two systems with a gap between them.",ok:true,
         why:"This is the real cost of moving reads first, and it is why the lag budget is in the brief. Usually it is handled by reading your own write from the write path."},
        {t:"Their order, because the gateway sends their read to the old app until the copy catches up.",
         why:"That would be a fix, and someone has to design it. It does not happen by itself."},
        {t:"An error, because the order does not exist in the new database yet.",
         why:"An empty list is not an error. It is a missing row, which is worse: it looks like the order was lost."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:190},{id:"s2",type:"gateway",x:165,y:190},
        {id:"s3",type:"service",x:330,y:60},{id:"s4",type:"db",x:530,y:40},
        {id:"s5",type:"service",x:330,y:190},{id:"s6",type:"db",x:650,y:190},
        {id:"s7",type:"queue",x:330,y:330},{id:"s8",type:"worker",x:500,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s5",label:"reads"},
        {from:"s3",to:"s4",label:"writes"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s6",label:"writes"},{from:"s5",to:"s6",label:"reads"}]},
    debrief:"Reads moved and nothing broke, because the new service owns its own copy and learns about orders the same way any other consumer would. The gap between the two databases is now a number you manage rather than a surprise."
  },
  {
    name:"Move the writes",xp:160,
    ask:"Move order writes to the new service, and keep the old app's seventy-three readers working.",
    scenario:"Order writes move to the new service. The old app still has seventy-three places that read order tables, twelve reports among them, and you are not deploying all of that in one go. Rolling back has to take minutes, not a night.",
    numbers:[["Order writes","55 / s"],["Old call sites","73"],["Reports","12"],["Cutover window","none"],["Rollback target","under 5 min"],["Dual-write period","0"]],
    constraint:"One owner for order data. The old app asks the new service instead of reading its tables.",
    allowed:["client","gateway","service","db","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"The front door is still the only way in.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&g.onlyVia("client","service","gateway");}},
      {id:"route",w:2,label:"The front door still splits traffic between the two services.",
        test:function(g){return g.edgeCount("gateway","service")>=2;}},
      {id:"own",w:2,label:"Each service writes its own database.",
        why:"Orders are written in one place now. The old app still writes everything that is not an order.",
        link:{label:"Strangler Fig",href:MS+"strangler-fig"},
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length>=2;}},
      {id:"api",w:2,label:"The old app asks the new service for orders.",
        why:"Seventy-three call sites have to read order data from somewhere, and it is no longer a table they can join against.",
        link:{label:"Anti-corruption Layer",href:MS+"anti-corruption-layer"},
        test:function(g){return g.edge("service","service");},
        near:function(g){return g.count("service")>=2?"Nothing connects the two services. Where do the seventy-three call sites get an order?":"";}},
      {id:"events",w:2,label:"Order changes are still published.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"copy",w:2,label:"A worker still applies them.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"dead",w:1,label:"A change that cannot be applied is kept, not dropped.",
        why:"The reports are built from that stream. A silently skipped event is a report that is quietly wrong.",
        link:{label:"Retry",href:MS+"retry"},
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}}
    ],
    traps:[
      {id:"nodirect",label:"No caller reaches either service directly.",
        test:function(g){return !g.edge("client","service");}}
    ],
    review:[
      {q:"Why not have both services write orders for a week, so a rollback is easy?",options:[
        {t:"Two writers and no transaction between them means the two copies drift, and you cannot tell which one is right.",ok:true,
         why:"Dual writes are the thing this whole migration was arranged to avoid. Rolling back is a routing change, not a data merge."},
        {t:"The old app's code would have to be changed anyway.",
         why:"It does have to change. That is not what makes dual writing dangerous."},
        {t:"Writing twice would double the load on both databases.",
         why:"At 55 writes a second that is nothing. The cost is correctness, not capacity."}
      ]},
      {q:"The twelve reports in the old app join order rows against customer rows. Orders are now in another service. What is the least bad answer?",options:[
        {t:"Keep feeding order data into the old database from the event stream, and let the reports keep joining a copy they do not own.",ok:true,
         why:"A read-only copy fed by events is honest: one owner, many copies, and the reports keep working while they are rewritten."},
        {t:"Rewrite the twelve reports to call the new service for each order.",
         why:"A report that pulls a million orders over HTTP is a new problem. Sometimes right for small reports, rarely for twelve of them."},
        {t:"Give the reports read-only access to the new service's database.",
         why:"That is the shared schema coming back through a side door. The new service could never change its tables again."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:190},{id:"s2",type:"gateway",x:165,y:190},
        {id:"s3",type:"service",x:330,y:60},{id:"s4",type:"db",x:530,y:40},
        {id:"s5",type:"service",x:330,y:190},{id:"s6",type:"db",x:650,y:190},
        {id:"s7",type:"queue",x:330,y:330},{id:"s8",type:"worker",x:500,y:330},
        {id:"s9",type:"dlq",x:650,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s5",label:""},
        {from:"s3",to:"s4",label:"writes"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s5",label:"reads"},
        {from:"s5",to:"s6",label:"writes"},{from:"s5",to:"s6",label:"reads"},
        {from:"s5",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s4",label:"writes"},{from:"s8",to:"s9",label:"on failure"}]},
    debrief:"Orders have one owner. The old app kept its reports by consuming the same event stream as everyone else, the front door still decides who serves what, and rolling back is a routing change instead of a data recovery."
  }],
  hints:[
  ["Nothing moves in this stage. Make it possible to move something later.",
   "Five callers, two you control. The address has to stop being theirs."],
  ["Its own database, or it is not a service.",
   "The new database has to learn about orders without reading the old tables."],
  ["Seventy-three call sites still need an order from somewhere.",
   "Two writers for the same data is the thing you have been avoiding since stage one."]
],
  prep:{
  mins:16,
  need:[
    "Strangler fig: moving one route at a time out of an existing application instead of rewriting it.",
    "Why two services sharing one database schema is not two services.",
    "What a gateway does that a load balancer does not: route by path, not just spread load.",
    "Backfill: copying the rows that already exist, while new changes keep arriving."
  ],
  read:[
    {t:"Strangler Fig",src:"Microsoft",href:MS+"strangler-fig",
     why:"The pattern this whole exercise follows, with the parts people skip."},
    {t:"Strangler Fig Application",src:"Martin Fowler",href:"https://martinfowler.com/bliki/StranglerFigApplication.html",
     why:"Where the name comes from and why incremental beats a rewrite."},
    {t:"Gateway Routing",src:"Microsoft",href:MS+"gateway-routing",
     why:"Stage 1 in one page."},
    {t:"Anti-corruption Layer",src:"Microsoft",href:MS+"anti-corruption-layer",
     why:"What to do when the new service must not inherit the old model."}
  ]
},
};
