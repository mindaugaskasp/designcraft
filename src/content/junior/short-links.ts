import type {Challenge} from "../../model/types.ts";
import {AWS, MDN, MS, MSB, SRE} from "../links.ts";

export const shortLinks: Challenge = {
  id:"short-links",title:"URL shortener",tags:["caching","read-heavy","scoping"],
  blurb:"A link shortener for one team. Then the links go in a newsletter to 40,000 people.",
  system:"Short links",
  premise:"Engineering wanted short sc.lt links for runbooks and dashboards. About fifty of them, clicked a few times an hour.",
  concepts:[
    {name:"Read/write asymmetry",text:"Thirty writes a day, forty thousand reads, and only nine hundred different links. The ratio decides the design, not the volume.",link:{label:"Azure: Caching guidance",href:MSB+"caching"}},
    {name:"Cache-aside",text:"The service checks the cache, falls back to the database on a miss, and writes the result back.",link:{label:"Azure patterns: Cache-Aside",href:MS+"cache-aside"}},
    {name:"Scope control",text:"Ten requests a second needs no broker and no shard key. You pay to run every block you draw.",link:{label:"Google SRE: Simplicity",href:SRE+"simplicity/"}},
    {name:"Load balancers and reverse proxies",text:"A balancer spreads requests over several instances and takes a failed one out of rotation. A reverse proxy is one front door that can also terminate TLS, cache and rate-limit. The same nginx usually does both, so this canvas has one block for them.",link:{label:"Azure patterns: Gateway Routing",href:MS+"gateway-routing"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Turn a long URL into a short code, and send the browser to the right place when somebody clicks it.",
    scenario:"Engineering wants sc.lt/x7Qa links for runbooks and dashboards. Fifty links exist. Someone clicks one a few times an hour.",
    numbers:[["Links","50 total"],["Clicks","200 / day"],["Load","0.002 req/s"],["Users","one team"]],
    constraint:"Build the smallest thing that looks up a short link and sends the browser to the full URL.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service resolves the code.",test:function(g){return g.has("service");}},
      {id:"db",w:2,label:"A database holds code to long URL.",test:function(g){return g.has("db");}},
      {id:"in",w:2,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"out",w:2,label:"The service reads the database.",test:function(g){return g.edge("service","db");}}
    ],
    review:[{q:"Why no cache?",options:[
      {t:"Two hundred clicks a day is one every seven minutes. The database is idle.",ok:true,why:"You would be running a second copy of the data for no gain."},
      {t:"A cache would make the redirect faster.",why:"Slightly, from a baseline nobody is complaining about. Speed is not the question. Whether the database is struggling is."},
      {t:"Fifty links that almost never change would sit in the cache and answer nearly every click.",why:"They would. That says a cache could work here, not that this system needs one."}
    ]},
    {q:"The codes are the primary key of a table of 50 rows. What does that buy you?",options:[
      {t:"One indexed lookup per click, which is the only query this system ever makes.",ok:true,why:"The key matches the only query this system makes, so there is nothing left to tune."},
      {t:"The generator is stopped from picking a code somebody already has.",
       why:"The constraint rejects the second insert. It does not stop the generator picking the same code, so your code still has to catch that and try again."},
      {t:"It leaves room to add click counts later without a migration.",why:"You would still add a column. The key choice does not help there."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"}]},
    debrief:"Three blocks. At this size that is the whole system."
  },
  {
    name:"Make it scale",xp:60,
    ask:"Marketing are putting the links in the weekly newsletter, to forty thousand subscribers.",
    scenario:"Marketing puts short links in a newsletter sent to 40,000 subscribers. Most clicks land in the ten minutes after the send, and they all hit the same few hundred codes.",
    numbers:[["Links created","~30 / day"],["Clicks","40,000 / day"],["Peak after send","10 req/s"],["Distinct codes","~900"],["Redirect budget","p99 under 80 ms"]],
    constraint:"Seven blocks or fewer.",
    allowed:["client", "service", "cache", "db"],
    checks:[
      {id:"keep",w:1,label:"The service and database are still there.",test:function(g){return g.has("service")&&g.has("db");}},
      {id:"cacheread",w:2,label:"The service reads a cache.",why:"900 codes absorb every click. That dataset belongs in memory.",link:{label:"Cache-Aside",href:MS+"cache-aside"},
        test:function(g){return g.edge("service","cache");},
        near:function(g){return g.has("cache")?"The cache is on the canvas but nothing reads from it.":"";}},
      {id:"miss",w:2,label:"A miss still reaches the database.",why:"A cache with no link to the database can never be filled.",link:{label:"Cache-Aside",href:MS+"cache-aside"},
        test:function(g){return g.edge("service","db");}},
      {id:"order",w:2,label:"Nothing reaches the database except through the service.",why:"A client with its own line to the database is a different system.",
        test:function(g){return g.onlyVia("client","db","service");}}
    ],
    traps:[
      {id:"nobroker",label:"No queue. Ten requests a second does not need one.",test:function(g){return !g.has("queue");}},
      {id:"budget",label:"Seven blocks or fewer.",test:function(g){return g.blocks.length<=7;}}
    ],
    review:[
      {q:"What justifies the cache now?",options:[
        {t:"40,000 requests a day is heavy traffic for one database.",why:"That is 0.5 req/s on average. Postgres would not notice."},
        {t:"The same 900 links take all 40,000 clicks, so nearly every read asks for something the cache already holds.",ok:true,why:"What pays for a cache is how often it answers, not how many requests arrive."},
        {t:"A redirect is tiny and never changes, so it is easy to cache.",why:"True, and it makes the cache cheap. What justifies it is the hit ratio, not how easy it is."}
      ]},
      {q:"Marketing wants click counts exact and real-time. What does that cost?",options:[
        {t:"Nothing much. Incrementing a counter is cheap.",why:"Cheap per operation, but it adds a durable write to the one path with an 80 ms budget."},
        {t:"Every redirect waits on a durable write before it can respond.",ok:true,why:"The requirement puts a database write inside the one path with an 80 ms budget."},
        {t:"You would have to shard the counter table.",why:"At 0.5 writes a second, throughput is not the problem."}
      ]},
      {q:"Almost every system like this has a load balancer or a reverse proxy in front. Why not this one, yet?",options:[
        {t:"Nothing in the requirements asks the shortener to survive an instance failure, and with one instance there is nothing to spread.",ok:true,
         why:"A balancer earns its place the moment there is a second instance, or the moment someone writes down an uptime target. Neither has happened here."},
        {t:"At ten requests a second one instance has the capacity.",
         why:"True, and capacity is rarely why a balancer is added. It is there so one failed instance is not an outage."},
        {t:"A redirect is one read, so there is no work to share out.",
         why:"The work per request does not decide it. One instance behind a balancer is still one instance."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:240,y:190},
        {id:"s3",type:"cache",x:450,y:70},{id:"s4",type:"db",x:450,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s4",label:"reads"}]},
    debrief:"One new block. The redirect is now a memory lookup and the database is almost idle again."
  },
  {
    name:"Keep it running",xp:90,
    ask:"Marketing shipped an edit button and nobody told you. A link pointed at the wrong page has to stop being served in seconds, not minutes.",
    scenario:"Marketing shipped an edit button last sprint. A campaign link was pointed at the wrong landing page, someone fixed it in ten seconds, and the old destination kept being served for another eleven minutes. Support took forty calls.",
    numbers:[["Edits","~15 / day"],["Clicks","40,000 / day"],["Observed staleness","up to 11 minutes"],["Allowed staleness","a few seconds"],["Cache hit ratio","97%"]],
    constraint:"Keep the cache. Draw what happens when someone edits a link.",
    allowed:["client","service","cache","db"],
    checks:[
      {id:"cache",w:2,label:"The cache is still there.",
        why:"Deleting the cache does fix the staleness. It also puts 40,000 clicks a day back on the database.",
        link:{label:"Caching strategies",href:AWS+"caching-challenges-and-strategies/"},
        test:function(g){return g.has("cache");}},
      {id:"read",w:2,label:"Clicks still read the cache first.",test:function(g){return g.edge("service","cache");}},
      {id:"write",w:2,label:"The edit is written to the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"inv",w:2,label:"Editing a link clears the cached copy.",
        why:"This single link is the whole fix. Without it the cache is a copy nobody can correct.",
        link:{label:"Caching guidance",href:MSB+"caching"},
        test:function(g){return g.edge("service","cache","invalidate");},
        near:function(g){return g.edge("service","db","writes")?"The write happens, and nothing tells the cache about it.":
          "Nothing on the canvas clears the cached copy when a link changes.";}},
      {id:"miss",w:1,label:"A miss still reaches the database.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue. Fifteen edits a day does not need one.",test:function(g){return !g.has("queue");}},
      {id:"nocdn",label:"No CDN. Caching a redirect at the edge makes it harder to correct, not easier.",
        test:function(g){return !g.has("cdn");}}
    ],
    review:[
      {q:"Why not drop the cache and be done?",options:[
        {t:"Because the 97% hit ratio is what keeps the database idle during the newsletter spike.",ok:true,
         why:"Removing a cache to fix staleness trades a correctness bug for a capacity one."},
        {t:"Because a redirect has to be fast, and a database read adds milliseconds.",
         why:"A few milliseconds nobody has measured. What the cache buys here is a database that stays idle during the spike."},
        {t:"Because Redis is already paid for.",
         why:"Sunk cost is not a design argument. The hit ratio is."}
      ]},
      {q:"A 30-second TTL would have capped the damage at 30 seconds. Why is that not the answer?",options:[
        {t:"It helps, and it is a guess. Clearing the key on write makes the staleness as short as the write.",ok:true,
         why:"A TTL bounds the damage. Invalidation removes it. You usually want both, and only one of them is a guarantee."},
        {t:"A 30-second TTL would reload the key 2,880 times a day.",
         why:"True, and cheap. Cost is not what rules it out."},
        {t:"Thirty seconds of stale data is inside what most teams accept.",
         why:"Maybe elsewhere. Here support has already filed the bug, so this team has told you it is not."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:240,y:190},
        {id:"s3",type:"cache",x:470,y:60},{id:"s4",type:"db",x:470,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s3",label:"invalidate"},
        {from:"s2",to:"s4",label:"reads"},{from:"s2",to:"s4",label:"writes"}]},
    debrief:"One arrow, and it is the one most teams forget. A cache with no way to clear it is a copy of the data that nobody can correct."
  }],
  hints:[
    ["Three blocks is the whole answer. Client, service, database.","Resist the cache. Read the clicks-per-day number again."],
    ["900 codes absorb 40,000 clicks. Put something in front of the database.","A miss still has to reach the database. That is the service's own read."],
    ["The click path is not the problem. Draw the path that saves an edit.",
               "That editing path needs a link into the cache, not just the database."]
  ],
  prep:{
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
};
