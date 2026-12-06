import type {Challenge} from "../../model/types.ts";
import {AWS, MDN, MS} from "../links.ts";

export const rateLimiting: Challenge = {
  id:"rate-limiting",title:"Rate limiting",tags:["shared state","throttling","gateway"],
  blurb:"A counter in memory is right on one server and wrong on four.",
  system:"Public API",
  premise:"A small public API on one box. One integrator polls it in a tight loop, so you want a hundred requests a minute per key.",
  concepts:[
    {name:"Throttling",text:"Decide what happens at the limit: reject, queue, or degrade. A 429 with Retry-After tells the client what to do next.",link:{label:"Azure patterns: Throttling",href:MS+"throttling"}},
    {name:"Shared state",text:"Anything that must be consistent across instances cannot live in one process. Redis INCR with a 60-second expiry is one round trip and atomic.",link:{label:"Redis: INCR",href:"https://redis.io/docs/latest/commands/incr/"}},
    {name:"Fail open or closed",text:"When the counter store is down you either stop enforcing the limit or stop serving. For a public read API, serving without the limit is the better of the two.",link:{label:"AWS: Avoiding fallback in distributed systems",href:AWS+"avoiding-fallback-in-distributed-systems/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Hold every key to a hundred requests a minute.",
    scenario:"A small public API runs on one box. One integrator polls it in a tight loop. You want 100 requests per minute per key.",
    numbers:[["Instances","1"],["Traffic","30 req/s"],["Limit","100 req / min / key"],["API keys","~60"]],
    constraint:"One instance. Put the counter in the cheapest place that is correct.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service.",test:function(g){return g.has("service");}},
      {id:"one",w:2,label:"Exactly one instance.",why:"With one process, a counter in memory is consistent and free.",link:{label:"Throttling",href:MS+"throttling"},
        test:function(g){return g.count("service")===1;}},
      {id:"in",w:2,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"data",w:2,label:"Something serves the request.",test:function(g){return g.edge("service","db");}}
    ],
    review:[{q:"Where does the counter live?",options:[
      {t:"In the process. One instance means an in-memory counter is consistent and costs nothing.",ok:true,why:"Correct now, and the exact thing that breaks in the next stage."},
      {t:"In Redis, so you never have to change it.",why:"A defensible bet, but you are running Redis today for a problem you do not have."},
      {t:"In the database, one row per key.",why:"A write per request to enforce a limit on reads."}
    ]},
    {q:"A customer says they were limited unfairly. What do they need from you?",options:[
      {t:"The limit and the number they have left, returned on every response.",ok:true,why:"A limit the caller cannot see is one they can only find by hitting it."},
      {t:"A log line for every rejected request.",why:"Useful to you when they complain. It does not help them avoid the next one."},
      {t:"A higher limit for their account.",why:"Maybe, later. First make the limit visible, then find out whether it is wrong."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"}]},
    debrief:"A counter in memory is right on one server. Remember where it is, because it is the bug in the next stage."
  },
  {
    name:"Make it scale",xp:70,
    ask:"Hold a key to a hundred a minute across the whole fleet, not a hundred per instance.",
    scenario:"The API now runs on four instances behind a load balancer. One customer's retry loop sent 1,400 req/s for eleven minutes and starved everyone else, because each instance was counting to 100 on its own.",
    numbers:[["App instances","4"],["Normal traffic","1,200 req/s"],["The incident","1,400 req/s, one key"],["Limit to enforce","100 req / min / key"],["Latency budget","under 2 ms added"]],
    constraint:"A counter inside each instance gives the noisy key 400 req/min, not 100.",
    allowed:["client", "lb", "service", "cache", "db", "replica"],
    tolerated:["standby"],
    checks:[
      {id:"lb",w:2,label:"A load balancer fronts the instances.",test:function(g){return g.has("lb");}},
      {id:"multi",w:2,label:"More than one instance is drawn.",why:"With one box the coordination problem is invisible.",link:{label:"Redis: INCR",href:"https://redis.io/docs/latest/commands/incr/"},
        test:function(g){return g.count("service")>=2;}},
      {id:"shared",w:2,label:"A shared counter store exists.",test:function(g){return g.has("cache");}},
      {id:"everyone",w:2,label:"Every instance consults it, not just some of them.",
        why:"An instance that skips the check enforces nothing, and the real limit becomes the limit times the number of instances that skip it.",
        link:{label:"Redis: INCR",href:"https://redis.io/docs/latest/commands/incr/"},
        test:function(g){return g.everyOf("service",function(id){return g.anyLink(id,"cache");});},
        near:function(g){
          const all=g.blocks.filter(function(b){return b.type==="service";});
          const on=all.filter(function(b){return g.anyLink(b.id,"cache");});
          return all.length&&on.length<all.length?on.length+" of "+all.length+" instances reach the counter. The rest enforce nothing.":"";}},
      {id:"viaLb",w:2,label:"Traffic reaches instances only through the balancer.",
        test:function(g){return g.onlyVia("client","service","lb");}},
      {id:"reject",w:2,label:"A 429 goes back to the client.",why:"A limiter that drops requests silently teaches the client nothing, so it retries.",link:{label:"429 Too Many Requests",href:MDN+"HTTP/Reference/Status/429"},
        test:function(g){return g.edge("service","client","429 + Retry-After");}},
      {id:"serve",w:1,label:"Something serves the allowed requests.",test:function(g){return g.has("db")||g.has("replica");}}
    ],
    traps:[{id:"noqueue",label:"No queue. Holding requests turns a limit into latency.",test:function(g){return !g.has("queue");}}],
    review:[
      {q:"Each instance keeps its own counter. What limit does a customer actually hit?",options:[
        {t:"100 a minute, as configured.",why:"Only if every request landed on the same instance."},
        {t:"Up to 400 a minute, and it resets on every deploy.",ok:true,why:"A number kept in one process is multiplied by the number of processes, and it is lost on restart."},
        {t:"25 a minute, because the limit splits across instances.",why:"Only if you divided it deliberately, which wastes capacity on uneven traffic."}
      ]},
      {q:"Redis goes down. What should the limiter do for this API?",options:[
        {t:"Reject everything. Fail closed so the limit always holds.",why:"Defensible for payments. Here it turns a limiter outage into a full outage."},
        {t:"Let requests through, alert, and accept that limits are unenforced until it returns.",ok:true,why:"Right for a public read API. The point is choosing deliberately and writing it down."},
        {t:"Hold requests until Redis returns.",why:"That converts the outage into unbounded latency and memory growth."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"lb",x:200,y:190},
        {id:"s3",type:"service",x:380,y:40},{id:"s4",type:"service",x:380,y:170},
        {id:"s5",type:"service",x:380,y:300},{id:"s6",type:"cache",x:600,y:90},{id:"s7",type:"replica",x:600,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s2",to:"s5",label:""},{from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"reads"},
        {from:"s5",to:"s6",label:"reads"},{from:"s4",to:"s7",label:"reads"},
        {from:"s4",to:"s1",label:"429 + Retry-After"}]},
    debrief:"The limit logic did not change. Where the number is kept did. Four processes do not share memory."
  },
  {
    name:"Keep it running",xp:100,
    ask:"One limit for the whole API, owned by one team, however many services sit behind it.",
    scenario:"The API was split across three teams. Each service now implements the limit itself: one counts per minute, one per hour, one shipped without limiting at all. Customers hit different ceilings depending on which path they call, and the team that owns the limit does not own the code.",
    numbers:[["Services behind the balancer","3"],["Limiters implemented","2, differently"],["Limit as documented","100 req / min / key"],["Observed ceiling","60 to unlimited"],["Added latency budget","under 2 ms"]],
    constraint:"One place decides. The services stop deciding.",
    allowed:["client","lb","gateway","service","cache","db","replica"],
    tolerated:["standby"],
    checks:[
      {id:"gw",w:2,label:"One component in front of the services makes the decision.",
        why:"A rule written in three codebases is three rules. Put it somewhere there is only one of it.",
        link:{label:"Gateway Routing",href:MS+"gateway-routing"},
        test:function(g){return g.has("gateway");}},
      {id:"count",w:2,label:"That component reads the shared counter.",
        test:function(g){return g.edge("gateway","cache");},
        near:function(g){return g.has("gateway")?"The front door is drawn and it cannot see the counter.":"";}},
      {id:"via",w:2,label:"Nothing reaches a service except through it.",
        why:"A path around the limiter means there is no limiter.",
        link:{label:"Gateway Routing",href:MS+"gateway-routing"},
        test:function(g){return g.onlyVia("client","service","gateway");}},
      {id:"reject",w:2,label:"The rejection goes back to the caller.",
        test:function(g){return g.edge("gateway","client","429 + Retry-After")||g.edge("service","client","429 + Retry-After");}},
      {id:"keep",w:1,label:"The three services are still there.",test:function(g){return g.count("service")>=3;}},
      {id:"lb",w:1,label:"The balancer is still in front.",test:function(g){return g.has("lb");}}
    ],
    traps:[
      {id:"nodouble",label:"The services no longer check the limit themselves.",
        test:function(g){return !g.edge("service","cache");}},
      {id:"noqueue",label:"No queue. Holding a request is not refusing it.",test:function(g){return !g.has("queue");}}
    ],
    review:[
      {q:"Why is one limiter in front better than three correct ones in the services?",options:[
        {t:"Because three correct ones drift. One place to change is the point.",ok:true,
         why:"The bug was never the algorithm. It was that the rule lived in three repositories with three release cycles."},
        {t:"Because one shared counter is quicker to check than three separate ones.",
         why:"It is slower: you added a hop over the network. You buy consistency and pay for it in latency."},
        {t:"Because three services each holding a Redis connection is wasteful.",
         why:"It is not, and plenty of systems do it. The argument is about where the rule lives, not who opens a connection."}
      ]},
      {q:"What did you just make worse?",options:[
        {t:"Everything now depends on one component you have to keep up and fast.",ok:true,
         why:"You traded three inconsistent failures for one shared one. That is usually right, and it is still a trade."},
        {t:"Nothing. One place to change a rule is better in every way.",
         why:"Better for the rule, worse for failure: every API now goes through one component you have to keep up."},
        {t:"The services got slower.",
         why:"They get the same requests, minus the rejected ones. They got less work, not more."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:190},{id:"s2",type:"lb",x:170,y:190},
        {id:"s8",type:"gateway",x:320,y:190},
        {id:"s3",type:"service",x:480,y:30},{id:"s4",type:"service",x:480,y:160},
        {id:"s5",type:"service",x:480,y:290},{id:"s6",type:"cache",x:645,y:30},
        {id:"s7",type:"replica",x:645,y:290}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s8",label:""},
        {from:"s8",to:"s3",label:"reads"},{from:"s8",to:"s4",label:"reads"},{from:"s8",to:"s5",label:"reads"},
        {from:"s8",to:"s6",label:"reads"},{from:"s8",to:"s1",label:"429 + Retry-After"},
        {from:"s4",to:"s7",label:"reads"}]},
    debrief:"A change in the org showed up as a technical bug. A rule that has to hold across teams belongs somewhere only one team deploys."
  }],
  hints:[
    ["One instance, one database. The counter is in the process, which you cannot draw.","Exactly one service block."],
    ["Four counters in four processes means the limit is four times what you set.","Draw the rejection as well as the check. The client needs the 429."],
    ["Three codebases cannot hold one rule. Put something in front of all three.",
                 "Once the front door checks the limit, the services must stop checking it."]
  ],
  prep:{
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
};
