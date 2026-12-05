/* ===================== stage 3: something changed around the system =====================
   Not a bug you introduced. The kind of pressure that actually arrives: a provider changes
   their contract, infrastructure moves, the bill changes, security asks a new question,
   or the product quietly grew a feature nobody designed for. The system already works.
   Change it without rebuilding it. */

var S3={

"short-links":{
  name:"Keep it running",xp:90,
  goal:"Links became editable and nobody told you.",
  scenario:"Marketing shipped an edit button last sprint. A campaign link was pointed at the wrong landing page, someone fixed it in ten seconds, and the old destination kept being served for another eleven minutes. Support took forty calls.",
  numbers:[["Edits","~15 / day"],["Clicks","40,000 / day"],["Observed staleness","up to 11 minutes"],["Allowed staleness","a few seconds"],["Cache hit ratio","97%"]],
  constraint:"Keep the cache. Draw what happens when someone edits a link.",
  checks:[
    {id:"cache",w:2,label:"The cache is still there.",
      why:"Deleting the cache does fix the staleness. It also puts 40,000 clicks a day back on the database.",
      test:function(g){return g.has("cache");}},
    {id:"read",w:2,label:"Clicks still read the cache first.",test:function(g){return g.edge("service","cache");}},
    {id:"write",w:2,label:"The edit is written to the database.",test:function(g){return g.edge("service","db","writes");}},
    {id:"inv",w:2,label:"Editing a link clears the cached copy.",
      why:"This single link is the whole fix. Without it the cache is a copy nobody can correct.",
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
},

"availability":{
  name:"Keep it running",xp:95,
  goal:"The app tier is redundant. The database is not.",
  scenario:"The app survived a bad deploy last month because there are two instances. On Tuesday the database host failed. The site was down for forty minutes while a backup restored, and finance asked what the plan was. There wasn't one.",
  numbers:[["App instances","2"],["Database hosts","1"],["Tuesday's outage","41 minutes"],["Restore time from backup","35-50 minutes"],["Acceptable now","under 5 minutes"],["Acceptable data loss","under 1 minute"]],
  constraint:"Do not add app instances. They were never the problem.",
  checks:[
    {id:"keep",w:2,label:"The two app instances and the balancer are still there.",
      test:function(g){return g.has("lb")&&g.count("service")>=2;}},
    {id:"replica",w:2,label:"A second copy of the database exists.",
      why:"You cannot fail over to a backup file. You can fail over to a running follower.",
      test:function(g){return g.has("standby")||g.has("replica");}},
    {id:"repl",w:2,label:"Replication from the primary into it is drawn.",
      why:"That arrow is the difference between a second live copy and a spare machine.",
      test:function(g){return g.edge("db","standby")||g.edge("db","replica");},
      near:function(g){return (g.has("standby")||g.has("replica"))?"The follower is on the canvas with nothing flowing into it.":"";}},
    {id:"writes",w:2,label:"Writes still go to the primary.",test:function(g){return g.edge("service","db","writes");}},
    {id:"session",w:1,label:"Sessions are still in the shared store.",test:function(g){return g.has("cache");}}
  ],
  traps:[
    {id:"noextra",label:"No third app instance. The app tier was already redundant.",
      test:function(g){return g.count("service")<=2;}},
    {id:"noqueue",label:"No queue. Nothing here became asynchronous.",test:function(g){return !g.has("queue");}}
  ],
  review:[
    {q:"A nightly backup already existed. Why was it not enough?",options:[
      {t:"Restoring it takes forty minutes and loses up to a day. The new targets are five minutes and one minute.",ok:true,
       why:"A backup is for losing the data. A replica is for losing the machine. You need both, on different days."},
      {t:"A backup runs once a night, so a crash in the afternoon loses the whole day.",
       why:"That is the data-loss half, and the target it misses by most is the other one: forty minutes to restore against five to be back up."},
      {t:"Backups do not capture schema changes.",
       why:"They do. Speed and data loss are what failed the requirement."}
    ]},
    {q:"Who should decide to fail over to the replica?",options:[
      {t:"A person, with a written runbook, because promoting a follower is hard to undo.",ok:true,
       why:"Automatic failover on a flaky health check gives you two primaries and a data merge nobody wants."},
      {t:"Automatically, the moment a health check fails.",
       why:"Defensible for stateless tiers and dangerous for a database. A network blip then costs you a split brain."},
      {t:"Nobody. The replica should take writes continuously.",
       why:"That is multi-primary, which is a far bigger decision than the one in front of you."}
    ]}
  ],
  solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"lb",x:180,y:190},
      {id:"s3",type:"service",x:350,y:70},{id:"s4",type:"service",x:350,y:300},
      {id:"s5",type:"cache",x:530,y:70},{id:"s6",type:"db",x:530,y:300},
      {id:"s7",type:"replica",x:640,y:180}],
    edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
      {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"reads"},
      {from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"},
      {from:"s6",to:"s7",label:"replicates"}]},
  debrief:"Two of something protects that one tier and nothing else. Look down the diagram for the box you only have one of."
},

"photo-storage":{
  name:"Keep it running",xp:95,
  goal:"The CDN contract changed and the bill went up four times.",
  scenario:"Your CDN moved to per-gigabyte egress billing. The gallery shows 60 thumbnails a page and every one of them is the full 8 MB original, scaled down in the browser. Nobody noticed while egress was flat-rate.",
  numbers:[["Originals","8 MB average"],["Thumbnail shown at","320 px"],["Gallery views","410,000 / day"],["Egress now","41 TB / month"],["Egress if resized","1.2 TB / month"],["New rate","per GB"]],
  constraint:"Keep direct uploads and keep the CDN. The original must still be kept.",
  checks:[
    {id:"keep",w:2,label:"Clients still upload straight to object storage.",
      test:function(g){return g.edge("client","objstore");}},
    {id:"worker",w:2,label:"Something resizes the image after it lands.",
      why:"Resizing is slow and bursty. It does not belong in the upload request, and the upload no longer goes through you anyway.",
      test:function(g){return g.has("worker");}},
    {id:"trigger",w:2,label:"The upload itself starts that work.",
      why:"The client may close the tab the moment the PUT finishes. Something on your side has to notice the object arrived.",
      test:function(g){return g.edge("objstore","queue")||g.edge("objstore","worker")||g.edge("objstore","service");},
      near:function(g){return g.has("worker")?"The worker is drawn, and nothing tells it a new photo exists.":"";}},
    {id:"consume",w:2,label:"The worker picks the job up.",test:function(g){return g.link("queue","worker")||g.edge("objstore","worker");}},
    {id:"write",w:2,label:"The resized version is written back to storage.",
      test:function(g){return g.edge("worker","objstore");}},
    {id:"cdn",w:2,label:"The CDN still serves the gallery.",test:function(g){return g.has("cdn")&&g.edge("cdn","client");}},
    {id:"meta",w:1,label:"The database still holds the metadata.",test:function(g){return g.edge("service","db");}}
  ],
  traps:[
    {id:"noproxy",label:"The upload still does not pass through your service.",
      test:function(g){return !g.edge("client","service","uploads");}},
    {id:"nodb",label:"No image bytes in the database. That has not changed.",
      test:function(g){return !g.edge("worker","db")||g.has("objstore");}}
  ],
  review:[
    {q:"Why resize after the upload rather than during it?",options:[
      {t:"The client uploads straight to storage, so there is no request of yours to do it in.",ok:true,
       why:"The design you chose last stage decided this one for you. That is normal. Earlier choices narrow later ones."},
      {t:"Because resizing is CPU-heavy.",
       why:"It is, and that would be an argument for a worker even if you did control the request. It is not the binding reason here."},
      {t:"Because the original must be kept.",
       why:"True, and you can keep both either way. Not the reason."}
    ]},
    {q:"Resizing on the fly at the CDN edge is also an option. What does it cost?",options:[
      {t:"You pay per transformation and you are deeper into one vendor's product.",ok:true,
       why:"A real and often correct answer. The trade is operational simplicity now against a bill and a dependency that is hard to leave."},
      {t:"You cannot add a new size later without re-uploading the originals.",
       why:"The opposite. A new size is a new URL and nothing to regenerate. That flexibility is what the per-transformation bill is for."},
      {t:"Nothing extra. The CDN resizes on the first request and caches the result.",
       why:"That is how it works, and it is not free: you are billed per transformation, and leaving that vendor later is a project."}
    ]}
  ],
  solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"service",x:200,y:40},
      {id:"s3",type:"objstore",x:200,y:320},{id:"s4",type:"db",x:400,y:40},
      {id:"s5",type:"cdn",x:620,y:190},{id:"s6",type:"queue",x:400,y:320},
      {id:"s7",type:"worker",x:600,y:320}],
    edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
      {from:"s1",to:"s3",label:"uploads"},{from:"s2",to:"s4",label:"writes"},
      {from:"s3",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
      {from:"s7",to:"s3",label:"writes"},{from:"s3",to:"s5",label:""},
      {from:"s5",to:"s1",label:"serves"}]},
  debrief:"A price change from a supplier is a design change. Nothing was wrong on Monday. The rate moved, and the same diagram became the expensive one."
},

"read-scaling":{
  name:"Keep it running",xp:100,
  goal:"Bulk edits and a stale cache that refills itself wrong.",
  scenario:"Merchandising shipped a bulk price import. After each run the cache is cleared correctly, then the next page view refills it from the read replica, which is twenty seconds behind mid-import. The old price goes straight back into the cache and sits there.",
  numbers:[["Bulk imports","3 / day"],["Products per import","up to 2,000"],["Replication lag during import","15-25 s"],["Cache TTL","10 minutes"],["Price freshness required","30 seconds"],["Reported wrong prices","60+ per import"]],
  constraint:"Keep the replica and keep the cache. What has to change is where the cache refills from.",
  checks:[
    {id:"cache",w:2,label:"The cache is still in front of the reads.",test:function(g){return g.edge("service","cache");}},
    {id:"inv",w:2,label:"A write still clears the cached product.",test:function(g){return g.edge("service","cache","invalidate");}},
    {id:"primary",w:2,label:"The refill after a write reads the primary, not the replica.",
      why:"The only copy guaranteed to have the new price is the one it was written to.",
      test:function(g){return g.edge("service","db","reads");},
      near:function(g){return g.edge("service","replica")?"Every read path still goes to the follower, including the one that repopulates the cache.":"";}},
    {id:"writes",w:2,label:"Writes still go to the primary.",test:function(g){return g.edge("service","db","writes");}},
    {id:"replica",w:1,label:"The replica is still carrying the ordinary read load.",
      why:"It was not the problem. It is still the reason the primary has headroom.",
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
},

"rate-limiting":{
  name:"Keep it running",xp:100,
  goal:"Three teams, three limiters, three different answers.",
  scenario:"The API was split across three teams. Each service now implements the limit itself: one counts per minute, one per hour, one shipped without limiting at all. Customers hit different ceilings depending on which path they call, and the team that owns the limit does not own the code.",
  numbers:[["Services behind the balancer","3"],["Limiters implemented","2, differently"],["Limit as documented","100 req / min / key"],["Observed ceiling","60 to unlimited"],["Added latency budget","under 2 ms"]],
  constraint:"One place decides. The services stop deciding.",
  checks:[
    {id:"gw",w:2,label:"One component in front of the services makes the decision.",
      why:"A rule written in three codebases is three rules. Put it somewhere there is only one of it.",
      test:function(g){return g.has("gateway");}},
    {id:"count",w:2,label:"That component reads the shared counter.",
      test:function(g){return g.edge("gateway","cache");},
      near:function(g){return g.has("gateway")?"The front door is drawn and it cannot see the counter.":"";}},
    {id:"via",w:2,label:"Nothing reaches a service except through it.",
      why:"A path around the limiter means there is no limiter.",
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
},

"async-work":{
  name:"Keep it running",xp:100,
  goal:"The provider added a rate limit and your queue stopped moving.",
  scenario:"The email provider now caps you at 100 messages a minute and returns 429 above it. Your worker retries immediately, gets 429 again, and keeps the same job at the head of the queue. A marketing send pushed 4,000 signups through in an hour and the queue did not drain for a day and a half.",
  numbers:[["Provider cap","100 / min"],["Backlog after the send","4,100 jobs"],["Worker retry delay","immediate"],["Time to drain","34 hours"],["Jobs stuck at the head","1"],["Acceptable delay","2 minutes"]],
  constraint:"One worker. More workers hit the same cap sooner.",
  checks:[
    {id:"queue",w:2,label:"The queue and worker are still there.",test:function(g){return g.has("queue")&&g.has("worker");}},
    {id:"enqueue",w:2,label:"The service still enqueues instead of sending.",test:function(g){return g.edge("service","queue");}},
    {id:"leave",w:2,label:"A job that keeps failing leaves the main queue.",
      why:"One bad job at the front of the queue stops every job behind it. It has to be able to step aside.",
      test:function(g){return g.link("queue","dlq")||g.edge("worker","dlq");},
      near:function(g){return g.has("dlq")?"The dead-letter queue is drawn and nothing routes to it.":"";}},
    {id:"back",w:2,label:"Those jobs can be put back once the provider recovers.",
      why:"A dead-letter queue with no way out is a folder of emails nobody ever sends.",
      test:function(g){return g.edge("dlq","queue")||g.edge("dlq","worker")||g.edge("dlq","service");},
      near:function(g){return g.has("dlq")?"Nothing drains the dead-letter queue. Who sends those 4,100 emails?":"";}},
    {id:"send",w:2,label:"The worker still calls the provider.",test:function(g){return g.edge("worker","external");}},
    {id:"db",w:1,label:"The user row is still written first.",test:function(g){return g.edge("service","db");}}
  ],
  traps:[
    {id:"oneworker",label:"One worker. Parallelism cannot beat a cap on their side.",
      test:function(g){return g.count("worker")<=1;}},
    {id:"nosync",label:"Still no direct line from the service to the provider.",
      test:function(g){return !g.edge("service","external");}}
  ],
  review:[
    {q:"Why would four workers make this worse?",options:[
      {t:"The cap is on their side. Four workers reach it four times faster and spend the rest of the minute being refused.",ok:true,
       why:"Scaling your side of a shared limit converts throughput into rejection. Match their rate instead."},
      {t:"Four workers would exhaust your database connections.",
       why:"A real limit somewhere, and not the one being hit. The cap is at the provider."},
      {t:"Four workers would clear the backlog four times faster and then sit idle.",
       why:"Only if the limit were yours. It is theirs: four workers reach it four times sooner and spend the rest of each minute refused."}
    ]},
    {q:"The provider returns 429 with a Retry-After of 20 seconds. What should the worker do?",options:[
      {t:"Wait that long before trying again, and let the rest of the queue move meanwhile.",ok:true,
       why:"They told you when to come back. Honouring it is cheaper than discovering it by being refused."},
      {t:"Retry immediately, since the queue is already behind.",
       why:"That is what caused the 34 hours. Retrying into a closed door is how a backlog becomes permanent."},
      {t:"Move the job straight to the dead-letter queue.",
       why:"A 429 is a wait, not a failure. Save the dead-letter queue for jobs that will never succeed."}
    ]}
  ],
  solution:{blocks:[{id:"s1",type:"client",x:24,y:170},{id:"s2",type:"service",x:200,y:170},
      {id:"s3",type:"db",x:200,y:330},{id:"s4",type:"queue",x:390,y:40},
      {id:"s5",type:"worker",x:600,y:40},{id:"s6",type:"external",x:600,y:200},
      {id:"s7",type:"dlq",x:390,y:300}],
    edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
      {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"enqueue"},
      {from:"s4",to:"s5",label:"consumes"},{from:"s5",to:"s6",label:"sends"},
      {from:"s4",to:"s7",label:"on failure"},{from:"s7",to:"s4",label:"enqueue"}]},
  debrief:"Somebody else's limit became your outage. The queue did its job. What was missing was a way for one stuck job to get out of everyone else's way, and a way back in afterwards."
},

"long-jobs":{
  name:"Keep it running",xp:100,
  goal:"An export link was pasted into a public channel.",
  scenario:"A finance export URL was shared in a public Slack. The link had no expiry and no identity attached, so anyone with it could download the full order history. Security now needs every download to expire and to be traceable to a person.",
  numbers:[["Exports","40 / day"],["File size","40-90 MB"],["Link lifetime today","forever"],["Required lifetime","15 minutes"],["Rows in a full export","200,000"],["Downloads that must pass through your service","none"]],
  constraint:"The file still must not pass through your application servers.",
  checks:[
    {id:"queue",w:2,label:"The export is still built by a worker off a queue.",
      test:function(g){return g.has("queue")&&g.link("queue","worker");}},
    {id:"store",w:2,label:"The worker still writes the file to object storage.",
      test:function(g){return g.edge("worker","objstore");}},
    {id:"signed",w:2,label:"The service hands back a link that expires.",
      why:"A signed link that expires is the whole mechanism. Storage checks the signature, and your service never sees the file.",
      test:function(g){return g.edge("service","client","presigned URL");},
      near:function(g){return g.edge("service","client")?"Something comes back from the service. Say what it is now, because a plain status is what leaked.":"";}},
    {id:"ask",w:2,label:"The client can still ask whether the job is done.",
      test:function(g){return g.edgeIn("client","service",["polls","job status"]);}},
    {id:"download",w:2,label:"The download still comes from storage.",
      test:function(g){return g.edge("objstore","client");}},
    {id:"jobstore",w:1,label:"Job status is still written where the service can read it.",
      test:function(g){
        var w=g.edge("worker","cache")||g.edge("worker","db");
        var r=g.edge("service","cache")||g.edge("service","db");
        return w&&r;}},
    {id:"replica",w:1,label:"The scan still runs off the primary.",test:function(g){return g.edge("worker","replica");}}
  ],
  traps:[
    {id:"noproxy",label:"The file still does not go through your service.",
      test:function(g){return !g.edge("objstore","service");}},
    {id:"nocdn",label:"No CDN. A private file nobody downloads twice does not belong at the edge.",
      test:function(g){return !g.has("cdn");}}
  ],
  review:[
    {q:"The obvious fix is to stream the download through your service so you can check who it is. Why is that the wrong move?",options:[
      {t:"It puts 90 MB per download back through the tier you removed it from, and that was the original bug.",ok:true,
       why:"You would be re-creating the four-minute request you spent stage two deleting. Sign the URL instead."},
      {t:"Your service cannot authenticate the user at that point.",
       why:"It can, easily. The problem is the bytes, not the identity."},
      {t:"You would pay for the same bytes twice, once out of storage and once out of your service.",
       why:"You would, and bandwidth is the cheap half. The expensive half is a 90 MB request back through the tier you just cleared."}
    ]},
    {q:"Fifteen minutes still leaves a window where the link works for anyone who has it. Is that acceptable?",options:[
      {t:"Yes, if the link is single-use or scoped to the person who asked, and you log who it was issued to.",ok:true,
       why:"Expiry shrinks the window. Attribution tells you whose link leaked. You need both, and neither is free."},
      {t:"Yes. Fifteen minutes is too short for a leaked link to reach anyone.",
       why:"A link pasted into a channel is opened in seconds. Short beats forever, and it is still not a guarantee."},
      {t:"No. The download should sit behind a login, whatever that costs.",
       why:"Defensible in a bank. Here it costs you the design you just built, for a risk you can bound more cheaply."}
    ]}
  ],
  solution:{blocks:[{id:"s1",type:"client",x:24,y:170},{id:"s2",type:"service",x:200,y:170},
      {id:"s3",type:"queue",x:380,y:30},{id:"s4",type:"worker",x:600,y:30},
      {id:"s5",type:"replica",x:620,y:170},{id:"s6",type:"objstore",x:380,y:330},
      {id:"s7",type:"cache",x:200,y:330}],
    edges:[{from:"s1",to:"s2",label:"polls"},{from:"s2",to:"s1",label:"presigned URL"},
      {from:"s2",to:"s3",label:"enqueue"},{from:"s3",to:"s4",label:"consumes"},
      {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s6",label:"writes"},
      {from:"s4",to:"s7",label:"job status"},{from:"s2",to:"s7",label:"reads"},
      {from:"s6",to:"s1",label:"serves"}]},
  debrief:"A security rule arrived and the fix was one label on one arrow. Knowing that signed links exist is what stops you rebuilding the slow design to satisfy it."
},

"hot-counters":{
  name:"Keep it running",xp:105,
  goal:"The number became money.",
  scenario:"Advertising now bills on these view counts. Finance needs yesterday's number to be exact and auditable. The live page can stay approximate, but a count that lives only in a memory store and flushes every ten seconds is not something you can invoice against.",
  numbers:[["Page views","780M / month"],["Peak writes","9,000 / s"],["Live page accuracy","within 1% is still fine"],["Billing accuracy","exact"],["Lost on a restart today","up to 10 seconds"],["Monthly invoice value","£400k"]],
  constraint:"The live page keeps its fast approximate counter. Billing needs a different path.",
  checks:[
    {id:"cache",w:2,label:"The page still increments the memory store.",
      why:"Nothing was wrong with the fast path. Do not rebuild it to satisfy finance.",
      test:function(g){return g.edge("service","cache");}},
    {id:"durable",w:2,label:"Views are also recorded somewhere durable before they are counted.",
      why:"You cannot check a number whose inputs were never written down.",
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
},

"flaky-dependency":{
  name:"Keep it running",xp:105,
  goal:"They changed the contract and did not tell you.",
  scenario:"The rates provider deprecated the endpoint you call. Instead of failing it now returns HTTP 200 with an empty body. Your code read a missing field as zero, your timeout and your fallback both saw a healthy response, and checkout offered free shipping for three hours.",
  numbers:[["Checkout loads","40 req/s peak"],["Bad responses","HTTP 200, empty body"],["Duration before anyone noticed","3 h 10 m"],["Orders shipped free","1,840"],["Rates change","a few times a month"],["Acceptable staleness","24 hours"]],
  constraint:"Checkout must stop depending on a live call it cannot judge.",
  checks:[
    {id:"nocall",w:2,label:"Checkout no longer calls the provider itself.",
      why:"If checkout cannot tell whether the answer is right, checkout should not be waiting for it.",
      test:function(g){return !g.edge("service","external");},
      near:function(g){return g.edge("service","external")?"Checkout still makes the call, so it can still be handed a bad answer mid-request.":"";}},
    {id:"worker",w:2,label:"Something refreshes the rate away from the request path.",
      test:function(g){return g.edge("worker","external");},
      near:function(g){return g.has("worker")?"The refresher is drawn and it never calls the provider.":"";}},
    {id:"writes",w:2,label:"It writes the accepted value into the cache.",
      why:"This is where the value gets checked before anyone uses it. A zero never has to reach checkout.",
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
},

"gateway":{
  name:"Keep it running",xp:105,
  goal:"One service moved region and took the screen with it.",
  scenario:"During the platform migration the reviews service moved to another region ahead of everything else. It now answers in 8 seconds instead of 90 ms. The gateway waits for all four services, so the whole home screen takes 8 seconds, including the three parts that are fine.",
  numbers:[["Services behind the gateway","4"],["Three of them","60-120 ms"],["Reviews service","8,000 ms"],["Screen budget","under 1 second"],["Reviews on the screen","a 4.6 star average"],["Migration finishes","in about 6 weeks"]],
  constraint:"You cannot move the service back and you cannot wait six weeks.",
  checks:[
    {id:"keep",w:2,label:"All four services are still called.",
      why:"The screen still needs that data. Deleting a section is not a speed fix.",
      test:function(g){return g.count("service")>=4&&g.edgeCount("gateway","service")>=4;}},
    {id:"gw",w:2,label:"The gateway is still the only thing the client calls.",
      test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&!g.edge("client","service");}},
    {id:"cache",w:2,label:"A cached copy of the slow section exists.",
      why:"A rating that is an hour old is worth more than a screen that takes eight seconds.",
      test:function(g){return g.has("cache");}},
    {id:"serve",w:2,label:"The gateway can answer from that copy instead of waiting.",
      test:function(g){return g.edge("cache","gateway");},
      near:function(g){return g.edge("gateway","cache")?"The gateway writes to the cache and never reads back from it. Nothing can be served from it.":"";}},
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
},

"chat":{
  name:"Keep it running",xp:110,
  goal:"Mobile networks drop the socket and messages vanish.",
  scenario:"Over half your traffic is now mobile. A socket drops on a train, reconnects nine seconds later, and anything sent in between is gone, because delivery is a push down a connection that was not there. Users describe it as the app losing messages, which is exactly what it is.",
  numbers:[["Concurrent connections","50,000"],["Mobile share","58%"],["Reconnects","1,900 / minute"],["Average gap","4-12 seconds"],["Messages lost per day","~6,000"],["History kept","2 years"]],
  constraint:"The message is already stored. Nothing fetches it when a client comes back.",
  checks:[
    {id:"keep",w:2,label:"The socket server and the live push are still there.",
      test:function(g){return g.has("conn")&&g.edge("conn","client");}},
    {id:"durable",w:2,label:"The message is still written before it is delivered.",
      test:function(g){return g.edge("service","db","writes");}},
    {id:"catchup",w:2,label:"A reconnecting client can ask for what it missed.",
      why:"A push is best effort. The client knows the last message it saw, so let it ask for everything after it.",
      test:function(g){return g.edgeIn("client","service",["polls","reads"]);},
      near:function(g){return "Nothing in this drawing lets a client that was away find out what happened while it was gone.";}},
    {id:"answer",w:2,label:"That request is answered with the missed messages.",
      test:function(g){return g.edge("service","client","returns");}},
    {id:"fanout",w:1,label:"Live fan-out still works for everyone who is connected.",
      test:function(g){return g.edge("service","queue")&&g.link("queue","worker");}},
    {id:"push",w:1,label:"Offline members still get a push notification.",
      test:function(g){return g.edge("worker","external");}}
  ],
  traps:[
    {id:"nomailbox",label:"The socket server is not storing undelivered messages.",
      test:function(g){return !g.edge("conn","db")&&!g.edge("conn","cache");}},
    {id:"noobj",label:"No object storage. Attachments are still not in this scenario.",
      test:function(g){return !g.has("objstore");}}
  ],
  review:[
    {q:"Why not have the socket server hold undelivered messages until the client returns?",options:[
      {t:"It turns a stateless tier you restart freely into a mailbox that loses mail on deploy.",ok:true,
       why:"The reason the sockets live in their own tier is that it holds nothing you cannot throw away."},
      {t:"It would use too much memory.",
       why:"Six thousand messages is nothing. The problem is what a restart does to them."},
      {t:"The socket server cannot see the database.",
       why:"You could wire it. The question is whether you should, and the answer is no."}
    ]},
    {q:"How does the client know what it missed?",options:[
      {t:"It sends the id of the last message it has, and asks for everything after it.",ok:true,
       why:"A cursor the client owns. No server state, and it works whether the gap was nine seconds or nine days."},
      {t:"The server tracks each client's position and pushes the difference.",
       why:"Then the server knows and the client does not, and that position is per-connection state on a server the client may not reconnect to."},
      {t:"It reloads the whole conversation.",
       why:"That is paying not to know: two years of history for a nine-second gap, 1,900 times a minute."}
    ]}
  ],
  solution:{blocks:[{id:"s1",type:"client",x:20,y:190},{id:"s2",type:"lb",x:160,y:190},
      {id:"s3",type:"conn",x:300,y:190},{id:"s4",type:"service",x:450,y:190},
      {id:"s5",type:"cache",x:620,y:40},{id:"s6",type:"db",x:620,y:190},
      {id:"s7",type:"queue",x:450,y:340},{id:"s8",type:"worker",x:620,y:340},
      {id:"s9",type:"external",x:300,y:340}],
    edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
      {from:"s4",to:"s6",label:"writes"},{from:"s4",to:"s5",label:"reads"},
      {from:"s4",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
      {from:"s8",to:"s9",label:"sends"},{from:"s8",to:"s3",label:"pushes"},
      {from:"s3",to:"s1",label:"serves"},
      {from:"s1",to:"s4",label:"polls"},{from:"s4",to:"s1",label:"returns"}]},
  debrief:"Real networks drop. If delivery down the socket is the only copy, messages are lost, and retrying the push does not fix it. The fix is a client that can ask what it missed."
}

};

var S3_HINTS={
"short-links":["The click path is not the problem. Draw the path that saves an edit.",
               "That editing path needs a link into the cache, not just the database."],
"availability":["Count your blocks. Which tier do you only have one of?",
                "A follower is only a failover if something replicates into it."],
"photo-storage":["Nobody should be waiting while an 8 MB photo is resized.",
                 "The client may close the tab the moment the upload finishes. Something has to notice the object arrived."],
"read-scaling":["The invalidation is working. Look at what refills the key afterwards.",
                "The reader needs a second read path, to the copy the write landed on."],
"rate-limiting":["Three codebases cannot hold one rule. Put something in front of all three.",
                 "Once the front door checks the limit, the services must stop checking it."],
"async-work":["The queue is fine. The problem is the one job sitting at the front of it.",
              "A dead-letter queue is only half of it. Draw the way back."],
"long-jobs":["The download must still come from storage. Change what the service hands back.",
             "A signed URL is a link storage will accept for fifteen minutes and then refuse."],
"hot-counters":["The live page is fine. Finance needs a different path from the same event.",
                "Write the raw views somewhere durable, and let a worker total them up."],
"flaky-dependency":["A 200 with an empty body passed every check you had. Move the call.",
                    "Validate the rate where nobody is waiting, then put it in the cache."],
"gateway":["You cannot make the reviews service fast. Decide what to show instead.",
           "The gateway needs to read from the cache, not only write to it."],
"chat":["The message is in the database. Nothing goes back for it.",
        "Let the client say which message it saw last, and answer with the rest."]
};

CHALLENGES.forEach(function(c){
  var st=S3[c.id];
  if(!st)return;
  var types=[];
  st.solution.blocks.forEach(function(b){if(types.indexOf(b.type)<0)types.push(b.type);});
  if(c.id==="photo-storage"&&types.indexOf("worker")<0)types.push("worker");
  if(c.id==="flaky-dependency"&&types.indexOf("worker")<0)types.push("worker");
  st.allowed=types;
  c.stages.push(st);
  (HINTS[c.id]=HINTS[c.id]||[]).push(S3_HINTS[c.id]||[]);
});
