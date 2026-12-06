import type {Challenge} from "../../model/types.ts";
import {MDN, MS, MSB} from "../links.ts";

export const gateway: Challenge = {
  id:"gateway",title:"Too many calls per screen",tags:["composition","gateway","mobile"],
  blurb:"One service and three calls is fine. Four services and fourteen calls takes four seconds.",
  system:"Mobile home screen",
  premise:"The mobile team wanted a home screen showing a profile and recent orders. One service behind it, three round trips, under a second.",
  concepts:[
    {name:"Gateway aggregation",text:"One request to a gateway that fans out in parallel inside the datacentre, where a hop costs 2 ms, and returns one response.",link:{label:"Azure patterns: Gateway Aggregation",href:MS+"gateway-aggregation"}},
    {name:"Backend for frontend",text:"A gateway shaped for one client returns the fields that screen needs, not everything each service knows.",link:{label:"Azure patterns: Backends for Frontends",href:MS+"backends-for-frontends"}},
    {name:"Where the time goes",text:"Fourteen sequential 300 ms round trips is four seconds of network, not four seconds of work.",link:{label:"MDN: Understanding latency",href:MDN+"Performance/Guides/Understanding_latency"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Fill the home screen from one service.",
    scenario:"The mobile home screen loads a profile and a list of orders. Both come from the same service. Three round trips, about 900 ms on a mobile network.",
    numbers:[["Calls per screen","3"],["Mobile round trip","~300 ms"],["Time to full screen","900 ms"],["Backing services","1"],["Target","under 1.5 s"]],
    constraint:"You are inside the budget. Do not add anything.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"One service serves the screen.",test:function(g){return g.has("service");}},
      {id:"db",w:2,label:"A database behind it.",test:function(g){return g.edge("service","db");}},
      {id:"in",w:2,label:"The app calls the service.",test:function(g){return g.edge("client","service");}},
      {id:"one",w:2,label:"Exactly one service. Nothing to aggregate yet.",test:function(g){return g.count("service")===1;}}
    ],
    review:[{q:"Three mobile round trips. Add a gateway?",options:[
      {t:"Yes. It gives you one place to put auth and rate limiting later.",why:"A real reason to want one. Not worth a new deployable while three calls fit the budget."},
      {t:"No. 900 ms is inside budget, and a gateway is a component to own for no measured gain.",ok:true,why:"Add it when the number says to."},
      {t:"No. You would have to version it alongside every service it calls.",why:"True, and that is a cost rather than the reason. The reason is that 900 ms is inside budget."}
    ]},
    {q:"The three calls run one after another. Why?",options:[
      {t:"No reason in the scenario. Fire them together and 900 ms becomes about 300.",ok:true,why:"The cheapest fix is usually not a new component. Check for one before you add anything."},
      {t:"Because each call needs the answer from the one before it.",why:"The scenario does not say so. If it did, a gateway would not help either."},
      {t:"Because the three services share a connection pool that puts them in a line.",why:"Nothing in the scenario says so, and a pool that small would be a misconfiguration. They run one after another because nobody made them run together."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"}]},
    debrief:"Adding nothing was the right answer."
  },
  {
    name:"Make it scale",xp:60,
    ask:"Profile, orders, recommendations and notifications are four services now, and the screen takes four seconds. Get it to one request under 800 ms.",
    scenario:"Profile, orders, recommendations and notifications are separate services now. The app makes 14 requests, some depending on earlier ones, and the screen takes four seconds to fill.",
    numbers:[["Calls per screen","14"],["Mobile round trip","~300 ms"],["Time to full screen","4,000 ms"],["Backing services","4"],["Payload actually used","~18%"],["Target","one request, under 800 ms"]],
    constraint:"The services stay as they are. Change what the client talks to.",
    allowed:["client", "gateway", "service", "cache", "db"],
    tolerated:["standby"],
    checks:[
      {id:"gw",w:2,label:"A gateway sits in front.",test:function(g){return g.has("gateway");}},
      {id:"one",w:2,label:"The client makes one call, to the gateway.",test:function(g){return g.edge("client","gateway");}},
      {id:"keep",w:2,label:"The services are still there.",why:"This is a new front door, not a rewrite.",link:{label:"Gateway Routing",href:MS+"gateway-routing"},
        test:function(g){return g.count("service")>=4;}},
      {id:"fan",w:2,label:"The gateway fans out to them.",test:function(g){return g.edgeCount("gateway","service")>=4;},
        near:function(g){return g.has("gateway")&&g.edgeCount("gateway","service")>0?"The gateway only reaches some of the four services.":"";}},
      {id:"only",w:2,label:"The client no longer calls services directly.",why:"That is the whole change. One mobile round trip instead of fourteen.",link:{label:"Gateway Aggregation",href:MS+"gateway-aggregation"},
        test:function(g){return g.onlyVia("client","service","gateway");}},
      {id:"cache",w:1,label:"A short cache on the composed response.",why:"The same screen for the same user a second later is the same bytes.",link:{label:"Caching guidance",href:MSB+"caching"},
        test:function(g){return g.edge("gateway","cache");}}
    ],
    traps:[{id:"noqueue",label:"No queue. The screen needs the data now.",test:function(g){return !g.has("queue");}}],
    review:[
      {q:"Where did the four seconds go?",options:[
        {t:"The services are slow.",why:"Returning 82% unused bytes is a real problem, but the clock is going on round trips."},
        {t:"Fourteen sequential mobile round trips at roughly 300 ms each.",ok:true,why:"Latency, not throughput. Move the hops to where they are cheap."},
        {t:"JSON parsing on the device.",why:"Parsing a few hundred kilobytes is milliseconds."}
      ]},
      {q:"All three of these are real costs. Which one keeps costing you after the other two are handled?",options:[
        {t:"One more hop of latency on every call.",why:"A few milliseconds inside your own network against seconds saved on the phone. You pay it once and stop noticing it."},
        {t:"A component to own and deploy that changes whenever any of the four services does.",ok:true,why:"You buy speed on the phone and pay with a component tied to all four services, every time one of them changes."},
        {t:"It becomes a single point of failure for the whole screen.",why:"True, and you handle it like any other tier: run more than one. The coupling is the part you cannot handle that way."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"gateway",x:220,y:190},
        {id:"s3",type:"service",x:420,y:20},{id:"s4",type:"service",x:420,y:130},
        {id:"s5",type:"service",x:420,y:240},{id:"s6",type:"service",x:420,y:350},
        {id:"s7",type:"cache",x:630,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s4",label:"reads"},
        {from:"s2",to:"s5",label:"reads"},{from:"s2",to:"s6",label:"reads"},{from:"s2",to:"s7",label:"reads"}]},
    debrief:"Most of those four seconds was the mobile network. The calls now happen inside the datacentre, where a hop is 2 ms and all four run at once."
  },
  {
    name:"Keep it running",xp:105,
    ask:"Stop one slow service holding up the three parts of the screen that are fine.",
    scenario:"During the platform migration the reviews service moved to another region ahead of everything else. It now answers in 8 seconds instead of 90 ms. The gateway waits for all four services, so the whole home screen takes 8 seconds, including the three parts that are fine.",
    numbers:[["Services behind the gateway","4"],["Three of them","60-120 ms"],["Reviews service","8,000 ms"],["Screen budget","under 1 second"],["Reviews on the screen","a 4.6 star average"],["Migration finishes","in about 6 weeks"]],
    constraint:"You cannot move the service back and you cannot wait six weeks.",
    allowed:["client","gateway","service","cache","db","worker"],
    tolerated:["standby"],
    checks:[
      {id:"keep",w:2,label:"All four services are still called.",
        why:"The screen still needs that data. Deleting a section is not a speed fix.",
        link:{label:"Backends for Frontends",href:MS+"backends-for-frontends"},
        test:function(g){return g.count("service")>=4&&g.edgeCount("gateway","service")>=4;}},
      {id:"gw",w:2,label:"The gateway is still the only thing the client calls.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&!g.edge("client","service");}},
      {id:"cache",w:2,label:"A cached copy of the slow section exists.",
        why:"A rating that is an hour old is worth more than a screen that takes eight seconds.",
        link:{label:"Understanding latency",href:MDN+"Performance/Guides/Understanding_latency"},
        test:function(g){return g.has("cache");}},
      {id:"serve",w:2,label:"The gateway can answer from that copy instead of waiting.",
        test:function(g){return g.edge("cache","gateway");},
        near:function(g){return g.edge("gateway","cache")?"Everything runs into the cache and nothing comes back out of it, so there is nothing to answer the screen with while reviews is still thinking.":"";}},
      {id:"fill",w:1,label:"Something keeps the copy up to date.",
        test:function(g){return g.edge("gateway","cache")||g.edge("service","cache")||g.edge("worker","cache");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue. The screen cannot be rendered later.",test:function(g){return !g.has("queue");}},
      {id:"nodrop",label:"The reviews service is still on the canvas.",test:function(g){return g.count("service")>=4;}}
    ],
    review:[
      {q:"What should the gateway do when the reviews call passes its timeout?",options:[
        {t:"Return the screen without that section, or with the cached value, and say so.",ok:true,
         why:"A partial screen that arrives is worth more than a complete one that does not. Decide this per section, not per screen."},
        {t:"Return an error for the whole screen.",
         why:"Three working sections thrown away because of one. This is how one slow dependency takes a product down."},
        {t:"Keep waiting. The data is part of the screen.",
         why:"That is the current behaviour, and it is the incident."}
      ]},
      {q:"The migration ends in six weeks and the problem goes away. Is this worth building?",options:[
        {t:"Yes. The next slow dependency does not need to be a migration, and six weeks is a long outage.",ok:true,
         why:"Temporary conditions last longer than planned, and the ability to degrade one section is permanently useful."},
        {t:"No. Wait it out and keep the system simple.",
         why:"Defensible if the screen were internal. This is the home screen, and six weeks of eight-second loads is a real cost."},
        {t:"No. Fix it by moving the service back.",
         why:"The scenario says you cannot. Designing around constraints you were given is the exercise."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"gateway",x:200,y:190},
        {id:"s3",type:"service",x:400,y:20},{id:"s4",type:"service",x:400,y:130},
        {id:"s5",type:"service",x:400,y:240},{id:"s6",type:"service",x:400,y:350},
        {id:"s7",type:"cache",x:600,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s4",label:"reads"},
        {from:"s2",to:"s5",label:"reads"},{from:"s2",to:"s6",label:"reads"},
        {from:"s2",to:"s7",label:"writes"},{from:"s7",to:"s2",label:"serves"}]},
    debrief:"When one request fans out to four, the slowest one sets the speed unless you decide otherwise. Every section of the screen needs its own timeout and its own answer for when that timeout is hit."
  }],
  hints:[
    ["One service, one database. That is the exercise.","The right answer is to add nothing."],
    ["One call from the client, four from the gateway.","Check that the client cannot reach a service except through the gateway."],
    ["You cannot make the reviews service fast. Decide what to show instead.",
           "The gateway needs to read from the cache, not only write to it."]
  ],
  prep:{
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
};
