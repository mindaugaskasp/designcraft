import type {Challenge} from "../../model/types.ts";
import {AWS, MS} from "../links.ts";

const OWASP = "https://owasp.org/API-Security/editions/2023/en/0x11-t10/";

export const flakyDependency: Challenge = {
  id:"flaky-dependency",title:"When someone else's API breaks",tags:["timeouts","circuit breaker","fallback"],
  blurb:"Calling their API during checkout is fine at 2 a minute. At 40 a second it takes your site down.",
  system:"Checkout shipping rates",
  premise:"A small shop wanted live shipping rates at checkout. Two checkouts a minute, a third party answering in 180 ms.",
  concepts:[
    {name:"Timeouts and bulkheads",text:"A call with no timeout takes on the other system's worst day. Set one, and stop the waiting calls from using every thread.",link:{label:"Azure patterns: Bulkhead",href:MS+"bulkhead"}},
    {name:"Circuit breaker",text:"After a run of failures, stop calling and fail fast. Retrying a dead dependency adds load to it and latency to you.",link:{label:"Azure patterns: Circuit Breaker",href:MS+"circuit-breaker"}},
    {name:"Cached fallback",text:"Rates change monthly and may be a day stale. A cached copy turns an outage into a slightly old number.",link:{label:"AWS: Caching challenges and strategies",href:AWS+"caching-challenges-and-strategies/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Show the shipping rate on the checkout page.",
    scenario:"A small shop. Two checkouts a minute. A third-party API returns shipping rates in about 180 ms and you need the number on the page.",
    numbers:[["Checkouts","2 / min"],["Rates API p50","180 ms"],["Rates API errors","rare"],["Page budget","1 s"]],
    constraint:"Call it directly. Set a timeout and move on.",
    allowed:["client","service","db","external"],
    checks:[
      {id:"svc",w:2,label:"A checkout service.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"It calls the rates provider.",test:function(g){return g.edge("service","external");}},
      {id:"order",w:2,label:"The order is written.",test:function(g){return g.edge("service","db");}},
      {id:"nokey",w:2,label:"The client does not call the provider itself.",why:"Your API key would be sitting in the browser.",link:{label:"API Security Top 10",href:OWASP},
        test:function(g){return !g.edge("client","external");}}
    ],
    review:[{q:"Two a minute, 180 ms. What is the one thing to add?",options:[
      {t:"A cache of previous rates.",why:"At two a minute almost every quote is for a different basket. Little to hit."},
      {t:"A timeout on the call, so a bad day for them is not an unbounded wait for you.",ok:true,why:"A timeout costs nothing and is the one thing people forget."},
      {t:"A circuit breaker.",why:"Worth it once the call volume makes a pile-up possible. Not at two a minute."}
    ]},
    {q:"What timeout do you put on the call?",options:[
      {t:"Around a second, based on their normal response rather than their worst one.",ok:true,why:"A timeout taken from their worst day is not a timeout. It is a waiting room."},
      {t:"Thirty seconds, to be safe.",why:"That is not safety. That is holding a thread for thirty seconds while someone watches a spinner."},
      {t:"The same as your own request timeout.",why:"Then one dependency can eat your whole budget and leave nothing for your own work."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:260,y:190},
        {id:"s3",type:"external",x:490,y:70},{id:"s4",type:"db",x:490,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"sends"},{from:"s2",to:"s4",label:"writes"}]},
    debrief:"A direct call with a timeout. Another company is now inside your checkout, so their slow day is your slow day."
  },
  {
    name:"Make it scale",xp:80,
    ask:"Keep the rest of the site serving when the rates API slows down.",
    scenario:"Checkout now runs at 40 req/s. When the rates API slows, checkout threads pile up waiting and the whole site stops responding, including pages that never needed rates.",
    numbers:[["Checkout loads","40 req/s peak"],["Rates API p50","180 ms"],["Rates API p99","12,000 ms"],["Rates API errors","2%"],["Rates change","a few times a month"],["Acceptable staleness","24 hours"]],
    constraint:"You need the answer inside the request. A queue does not help here.",
    allowed:["client", "service", "cache", "external", "db", "worker"],
    tolerated:["standby","lb"],
    checks:[
      {id:"cache",w:2,label:"A cache holds the last good rates.",test:function(g){return g.has("cache");}},
      {id:"readfirst",w:2,label:"Checkout reads the cache.",why:"A rate from yesterday beats a page that never loads.",link:{label:"Cache-Aside",href:MS+"cache-aside"},
        test:function(g){return g.edge("service","cache");}},
      {id:"fill",w:2,label:"The rate the provider returns is written into the cache.",
        why:"A cache nothing writes to is empty, and an empty cache is no fallback at all.",
        link:{label:"Cache-Aside",href:MS+"cache-aside"},
        test:function(g){return g.edge("service","cache","writes")||g.edge("worker","cache","writes");},
        near:function(g){return g.has("cache")?"Nothing puts the provider's answer into the cache.":"";}},
      {id:"call",w:2,label:"Something still calls the provider.",
        why:"Two answers work. Checkout calls it and serves the cached rate when the call fails, or a worker refreshes the cache on a timer and checkout never calls it at all.",
        link:{label:"Circuit Breaker",href:MS+"circuit-breaker"},
        test:function(g){return g.edge("service","external")||g.edge("worker","external");}},
      {id:"answer",w:1,label:"The provider's answer comes back and is kept.",
        test:function(g){return g.edge("external","service")||g.edge("external","worker")||g.edge("worker","cache");}},
      {id:"order",w:1,label:"The order is still written.",test:function(g){return g.edge("service","db");}},
      {id:"nokey",w:1,label:"The client still never calls the provider.",test:function(g){return !g.edge("client","external");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue in the checkout path. Checkout cannot render until it has the number.",
        test:function(g){return !g.edge("service","queue");}},
      {id:"noreplica",label:"No read replica. The provider is the bottleneck, not your database.",test:function(g){return !g.has("replica");}}
    ],
    review:[
      {q:"A queue fixed the welcome email. Why not here?",options:[
        {t:"A queue would still wait for the same twelve-second call.",why:"True, and it would wait somewhere nobody is watching. That is exactly why it worked for the email."},
        {t:"Checkout cannot render until it has the number, so there is nothing useful to do while it waits.",ok:true,why:"Background work is for when nobody is waiting. Here somebody is."},
        {t:"Rates change monthly, so refreshing them on a timer would be fine.",why:"It would, and that is a better design for the refresh. It still does not answer what checkout renders right now."}
      ]},
      {q:"The rates API has been failing for ten minutes. What should checkout do?",options:[
        {t:"Keep calling and wait 12 seconds each time.",why:"That is how one slow dependency takes down a site that mostly does not need it."},
        {t:"Stop calling, serve the last cached rate, and say rates may be out of date.",ok:true,why:"The breaker protects you, and the scenario already allows 24 hours of staleness."},
        {t:"Return a 500 for checkout until it recovers.",why:"Defensible if a wrong rate costs more than a lost sale. Here rates change monthly, so it does not."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:180},{id:"s2",type:"service",x:230,y:180},
        {id:"s3",type:"cache",x:450,y:50},{id:"s4",type:"external",x:450,y:310},{id:"s5",type:"db",x:640,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"sends"},
        {from:"s4",to:"s2",label:"returns"},{from:"s2",to:"s5",label:"writes"}]},
    debrief:"A queue does not help when somebody is waiting for the answer. For a call you cannot avoid you need three things: a timeout, a breaker that stops calling a dead service, and a saved answer good enough to serve meanwhile."
  },
  {
    name:"Keep it running",xp:105,
    ask:"Notice when the provider answers with nothing, and stop shipping for free.",
    scenario:"The rates provider deprecated the endpoint you call. Instead of failing it now returns HTTP 200 with an empty body. Your code read a missing field as zero, your timeout and your fallback both saw a healthy response, and checkout offered free shipping for three hours.",
    numbers:[["Checkout loads","40 req/s peak"],["Bad responses","HTTP 200, empty body"],["Duration before anyone noticed","3 h 10 m"],["Orders shipped free","1,840"],["Rates change","a few times a month"],["Acceptable staleness","24 hours"]],
    constraint:"Checkout must stop depending on a live call it cannot judge.",
    allowed:["client","service","cache","external","db","worker"],
    tolerated:["standby","lb"],
    checks:[
      {id:"nocall",w:2,label:"Checkout no longer calls the provider itself.",
        why:"If checkout cannot tell whether the answer is right, checkout should not be waiting for it.",
        link:{label:"Caching strategies",href:AWS+"caching-challenges-and-strategies/"},
        test:function(g){return !g.edge("service","external");},
        near:function(g){return g.edge("service","external")?"Checkout still makes the call, so it can still be handed a bad answer mid-request.":"";}},
      {id:"worker",w:2,label:"Something refreshes the rate away from the request path.",
        test:function(g){return g.edge("worker","external");},
        near:function(g){return g.has("worker")?"The refresher is drawn and it never calls the provider.":"";}},
      {id:"writes",w:2,label:"It writes the accepted value into the cache.",
        why:"This is where the value gets checked before anyone uses it. A zero never has to reach checkout.",
        link:{label:"Caching strategies",href:AWS+"caching-challenges-and-strategies/"},
        test:function(g){return g.edge("worker","cache");}},
      {id:"reads",w:2,label:"Checkout reads the rate from the cache.",test:function(g){return g.edge("service","cache");}},
      {id:"order",w:1,label:"The order is still written.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue in the checkout path. Checkout still needs the number now.",
        test:function(g){return !g.edge("service","queue");}},
      {id:"nokey",label:"The browser still never calls the provider.",test:function(g){return !g.edge("client","external");}}
    ],
    review:[
      {q:"A timeout, a retry and a circuit breaker were all in place. Why did none of them fire?",options:[
        {t:"They watch for slow and for failed. This was fast and successful, and wrong.",ok:true,
         why:"Resilience machinery protects you from the dependency behaving badly. It does nothing about the dependency behaving politely and lying."},
        {t:"The circuit breaker was misconfigured.",
         why:"It was working. A 200 is not an error, so there was nothing to count."},
        {t:"The timeout was too long.",
         why:"The responses were fast. Shortening the timeout would have changed nothing."}
      ]},
      {q:"What makes the refresher safer than the inline call, given it talks to the same broken API?",options:[
        {t:"A rate of zero can be rejected before it is stored, and the last good value stays in place.",ok:true,
         why:"Moving the call out of the request path gives you a place to judge the answer where nobody is waiting."},
        {t:"It calls the provider less often.",
         why:"True, and it would not have helped. One bad response was enough."},
        {t:"A worker can keep retrying until it gets a sensible answer.",
         why:"It can, and it would have retried its way to the same zero. The gain is a place to check the answer before anyone depends on it."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:180},{id:"s2",type:"service",x:200,y:180},
        {id:"s3",type:"cache",x:420,y:40},{id:"s4",type:"external",x:620,y:300},
        {id:"s5",type:"db",x:420,y:300},{id:"s6",type:"worker",x:620,y:120}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s5",label:"writes"},
        {from:"s6",to:"s4",label:"sends"},{from:"s4",to:"s6",label:"returns"},
        {from:"s6",to:"s3",label:"writes"}]},
    debrief:"The failure nobody plans for is a dependency that answers successfully with the wrong thing. Moving the call out of the request gives you somewhere to check the answer before anyone depends on it."
  }],
  hints:[
    ["Call the provider from the service and write the order. Four blocks.","The browser must never hold your API key."],
    ["Decide what the shopper sees while the provider is down. That decision is what is graded.",
                       "The cache has to answer back, not just be read.","A queue is the wrong tool. Someone is waiting for this number."],
    ["A 200 with an empty body passed every check you had. Move the call.",
                    "Validate the rate where nobody is waiting, then put it in the cache."]
  ],
  prep:{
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
};
