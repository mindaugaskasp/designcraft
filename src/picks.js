/* ===================== choices =====================
   Short, optional sets about picking between tools. No canvas, no stars, no unlocks.
   They sit beside the tracks because the decision comes up long before the diagram does. */

var PICKS=[

{id:"broker",title:"Queue or log",
 blurb:"RabbitMQ hands a job to one worker. Kafka keeps the record and lets many readers pass over it.",
 mins:6,
 read:[
  {t:"What is a message broker",src:"IBM",href:"https://www.ibm.com/think/topics/message-brokers",why:"The two shapes side by side, without a vendor pitch."},
  {t:"Kafka design",src:"Apache Kafka",href:"https://kafka.apache.org/documentation/#design",why:"Why the log is a file on disk and what that buys."},
  {t:"Queues",src:"RabbitMQ",href:"https://www.rabbitmq.com/docs/queues",why:"What a queue holds and what happens after a message is taken."}
 ],
 questions:[
  {q:"Five hundred emails an hour. Each one is sent once and then it is finished. Which fits?",
   options:[
    {t:"A queue. One worker takes the job, sends the email, and the job is gone.",ok:true,
     why:"Nothing later needs to read that email again. Once it is sent, the record has no second reader."},
    {t:"A log. Keeping every sent email for seven days helps when support asks what went out.",
     why:"That is a reason to write a log line, not a reason to deliver the work through a log."},
    {t:"Either. At 500 an hour the volume decides nothing.",
     why:"The volume decides nothing, which is why the shape of the work decides instead: one worker, one job, done."}]},

  {q:"Orders must be read by billing, by the warehouse, and by a reporting job that is written next quarter. Which fits?",
   options:[
    {t:"A log. Each reader keeps its own position, and the quarter-late reader can start from the beginning.",ok:true,
     why:"This is the one thing a log does that a queue does not: the same record is read more than once, by readers that do not exist yet."},
    {t:"A queue per reader, and the producer writes the order into all three.",
     why:"Workable, and the producer now has to know every reader. The fourth one means a code change in the producer."},
    {t:"One queue. Billing, the warehouse and reporting all take from it.",
     why:"Then each order goes to whichever one takes it first. Three readers sharing a queue split the work; they do not each see it."}]},

  {q:"A job fails. What is the difference between the two?",
   options:[
    {t:"A queue can hand it back for another try and move it aside after a few. A log just leaves the reader stuck at that position.",ok:true,
     why:"Retry and dead-lettering are queue features. With a log, handling a bad record is your code's problem."},
    {t:"A log retries automatically because the record is still there.",
     why:"The record being there is not a retry. Something has to decide to read it again."},
    {t:"Neither retries. Both need a dead-letter queue.",
     why:"A broker retries and dead-letters for you. That is part of what you are paying it for."}]},

  {q:"Every change to one customer's account has to be handled in the order it happened, and there are two million customers. What gives you that?",
   options:[
    {t:"Partition the log by customer id. One partition is ordered, and one reader handles it at a time.",ok:true,
     why:"Order holds inside a partition, not across the topic. The key you partition by is the unit of ordering you get."},
    {t:"Any log. Records come out in the order they went in.",
     why:"Within one partition, yes. Across partitions there is no order, and a topic usually has several."},
    {t:"A queue with one worker.",
     why:"Order for every customer at the price of one worker for all two million. A real answer at low volume, a dead end here."}]},

  {q:"Thirty jobs a day, one service, a Postgres database already running. What is the honest answer?",
   options:[
    {t:"A table with a status column. Thirty rows a day does not pay for a broker to run and watch.",ok:true,
     why:"A broker is a service to deploy, monitor and upgrade. At this volume the table costs nothing and you already back it up."},
    {t:"A queue. Starting with the right tool avoids a migration later.",
     why:"The migration is one afternoon if it ever comes. The broker is forever."},
    {t:"A log, so the job history is kept.",
     why:"The table keeps the history too, and you can query it with SQL."}]}
 ]},

{id:"exchanges",title:"Where RabbitMQ sends a message",
 blurb:"The exchange decides which queues get a copy. There are four kinds and they answer different questions.",
 mins:6,
 read:[
  {t:"Exchanges",src:"RabbitMQ",href:"https://www.rabbitmq.com/tutorials/amqp-concepts",why:"The four types, with the routing rules written out."},
  {t:"Topic exchange tutorial",src:"RabbitMQ",href:"https://www.rabbitmq.com/tutorials/tutorial-five-python",why:"Pattern matching on routing keys, with worked examples."}
 ],
 questions:[
  {q:"One queue for PDF jobs, one for image jobs. The producer knows which kind each job is. Which exchange?",
   options:[
    {t:"Direct. The routing key is \"pdf\" or \"image\", and each queue binds to its own key.",ok:true,
     why:"An exact match on a known key is what direct does, and nothing simpler is needed."},
    {t:"Topic, so a third kind can be added later without changing the producer.",
     why:"A new kind means a new queue and a new binding either way. Topic earns its place when one message matches several patterns."},
    {t:"Fanout, with each consumer ignoring the jobs that are not for it.",
     why:"Then both queues hold every job and each worker throws half away. The work doubles for no gain."}]},

  {q:"An order is placed. Billing, the warehouse and the audit log each need their own copy. Which exchange is built for that?",
   options:[
    {t:"Fanout. Every bound queue gets a copy and the routing key is ignored.",ok:true,
     why:"Three readers that all want everything is exactly the case fanout is for."},
    {t:"Direct with the routing key \"order\", and all three queues bound to it.",
     why:"That does work. It is fanout with an extra step, and the key implies a choice that is not being made."},
    {t:"Three direct exchanges, one per consumer.",
     why:"Three exchanges to express one broadcast. The producer now publishes three times."}]},

  {q:"Queues want things like \"every event from the EU region\" or \"every payment event, any region\". Which exchange is built for that?",
   options:[
    {t:"Topic. Keys like \"eu.payment.captured\", and bindings like \"eu.#\" or \"*.payment.*\".",ok:true,
     why:"One message matching several patterns at once is the thing topic does and the others cannot."},
    {t:"Direct, with a routing key for every combination.",
     why:"Two regions and five event types is ten keys, and every queue has to bind to all the ones it cares about."},
    {t:"Headers, with region and event type as header fields.",
     why:"That works and is slower, because matching reads a table instead of a string. Headers is for choices that are not strings at all."}]},

  {q:"A message is published to a direct exchange with a routing key that no queue is bound to. What happens?",
   options:[
    {t:"It is dropped, unless the publisher asked to be told or an alternate exchange is set.",ok:true,
     why:"An exchange is not storage. With nowhere to route, the message is gone, silently by default."},
    {t:"It waits in the exchange until a queue binds to that key.",
     why:"Exchanges hold nothing. Only queues hold messages."},
    {t:"It goes to the dead-letter queue.",
     why:"Dead-lettering happens to messages already in a queue. This one never reached one."}]},

  {q:"Every service in the system publishes to one topic exchange with a key naming the event. What goes wrong first?",
   options:[
    {t:"Nobody can say who listens to what, so no event can safely change shape.",ok:true,
     why:"The broker will not tell you who is bound to a pattern. The coupling is still there; it is just no longer visible."},
    {t:"The exchange becomes a throughput bottleneck.",
     why:"Routing is cheap. One exchange handles far more than most systems produce."},
    {t:"Pattern matching gets slow once there are many bindings.",
     why:"Measurable at thousands of bindings, and not what bites a team first."}]}
 ],
 draw:{
  name:"Fan out one event",
  goal:"One order, three teams that each need it.",
  scenario:"Billing charges the card, the warehouse picks the item, and an audit job writes down what happened. Today the service calls all three in turn, so a warehouse outage fails the order.",
  numbers:[["Orders","4,000 / day"],["Readers today","3"],["Readers next quarter","nobody knows"],["Warehouse outage last month","26 minutes"]],
  constraint:"The service publishes once and does not know who is listening.",
  allowed:["service","exchange","queue","worker"],
  seed:{blocks:[{id:"b1",type:"service",x:40,y:190}],edges:[]},
  checks:[
   {id:"ex",w:2,label:"An exchange stands between the service and the readers.",
    why:"It is the piece that lets a fourth reader arrive without the service changing.",
    test:function(g){return g.has("exchange");}},
   {id:"pub",w:2,label:"The service publishes to the exchange.",
    test:function(g){return g.edge("service","exchange");}},
   {id:"once",w:2,label:"It publishes once, not once per reader.",
    why:"Publishing three times puts the list of readers back inside the service.",
    test:function(g){return g.edgeCount("service","exchange")<=1;},
    near:function(g){return g.edgeCount("service","exchange")>1?"There is more than one publish arrow out of the service.":"";}},
   {id:"three",w:2,label:"Three queues, one per reader.",
    why:"Readers that share a queue split the messages between them instead of each seeing all of them.",
    test:function(g){return g.count("queue")>=3;}},
   {id:"bound",w:2,label:"The exchange feeds every queue.",
    test:function(g){return g.everyOf("queue",function(id){return g.anyLink(id,"exchange");});},
    near:function(g){return g.has("queue")?"A queue nothing is bound to never receives anything.":"";}},
   {id:"consume",w:2,label:"Each queue has its own consumer.",
    test:function(g){return g.count("worker")>=3&&g.everyOf("worker",function(id){return g.anyLink(id,"queue");});}},
   {id:"nodirect",w:1,label:"The service does not call the readers itself.",
    test:function(g){return !g.edge("service","worker");}}
  ],
  traps:[
   {id:"shared",label:"No single queue shared by all three readers.",
    test:function(g){return !(g.count("worker")>=2&&g.count("queue")<2);}}
  ],
  solution:{blocks:[{id:"s1",type:"service",x:30,y:190},{id:"s2",type:"exchange",x:225,y:190},
    {id:"s3",type:"queue",x:420,y:40},{id:"s4",type:"queue",x:420,y:190},{id:"s5",type:"queue",x:420,y:340},
    {id:"s6",type:"worker",x:620,y:40},{id:"s7",type:"worker",x:620,y:190},{id:"s8",type:"worker",x:620,y:340}],
   edges:[{from:"s1",to:"s2",label:"sends"},
    {from:"s2",to:"s3",label:"fan-out"},{from:"s2",to:"s4",label:"fan-out"},{from:"s2",to:"s5",label:"fan-out"},
    {from:"s3",to:"s6",label:"consumes"},{from:"s4",to:"s7",label:"consumes"},{from:"s5",to:"s8",label:"consumes"}]},
  debrief:"The exchange is the only part that knows who listens, and it is configuration rather than code. A fourth reader is a new queue and a binding, with nothing redeployed."
 }},

{id:"pickdb",title:"Picking a database",
 blurb:"Most of the time the answer is the relational one you already run. These are the cases where it is not.",
 mins:7,
 read:[
  {t:"When to use which data store",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/data-store-overview",why:"A plain list of store types against the shapes of data they suit."},
  {t:"Indexes",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/indexes.html",why:"Most \"we need a different database\" problems are a missing index."}
 ],
 questions:[
  {q:"Orders, customers, invoices. Reports join across all three. Twelve thousand rows a day. What do you pick?",
   options:[
    {t:"A relational database. The data has relations and the reports are joins.",ok:true,
     why:"Joins and transactions across related rows are what it is for, and 12,000 rows a day is small."},
    {t:"A document store, keeping each order with its customer and lines inside it.",
     why:"Reads of one order get fast. The reports then join documents by hand in your code, and a customer's name is now stored in a thousand places."},
    {t:"A relational database for writes and a document store for the reports.",
     why:"Two stores and a sync job before anything has been measured."}]},

  {q:"Product pages. Each category has its own fields, and marketing adds fields without asking. What do you pick?",
   options:[
    {t:"A document store, or a JSON column in the relational database you already run.",ok:true,
     why:"Fields that differ per row and change often are what a document holds well. A JSON column gets you that without a second database."},
    {t:"A relational table with a column per field, added by migration.",
     why:"Defensible while the fields are few. It stops being defensible when marketing adds one a week."},
    {t:"A key-value store with the whole page under one key.",
     why:"Fine until someone asks which products have free shipping. You cannot query inside the value."}]},

  {q:"Session data. One key, read on every request, gone after an hour. What do you pick?",
   options:[
    {t:"A key-value store. One key, one value, a time-to-live, and nothing to query.",ok:true,
     why:"No relations, no queries, no durability need past the hour. Everything else is weight you do not use."},
    {t:"A relational table with a session id and an expiry column.",
     why:"It works, and you are now writing to the database you were trying to keep idle, on every request."},
    {t:"The application's memory, with sticky sessions at the balancer.",
     why:"Then a restart signs everyone out and the balancer has to keep each user on one instance."}]},

  {q:"\"Find every article mentioning refunds, ranked by relevance, with typos forgiven.\" What do you pick?",
   options:[
    {t:"A search index, kept up to date from the database that owns the data.",ok:true,
     why:"Ranking, stemming and fuzzy matching are a search engine's job. The database stays the source of truth."},
    {t:"Full-text search in PostgreSQL.",
     why:"A real answer for one language and modest volume, and it runs out at ranking and typo tolerance."},
    {t:"A LIKE query with wildcards on both sides.",
     why:"No ranking, no stemming, and no index can help it."}]},

  {q:"A query over two million rows takes nine seconds. What comes first?",
   options:[
    {t:"Read the query plan. A missing index explains most of these.",ok:true,
     why:"Two million rows is small. Nine seconds usually means a sequential scan, and the fix is one index."},
    {t:"Add a read replica so the slow query stops blocking everything else.",
     why:"That moves the nine seconds somewhere else. It is still nine seconds."},
    {t:"Move the table to a store built for large scans.",
     why:"A migration to escape a missing index."}]},

  {q:"Nine thousand sensor readings a second, kept for ninety days, always queried by time range. What do you pick?",
   options:[
    {t:"A time-series database, or a relational table partitioned by time.",ok:true,
     why:"Append-only, queried by range, dropped by age. Partitioning by time makes deletion a dropped partition instead of a long delete."},
    {t:"A relational table with an index on the timestamp.",
     why:"Writes stay fine for a while. Deleting ninety-day-old rows is what starts hurting."},
    {t:"A key-value store keyed by sensor and second.",
     why:"Writes are easy. \"The last six hours for this sensor\" then means reading 21,600 keys."}]}
 ]},

{id:"scaledata",title:"Replicas, failover and shards",
 blurb:"Three different answers to three different problems. Picking the wrong one adds a machine and fixes nothing.",
 mins:6,
 read:[
  {t:"Data partitioning",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning",why:"What sharding buys and what it takes away."},
  {t:"High availability",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/high-availability.html",why:"Replication, standbys and failover from the database's own side."}
 ],
 questions:[
  {q:"Reads are 95% of the traffic and the primary is at 80% CPU. What helps?",
   options:[
    {t:"A read replica, with read queries pointed at it.",ok:true,
     why:"Read load is the one problem a replica actually removes from the primary."},
    {t:"Sharding by customer id.",
     why:"That splits writes and data size. Every shard still carries its own share of the reads."},
    {t:"A bigger primary.",
     why:"A fair answer for one more year, and it buys time rather than changing the shape."}]},

  {q:"Writes are 90% of the traffic and the primary is at 80% CPU. What helps?",
   options:[
    {t:"Sharding, so each machine takes a slice of the writes.",ok:true,
     why:"Every replica applies every write. Only splitting the data splits the write load."},
    {t:"More read replicas.",
     why:"Each new replica is another machine replaying all of those writes. It adds load rather than removing it."},
    {t:"A failover replica, so writes can move there under pressure.",
     why:"It takes writes only after a failover, and then it is the primary and the problem is unchanged."}]},

  {q:"What is the difference between a read replica and a failover replica?",
   options:[
    {t:"What you do with it. One answers reads; the other waits to be promoted. Often the same machine, two jobs.",ok:true,
     why:"Both follow the primary. Whether you also send it reads is the choice, and loading the one you plan to promote means the failover lands on a busy machine."},
    {t:"A failover replica copies the whole machine; a read replica copies the data.",
     why:"Both follow the data. Disk-level copies are a third thing and rarer."},
    {t:"A failover replica sits in another region; a read replica sits in the same one.",
     why:"Either can be either. Where it sits is a separate decision from what it is for."}]},

  {q:"A read replica is three seconds behind. A user saves a profile and the next page shows the old name. What is the fix?",
   options:[
    {t:"Read from the primary just after a write by that user, and from the replica otherwise.",ok:true,
     why:"The staleness is real and only matters to the person who just wrote. Route that narrow case to the primary."},
    {t:"Send every read to the primary.",
     why:"That removes the problem and the replica's reason to exist."},
    {t:"Make replication synchronous.",
     why:"Then every write waits for the replica, and a slow replica becomes a slow site."}]},

  {q:"You are sharding orders. What matters most about the shard key?",
   options:[
    {t:"That the queries you actually run can reach one shard with it.",ok:true,
     why:"A key that spreads data evenly but is in none of your queries means every query asks every shard."},
    {t:"That it spreads rows evenly across shards.",
     why:"Necessary, and not sufficient. A random key spreads perfectly and makes every query a fan-out."},
    {t:"That it never changes for a given row.",
     why:"True and worth having, because a changed key means moving the row. It is still second to whether queries can use it."}]},

  {q:"When is sharding the wrong move, even though the database is struggling?",
   options:[
    {t:"When one index, one query rewrite or one cache would have done it.",ok:true,
     why:"Sharding costs you cross-shard joins, global uniqueness and a rebalancing job, forever. It is the last tool, not the first."},
    {t:"When the data is under a terabyte.",
     why:"Size is a weak signal. Plenty of smaller databases need splitting and plenty of larger ones do not."},
    {t:"When the team has not used it before.",
     why:"A reason to be careful, not a reason to rule it out."}]}
 ]}
,

{id:"apis",title:"REST or GraphQL",
 blurb:"One endpoint the client shapes, or many endpoints the server shapes. The trade is caching against round trips.",
 mins:7,
 read:[
  {t:"HTTP request methods",src:"MDN",href:MDN+"HTTP/Methods",why:"What each verb promises, including which ones may be retried."},
  {t:"HTTP response status codes",src:"MDN",href:MDN+"HTTP/Status",why:"The list, with what each one tells the caller to do next."},
  {t:"Best practices",src:"GraphQL",href:"https://graphql.org/learn/best-practices/",why:"Caching, pagination and the N+1 problem, from the project itself."}
 ],
 questions:[
  {q:"One mobile screen needs a user, their last five orders, and the items in each. In REST that is three round trips. What does GraphQL change?",
   options:[
    {t:"The screen asks for exactly those fields in one request, so it stops waiting on three calls in sequence.",ok:true,
     why:"Round trips are what the screen feels. The server still does the same work; the phone just waits once."},
    {t:"Nothing a purpose-built endpoint could not also do.",
     why:"That is the real comparison: one endpoint per screen that you write and maintain, against a query the client writes itself."},
    {t:"Each call gets faster, because less data crosses the wire.",
     why:"Smaller responses help a little. The three waits in a row are what the screen feels."}]},

  {q:"What does REST get from HTTP that a single GraphQL endpoint has to rebuild?",
   options:[
    {t:"Caching. A GET with a URL can be held by the browser, a CDN and a proxy. A POST to /graphql cannot.",ok:true,
     why:"This is the cost teams meet last and feel most: the free layer of caches in front of the API stops working."},
    {t:"Authentication, since bearer tokens are a REST convention.",
     why:"Headers work the same either way."},
    {t:"Status codes.",
     why:"GraphQL can return them. It usually answers 200 with an errors list, which is a convention rather than a limit."}]},

  {q:"POST /orders/123/cancel. What is the objection, and does it matter?",
   options:[
    {t:"It is a verb in the path. It matters once the cancellation itself has a reason, a time and a person attached.",ok:true,
     why:"At that point it was a resource all along, and POST /orders/123/cancellations says so."},
    {t:"It should be DELETE /orders/123.",
     why:"That says the order is gone. A cancelled order is still read, reported on and refunded."},
    {t:"No objection. The path is only a string.",
     why:"It is, and the naming is a guess about what you will need later. Sometimes the guess is fine."}]},

  {q:"A request is well formed but clashes with the current state of the thing it names. Which status?",
   options:[
    {t:"409 Conflict. 422 is for a body that is understood but invalid.",ok:true,
     why:"The pair tells the caller whether retrying unchanged could ever work. 409 says the state has to change first."},
    {t:"400 Bad Request covers both cases.",
     why:"It does, and then the caller has to parse your message to learn whether a retry is pointless."},
    {t:"500, since the server could not complete the request.",
     why:"500 says the fault is yours and invites a retry. This one is the caller's."}]},

  {q:"A GraphQL query asks for 50 users and the orders of each. What happens underneath?",
   options:[
    {t:"The orders resolver runs once per user, so one query becomes 51 database calls unless you batch them.",ok:true,
     why:"The N+1 problem arrives by default here. A per-request batching layer is the usual answer."},
    {t:"The response grows too large for one request.",
     why:"Size is rarely the limit. The round trips to the database are."},
    {t:"The query planner folds it into one join.",
     why:"There is no planner. Resolvers run as written."}]},

  {q:"Which fact about the callers argues hardest for GraphQL?",
   options:[
    {t:"There are many of them, you do not control when they ship, and each wants a different shape.",ok:true,
     why:"That is the case it was built for. One endpoint stops you cutting a new API version for every client."},
    {t:"They are mobile, so bandwidth matters.",
     why:"Trimmed responses help. A purpose-built endpoint trims them too."},
    {t:"They are all internal, so the schema can change freely.",
     why:"Internal callers are the case where a handful of endpoints stays easy."}]},

  {q:"When does REST stay the better pick for something new?",
   options:[
    {t:"When the callers are few and known, the responses cache well, and nobody is asking for per-screen shapes.",ok:true,
     why:"Those three together describe most internal APIs, and they are exactly what GraphQL trades away."},
    {t:"When the team has not used GraphQL before.",
     why:"A reason to be careful. It is not a property of the problem."},
    {t:"When the API is public.",
     why:"Several large public APIs are GraphQL. What decides it is whether callers need shapes you cannot predict."}]}
 ]}
];
