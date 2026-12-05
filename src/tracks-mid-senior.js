/* ===================== Mid and Senior exercises =====================
   These load after scale.js and prep.js, so each stage carries its own
   scale line and allowed list, and each exercise brings its own hints
   and prep. Everything here is pushed onto the lists the engine reads. */

var T2=[

/* ---------------------------------------------------------------- MID */
{
  id:"webhooks",level:"mid",title:"Webhooks",tags:["idempotency","retries","queues"],
  blurb:"The payment provider sends the same charge event three times. The customer gets credited once.",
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
    scale:"3 events/s · 2,000 a day",
    goal:"Record the provider's charge events.",
    scenario:"You sell through one payment provider. When a card is charged they POST an event to a URL you give them. Your job is to credit the customer's account. Two thousand events a day, almost all of them the first and only delivery of that charge.",
    numbers:[["Events","2,000 / day"],["Peak","3 / s"],["Crediting an account","40 ms"],["Provider timeout","10 s"],["Repeat deliveries","~1 in 200"],["Provider retries","up to 5"]],
    constraint:"Answer the provider inside its ten second timeout.",
    allowed:["external","service","db"],
    checks:[
      {id:"recv",w:2,label:"A service receives the event.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"The provider posts to that service.",test:function(g){return g.edge("external","service");}},
      {id:"store",w:2,label:"The event is written to the database.",
        test:function(g){return g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")?"Label that link writes. The charge has to survive a restart.":"";}},
      {id:"ack",w:1,label:"Your service answers the provider.",
        why:"No answer inside ten seconds reads as a failure on their side, and they send it again.",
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
    scale:"120 events/s · 40,000 a day",
    goal:"Crediting got slow, and the provider got impatient.",
    scenario:"Crediting an account now calls your billing code and takes 900 ms. The provider times out at ten seconds and resends what it thinks failed, so four percent of deliveries are repeats. Twice last month a customer was credited three times for one charge.",
    numbers:[["Events","40,000 / day"],["Peak","120 / s"],["Crediting an account","900 ms"],["Repeat deliveries","4%"],["Provider timeout","10 s"],["Credit step failures","0.5%"]],
    constraint:"Answer in under a second. A repeat of an event id you already hold changes nothing.",
    allowed:["external","service","db","queue","worker","dlq"],
    checks:[
      {id:"recv",w:2,label:"A service receives the event.",test:function(g){return g.has("service");}},
      {id:"call",w:2,label:"The provider posts to that service.",test:function(g){return g.edge("external","service");}},
      {id:"store",w:2,label:"The event is written down as it arrives.",test:function(g){return g.edge("service","db","writes");}},
      {id:"seen",w:2,label:"The service checks the event id against what it already holds.",
        why:"A repeat has to be recognised before any work starts, not after.",
        test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","db")?"Nothing on the canvas looks the event id up. Add the read.":"";}},
      {id:"ack",w:1,label:"Your service answers the provider.",test:function(g){return g.edge("service","external");}},
      {id:"split",w:2,label:"Receiving and crediting are separate steps.",
        why:"900 ms of billing work inside a request you have to answer in one second is how you end up timing out and being resent.",
        test:function(g){return g.edge("service","queue","enqueue");},
        near:function(g){return g.has("queue")?"The queue is drawn and nothing is put on it.":"";}},
      {id:"work",w:2,label:"A worker does the crediting.",test:function(g){return g.link("queue","worker");}},
      {id:"result",w:2,label:"The worker writes the result.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"dead",w:1,label:"An event that keeps failing leaves the queue.",
        why:"Half a percent of 40,000 is 200 a day. One of them at the head of the queue holds up the rest.",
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
    scale:"1,500 events/s for four minutes · a replay you did not ask for",
    goal:"The provider was down for six hours and sent it all at once.",
    scenario:"Their outage ended at 06:12 and they replayed six hours of events in four minutes. Some you had already processed. Some arrived out of order, so a refund landed before the charge it refunds. One worker at 900 ms an event would need thirty hours to drain it.",
    numbers:[["Replayed events","120,000"],["Delivered over","4 minutes"],["Crediting an account","900 ms"],["One worker drains in","30 hours"],["Acceptable delay","1 hour"],["Out of order","~1,100 events"]],
    constraint:"The provider will not slow down and will not re-order. The queue is your only buffer.",
    allowed:["external","service","db","queue","worker","dlq"],
    checks:[
      {id:"recv",w:2,label:"The receiving service and the queue are still there.",test:function(g){return g.has("service")&&g.has("queue");}},
      {id:"seen",w:2,label:"The service still checks the event id before anything else.",test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"ack",w:1,label:"The provider still gets an answer.",test:function(g){return g.edge("service","external");}},
      {id:"split",w:2,label:"Events still go on the queue instead of being credited in the request.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"many",w:2,label:"More than one worker consumes the queue.",
        why:"Thirty hours of work and a one hour target. This limit is yours, not theirs, so you can buy your way out of it.",
        test:function(g){return g.count("worker")>=2&&g.link("queue","worker");},
        near:function(g){return g.count("worker")===1?"One worker drains this in thirty hours. Draw the others.":"";}},
      {id:"order",w:2,label:"A worker reads the account's current state before it applies an event.",
        why:"A refund that arrives before its charge can only be spotted by looking at what you already have.",
        test:function(g){return g.edge("worker","db","reads");}},
      {id:"result",w:2,label:"Workers write the result.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"back",w:2,label:"An event that cannot be applied yet gets another try later.",
        why:"The refund is not broken. It is early. Dropping it loses money and holding it at the head of the queue stops everything else.",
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
  }]
},

{
  id:"search",level:"mid",title:"Catalogue search",tags:["search","two stores","staleness"],
  blurb:"LIKE '%chair%' over two million rows takes nine seconds. Replace it, and keep the replacement in step.",
  concepts:[
    {name:"Why LIKE stops working",text:"A leading wildcard cannot use an ordinary index, so the database reads every row. That is fine over eight thousand rows and hopeless over two million.",
     link:{label:"PostgreSQL: Full text search",href:"https://www.postgresql.org/docs/current/textsearch-intro.html"}},
    {name:"A second copy of the data",text:"A search index is a copy shaped for searching. The moment you have two copies you have a new question: how does the second one find out that the first one changed?",
     link:{label:"Azure patterns: Materialized View",href:MS+"materialized-view"}},
    {name:"Staleness is a number",text:"Search results may be a minute old. Say the number out loud and the design gets much easier, because you no longer need the two stores to agree instantly.",
     link:{label:"Transactional outbox",href:"https://microservices.io/patterns/data/transactional-outbox.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Search eight thousand rows",xp:45,judgeWeight:0.45,
    scale:"1.5 searches/s · 8,000 products",
    goal:"Let staff find a product by name.",
    scenario:"An internal tool for the people who manage the catalogue. Eight thousand products, forty staff, and a search box that matches on name and description. Postgres full text over this table answers in twenty-five milliseconds.",
    numbers:[["Products","8,000"],["Searches","1.5 / s"],["Query time","25 ms"],["Staff","40"],["Product edits","60 / day"],["Acceptable staleness","none"]],
    constraint:"One database. Nothing may be stale, because staff edit a product and search for it straight away.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service handles the search.",test:function(g){return g.has("service");}},
      {id:"ask",w:2,label:"The client asks the service.",test:function(g){return g.edge("client","service");}},
      {id:"read",w:2,label:"The service queries the database.",test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","db")?"Label that link reads.":"";}},
      {id:"back",w:1,label:"Results come back to the client.",test:function(g){return g.edge("service","client");}}
    ],
    review:[
      {q:"Why query the database directly instead of running a search engine?",options:[
        {t:"The query is already fast enough, and one store means an edit is searchable the moment it is saved.",ok:true,
         why:"A second store would be a second thing to run, to size, and to keep in step, in exchange for twenty-five milliseconds you already have."},
        {t:"Search engines need far more data than this to work well.",
         why:"They work fine on small sets. The reason to skip one here is that you would gain nothing and owe a copy."},
        {t:"Postgres full text search is as good as a dedicated engine.",
         why:"On ranking, synonyms and typo tolerance it is not. It is good enough for forty staff and eight thousand rows."}
      ]},
      {q:"Staff edit a product and search for it one second later. What does that requirement rule out?",options:[
        {t:"Any copy of the data that is updated after the fact, because for a moment it would disagree with what they just saved.",ok:true,
         why:"Freshness is the requirement that decides this stage. Once you can tolerate a minute, a copy becomes an option."},
        {t:"Matching on part of a word, since that needs an index built ahead of time.",
         why:"An index in the same database is written by the same save. It is ready the moment the edit commits."},
        {t:"Nothing. One second is long enough to update a search index.",
         why:"Sometimes, and not when the queue behind it is busy. Designing for a lucky case is how you get support tickets."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:180},{id:"s2",type:"service",x:260,y:180},
        {id:"s3",type:"db",x:500,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"The cheapest search is the one in the database you already run. It stopped being the right answer at a particular row count, and the next stage is what that looks like."
  },
  {
    name:"Two million rows",xp:95,
    scale:"90 searches/s · 2.1M products",
    goal:"Search for the public catalogue.",
    scenario:"The catalogue is on the public site. Two million products, ninety searches a second at peak, and the same query now takes nine seconds because a leading wildcard reads every row. Shoppers expect results in a fifth of a second, with the closest matches first.",
    numbers:[["Products","2.1M"],["Searches","90 / s at peak"],["Current query","9 s"],["Target","200 ms"],["Product edits","4,000 / day"],["Acceptable staleness","60 s"]],
    constraint:"The database stays the record of what a product is. Search results may be up to a minute old.",
    allowed:["client","service","db","index","queue","worker"],
    checks:[
      {id:"svc",w:2,label:"A service handles the search.",test:function(g){return g.has("service");}},
      {id:"ask",w:2,label:"The client asks the service.",test:function(g){return g.edge("client","service");}},
      {id:"idx",w:2,label:"A search index answers the search.",
        why:"An inverted index answers “which products mention chair” without reading two million rows.",
        test:function(g){return g.has("index")&&g.edge("service","index","reads");},
        near:function(g){return g.has("index")?"The index is drawn and nothing searches it.":"";}},
      {id:"truth",w:2,label:"Products are still written to the database.",
        why:"The index is a copy you can rebuild. The database is the thing you cannot.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"read",w:1,label:"The product page still reads the database.",test:function(g){return g.edge("service","db","reads");}},
      {id:"feed",w:2,label:"Index updates leave the request.",
        why:"Writing to two stores inside one request means one of them can fail and you have no idea which.",
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"work",w:2,label:"A worker applies the updates to the index.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","index","writes");},
        near:function(g){return g.link("queue","worker")?"The worker consumes the queue and never touches the index.":"";}}
    ],
    traps:[
      {id:"noclientidx",label:"The client does not query the index itself.",
        test:function(g){return !g.edge("client","index");}},
      {id:"nodualwrite",label:"The request does not write to the index directly.",
        test:function(g){return !g.edge("service","index","writes");},
        detail:function(g){return "That is a write to two stores in one request. When the second one fails, the catalogue and the search results disagree and nothing tells you.";}}
    ],
    review:[
      {q:"Why send index updates through a queue instead of writing the index in the same request?",options:[
        {t:"The two writes cannot succeed or fail together, so the queue gives the second one retries instead of a silent gap.",ok:true,
         why:"Two stores, two failures. A queue turns “the index write failed” into “the index write is late”, which your staleness budget already allows."},
        {t:"Writing to a search index is too slow to do in a request.",
         why:"It is often only a few milliseconds. Slowness is not the problem. Partial failure is."},
        {t:"The queue keeps the updates in order, so the index cannot go backwards.",
         why:"Only some queues promise order, and a product edited twice in a second can still land out of order. Plan for the version, not the order."}
      ]},
      {q:"A product is renamed and the index is forty seconds behind. What does a shopper see?",options:[
        {t:"The old name in the search results and the new one on the product page, for up to a minute.",ok:true,
         why:"That is the staleness budget being spent, and it is why the number is written down in the brief and not discovered in production."},
        {t:"Nothing. The search index returns ids and the names come from the database.",
         why:"A reasonable design, and it narrows the window rather than closing it: a renamed product can still match the old word."},
        {t:"An error, because the index points at a product that no longer matches.",
         why:"It still matches an old copy of the row. Stale is not the same as broken."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:170,y:180},
        {id:"s3",type:"db",x:340,y:40},{id:"s4",type:"queue",x:340,y:330},
        {id:"s5",type:"worker",x:520,y:330},{id:"s6",type:"index",x:520,y:120}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s6",label:"reads"},{from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"consumes"},{from:"s5",to:"s6",label:"writes"}]},
    debrief:"Two stores, one of them disposable. The database says what a product is, the index says which products match, and a minute of staleness is what pays for the second copy being easy to keep in step."
  },
  {
    name:"Keep it running",xp:140,
    scale:"1,200 searches/s · 40M products · a rebuild with no window",
    goal:"The index has to be rebuilt from scratch, while it is being searched.",
    scenario:"Forty million products now, and the search team needs a new field in the index so they can rank by availability. Adding it means reindexing everything, which runs at 3,000 documents a second, so just under four hours. Shoppers are searching the whole time and the primary database is already at seventy percent CPU at peak.",
    numbers:[["Products","40M"],["Searches","1,200 / s"],["Reindex rate","3,000 docs/s"],["Rebuild takes","3 h 42 m"],["Primary CPU at peak","70%"],["Search downtime allowed","none"]],
    constraint:"The live index keeps answering during the rebuild. The rebuild does not read the primary.",
    allowed:["client","service","db","replica","index","queue","worker"],
    checks:[
      {id:"svc",w:2,label:"The service and the live index still answer searches.",
        test:function(g){return g.has("service")&&g.has("index")&&g.edge("service","index","reads");}},
      {id:"truth",w:2,label:"Products are still written to the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"feed",w:2,label:"Edits still reach the index through the queue.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker");}},
      {id:"two",w:2,label:"You build into a second index while the first keeps answering.",
        why:"Rebuilding in place means four hours of half an index. Build beside it and switch when it is complete.",
        test:function(g){return g.count("index")>=2;},
        near:function(g){return g.count("index")===1?"One index, and four hours of rebuilding it. Where do the searches go meanwhile?":"";}},
      {id:"both",w:2,label:"Edits made during the rebuild reach both indexes.",
        why:"Four hours of edits that only went to the old one make the new one wrong the moment you switch to it.",
        test:function(g){return g.edgeCount("worker","index")>=2;}},
      {id:"repl",w:2,label:"The rebuild reads a follower, not the primary.",
        why:"Forty million rows at three thousand a second is four hours of scanning. The primary is serving shoppers.",
        test:function(g){return g.has("replica")&&g.edge("db","replica","replicates")&&g.edge("worker","replica","reads");},
        near:function(g){return g.has("replica")?"The follower is drawn. Nothing reads it, and nothing replicates into it.":"";}}
    ],
    traps:[
      {id:"noprimaryscan",label:"The rebuild does not scan the primary.",
        test:function(g){return !g.edge("worker","db","reads");},
        detail:function(g){return "Four hours of full-table reads against a primary at seventy percent is how checkout gets slow.";}},
      {id:"noclientidx",label:"The client still does not query an index itself.",
        test:function(g){return !g.edge("client","index");}}
    ],
    review:[
      {q:"Why build a second index instead of adding the field to the one you have?",options:[
        {t:"A rebuild in place leaves the index half-populated for hours, and every search during that time gets part of the catalogue.",ok:true,
         why:"Two indexes and a switch cost you disk. Rebuilding in place costs you four hours of wrong results."},
        {t:"A search index cannot have a field added to it.",
         why:"Many can, and the new field is empty until each document is rewritten. The rewrite is the four hours."},
        {t:"The second index can be built faster because nothing is searching it.",
         why:"A real effect, and small. The reason is that the live one keeps being correct."}
      ]},
      {q:"The rebuild reads the follower, which is twelve seconds behind. Does that matter?",options:[
        {t:"No, because edits during the rebuild are also going to the new index through the queue, so anything missed is applied again.",ok:true,
         why:"Two paths cover each other: a bulk scan that is slightly behind, and a stream of edits that keeps arriving. Applying an edit twice leaves the same document."},
        {t:"Yes. Products edited during those twelve seconds are lost from the new index.",
         why:"They would be, if the bulk scan were the only path. The queue is the second one."},
        {t:"Yes, so the rebuild should pause writes for its duration.",
         why:"Four hours of no edits to the catalogue is a bigger outage than the one you are avoiding."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:190},{id:"s2",type:"service",x:150,y:190},
        {id:"s3",type:"db",x:320,y:30},{id:"s4",type:"replica",x:320,y:150},
        {id:"s5",type:"queue",x:300,y:330},{id:"s6",type:"worker",x:480,y:330},
        {id:"s7",type:"index",x:640,y:220},{id:"s8",type:"index",x:640,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s3",to:"s4",label:"replicates"},
        {from:"s2",to:"s7",label:"reads"},{from:"s2",to:"s5",label:"enqueue"},
        {from:"s5",to:"s6",label:"consumes"},{from:"s6",to:"s7",label:"writes"},
        {from:"s6",to:"s8",label:"writes"},{from:"s6",to:"s4",label:"reads"}]},
    debrief:"Nothing about search changed. What changed is that a copy of forty million rows takes four hours to make, so the rebuild had to happen beside the live index, be fed by the same queue, and read from a follower nobody is waiting on."
  }]
}

,

/* ------------------------------------------------------------- SENIOR */
{
  id:"strangler",level:"senior",title:"Carving orders out",tags:["migration","service boundaries","no downtime"],
  blurb:"One app, one database, forty engineers. Move orders into their own service without a night of downtime.",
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
    scale:"900 req/s · one app, one database",
    goal:"Make it possible to move a route later.",
    scenario:"One application, one database, four hundred tables. Orders are about a third of the code and most of the incidents. Three partners, an iOS app and the website all call your URLs directly, and you cannot ask any of them to change.",
    numbers:[["Requests","900 / s"],["App instances","6"],["Order endpoints","38"],["Callers you control","2 of 5"],["Tables","410"],["Deploys","12 / day"]],
    constraint:"No caller changes a URL. Nothing reaches the app except through the new front door.",
    allowed:["client","gateway","service","db"],
    checks:[
      {id:"front",w:2,label:"One front door takes every request.",
        why:"A route can only be moved if the caller does not know where it goes.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway");}},
      {id:"mono",w:2,label:"The existing app sits behind it.",test:function(g){return g.edge("gateway","service");}},
      {id:"only",w:2,label:"Nothing reaches the app except through the front door.",
        why:"One caller still going direct is one route you can never move.",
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
    scale:"420 order reads/s · 48M rows to copy",
    goal:"Order reads come from the new service. Writes stay where they are.",
    scenario:"The orders team has a service and an empty database. Order reads are 420 a second and order writes are 55. You are not allowed a night of downtime, a shared table, or a transaction that spans both databases.",
    numbers:[["Order reads","420 / s"],["Order writes","55 / s"],["Rows to copy","48M"],["Lag budget","2 s"],["Downtime allowed","none"],["Teams involved","2"]],
    constraint:"Writes stay in the old app. Neither service touches the other's database.",
    allowed:["client","gateway","service","db","queue","worker"],
    checks:[
      {id:"front",w:2,label:"The front door is still the only way in.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&g.onlyVia("client","service","gateway");}},
      {id:"two",w:2,label:"A second service with a database of its own.",
        why:"Its own database is what makes it a service. Sharing one makes it a second copy of the monolith.",
        test:function(g){return g.count("service")>=2&&g.count("db")>=2;}},
      {id:"route",w:2,label:"The front door sends order reads to the new service.",
        test:function(g){return g.edgeCount("gateway","service")>=2;},
        near:function(g){return g.count("service")>=2?"Both services are drawn and the front door only talks to one of them.":"";}},
      {id:"write",w:2,label:"The old app still takes the writes.",test:function(g){return g.edge("service","db","writes");}},
      {id:"events",w:2,label:"The old app publishes what changed.",
        why:"The new database has to learn about an order somehow, and reading the old tables is the one thing you ruled out.",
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
    scale:"55 order writes/s · 73 call sites left in the old app",
    goal:"The new service owns orders. The old app has to live with that.",
    scenario:"Order writes move to the new service. The old app still has seventy-three places that read order tables, twelve reports among them, and you are not deploying all of that in one go. Rolling back has to take minutes, not a night.",
    numbers:[["Order writes","55 / s"],["Old call sites","73"],["Reports","12"],["Cutover window","none"],["Rollback target","under 5 min"],["Dual-write period","0"]],
    constraint:"One owner for order data. The old app asks the new service instead of reading its tables.",
    allowed:["client","gateway","service","db","queue","worker","dlq"],
    checks:[
      {id:"front",w:2,label:"The front door is still the only way in.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway")&&g.onlyVia("client","service","gateway");}},
      {id:"route",w:2,label:"The front door still splits traffic between the two services.",
        test:function(g){return g.edgeCount("gateway","service")>=2;}},
      {id:"own",w:2,label:"Each service writes its own database.",
        why:"Orders are written in one place now. The old app still writes everything that is not an order.",
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length>=2;}},
      {id:"api",w:2,label:"The old app asks the new service for orders.",
        why:"Seventy-three call sites have to read order data from somewhere, and it is no longer a table they can join against.",
        test:function(g){return g.edge("service","service");},
        near:function(g){return g.count("service")>=2?"Nothing connects the two services. Where do the seventy-three call sites get an order?":"";}},
      {id:"events",w:2,label:"Order changes are still published.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"copy",w:2,label:"A worker still applies them.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"dead",w:1,label:"A change that cannot be applied is kept, not dropped.",
        why:"The reports are built from that stream. A silently skipped event is a report that is quietly wrong.",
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
  }]
},

{
  id:"ledger",level:"senior",title:"The ledger",tags:["money","append-only","reconciliation"],
  blurb:"Payments, refunds and chargebacks are written by three different code paths and disagree with the bank by four thousand a month.",
  concepts:[
    {name:"One writer",text:"Money tables with three writers have three sets of rules. The first fix is not a better schema, it is one piece of code that every movement goes through.",
     link:{label:"Accounting for developers",href:"https://www.moderntreasury.com/journal/accounting-for-developers-part-i"}},
    {name:"Append, do not update",text:"A balance you can change is a balance nobody can explain. Entries are added and never edited, and the balance is what the entries add up to.",
     link:{label:"Martin Fowler: Event Sourcing",href:"https://martinfowler.com/eaaDev/EventSourcing.html"}},
    {name:"Reconciliation",text:"Your numbers are a claim until something outside your system agrees with them. The bank file is that something, and comparing against it is a daily job, not a quarterly panic.",
     link:{label:"Azure patterns: Event Sourcing",href:MS+"event-sourcing"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"One write path",xp:50,judgeWeight:0.45,
    scale:"14,000 payments/day · three code paths writing money",
    goal:"Every movement of money goes through one place.",
    scenario:"Checkout writes payment rows. The admin tool writes refund rows. The provider's chargeback webhook writes its own. Each has its own idea of what a negative amount means, and the month-end total is about four thousand off.",
    numbers:[["Payments","14,000 / day"],["Refunds","600 / day"],["Chargebacks","40 / day"],["Code paths writing money","3"],["Monthly gap","€4,100"],["People who can explain it","0"]],
    constraint:"One block writes the money tables. Everything else asks it.",
    allowed:["client","external","service","db"],
    checks:[
      {id:"owner",w:2,label:"A service of its own owns the money tables.",
        test:function(g){return g.count("service")>=2;},
        near:function(g){return g.count("service")===1?"One service still does everything. Where is the one that owns the money?":"";}},
      {id:"single",w:2,label:"Exactly one block writes them.",
        why:"Three writers is three sets of rules about what a row means. That is the four thousand euros.",
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length===1;},
        near:function(g){var n=g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length;
          return n>1?n+" services write the money tables. That is the problem you were asked to remove.":"";}},
      {id:"through",w:2,label:"The other paths ask it instead of writing.",test:function(g){return g.edge("service","service");}},
      {id:"hook",w:2,label:"Chargebacks come in through the same door.",
        why:"A webhook that writes money rows directly is the third code path wearing a hat.",
        test:function(g){return g.edge("external","service");}},
      {id:"cust",w:1,label:"Customers and staff reach the application.",test:function(g){return g.edge("client","service");}}
    ],
    review:[
      {q:"Why is one write path worth more here than fixing the three code paths you already have?",options:[
        {t:"Three correct implementations drift apart on the next change. One implementation can only be wrong in one way, and you can fix it in one place.",ok:true,
         why:"The gap did not come from a single bug. It came from three places that each slightly disagreed about the rules."},
        {t:"Three code paths are three times the code to maintain.",
         why:"True and not the reason. Duplicated code that agrees is survivable; duplicated rules that disagree are not."},
        {t:"A single service is faster than three code paths writing in parallel.",
         why:"It is usually slower, by one network hop. You are buying correctness with that hop."}
      ]},
      {q:"The chargeback webhook now calls the ledger service instead of writing rows. What did that change?",options:[
        {t:"A chargeback is now recorded by the same rules as everything else, including whatever the ledger does about signs, currency and duplicates.",ok:true,
         why:"The point is not that the webhook stopped writing. It is that the rules only exist once."},
        {t:"The webhook is now slower, because of the extra call.",
         why:"By a few milliseconds, and the provider's timeout is seconds. Worth saying out loud and not a reason against it."},
        {t:"Chargebacks can now be retried safely.",
         why:"Only if the ledger makes them idempotent. One door makes that possible; it does not make it true."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:100},{id:"s2",type:"external",x:20,y:300},
        {id:"s3",type:"service",x:220,y:190},{id:"s4",type:"service",x:420,y:190},
        {id:"s5",type:"db",x:620,y:190}],
      edges:[{from:"s1",to:"s3",label:""},{from:"s2",to:"s3",label:""},
        {from:"s3",to:"s1",label:"returns"},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s5",label:"writes"},{from:"s4",to:"s5",label:"reads"}]},
    debrief:"Nothing got faster and nothing scaled. There is now one piece of code that decides what a money row means, which is the only position from which the next two stages are worth attempting."
  },
  {
    name:"Make it checkable",xp:110,
    scale:"44,000 entries/day · one bank file every morning",
    goal:"Be able to prove the numbers, and find out the same day when they are wrong.",
    scenario:"The single write path stopped new gaps appearing, but rows are still updated in place, so a balance has no history and a wrong one cannot be explained. The bank drops a settlement file every morning at two and nobody compares it to anything.",
    numbers:[["Entries","44,000 / day"],["Bank file","daily, 02:00"],["Balance queries","30 / s"],["Rows updated in place","all of them"],["Time to answer “why”","a day"],["Unexplained gap","€4,100 / month"]],
    constraint:"Entries are appended, never edited. Yesterday's file is compared to yesterday's entries every morning.",
    allowed:["client","external","service","db","objstore","queue","worker","dlq"],
    checks:[
      {id:"owner",w:2,label:"The ledger service still owns the tables.",test:function(g){return g.count("service")>=2&&g.edge("service","service");}},
      {id:"single",w:2,label:"Still exactly one block writes entries from the request path.",
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length===1;}},
      {id:"hook",w:2,label:"Chargebacks still arrive through the same door.",test:function(g){return g.edge("external","service");}},
      {id:"file",w:2,label:"The settlement file lands in object storage.",
        why:"It is someone else's record of the same money. Keep every one of them, unchanged, for as long as the law says.",
        test:function(g){return g.has("objstore")&&g.edge("external","objstore");}},
      {id:"recon",w:2,label:"A job compares the file against your entries.",
        why:"Numbers nobody checks against an outside source are a claim, not a fact.",
        test:function(g){return g.edge("worker","objstore","reads")&&g.edge("worker","db","reads");},
        near:function(g){return g.has("worker")?"The worker is drawn. It has to read both the file and the entries to compare them.":"";}},
      {id:"proj",w:2,label:"A worker keeps a running balance up to date.",
        why:"Thirty balance queries a second cannot each add up 44,000 entries.",
        test:function(g){return g.edge("worker","db","writes");}},
      {id:"flag",w:1,label:"Mismatches go somewhere a person works through.",
        test:function(g){return g.link("worker","dlq")||g.link("queue","dlq");}}
    ],
    review:[
      {q:"Why append entries instead of updating a balance column?",options:[
        {t:"An appended entry says what happened and when, so a wrong balance can be traced to the entry that caused it.",ok:true,
         why:"An updated column keeps the answer and throws away the question. That is why nobody can explain the four thousand."},
        {t:"Appending is faster than updating.",
         why:"Usually true, and not why you would do it to money. You do it to keep the history."},
        {t:"Appending avoids locking the row that holds the balance.",
         why:"A real benefit under contention. The reason here is that you can audit it afterwards."}
      ]},
      {q:"The comparison finds 31 entries in your ledger that are not in the bank file. What should the job do with them?",options:[
        {t:"Record them as mismatches for a person to work through, and keep going.",ok:true,
         why:"A reconciliation that stops at the first difference reconciles nothing. The difference is the output of the job."},
        {t:"Correct your ledger to match the bank file.",
         why:"The bank can be late or wrong too, and an automatic correction destroys the evidence of which one was."},
        {t:"Hold the job and alert, so nothing is processed until someone looks.",
         why:"Thirty-one entries out of 44,000 is a Tuesday. Stopping payments over it is a bigger incident than the gap."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:70},{id:"s2",type:"external",x:16,y:310},
        {id:"s3",type:"service",x:170,y:190},{id:"s4",type:"service",x:330,y:70},
        {id:"s5",type:"db",x:520,y:70},{id:"s6",type:"objstore",x:200,y:330},
        {id:"s7",type:"worker",x:390,y:330},{id:"s8",type:"dlq",x:580,y:330}],
      edges:[{from:"s1",to:"s3",label:""},{from:"s3",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s5",label:"writes"},{from:"s4",to:"s5",label:"reads"},
        {from:"s2",to:"s6",label:"uploads"},{from:"s7",to:"s6",label:"reads"},
        {from:"s7",to:"s5",label:"reads"},{from:"s7",to:"s5",label:"writes"},
        {from:"s7",to:"s8",label:"on failure"}]},
    debrief:"The ledger can now explain itself: entries that are only ever added, a running balance built from them, and a job every morning that asks the bank whether it agrees. The four thousand euros is still there, but tomorrow you will know which day it came from."
  },
  {
    name:"Keep it running",xp:160,
    scale:"44,000 entries/day · 40 month-end reports at once",
    goal:"Month-end arrived and payments started timing out.",
    scenario:"Finance runs forty reports over the money tables in the last three days of the month, at the same time as the nightly comparison scans a month of entries. The primary sits at eighty-five percent CPU and card payments time out. The provider has also moved to hourly files, and three days of them arrived at once after their outage.",
    numbers:[["Entries","44,000 / day"],["Month-end reports","40"],["Primary CPU","85%"],["Payment timeouts","1.2%"],["Files","hourly"],["Backlog after their outage","72 files"]],
    constraint:"Reporting and reconciliation stay off the primary. Taking payments is what the primary is for.",
    allowed:["client","external","service","db","replica","objstore","queue","worker","dlq"],
    checks:[
      {id:"owner",w:2,label:"The ledger service still owns the tables.",test:function(g){return g.count("service")>=2&&g.edge("service","service");}},
      {id:"single",w:2,label:"Still exactly one block writes entries from the request path.",
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length===1;}},
      {id:"hook",w:2,label:"Chargebacks still arrive through the same door.",test:function(g){return g.edge("external","service");}},
      {id:"file",w:2,label:"Files still land in object storage.",test:function(g){return g.has("objstore")&&g.edge("external","objstore");}},
      {id:"follower",w:2,label:"A follower of the primary exists.",
        why:"Reads that nobody is waiting on belong somewhere that is not taking payments.",
        test:function(g){return g.has("replica")&&g.edge("db","replica","replicates");}},
      {id:"reports",w:2,label:"Reports read the follower.",
        test:function(g){return g.edge("service","replica","reads");},
        near:function(g){return g.has("replica")?"The follower is drawn and the reports still read the primary.":"";}},
      {id:"recon",w:2,label:"The comparison reads the follower and the files.",
        test:function(g){return g.edge("worker","replica","reads")&&g.edge("worker","objstore","reads");}},
      {id:"queue",w:2,label:"The files are worked through a queue.",
        why:"Seventy-two files arriving at once is a burst. A queue turns it into a line.",
        test:function(g){return g.has("queue")&&g.link("queue","worker");}},
      {id:"proj",w:1,label:"The running balance is still kept up to date.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"flag",w:1,label:"Mismatches still go somewhere a person works through.",
        test:function(g){return g.link("worker","dlq")||g.link("queue","dlq");}}
    ],
    traps:[
      {id:"noscan",label:"The comparison does not scan the primary.",
        test:function(g){return !g.edge("worker","db","reads");},
        detail:function(g){return "A month of entries scanned off the primary at eighty-five percent CPU is the timeout you were asked to remove.";}}
    ],
    review:[
      {q:"Why is a follower the right place for the forty reports, when the data is money?",options:[
        {t:"A report is a read of yesterday, so a few seconds of lag changes nothing, and it keeps forty scans away from the payments path.",ok:true,
         why:"The question for any read is how fresh it has to be. Reports: not very. Taking a payment: completely."},
        {t:"Followers are faster at large scans than primaries.",
         why:"Same engine, same query plans. What you gain is that the scan is not competing with payments."},
        {t:"Reports are read-only, so they belong on a read-only copy.",
         why:"Read-only is what makes it possible, not what makes it worth doing. The reason is contention."}
      ]},
      {q:"The running balance is written by a worker to the primary. Why not keep it on the follower with the reports?",options:[
        {t:"A follower only follows. The balance has to be written somewhere that takes writes, and it reaches the follower through replication.",ok:true,
         why:"This is the rule that catches people: every write goes to the primary, however convenient the follower looks."},
        {t:"The balance changes too often to be worth replicating.",
         why:"Forty-four thousand entries a day is a trickle for replication."},
        {t:"The reports need the balance to be exact, so it must come from the primary.",
         why:"They read it from the follower in this design, seconds behind, and that is fine for a report."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:70},{id:"s2",type:"external",x:16,y:310},
        {id:"s3",type:"service",x:170,y:190},{id:"s4",type:"service",x:330,y:60},
        {id:"s5",type:"db",x:520,y:40},{id:"s6",type:"replica",x:520,y:160},
        {id:"s7",type:"objstore",x:180,y:330},{id:"s8",type:"queue",x:350,y:330},
        {id:"s9",type:"worker",x:520,y:330},{id:"s10",type:"dlq",x:650,y:240}],
      edges:[{from:"s1",to:"s3",label:""},{from:"s3",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s5",label:"writes"},{from:"s4",to:"s6",label:"reads"},
        {from:"s5",to:"s6",label:"replicates"},
        {from:"s2",to:"s7",label:"uploads"},{from:"s7",to:"s8",label:"enqueue"},
        {from:"s8",to:"s9",label:"consumes"},{from:"s9",to:"s7",label:"reads"},
        {from:"s9",to:"s6",label:"reads"},{from:"s9",to:"s5",label:"writes"},
        {from:"s9",to:"s10",label:"on failure"}]},
    debrief:"The ledger did not change. What changed is who reads what: payments own the primary, everything that can be a few seconds late reads the follower, and a burst of files became a queue instead of an outage."
  }]
}

];

T2.forEach(function(c){CHALLENGES.push(c);});

HINTS["webhooks"]=[
  ["Three blocks. The provider, your service, the database.",
   "Two thousand a day is three an hour per minute of work. Read the numbers before you add a queue."],
  ["Look the event id up before you do anything with it.",
   "Nine hundred milliseconds of work inside a request you must answer in one second. Move the work, not the receiving."],
  ["One worker, thirty hours, one hour allowed. That ratio is the answer to how many.",
   "A refund that arrives before its charge is not a failure. It needs a way back into the queue."]
];
HINTS["search"]=[
  ["Twenty-five milliseconds. There is nothing to fix yet.",
   "Staff search for what they just saved. That rules out a copy."],
  ["The database still says what a product is. Something else says which products match.",
   "Two writes in one request can half-fail. Give the second one retries."],
  ["Four hours of rebuilding, and no downtime allowed. Build it next to the one that works.",
   "Forty million rows scanned off a primary at seventy percent. There is a copy for that."]
];
HINTS["strangler"]=[
  ["Nothing moves in this stage. Make it possible to move something later.",
   "Five callers, two you control. The address has to stop being theirs."],
  ["Its own database, or it is not a service.",
   "The new database has to learn about orders without reading the old tables."],
  ["Seventy-three call sites still need an order from somewhere.",
   "Two writers for the same data is the thing you have been avoiding since stage one."]
];
HINTS["ledger"]=[
  ["Three writers, one of them a webhook. They all need to go through the same door.",
   "Count the arrows that write to the money tables. The number is one."],
  ["A balance you cannot explain is a balance that was updated in place.",
   "The bank's file is the only opinion in this system that is not yours."],
  ["Payments own the primary. Everything that can be seconds late reads the copy.",
   "Seventy-two files at once is a burst, and you already know what absorbs a burst."]
];

PREP["webhooks"]={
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
};
PREP["search"]={
  mins:14,
  need:[
    "Why LIKE '%word%' cannot use a normal index, and what an inverted index does instead.",
    "Source of truth: the one store you would rebuild the others from.",
    "Staleness budget: how old an answer is allowed to be, written down as a number.",
    "Dual write: updating two stores in one request, and why the second failure is the one that hurts."
  ],
  read:[
    {t:"Full text search",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/textsearch-intro.html",
     why:"The search you already own, and where it stops being enough."},
    {t:"Transactional outbox",src:"microservices.io",href:"https://microservices.io/patterns/data/transactional-outbox.html",
     why:"How a second store finds out about a change without a dual write."},
    {t:"Materialized View",src:"Microsoft",href:MS+"materialized-view",
     why:"The general idea: a copy shaped for how it is read, rebuilt from the source."},
    {t:"Index Table",src:"Microsoft",href:MS+"index-table",
     why:"Short, and makes the cost of a second copy explicit."}
  ]
};
PREP["strangler"]={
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
};
PREP["ledger"]={
  mins:16,
  need:[
    "Double entry: every movement is recorded twice, so the books only balance if both sides were written.",
    "Append-only: rows are added, never edited, and the current state is derived from them.",
    "Projection: a stored summary, such as a balance, rebuilt from the entries when it is wrong.",
    "Reconciliation: comparing your record against an outside one, on a schedule, and recording the differences."
  ],
  read:[
    {t:"Accounting for developers",src:"Modern Treasury",href:"https://www.moderntreasury.com/journal/accounting-for-developers-part-i",
     why:"Debits, credits and why money is modelled as entries rather than balances."},
    {t:"Event Sourcing",src:"Martin Fowler",href:"https://martinfowler.com/eaaDev/EventSourcing.html",
     why:"The append-only idea in its general form."},
    {t:"Event Sourcing",src:"Microsoft",href:MS+"event-sourcing",
     why:"The same thing with the trade-offs listed, including when not to."},
    {t:"Materialized View",src:"Microsoft",href:MS+"materialized-view",
     why:"How the running balance is kept, and what to do when it drifts."}
  ]
};

/* Written-next lists: drop what is now playable. */
(function(){
  var done={"Idempotent webhook receipt":1,"Search your own catalogue":1,
            "Carving orders out of the monolith":1,"The ledger stopped balancing":1};
  TRACKS.forEach(function(t){
    t.items=t.items.filter(function(i){return !done[i.t];});
  });
})();
