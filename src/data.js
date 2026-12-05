/* ===================== exercises =====================
   Every exercise runs in two stages. Stage 1 is the smallest thing that
   works at small numbers. Stage 2 keeps the same product and changes the
   numbers, and starts from whatever you built in stage 1. */

function onlyTypes(list){
  var set={};list.forEach(function(t){set[t]=1;});
  return function(g){return g.blocks.every(function(b){return set[b.type];});};
}
function typeNames(list){return list.map(function(t){return TYPES[t].name;}).join(", ");}

var CHALLENGES=[{
  id:"short-links",title:"URL shortener",tags:["caching","read-heavy","scoping"],
  blurb:"A link shortener for one team. Then the links go in a newsletter to 40,000 people.",
  concepts:[
    {name:"Read/write asymmetry",text:"Thirty writes a day, forty thousand reads, and only nine hundred different links. The ratio decides the design, not the volume.",link:{label:"Azure: Caching guidance",href:MSB+"caching"}},
    {name:"Cache-aside",text:"The service checks the cache, falls back to the database on a miss, and writes the result back.",link:{label:"Azure patterns: Cache-Aside",href:MS+"cache-aside"}},
    {name:"Scope control",text:"Ten requests a second needs no broker and no shard key. You pay to run every block you draw.",link:{label:"Google SRE: Simplicity",href:SRE+"simplicity/"}},
    {name:"Load balancers and reverse proxies",text:"A balancer spreads requests over several instances and takes a failed one out of rotation. A reverse proxy is one front door that can also terminate TLS, cache and rate-limit.",link:{label:"Azure patterns: Gateway Routing",href:MS+"gateway-routing"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"An internal shortener for one team.",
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
    goal:"The links now go in the weekly newsletter.",
    scenario:"Marketing puts short links in a newsletter sent to 40,000 subscribers. Most clicks land in the ten minutes after the send, and they all hit the same few hundred codes.",
    numbers:[["Links created","~30 / day"],["Clicks","40,000 / day"],["Peak after send","10 req/s"],["Distinct codes","~900"],["Redirect budget","p99 under 80 ms"]],
    constraint:"Seven blocks or fewer.",
    allowed:["client", "service", "cache", "db"],
    checks:[
      {id:"keep",w:1,label:"The service and database are still there.",test:function(g){return g.has("service")&&g.has("db");}},
      {id:"cacheread",w:2,label:"The service reads a cache.",why:"900 codes absorb every click. That dataset belongs in memory.",
        test:function(g){return g.edge("service","cache");},
        near:function(g){return g.has("cache")?"The cache is on the canvas but nothing reads from it.":"";}},
      {id:"miss",w:2,label:"A miss still reaches the database.",why:"A cache with no link to the database can never be filled.",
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
  }]
},

{
  id:"availability",title:"One server is not enough",tags:["availability","stateless","failover"],
  blurb:"One server is right for an internal tool. It stops being right with 9,000 people signed in.",
  concepts:[
    {name:"Stateless services",text:"A request must not depend on which instance handled the last one. Session state moves to a store every instance can read.",link:{label:"Twelve-Factor: Processes",href:"https://12factor.net/processes"}},
    {name:"Redundancy and health checks",text:"Two instances behind a balancer turn an instance failure into a health check removal instead of an outage.",link:{label:"Azure patterns: Health Endpoint Monitoring",href:MS+"health-endpoint-monitoring"}},
    {name:"Rolling deploys",text:"With more than one instance the balancer drains one, deploys to it, and puts it back. Forty seconds of downtime becomes zero.",link:{label:"Google SRE: Release engineering",href:SRE+"release-engineering/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"An internal tool for twenty people.",
    scenario:"A rota tool for the support team. Everyone is in one office and nobody opens it at night. A deploy at lunchtime is not an incident.",
    numbers:[["Users","20"],["Traffic","2 req/s peak"],["Deploys","once a week"],["Downtime tolerance","minutes"]],
    constraint:"One of each block. Do not build for a failure nobody is paying for.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service.",test:function(g){return g.has("service");}},
      {id:"db",w:2,label:"A database.",test:function(g){return g.has("db");}},
      {id:"in",w:2,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"out",w:2,label:"The service writes to the database.",test:function(g){return g.edge("service","db");}}
    ],
    review:[{q:"When is one server the right answer?",options:[
      {t:"When you can restore it from a backup within the hour.",why:"Recovery time matters. The decision is what that hour costs, not whether you can do it."},
      {t:"When an hour of downtime costs less than running and operating the second one.",ok:true,why:"How much uptime to pay for is a money decision first."},
      {t:"When the service is stateless, so a second one can be added whenever you want.",why:"That is what makes adding the second one easy later. It says nothing about whether you need it now."}
    ]},
    {q:"The team asks for a staging copy of this tool. What changes in the design?",options:[
      {t:"Nothing. It is the same three blocks again, with its own database.",ok:true,why:"Staging is a second copy of the same three blocks, not half of one system."},
      {t:"You add a load balancer to route between the two environments.",why:"Then a staging bug is one routing rule away from real users."},
      {t:"They share the database, since staging data barely matters.",why:"Until a staging test deletes a production row. This is how it usually happens."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"}]},
    debrief:"One server is right here. Remember where the sessions are kept. That is what stops you adding a second server."
  },
  {
    name:"Make it scale",xp:70,
    goal:"Nine thousand signed-in users, and no acceptable downtime.",
    scenario:"The tool became customer-facing. Sessions still live in process memory, so a restart signs everyone out, and last month an instance failure took it down for 22 minutes.",
    numbers:[["Peak traffic","180 req/s"],["Signed-in users","9,000 concurrent"],["Downtime per deploy","40 s"],["Unplanned outage","22 min last month"],["Target","no single box can take it down"]],
    constraint:"You cannot add a second instance until any instance can serve any request.",
    allowed:["client", "lb", "service", "cache", "db"],
    checks:[
      {id:"lb",w:2,label:"A load balancer fronts the app tier.",test:function(g){return g.has("lb");}},
      {id:"two",w:2,label:"More than one instance.",why:"One instance is one outage, and one deploy is downtime.",
        test:function(g){return g.count("service")>=2;}},
      {id:"viaLb",w:2,label:"Traffic reaches instances only through the balancer.",
        test:function(g){return g.onlyVia("client","service","lb");}},
      {id:"session",w:2,label:"Session state lives in a shared store.",why:"Sessions in process memory mean a restart signs everyone out.",
        test:function(g){return g.edge("service","cache");},
        near:function(g){return g.has("cache")?"The store is on the canvas but no instance reads it.":"";}},
      {id:"shared",w:2,label:"Every instance can reach that store.",why:"If only one instance holds the session you have sticky sessions again.",
        test:function(g){return g.edgeCount("service","cache")>=2;}},
      {id:"data",w:1,label:"The database is still there.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue. Nothing here is asynchronous.",test:function(g){return !g.has("queue");}},
      {id:"onedb",label:"One datastore. A second database just for sessions is a second thing to run.",test:function(g){return g.count("db")<=1;}}
    ],
    review:[
      {q:"Why can you not simply add a second instance today?",options:[
        {t:"You can, as long as the balancer sends each user back to the same instance every time.",why:"That does work, and it is the next question. It is not really adding an instance, it is pinning users to one."},
        {t:"A user whose next request lands on the other instance has no session there.",ok:true,why:"Any server has to be able to answer any request before you can add servers."},
        {t:"Both instances would try to run migrations on deploy.",why:"A real deployment problem, solved by running migrations as their own step. It is not what loses a session."}
      ]},
      {q:"Sticky sessions would also work. What do they cost?",options:[
        {t:"They tie you to a load balancer that supports them.",why:"Every balancer worth using supports them. That is not the cost that bites."},
        {t:"Load spreads unevenly, and when an instance dies its users still lose their sessions.",ok:true,why:"You get the extra servers and still lose those sessions when one dies."},
        {t:"They make a rolling deploy slower, because you drain one instance at a time.",why:"You would drain them anyway. The cost is uneven load, and losing those sessions when the instance goes."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"lb",x:210,y:190},
        {id:"s3",type:"service",x:400,y:80},{id:"s4",type:"service",x:400,y:300},
        {id:"s5",type:"cache",x:600,y:80},{id:"s6",type:"db",x:600,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"reads"},
        {from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"}]},
    debrief:"Staying up takes two things: more than one of each part, and any part able to answer any request. Once sessions live outside the process, a crash is a failed health check and a deploy is a rolling restart."
  }]
},

{
  id:"photo-storage",title:"Photo storage",tags:["object storage","CDN","upload path"],
  blurb:"400 members and a bucket. Then 120,000 members and 2 million photo reads a day.",
  concepts:[
    {name:"Valet key",text:"The service hands out a short-lived credential and the client talks to storage directly. Your servers never touch the payload.",link:{label:"Azure patterns: Valet Key",href:MS+"valet-key"}},
    {name:"Static content hosting",text:"Files that never change belong in object storage behind a CDN, not in a database row.",link:{label:"Azure patterns: Static Content Hosting",href:MS+"static-content-hosting"}},
    {name:"Metadata separation",text:"The database keeps a key, a size and a content type. That is a small row, not eight megabytes.",link:{label:"AWS S3: Object metadata",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingMetadata.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"Profile photos for a small community.",
    scenario:"Four hundred members, twenty uploads a day. You need somewhere to put the file and a way to find it again.",
    numbers:[["Members","400"],["Uploads","20 / day"],["Photo reads","3,000 / day"],["Max file size","8 MB"]],
    constraint:"Decide where the file itself is kept. That is expensive to change later.",
    allowed:["client","service","db","objstore"],
    checks:[
      {id:"obj",w:2,label:"Object storage holds the bytes.",why:"Even at twenty a day. Bytes in a database row is the one choice that is painful to reverse.",
        test:function(g){return g.has("objstore");}},
      {id:"put",w:2,label:"Something writes the file there.",test:function(g){return g.edge("service","objstore")||g.edge("client","objstore");}},
      {id:"meta",w:2,label:"The database keeps the metadata.",test:function(g){return g.edge("service","db");}},
      {id:"in",w:1,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}}
    ],
    review:[{q:"Why object storage at twenty uploads a day?",options:[
      {t:"Because a bytea column works fine and is simpler.",why:"It works until the database is 90 GB and backups take four hours. That is the next stage."},
      {t:"The choice of where bytes live is the hardest one to change later, so make it right while the data is small.",ok:true,why:"Migrating 400 photos is an afternoon. Migrating 120,000 is a project."},
      {t:"Object storage is far cheaper per gigabyte than database storage.",why:"True, and irrelevant for 400 photos. The reason is that this is the choice you cannot undo cheaply."}
    ]},
    {q:"Where do the filename, size and uploader go?",options:[
      {t:"In the database, next to a pointer to the object.",ok:true,why:"You will want to list a member's photos by date. That is a query, and queries need a database."},
      {t:"In the object storage metadata, so everything about a photo lives in one place.",why:"Object stores do carry metadata, and you cannot query it. Finding one member's photos becomes a full bucket listing."},
      {t:"Encoded in the filename.",why:"People really do this. Then renaming means rewriting the object, and you still cannot query it."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:260,y:190},
        {id:"s3",type:"objstore",x:490,y:70},{id:"s4",type:"db",x:490,y:300}],
      edges:[{from:"s1",to:"s2",label:"uploads"},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"writes"}]},
    debrief:"The file went to storage and the database row stayed small. The upload still passes through your service. That is fine at 8 MB a day and will not be fine later."
  },
  {
    name:"Make it scale",xp:70,
    goal:"120,000 members and two million photo reads a day.",
    scenario:"Every page view loads an avatar, and every upload still routes 8 MB through your application. Application memory and bandwidth are now the bottleneck on both paths.",
    numbers:[["Members","120,000"],["Uploads","~400 / day"],["Photo reads","2.1M / day"],["Max file size","8 MB"],["Egress today","all through the app"]],
    constraint:"The service stays in the loop for authorisation. It should not carry the bytes.",
    allowed:["client", "service", "objstore", "db", "cdn"],
    checks:[
      {id:"obj",w:1,label:"Object storage still holds the bytes.",test:function(g){return g.has("objstore");}},
      {id:"direct",w:2,label:"The client uploads straight to object storage.",why:"8 MB bodies never enter your application memory or bandwidth.",
        test:function(g){return g.edge("client","objstore");},
        near:function(g){return g.has("objstore")?"The bytes still route through your service.":"";}},
      {id:"presign",w:1,label:"The service issues the upload credential.",
        test:function(g){return g.edge("service","client","presigned URL")||g.edge("client","service","presigned URL");}},
      {id:"auth",w:1,label:"The client still talks to the service first.",test:function(g){return g.edge("client","service");}},
      {id:"meta",w:2,label:"The database keeps metadata only.",test:function(g){return g.edge("service","db");}},
      {id:"cdn",w:2,label:"A CDN fronts the reads.",test:function(g){return g.has("cdn");}},
      {id:"cdnread",w:2,label:"Pages load the photo from the CDN.",why:"2.1M daily reads of immutable files is what an edge cache is for.",
        test:function(g){return g.edge("cdn","client")||g.edge("client","cdn");}}
    ],
    traps:[
      {id:"noproxy",label:"The upload no longer goes through the service.",test:function(g){return !g.edge("client","service","uploads");}}
    ],
    review:[
      {q:"Why does the client PUT straight to object storage?",options:[
        {t:"It removes a hop between the phone and the bytes.",why:"It does, and that is a small part of it. The win is that your servers stop handling 8 MB bodies at all."},
        {t:"It keeps 8 MB request bodies, and the memory and bandwidth to hold them, off your application servers.",ok:true,why:"What matters is the work your servers stop doing."},
        {t:"It lets a failed upload resume without involving your service.",why:"A genuine benefit of some clients. Not the reason to change the design."}
      ]},
      {q:"A member uploads a new photo and sees the old one for an hour. Why?",options:[
        {t:"The CDN is still serving a cached copy under the same URL.",ok:true,why:"Put a content hash in the key so a new photo is a new URL."},
        {t:"Replication lag on the database.",why:"The metadata row is tiny and already correct. The stale copy is at the edge."},
        {t:"Object storage is eventually consistent for new objects.",why:"S3 has been strongly consistent for new objects since 2020."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:250,y:60},
        {id:"s3",type:"objstore",x:250,y:320},{id:"s4",type:"db",x:470,y:60},{id:"s5",type:"cdn",x:470,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s1",to:"s3",label:"uploads"},{from:"s2",to:"s4",label:"writes"},
        {from:"s3",to:"s5",label:""},{from:"s5",to:"s1",label:"serves"}]},
    debrief:"The client uploads straight to storage and the CDN serves the reads. Your servers carry no photo bytes at all. They only decide who is allowed."
  }]
},

{
  id:"read-scaling",title:"Too many reads",tags:["replicas","invalidation","CQRS"],
  blurb:"3,000 views a day needs nothing extra. 1.4 million needs a cache, a replica, and a way to clear them.",
  concepts:[
    {name:"Split reads from writes",text:"Writes go to the primary, reads to a replica. Once they stop sharing a machine you can grow each one on its own.",link:{label:"Azure patterns: CQRS",href:MS+"cqrs"}},
    {name:"Cache invalidation",text:"An expiry time alone cannot promise thirty seconds. The write has to clear the key it just made wrong.",link:{label:"Azure patterns: Cache-Aside",href:MS+"cache-aside"}},
    {name:"Replication lag",text:"A replica is a copy of the database as it was a moment ago. Whoever just saved should read the primary.",link:{label:"PostgreSQL: Hot standby",href:PG+"hot-standby.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"A catalogue for a small shop.",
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
    goal:"1.4 million views a day on a primary at 85% CPU.",
    scenario:"Product pages still query the primary on every view. Merchandisers edit around 2,000 products a day, and a price change must be visible within 30 seconds. Everything else may lag.",
    numbers:[["Page views","1.4M / day"],["Peak","90 req/s"],["Product edits","2,000 / day"],["Read / write ratio","50 : 1"],["Primary CPU","85%"],["Price freshness","30 seconds"]],
    constraint:"40,000 products, 6 GB. The data still fits on one machine.",
    allowed:["client", "service", "cache", "replica", "db", "cdn"],
    checks:[
      {id:"cache",w:2,label:"A cache sits in front of the reads.",test:function(g){return g.edge("service","cache");}},
      {id:"primary",w:2,label:"A primary database exists.",test:function(g){return g.has("db");}},
      {id:"replica",w:1,label:"A read replica, if you want misses off the primary entirely.",
        why:"Optional. A cache with a high hit ratio and a correctly indexed primary is also a defensible answer at 90 req/s.",
        test:function(g){return g.has("replica");}},
      {id:"readpath",w:2,label:"If you drew a replica, reads actually use it.",
        why:"A replica nothing reads from is a second database you pay for and never query.",
        test:function(g){return !g.has("replica")||g.edge("service","replica");}},
      {id:"writepath",w:2,label:"Writes go to the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"invalidate",w:2,label:"A write invalidates the cached product.",why:"That link is the 30-second guarantee. A TTL alone cannot make it.",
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
  }]
},

{
  id:"rate-limiting",title:"Rate limiting",tags:["shared state","throttling","gateway"],
  blurb:"A counter in memory is right on one server and wrong on four.",
  concepts:[
    {name:"Throttling",text:"Decide what happens at the limit: reject, queue, or degrade. A 429 with Retry-After tells the client what to do next.",link:{label:"Azure patterns: Throttling",href:MS+"throttling"}},
    {name:"Shared state",text:"Anything that must be consistent across instances cannot live in one process. Redis INCR with a 60-second expiry is one round trip and atomic.",link:{label:"Redis: INCR",href:"https://redis.io/docs/latest/commands/incr/"}},
    {name:"Fail open or closed",text:"When the counter store is down you either stop enforcing the limit or stop serving. For a public read API, serving without the limit is the better of the two.",link:{label:"AWS: Avoiding fallback in distributed systems",href:AWS+"avoiding-fallback-in-distributed-systems/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"One instance, one noisy caller.",
    scenario:"A small public API runs on one box. One integrator polls it in a tight loop. You want 100 requests per minute per key.",
    numbers:[["Instances","1"],["Traffic","30 req/s"],["Limit","100 req / min / key"],["API keys","~60"]],
    constraint:"One instance. Put the counter in the cheapest place that is correct.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service.",test:function(g){return g.has("service");}},
      {id:"one",w:2,label:"Exactly one instance.",why:"With one process, a counter in memory is consistent and free.",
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
    goal:"Four instances, and the limit stopped meaning anything.",
    scenario:"The API now runs on four instances behind a load balancer. One customer's retry loop sent 1,400 req/s for eleven minutes and starved everyone else, because each instance was counting to 100 on its own.",
    numbers:[["App instances","4"],["Normal traffic","1,200 req/s"],["The incident","1,400 req/s, one key"],["Limit to enforce","100 req / min / key"],["Latency budget","under 2 ms added"]],
    constraint:"A counter inside each instance gives the noisy key 400 req/min, not 100.",
    allowed:["client", "lb", "service", "cache", "replica"],
    checks:[
      {id:"lb",w:2,label:"A load balancer fronts the instances.",test:function(g){return g.has("lb");}},
      {id:"multi",w:2,label:"More than one instance is drawn.",why:"With one box the coordination problem is invisible.",
        test:function(g){return g.count("service")>=2;}},
      {id:"shared",w:2,label:"A shared counter store exists.",test:function(g){return g.has("cache");}},
      {id:"everyone",w:2,label:"Every instance consults it, not just some of them.",
        why:"An instance that skips the check enforces nothing, and the real limit becomes the limit times the number of instances that skip it.",
        test:function(g){return g.everyOf("service",function(id){return g.anyLink(id,"cache");});},
        near:function(g){
          var all=g.blocks.filter(function(b){return b.type==="service";});
          var on=all.filter(function(b){return g.anyLink(b.id,"cache");});
          return all.length&&on.length<all.length?on.length+" of "+all.length+" instances reach the counter. The rest enforce nothing.":"";}},
      {id:"viaLb",w:2,label:"Traffic reaches instances only through the balancer.",
        test:function(g){return g.onlyVia("client","service","lb");}},
      {id:"reject",w:2,label:"A 429 goes back to the client.",why:"A limiter that drops requests silently teaches the client nothing, so it retries.",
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
  }]
},

{
  id:"async-work",title:"Slow work in the background",tags:["queues","workers","failure handling"],
  blurb:"Sending the email during signup is fine at 50 a day. At 3,000 it is not.",
  concepts:[
    {name:"Queue-based load levelling",text:"A queue between the two lets them run at different speeds, and be down at different times. The request stops waiting on another company.",link:{label:"Azure patterns: Queue-Based Load Leveling",href:MS+"queue-based-load-leveling"}},
    {name:"Competing consumers",text:"Workers pull from the same queue. Add workers to drain a backlog faster; the queue is the buffer.",link:{label:"Azure patterns: Competing Consumers",href:MS+"competing-consumers"}},
    {name:"Dead letters",text:"After a few failed attempts a message has to land somewhere a person can see, or the failures disappear quietly.",link:{label:"Azure patterns: Retry",href:MS+"retry"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"Fifty signups a day and a welcome email.",
    scenario:"A new product. Someone signs up, you create the account and send a welcome email through a provider that answers in about 200 ms and almost never fails.",
    numbers:[["Signups","50 / day"],["Provider call","~200 ms"],["Provider errors","rare"],["Signup p99","~400 ms"]],
    constraint:"Send it inline. Do not build a pipeline for two signups an hour.",
    allowed:["client","service","db","external"],
    checks:[
      {id:"svc",w:2,label:"A signup service.",test:function(g){return g.has("service");}},
      {id:"db",w:2,label:"The user row is written.",test:function(g){return g.edge("service","db");}},
      {id:"mail",w:2,label:"The service calls the email provider.",test:function(g){return g.edge("service","external");}},
      {id:"in",w:1,label:"The form reaches the service.",test:function(g){return g.edge("client","service");}}
    ],
    review:[{q:"Why no queue?",options:[
      {t:"The provider call is 200 ms, most of the signup response.",why:"True, and 200 ms is a response nobody is complaining about. Fix it when they do."},
      {t:"Two signups an hour and a 200 ms call. A queue is a second system to run and monitor for no gain.",ok:true,why:"The cost of a queue is operational, and nothing here is paying for it."},
      {t:"A queue would retry a failed send for you.",why:"It would. At two signups an hour you can retry on the next request, or by hand. That is a reason to add one later."}
    ]},
    {q:"The provider call fails. What should signup do?",options:[
      {t:"Create the account, tell the user they are in, and deal with the email separately.",ok:true,why:"The account is the thing they asked for. Do not fail it over a welcome email."},
      {t:"Return a 500 so they can retry the whole signup.",why:"Then an account exists and the user believes it does not. They sign up again and you have two."},
      {t:"Retry the provider three times before responding.",why:"A 200 ms signup becomes 600 ms on a bad day, and it still fails sometimes."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:260,y:190},
        {id:"s3",type:"db",x:490,y:70},{id:"s4",type:"external",x:490,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"sends"}]},
    debrief:"Sending it during signup is right here. Notice that another company now sits inside your request, and the numbers will change."
  },
  {
    name:"Make it scale",xp:70,
    goal:"The provider got slow and signup went with it.",
    scenario:"Signup p99 is 2.4 seconds, 1.9 of it the provider call. When the provider errors, signup returns a 500 even though the account was created. The welcome email may arrive up to two minutes late.",
    numbers:[["Signups","3,000 / day"],["Signup p99 today","2,400 ms"],["Provider p50","1,900 ms"],["Provider p99","9,000 ms"],["Provider errors","0.4%"],["Acceptable delay","2 minutes"]],
    constraint:"No email may be dropped. An hour of provider downtime has to drain afterwards.",
    allowed:["client", "service", "db", "queue", "worker", "external", "dlq"],
    checks:[
      {id:"queue",w:2,label:"A durable queue sits between the two.",test:function(g){return g.has("queue");}},
      {id:"enqueue",w:2,label:"The service enqueues instead of calling out.",
        test:function(g){return g.edge("service","queue");},
        near:function(g){return g.has("queue")?"The queue is on the canvas but nothing writes to it.":"";}},
      {id:"worker",w:2,label:"A worker consumes the queue.",
        test:function(g){return g.link("queue","worker");}},
      {id:"send",w:2,label:"The worker calls the provider.",test:function(g){return g.edge("worker","external");}},
      {id:"order",w:2,label:"Every route to the provider passes through the queue.",why:"The request path never waits on a third party again.",
        test:function(g){return g.onlyVia("service","external","queue");}},
      {id:"dlq",w:2,label:"Failed sends land in a dead-letter queue.",test:function(g){return g.has("dlq");}},
      {id:"db",w:1,label:"The user row is still written.",test:function(g){return g.edge("service","db");}},
      {id:"fast",w:1,label:"The fast response to the client is drawn.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[{id:"nosync",label:"No direct line from the service to the provider.",test:function(g){return !g.edge("service","external");}}],
    review:[
      {q:"Is a database table with a pending flag an acceptable queue here?",options:[
        {t:"Yes. 3,000 jobs a day is two a minute, and a table you already operate meets every requirement.",ok:true,why:"Use a message broker when the numbers call for one."},
        {t:"No. Welcome emails need exactly-once delivery.",why:"Nothing in the scenario needs exactly-once. A duplicate email beats a dropped one."},
        {t:"No. A table gives you no dead-letter queue and no retry count.",why:"Two more columns gives you both. That is the trade: you write what a broker hands you."}
      ]},
      {q:"The worker crashes after calling the provider but before marking the job done.",options:[
        {t:"The email is lost.",why:"The opposite. The job was never acknowledged, so it comes back."},
        {t:"The job is redelivered and the member gets a second welcome email.",ok:true,why:"At-least-once is the default. Fine here, not fine for invoices."},
        {t:"The job stays hidden until its visibility timeout expires, then another worker picks it up.",why:"That is the mechanism, correctly described. The question was the consequence for the member."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:170},{id:"s2",type:"service",x:210,y:170},
        {id:"s3",type:"db",x:210,y:330},{id:"s4",type:"queue",x:400,y:40},
        {id:"s5",type:"worker",x:600,y:40},{id:"s6",type:"external",x:600,y:200},{id:"s7",type:"dlq",x:400,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"consumes"},{from:"s5",to:"s6",label:"sends"},
        {from:"s5",to:"s7",label:"on failure"}]},
    debrief:"Signup drops from 2,400 ms to under 100. A provider outage becomes a growing backlog instead of failed signups. The dead-letter queue is the part people skip, and it is how you find out about the 0.4% that never sent."
  }]
},

{
  id:"long-jobs",title:"The export that times out",tags:["async request-reply","long jobs","downloads"],
  blurb:"5,000 rows in two seconds is fine. 200,000 rows in four minutes is not.",
  concepts:[
    {name:"Asynchronous request-reply",text:"A long job returns a job id straight away. The client polls a status endpoint until the result is ready.",link:{label:"Azure patterns: Async Request-Reply",href:MS+"async-request-reply"}},
    {name:"Results go to storage",text:"The worker writes the finished file to object storage. The user downloads it from there, not through your application.",link:{label:"AWS S3: Presigned URLs",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html"}},
    {name:"Heavy reads off a follower",text:"A four-minute scan belongs on a replica, not on the box taking writes.",link:{label:"PostgreSQL: High availability and replication",href:PG+"high-availability.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"Export this month's orders.",
    scenario:"Finance wants a CSV of the month's orders. That is about 5,000 rows and the query takes two seconds. The user clicks Export and waits.",
    numbers:[["Rows per export","~5,000"],["Build time","~2 s"],["Proxy timeout","30 s"],["Exports","~40 / day"]],
    constraint:"Two seconds is inside the timeout and the user is still looking at the screen.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service builds the file.",test:function(g){return g.has("service");}},
      {id:"read",w:2,label:"It reads the orders.",test:function(g){return g.edge("service","db");}},
      {id:"in",w:2,label:"The request comes from the client.",test:function(g){return g.edge("client","service");}},
      {id:"back",w:2,label:"The file goes back in the response.",test:function(g){return g.edge("service","client");}}
    ],
    review:[{q:"Why build it inline?",options:[
      {t:"The file is small enough to hold in memory.",why:"True at 5,000 rows. That is a reason this works, not a reason to choose it."},
      {t:"Two seconds is well inside the timeout, the user is waiting anyway, and there is no job to track.",ok:true,why:"Going async costs you somewhere to keep job status, a status endpoint, and a client that polls."},
      {t:"Finance only runs it a few times a week.",why:"Low volume means the inline build costs you little. It is not why two seconds is acceptable."}
    ]},
    {q:"Finance asks for XLSX instead of CSV. What changes?",options:[
      {t:"The format. The shape of this design does not depend on it.",ok:true,why:"Telling apart the requirements that change the design from the ones that do not is most of the job."},
      {t:"You need a worker, because XLSX is slower to build.",why:"It is slower. Two seconds becoming four is still well inside the budget."},
      {t:"You need object storage, because XLSX files are bigger.",why:"Only once the file outlives the request. At 5,000 rows it does not."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"The work happens inside the request. You are relying on it finishing before the proxy gives up."
  },
  {
    name:"Make it scale",xp:70,
    goal:"Two hundred thousand rows, four minutes, dead at thirty seconds.",
    scenario:"Finance now exports the full order history. The request builds the file in memory and streams it back, the proxy kills it at 30 seconds, and the web worker holding it is pinned the whole time.",
    numbers:[["Rows per export","up to 200,000"],["Build time","~4 minutes"],["Proxy timeout","30 seconds"],["File size","40-90 MB"],["Acceptable wait","minutes, if told"]],
    constraint:"The request that starts an export must return in under a second.",
    allowed:["client", "service", "queue", "worker", "replica", "objstore", "cache"],
    checks:[
      {id:"queue",w:2,label:"A queue holds the pending export.",test:function(g){return g.has("queue");}},
      {id:"enq",w:2,label:"The service enqueues the job.",test:function(g){return g.edge("service","queue");}},
      {id:"worker",w:2,label:"A worker builds the file.",test:function(g){return g.edge("queue","worker");}},
      {id:"fast",w:2,label:"The request returns immediately with a job id.",why:"Accepting the work and doing the work are two different jobs.",
        test:function(g){return g.edgeIn("service","client",["returns","job status"]);},
        near:function(g){return g.edge("service","client")?"The reply link is there but unlabelled. Label it so it is clear what comes back.":"";}},
      {id:"ask",w:2,label:"The client can ask whether the job is done.",
        why:"You handed back an id. Something has to answer questions about it, or the id is useless.",
        test:function(g){return g.edgeIn("client","service",["polls","job status"]);},
        near:function(g){return "Nothing in this drawing lets the client find out the export finished.";}},
      {id:"jobstore",w:2,label:"Job status is written where the service can read it.",
        why:"The worker knows the job finished. The service answers the poll. They need somewhere in common.",
        test:function(g){
          var w=g.edge("worker","cache")||g.edge("worker","db");
          var r=g.edge("service","cache")||g.edge("service","db");
          return w&&r;},
        near:function(g){
          if(g.edge("worker","cache")||g.edge("worker","db"))return "The worker records status, but the service never reads it.";
          return "Nothing records that the job finished.";}},
      {id:"store",w:2,label:"The worker writes the file to object storage.",why:"Ninety megabytes does not belong in a response body or a database row.",
        test:function(g){return g.edge("worker","objstore");}},
      {id:"dl",w:2,label:"The user downloads from storage.",test:function(g){return g.edge("objstore","client");}},
      {id:"order",w:2,label:"Nothing builds the file inside the request.",why:"If the service can reach the file without the queue, you still have a four-minute request.",
        test:function(g){return g.onlyVia("service","objstore","queue");}},
      {id:"replica",w:2,label:"The four-minute scan does not run on the write primary.",
        why:"A four-minute scan on the primary slows down every customer write while it runs.",
        test:function(g){return g.edge("worker","replica");}}
    ],
    traps:[
      {id:"nocdn",label:"No CDN. Nobody downloads the same export twice.",test:function(g){return !g.has("cdn");}},
      {id:"nodlq",label:"No dead-letter queue. A failed export is retried by a human clicking the button again.",
        test:function(g){return !g.has("dlq");}}
    ],
    review:[
      {q:"Why does the worker write to storage instead of returning the CSV?",options:[
        {t:"A 90 MB response would be a slow download anyway.",why:"It would, and it is the same 90 MB either way. The reason is that there is nobody left to reply to."},
        {t:"The worker has no connection to the user. The request that started the job ended minutes ago.",ok:true,why:"Once you go async there is nobody left to reply to."},
        {t:"Storage lets them fetch the file again if the download drops.",why:"A real benefit. Not the reason the worker cannot simply return it."}
      ]},
      {q:"How does the user learn it is ready?",options:[
        {t:"The client polls a status endpoint with the job id until it returns a download link.",ok:true,why:"Polling is the simple answer. A webhook or a push is the same idea with more machinery."},
        {t:"The original request stays open until the file is built.",why:"That is the design being replaced, and the proxy kills it at 30 seconds."},
        {t:"The worker emails them a link when it finishes.",why:"A perfectly good product decision, and it still needs the job status written down somewhere. Polling is the mechanism underneath it."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:170},{id:"s2",type:"service",x:200,y:170},
        {id:"s3",type:"queue",x:380,y:30},{id:"s4",type:"worker",x:600,y:30},
        {id:"s5",type:"replica",x:620,y:170},{id:"s6",type:"objstore",x:380,y:330},
        {id:"s7",type:"cache",x:200,y:330}],
      edges:[{from:"s1",to:"s2",label:"polls"},{from:"s2",to:"s1",label:"job status"},
        {from:"s2",to:"s3",label:"enqueue"},{from:"s3",to:"s4",label:"consumes"},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s4",to:"s7",label:"job status"},{from:"s2",to:"s7",label:"reads"},
        {from:"s6",to:"s1",label:"serves"}]},
    debrief:"Two jobs were mixed together: taking the request, and doing the work. Split apart you get a reply in milliseconds, a job you can retry, and a file the user pulls from storage."
  }]
},

{
  id:"hot-counters",title:"Counting page views",tags:["write amplification","batching","good enough"],
  blurb:"One database write per view is fine at 200 a day. At 9,000 a second it takes the database down.",
  concepts:[
    {name:"Write amplification",text:"One user action becomes one database write, and they all hit the same few rows. At nine thousand a second that is the whole database.",link:{label:"PostgreSQL: Concurrency control",href:PG+"mvcc.html"}},
    {name:"Buffer, then flush",text:"Increment in memory and flush an aggregate on a timer. Nine thousand writes a second becomes one write every few seconds per article.",link:{label:"Azure patterns: Materialized View",href:MS+"materialized-view"}},
    {name:"Exact or good enough",text:"Ask what the number is for. A view count 0.5% low costs nothing. A balance 0.5% low is fraud.",link:{label:"Google SRE: Service level objectives",href:SRE+"service-level-objectives/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"Show a view count on each article.",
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
    goal:"Nine thousand writes a second on fifty hot rows.",
    scenario:"The site took off. Every view still runs the same UPDATE, now 9,000 times a second and contending on a handful of rows. The primary spends more time on counters than on anything else.",
    numbers:[["Page views","780M / month"],["Peak writes","9,000 / s"],["Articles","240,000"],["Hot at any moment","~50"],["Flush to the database","every 10 seconds"],["Count freshness","2 minutes is fine"],["Accuracy needed","within 1%"]],
    constraint:"The count may lag two minutes and be up to 1% off.",
    allowed:["client", "service", "cache", "worker", "db"],
    checks:[
      {id:"buf",w:2,label:"A memory store takes the increment.",test:function(g){return g.has("cache");}},
      {id:"inc",w:2,label:"The service increments there, not in the database.",why:"An increment in memory costs microseconds and takes no row lock.",
        test:function(g){return g.edge("service","cache","writes");},
        near:function(g){return g.edge("service","cache")?"Set that link's label to writes. The increment is a write.":"";}},
      {id:"worker",w:2,label:"Something drains the buffer on a timer.",test:function(g){return g.has("worker");}},
      {id:"drain",w:2,label:"The drain reads the buffer.",test:function(g){return g.edge("worker","cache");}},
      {id:"flush",w:2,label:"The drain writes the aggregate to the database.",why:"One flush per article every few seconds instead of one write per view.",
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
      {q:"The memory store restarts and loses the un-flushed counts.",options:[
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
  }]
},

{
  id:"flaky-dependency",title:"When someone else's API breaks",tags:["timeouts","circuit breaker","fallback"],
  blurb:"Calling their API during checkout is fine at 2 a minute. At 40 a second it takes your site down.",
  concepts:[
    {name:"Timeouts and bulkheads",text:"A call with no timeout takes on the other system's worst day. Set one, and stop the waiting calls from using every thread.",link:{label:"Azure patterns: Bulkhead",href:MS+"bulkhead"}},
    {name:"Circuit breaker",text:"After a run of failures, stop calling and fail fast. Retrying a dead dependency adds load to it and latency to you.",link:{label:"Azure patterns: Circuit Breaker",href:MS+"circuit-breaker"}},
    {name:"Cached fallback",text:"Rates change monthly and may be a day stale. A cached copy turns an outage into a slightly old number.",link:{label:"AWS: Caching challenges and strategies",href:AWS+"caching-challenges-and-strategies/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"Show shipping rates at checkout.",
    scenario:"A small shop. Two checkouts a minute. A third-party API returns shipping rates in about 180 ms and you need the number on the page.",
    numbers:[["Checkouts","2 / min"],["Rates API p50","180 ms"],["Rates API errors","rare"],["Page budget","1 s"]],
    constraint:"Call it directly. Set a timeout and move on.",
    allowed:["client","service","db","external"],
    checks:[
      {id:"svc",w:2,label:"A checkout service.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"It calls the rates provider.",test:function(g){return g.edge("service","external");}},
      {id:"order",w:2,label:"The order is written.",test:function(g){return g.edge("service","db");}},
      {id:"nokey",w:2,label:"The client does not call the provider itself.",why:"Your API key would be sitting in the browser.",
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
    goal:"Their p99 is twelve seconds and your site is down.",
    scenario:"Checkout now runs at 40 req/s. When the rates API slows, checkout threads pile up waiting and the whole site stops responding, including pages that never needed rates.",
    numbers:[["Checkout loads","40 req/s peak"],["Rates API p50","180 ms"],["Rates API p99","12,000 ms"],["Rates API errors","2%"],["Rates change","a few times a month"],["Acceptable staleness","24 hours"]],
    constraint:"You need the answer inside the request. A queue does not help here.",
    allowed:["client", "service", "cache", "external", "db", "worker"],
    checks:[
      {id:"cache",w:2,label:"A cache holds the last good rates.",test:function(g){return g.has("cache");}},
      {id:"readfirst",w:2,label:"Checkout reads the cache.",why:"A rate from yesterday beats a page that never loads.",
        test:function(g){return g.edge("service","cache");}},
      {id:"fill",w:2,label:"The rate the provider returns is written into the cache.",
        why:"A cache nothing writes to is empty, and an empty cache is no fallback at all.",
        test:function(g){return g.edge("service","cache","writes")||g.edge("worker","cache","writes");},
        near:function(g){return g.has("cache")?"Nothing puts the provider's answer into the cache.":"";}},
      {id:"call",w:2,label:"Something still calls the provider.",
        why:"Two answers work. Checkout calls it and serves the cached rate when the call fails, or a worker refreshes the cache on a timer and checkout never calls it at all.",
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
  }]
},

{
  id:"gateway",title:"Too many calls per screen",tags:["composition","gateway","mobile"],
  blurb:"One service and three calls is fine. Four services and fourteen calls takes four seconds.",
  concepts:[
    {name:"Gateway aggregation",text:"One request to a gateway that fans out in parallel inside the datacentre, where a hop costs 2 ms, and returns one response.",link:{label:"Azure patterns: Gateway Aggregation",href:MS+"gateway-aggregation"}},
    {name:"Backend for frontend",text:"A gateway shaped for one client returns the fields that screen needs, not everything each service knows.",link:{label:"Azure patterns: Backends for Frontends",href:MS+"backends-for-frontends"}},
    {name:"Where the time goes",text:"Fourteen sequential 300 ms round trips is four seconds of network, not four seconds of work.",link:{label:"MDN: Understanding latency",href:MDN+"Performance/Guides/Understanding_latency"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    goal:"One app, one service, one screen.",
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
    goal:"The screen now needs four services.",
    scenario:"Profile, orders, recommendations and notifications are separate services now. The app makes 14 requests, some depending on earlier ones, and the screen takes four seconds to fill.",
    numbers:[["Calls per screen","14"],["Mobile round trip","~300 ms"],["Time to full screen","4,000 ms"],["Backing services","4"],["Payload actually used","~18%"],["Target","one request, under 800 ms"]],
    constraint:"The services stay as they are. Change what the client talks to.",
    allowed:["client", "gateway", "service", "cache"],
    checks:[
      {id:"gw",w:2,label:"A gateway sits in front.",test:function(g){return g.has("gateway");}},
      {id:"one",w:2,label:"The client makes one call, to the gateway.",test:function(g){return g.edge("client","gateway");}},
      {id:"keep",w:2,label:"The services are still there.",why:"This is a new front door, not a rewrite.",
        test:function(g){return g.count("service")>=3;}},
      {id:"fan",w:2,label:"The gateway fans out to them.",test:function(g){return g.edgeCount("gateway","service")>=3;},
        near:function(g){return g.has("gateway")&&g.edgeCount("gateway","service")>0?"The gateway only reaches some of the services.":"";}},
      {id:"only",w:2,label:"The client no longer calls services directly.",why:"That is the whole change. One mobile round trip instead of fourteen.",
        test:function(g){return g.onlyVia("client","service","gateway");}},
      {id:"cache",w:1,label:"A short cache on the composed response.",why:"The same screen for the same user a second later is the same bytes.",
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
  }]
},

{
  id:"chat",level:"mid",title:"Chat",tags:["real-time","fan-out","presence"],
  blurb:"Polling is right for 40 colleagues. 50,000 open connections is a different system.",
  concepts:[
    {name:"Polling before pushing",text:"Polling is a loop you already understand. It stops working when the empty replies cost more than the messages.",link:{label:"MDN: Server-sent events",href:MDN+"API/Server-sent_events"}},
    {name:"Socket server",text:"Open sockets are state. Keep them in a tier whose only job is holding connections, so you can still restart the app tier.",link:{label:"MDN: The WebSocket API",href:MDN+"API/WebSockets_API"}},
    {name:"Fan-out and presence",text:"One message goes to many people, some of them offline. The ones online get it now. The rest is background work.",link:{label:"Azure patterns: Publisher-Subscriber",href:MS+"publisher-subscriber"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:40,judgeWeight:0.45,
    goal:"Chat for one team of forty.",
    scenario:"One workspace, one office. People want to send messages and see history when they open the app. Eight people are typically online at once.",
    numbers:[["Users","40"],["Concurrent","~8"],["Messages","600 / day"],["Poll interval","3 s"],["Resulting load","~3 req/s"],["History","kept forever"]],
    constraint:"The client asks every three seconds. Do not open a socket for eight people.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service handles send and fetch.",test:function(g){return g.has("service");}},
      {id:"store",w:2,label:"Messages are stored durably.",test:function(g){return g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")?"Label that link writes. Messages have to survive a restart.":"";}},
      {id:"poll",w:2,label:"The client talks to the service.",test:function(g){return g.edge("client","service");}},
      {id:"back",w:2,label:"New messages come back on the poll.",test:function(g){return g.edge("service","client");}}
    ],
    review:[{q:"Why is polling every three seconds acceptable here?",options:[
      {t:"Eight people polling every three seconds is under three requests a second, and a message is at most three seconds late.",ok:true,why:"Polling costs you one endpoint. Sockets cost you a socket server to run and keep up."},
      {t:"Polling works through every proxy and balancer with no configuration.",why:"True, and a real reason teams start there. It is not why it is acceptable here. The request volume is."},
      {t:"Not everyone leaves the tab open, so the real poll rate is lower than that.",why:"Probably true, and the arithmetic already works even if all forty did."}
    ]},
    {q:"Where does the message history live?",options:[
      {t:"In the database. It is the only copy, and forty people will not trouble it.",ok:true,why:"Chat is written once and read many times. That is a database table."},
      {t:"In the service's memory, since the team is small.",why:"A deploy loses the conversation. People notice."},
      {t:"On the clients, with the server relaying between them.",why:"That works until someone opens it on a new laptop and has no history."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"Three blocks and a three-second delay nobody notices. Polling is a good answer until the empty replies outnumber the useful ones."
  },
  {
    name:"Make it scale",xp:90,
    goal:"Fifty thousand people connected at once.",
    scenario:"The product is public. Polling now means 16,000 requests a second that mostly answer nothing. Messages must arrive in under half a second, offline members need a push notification, and history goes back two years.",
    numbers:[["Concurrent connections","50,000"],["Messages","1.2M / day"],["Peak","400 msg/s"],["Recipients per message","~12"],["Delivery target","under 500 ms"],["History","2 years"]],
    constraint:"Messages are durable before they are delivered. Offline recipients still get a push.",
    allowed:["client", "lb", "conn", "service", "cache", "db", "queue", "worker", "external"],
    checks:[
      {id:"gw",w:2,label:"A socket server holds the open connections.",why:"Fifty thousand sockets is state. Keep it out of the tier you redeploy every day.",
        test:function(g){return g.has("conn");}},
      {id:"lb",w:1,label:"A load balancer in front of it.",test:function(g){return g.has("lb");}},
      {id:"via",w:2,label:"Live messages go out through the socket server.",
        why:"Only the tier holding the socket can push. The app tier has nothing to write to.",
        test:function(g){return g.edge("conn","client");},
        near:function(g){return g.has("conn")?"The socket server is drawn but nothing is delivered through it.":"";}},
      {id:"durable",w:2,label:"The message is written before it is delivered.",why:"A message that exists only in a socket buffer is a message you will lose.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"presence",w:2,label:"Presence and recent history sit in memory.",why:"Who is online changes constantly and is worthless after a restart.",
        test:function(g){return g.edge("service","cache");}},
      {id:"fanout",w:2,label:"Fan-out leaves the send path.",why:"Twelve recipients should not make the sender wait for twelve deliveries.",
        test:function(g){return g.edge("service","queue");}},
      {id:"worker",w:2,label:"A worker consumes the fan-out.",test:function(g){return g.link("queue","worker");}},
      {id:"push",w:2,label:"Offline members get a push through a provider.",test:function(g){return g.edge("worker","external");}},
      {id:"down",w:1,label:"The fan-out reaches the socket server.",
        why:"The worker knows who to deliver to. The socket server knows how.",
        test:function(g){return g.edge("worker","conn")||g.edge("service","conn");}}
    ],
    traps:[
      {id:"noobj",label:"No object storage. Attachments are not in this scenario.",test:function(g){return !g.has("objstore");}},
      {id:"nocdn",label:"No CDN. Messages are not static files.",test:function(g){return !g.has("cdn");}}
    ],
    review:[
      {q:"Why does polling stop working at this size?",options:[
        {t:"Fifty thousand clients at one poll every three seconds is around 16,000 requests a second, nearly all of them returning nothing.",ok:true,why:"You pay full request cost for an empty answer, and you still have up to three seconds of delay."},
        {t:"Three seconds of delay is too long once a room is busy.",why:"It was three seconds at forty people and acceptable. The delay did not change. The volume did."},
        {t:"You would buy a lot more web servers just to absorb the polls.",why:"True, and that is the bill rather than the reason. You would be buying servers to return empty answers."}
      ]},
      {q:"A recipient is offline when the message is sent. What happens?",options:[
        {t:"The message is dropped, and they will not see it.",why:"It was written to the store before delivery was attempted, so it is still there."},
        {t:"It is already durable, so the worker sends a push notification and they read it from history on reconnect.",ok:true,why:"Writing it down first is what makes being offline an ordinary case instead of a special one."},
        {t:"The socket server holds it in memory until they return.",why:"That turns a stateless tier into a mailbox, and a restart loses the mail."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:190},{id:"s2",type:"lb",x:170,y:190},
        {id:"s3",type:"conn",x:320,y:190},{id:"s4",type:"service",x:470,y:190},
        {id:"s5",type:"cache",x:620,y:40},{id:"s6",type:"db",x:620,y:190},
        {id:"s7",type:"queue",x:470,y:340},{id:"s8",type:"worker",x:620,y:340},
        {id:"s9",type:"external",x:320,y:340}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s6",label:"writes"},{from:"s4",to:"s5",label:"reads"},
        {from:"s4",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s9",label:"sends"},{from:"s8",to:"s3",label:"pushes"},
        {from:"s3",to:"s1",label:"serves"}]},
    debrief:"Write it down first, deliver it second. The socket server holds the sockets, the app tier stays safe to restart, and the slow part of delivery goes to a worker where nobody is waiting."
  }]
}
];

var FUNDAMENTALS=[
  {id:"f-orphan",w:1,label:"Every block is connected to something.",why:"A block with no links is a note, not part of the system.",
    test:function(g){return g.blocks.length>0&&g.orphans().length===0;},
    near:function(g){var o=g.orphans();return o.length?o.length+" block"+(o.length>1?"s are":" is")+" floating with no links.":"";}},
  {id:"f-clientdb",w:1,label:"No client reaches the database or the cache directly.",
    why:"Clients talk to services. Services talk to data. Object storage with a signed URL is the exception, and it is deliberate.",
    test:function(g){return !g.edge("client","db")&&!g.edge("client","replica")&&
      !g.edge("client","standby")&&!g.edge("client","cache");}},
  {id:"f-replwrite",w:2,label:"No writes go to a follower.",
    why:"A follower only follows. Writing to it loses the data without an error.",
    test:function(g){
      return !g.edges.some(function(e){
        var t=g.type(e.to);
        return (t==="replica"||t==="standby")&&(e.label==="writes"||e.label==="invalidate");});},
    near:function(g){
      var e=g.edges.filter(function(x){
        var t=g.type(x.to);return (t==="replica"||t==="standby")&&x.label==="writes";})[0];
      return e?"One link writes into the follower. Writes go to the primary.":"";}},
  {id:"f-reploop",w:2,label:"Replication runs one way, primary to follower.",
    why:"Two replication arrows between the same pair is a loop, not a design.",
    test:function(g){return !(g.edge("db","replica")&&g.edge("replica","db"))&&
      !(g.edge("db","standby")&&g.edge("standby","db"));}},
  {id:"f-cachesink",w:1,label:"The cache does not write to the database.",
    why:"The cache is filled from the database. Data flows the other way.",
    test:function(g){return !g.edge("cache","db")&&!g.edge("cache","replica")&&!g.edge("cache","standby");}}
];

var TRACKS=[
  {name:"Mid",note:"One hard constraint each.",
   items:[
     {t:"Idempotent webhook receipt",s:"The payment provider delivers the same charge event three times. The ledger must not credit it three times."},
     {t:"Zero-downtime schema change",s:"Add a NOT NULL column to a 400 million row table while the site keeps serving."},
     {t:"Search your own catalogue",s:"LIKE '%chair%' over two million rows takes nine seconds. Replace it and keep the index in step."},
     {t:"Scheduled and recurring work",s:"Nightly billing that must not run twice, must catch up after a six-hour outage, and must not stampede at midnight."},
     {t:"Multi-tenant isolation",s:"One schema, 400 customers. One of them now needs their data held in the EU."},
     {t:"Finding out what broke",s:"Two percent of requests fail and nobody can say which dependency. Logs, traces, an SLO and an alert that means something."}
   ]},
  {name:"Senior",note:"A system already runs. Change it without breaking it.",
   items:[
     {t:"Overselling the last unit",s:"Checkout works and Black Friday oversold 240 items. Add reservation without holding a lock through a ten-minute checkout."},
     {t:"Carving orders out of the monolith",s:"One app, one database, forty engineers. Move orders into their own service with no downtime and no distributed transaction."},
     {t:"The ledger stopped balancing",s:"Payments, refunds and chargebacks are written by three different code paths and disagree with the bank file by four thousand a month. Rebuild it as a ledger without freezing payments."},
     {t:"One region, and it went down",s:"You run in one region with a nightly backup in another. The business now wants at most fifteen minutes of data loss. Change what you run, and say who declares the failover."},
     {t:"The event five teams depend on",s:"A field in your order-placed event has to change shape. Five teams consume it and two of them you cannot deploy with."},
     {t:"The bill tripled",s:"Traffic doubled and the bill tripled. The logging pipeline is sixty percent of it. Cut the cost without losing what you need at three in the morning."}
   ]}
];


var BADGES=[
  {id:"first",mark:"01",name:"First build",desc:"Pass one stage.",test:function(s){return passedStages()>0;}},
  {id:"simple",mark:"=",name:"Right-sized",desc:"Pass a Make it work stage with no traps broken.",test:function(s){return !!s.flags.sized;}},
  {id:"defend",mark:"?",name:"Defended it",desc:"Every review question right on one stage.",test:function(s){
    for(var k in s.results){var st=s.results[k].stages||{};for(var i in st){if(st[i].judge===1)return true;}}return false;}},
  {id:"nohints",mark:"!",name:"Unassisted",desc:"Three stars on a stage with no hint opened.",test:function(s){
    for(var k in s.results){var st=s.results[k].stages||{};for(var i in st){if(st[i].stars===3&&!st[i].hints)return true;}}return false;}},
  {id:"track",mark:"J",name:"Junior track",desc:"Pass every Junior exercise.",test:function(s){return juniorDone();}}
];

var HINTS={
  "short-links":[["Three blocks is the whole answer. Client, service, database.","Resist the cache. Read the clicks-per-day number again."],
                 ["900 codes absorb 40,000 clicks. Put something in front of the database.","A miss still has to reach the database. That is the service's own read."]],
  "availability":[["One service, one database, one link each way.","Nothing here needs a balancer yet. Twenty people, lunchtime deploys."],
                  ["Two instances behind a balancer, and nothing reaching them except through it.","Sessions have to move somewhere both instances can read."]],
  "photo-storage":[["The bytes go to object storage, the row goes to the database.","Keep it to four blocks."],
                   ["Let the service hand back an upload URL and have the client PUT the file itself.","2.1M daily reads of immutable files is a CDN's job."]],
  "gateway":[["One service, one database. That is the exercise.","The right answer is to add nothing."],
             ["One call from the client, four from the gateway.","Check that the client cannot reach a service except through the gateway."]],
  "rate-limiting":[["One instance, one database. The counter is in the process, which you cannot draw.","Exactly one service block."],
                   ["Four counters in four processes means the limit is four times what you set.","Draw the rejection as well as the check. The client needs the 429."]],
  "async-work":[["Service writes the user, service calls the provider. Both inline.","Four blocks."],
                ["The service should finish once the user row is committed.","Add the failure destination. Retries, then somewhere a human looks."]],
  "long-jobs":[["Build it in the request and return it. Three blocks.","Draw the response going back."],
               ["Return a job id immediately, then let a worker build the file.","The file goes to storage and the user downloads it from there."]],
  "hot-counters":[["One UPDATE per view, straight to the database.","Label that link writes."],
                  ["Ask what it costs you to lose the last few seconds of counts. Usually nothing.",
                   "Increment somewhere cheap, flush the total on a timer.","The per-view database write has to disappear completely."]],
  "read-scaling":[["Client, service, database. Label the read.","Nothing is straining. Add nothing."],
                  ["Two moves: a replica for the read load, a cache in front of it.","A 30-second promise means the write path has to clear the key."]],
  "flaky-dependency":[["Call the provider from the service and write the order. Four blocks.","The browser must never hold your API key."],
                      ["Decide what the shopper sees while the provider is down. That decision is what is graded.",
                       "The cache has to answer back, not just be read.","A queue is the wrong tool. Someone is waiting for this number."]],
  "chat":[["Client polls the service, service writes to the database and answers.","Three blocks."],
          ["Sockets live in their own tier, in front of the app.","Write the message first, then fan out to recipients through a queue."]]
};
