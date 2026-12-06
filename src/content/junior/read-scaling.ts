import type {Challenge} from "../../model/types.ts";
import {AWS, MS, MSB, PG} from "../links.ts";

export const readScaling: Challenge = {
  id:"read-scaling",title:"Too many reads",tags:["replicas","invalidation","CQRS"],
  blurb:"3,000 views a day needs nothing extra. 1.4 million needs a cache, a replica, and a way to clear them.",
  system:"Product catalogue",
  premise:"A small shop wanted product pages. Four hundred products, three thousand views a day, a handful of price edits a week.",
  concepts:[
    {name:"Split reads from writes",text:"Writes go to the primary, reads to a replica. Once they stop sharing a machine you can grow each one on its own.",link:{label:"Azure patterns: CQRS",href:MS+"cqrs"}},
    {name:"Cache invalidation",text:"An expiry time alone cannot promise thirty seconds. The write has to clear the key it just made wrong.",link:{label:"Azure patterns: Cache-Aside",href:MS+"cache-aside"}},
    {name:"Replication lag",text:"A replica is a copy of the database as it was a moment ago. Whoever just saved should read the primary.",link:{label:"PostgreSQL: Hot standby",href:PG+"hot-standby.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Show a product page, and let a merchandiser change a price.",
    scenario:"Four hundred products, three thousand page views a day. A merchandiser edits a handful of prices a week.",
    numbers:[["Page views","3,000 / day"],["Load","0.03 req/s"],["Products","400"],["Edits","~20 / week"]],
    constraint:"One database. Query it on every page view.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service renders the page.",test:function(g){return g.has("service");}},
      {id:"read",w:2,label:"It reads the catalogue.",test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","db")?"Label that link reads.":"";}},
      {id:"in",w:2,label:"The shopper reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"one",w:2,label:"One datastore.",test:function(g){return g.count("db")===1;}}
    ],
    review:[{q:"Why no cache and no replica?",options:[
      {t:"One query every thirty seconds. Neither of them has any load to take off the database.",ok:true,why:"Add them when a number tells you to, and you will know which number it was."},
      {t:"The whole catalogue would fit in memory, so a cache would hit nearly every time.",why:"It would. A perfect hit ratio on a query nobody is waiting for still buys nothing."},
      {t:"A replica would also give you a warm standby if the primary died.",why:"A real reason to run one, and an availability argument rather than a read-scaling one. The scenario has not asked for it."}
    ]},
    {q:"The product page runs six queries. Does that matter here?",options:[
      {t:"Not at one page view every thirty seconds. Measure before you merge them.",ok:true,why:"Six cheap indexed queries nobody is waiting on is not a problem to solve."},
      {t:"Yes. Six round trips per page view is worth merging into one.",why:"Often worth it, and not here. One query with four joins is frequently slower than six indexed lookups, and nobody is waiting on these."},
      {t:"Yes, because each one takes a connection from the pool.",why:"They take it in turn, for a few milliseconds. Connections are not the cost at this volume."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"}]},
    debrief:"Nothing extra, and nothing is struggling. Reads and writes share one machine here. That is what the next stage splits."
  },
  {
    name:"Make it scale",xp:80,
    ask:"Views are up four hundred times and the primary is at eighty-five percent CPU. Keep the pages fast and a price change visible within thirty seconds.",
    scenario:"Product pages still query the primary on every view. Merchandisers edit around 2,000 products a day, and a price change must be visible within 30 seconds. Everything else may lag.",
    numbers:[["Page views","1.4M / day"],["Peak","90 req/s"],["Product edits","2,000 / day"],["Read / write ratio","50 : 1"],["Primary CPU","85%"],["Price freshness","30 seconds"]],
    constraint:"40,000 products, 6 GB. The data still fits on one machine.",
    allowed:["client", "service", "cache", "replica", "db", "cdn"],
    tolerated:["standby","lb"],
    checks:[
      {id:"cache",w:2,label:"A cache sits in front of the reads.",test:function(g){return g.edge("service","cache");}},
      {id:"primary",w:2,label:"A primary database exists.",test:function(g){return g.has("db");}},
      {id:"replica",w:1,label:"A read replica, so cache misses do not all land on the primary.",
        why:"Optional. A cache with a high hit ratio and a correctly indexed primary is also a defensible answer at 90 req/s.",
        link:{label:"Hot standby",href:PG+"hot-standby.html"},
        test:function(g){return g.has("replica");}},
      {id:"readpath",w:2,label:"If you drew a replica, reads actually use it.",
        why:"A replica nothing reads from is a second database you pay for and never query.",
        link:{label:"CQRS",href:MS+"cqrs"},
        test:function(g){return !g.has("replica")||g.edge("service","replica");}},
      {id:"writepath",w:2,label:"Writes go to the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"invalidate",w:2,label:"A write invalidates the cached product.",why:"That link is the 30-second guarantee. A TTL alone cannot make it.",link:{label:"Cache-Aside",href:MS+"cache-aside"},
        test:function(g){return g.edge("service","cache","invalidate");},
        near:function(g){return g.has("cache")&&g.has("db")?"Nothing clears the cache when a price changes.":"";}},
      {id:"repl",w:2,label:"If you drew a replica, replication into it is drawn.",
        test:function(g){return !g.has("replica")||g.edge("db","replica");}},
      {id:"cdn",w:1,label:"Product images come off a CDN.",test:function(g){return g.has("cdn");}}
    ],
    traps:[{id:"noqueue",label:"No queue. Nothing here is asynchronous.",test:function(g){return !g.has("queue");}}],
    review:[
      {q:"Why is a 10-minute TTL not enough on its own?",options:[
        {t:"A price change could sit stale for 10 minutes and the scenario allows 30 seconds.",ok:true,why:"The requirement forces the write path to touch the cache."},
        {t:"A 10-minute TTL refills every hot key 144 times a day for nothing.",why:"Cheap, and not the problem. The problem is the ten minutes in between."},
        {t:"Most products are never edited, so nearly every expiry is wasted work.",why:"True, and still not the problem. The failing requirement is the 30-second one."}
      ]},
      {q:"Reads now come off the replica. What new failure can a shopper see?",options:[
        {t:"A merchandiser saves a price and the page still shows the old one, because replication has not caught up.",ok:true,why:"Route a writer's own reads to the primary if they need to see their work."},
        {t:"A failover could promote the replica and lose the last few writes.",why:"A real concern on the day you fail over. Not something a shopper sees on a normal afternoon."},
        {t:"Two shoppers can see different prices at the same moment.",why:"True once you run more than one replica. With one, the bug you will actually get is the merchandiser not seeing their own edit."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"service",x:210,y:190},
        {id:"s3",type:"cache",x:410,y:40},{id:"s4",type:"replica",x:410,y:330},
        {id:"s5",type:"db",x:620,y:190},{id:"s6",type:"cdn",x:24,y:40}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s3",label:"invalidate"},
        {from:"s2",to:"s4",label:"reads"},{from:"s2",to:"s5",label:"writes"},
        {from:"s5",to:"s4",label:"replicates"},{from:"s6",to:"s1",label:"serves"}]},
    debrief:"The cache takes most reads, the replica takes the rest, and the primary is left with writes. The 30-second rule is what forces the write to clear the cache, and that link is where stale-data bugs come from."
  },
  {
    name:"Keep it running",xp:100,
    ask:"Stop the bulk import putting last week's price back on the page.",
    scenario:"Merchandising shipped a bulk price import. After each run the cache is cleared correctly, then the next page view refills it from the read replica, which is twenty seconds behind mid-import. The old price goes straight back into the cache and sits there.",
    numbers:[["Bulk imports","3 / day"],["Products per import","up to 2,000"],["Replication lag during import","15-25 s"],["Cache TTL","10 minutes"],["Price freshness required","30 seconds"],["Reported wrong prices","60+ per import"]],
    constraint:"Keep the replica and keep the cache. What has to change is where the cache refills from.",
    allowed:["client","service","cache","replica","db","cdn"],
    tolerated:["standby","lb"],
    checks:[
      {id:"cache",w:2,label:"The cache is still in front of the reads.",test:function(g){return g.edge("service","cache");}},
      {id:"inv",w:2,label:"A write still clears the cached product.",test:function(g){return g.edge("service","cache","invalidate");}},
      {id:"primary",w:2,label:"The refill after a write reads the primary, not the replica.",
        why:"The only copy guaranteed to have the new price is the one it was written to.",
        link:{label:"Caching strategies",href:AWS+"caching-challenges-and-strategies/"},
        test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","replica")?"Every read path still goes to the follower, including the one that repopulates the cache.":"";}},
      {id:"writes",w:2,label:"Writes still go to the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"replica",w:1,label:"The replica is still carrying the ordinary read load.",
        why:"It was not the problem. It is still the reason the primary has headroom.",
        link:{label:"Hot standby",href:PG+"hot-standby.html"},
        test:function(g){return g.has("replica")&&g.edge("service","replica");}},
      {id:"repl",w:1,label:"Replication is still drawn.",test:function(g){return !g.has("replica")||g.edge("db","replica");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue. The import is already a batch; it does not need a second one.",
        test:function(g){return !g.has("queue");}}
    ],
    review:[
      {q:"Why did clearing the cache make it worse rather than better?",options:[
        {t:"It turned a stale value into a reload, and the reload read a source that was behind.",ok:true,
         why:"Clearing a key is only as good as whatever fills it again."},
        {t:"Clearing a key during traffic causes a stampede on the database.",
         why:"A real problem at higher volume, and worth knowing. It is not what put the wrong price back."},
        {t:"The key was cleared a moment before the write committed, so the reload came too early.",
         why:"Close, and the order is not the bug. Even a second later the reload reads the replica, which is still behind."}
      ]},
      {q:"Routing every read to the primary would also fix it. Why not?",options:[
        {t:"It gives the primary back the 1.4 million daily reads the replica was taking.",ok:true,
         why:"Send only the reads that must be current to the primary. Everything else stays on the follower."},
        {t:"The primary would return the same stale data.",
         why:"It cannot. It is where the write landed."},
        {t:"Every page would get slower, because the primary is busier than the replica.",
         why:"Not on its own. The cost is volume: the primary gets back the 1.4 million daily reads you moved off it."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"service",x:210,y:190},
        {id:"s3",type:"cache",x:410,y:40},{id:"s4",type:"replica",x:410,y:330},
        {id:"s5",type:"db",x:620,y:190},{id:"s6",type:"cdn",x:24,y:40}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s3",label:"invalidate"},
        {from:"s2",to:"s4",label:"reads"},{from:"s2",to:"s5",label:"reads"},
        {from:"s2",to:"s5",label:"writes"},{from:"s5",to:"s4",label:"replicates"},
        {from:"s6",to:"s1",label:"serves"}]},
    debrief:"Two correct parts, wired so that one undoes the other. Most bugs at this level are not a missing box. They are two boxes that disagree about what is true."
  }],
  hints:[
    ["Client, service, database. Label the read.","Nothing is straining. Add nothing."],
    ["Two moves: a replica for the read load, a cache in front of it.","A 30-second promise means the write path has to clear the key."],
    ["The invalidation is working. Look at what refills the key afterwards.",
                "The reader needs a second read path, to the copy the write landed on."]
  ],
  prep:{
  mins:15,
  need:[
    "A read replica is a copy of the database that follows the primary a short way behind.",
    "Replication lag in practice: someone saves, reloads, and sees the old value.",
    "Two ways cached data goes stale: it expires on a timer, or a write clears it."
  ],
  read:[
    {t:"High availability and replication",src:"PostgreSQL",href:PG+"high-availability.html",
     why:"What replicas are, straight from the database docs. Skim the first section."},
    {t:"Caching guidance",src:"Microsoft",href:MSB+"caching",
     why:"Expiry, invalidation, and where to put the cache."},
    {t:"Caching challenges and strategies",src:"AWS",href:AWS+"caching-challenges-and-strategies/",
     why:"Read the part on stale data. It is the whole exercise."}
  ]
},
};
