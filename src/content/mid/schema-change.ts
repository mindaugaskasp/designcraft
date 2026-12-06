import type {Challenge} from "../../model/types.ts";
import {PG} from "../links.ts";

const PARALLEL = "https://martinfowler.com/bliki/ParallelChange.html";
const STRIPE = "https://stripe.com/blog/online-migrations";
const GHOST = "https://github.com/github/gh-ost";

/* ---------------------------------------------------------------- MID */
export const schemaChange: Challenge = {
  id:"schema-change",level:"mid",title:"Four hundred million rows, and a new column",
  tags:["migrations","expand and contract","no downtime"],
  blurb:"The column has to exist, be filled, and become NOT NULL. One UPDATE locks the table for forty minutes and nobody is allowed a maintenance window.",
  system:"Ticket sales",
  premise:"Six app instances, one primary and a read replica. The tickets table has 400 million rows and every screen in the product touches it.",
  concepts:[
    {name:"Expand, migrate, contract",text:"A schema change that cannot stop the site is three changes. Add the new thing so both the old and the new code are happy, move the data, and only then take the old thing away.",
     link:{label:"Martin Fowler: Parallel Change",href:PARALLEL}},
    {name:"The lock is the whole problem",text:"Adding a nullable column is instant. Filling four hundred million rows in one statement holds a write lock for as long as it takes, and every write behind it waits.",
     link:{label:"PostgreSQL: ALTER TABLE",href:PG+"sql-altertable.html"}},
    {name:"A backfill is a job, not a deploy",text:"Work measured in hours belongs somewhere you can pause it, watch it and start it again on Monday. Inside a deploy script it is none of those things.",
     link:{label:"Stripe: online migrations at scale",href:STRIPE}}
  ],
  /* Today's system: nothing is wrong with it yet. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:160},{id:"b2",type:"lb",x:170,y:160},
      {id:"b3",type:"service",x:330,y:160},{id:"b4",type:"db",x:650,y:40},
      {id:"b5",type:"replica",x:650,y:240}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:""},
      {from:"b2",to:"b1",label:"returns"},{from:"b3",to:"b4",label:"writes"},
      {from:"b3",to:"b5",label:"reads"},{from:"b4",to:"b5",label:"replicates"}]},
  stages:[
  {
    name:"Fill it without stopping",xp:45,judgeWeight:0.45,
    ask:"The column has to exist and every one of four hundred million rows has to have a value in it, with the site up the whole time.",
    scenario:"Adding the column empty takes a moment. Filling it in one statement takes the table's write lock for about forty minutes, and three hundred writes a second queue up behind it. The work has to be something you can pause at nine in the morning and start again at midnight.",
    numbers:[["Rows","400M"],["Writes","310 / s"],["Reads","2,400 / s"],["One big UPDATE","~40 min locked"],["Downtime allowed","none"],["Replication lag budget","5 s"]],
    constraint:"The backfill runs in batches, outside the request path, and survives being stopped.",
    allowed:["client","lb","service","db","replica","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"write",w:2,label:"The service still writes the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"batches",w:2,label:"The work is cut into batches on a queue.",
        why:"A queue is what makes the backfill resumable. Stopping it is not finishing the batch you are on, and the rest are still sitting there.",
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"apply",w:2,label:"A worker takes a batch at a time and writes the primary.",
        why:"Small transactions give the write lock back between them. That is the difference between forty minutes locked and forty minutes of short pauses.",
        link:{label:"Online migrations at scale",href:STRIPE},
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");},
        near:function(g){return g.has("worker")?"The worker is on the canvas. Say where it takes work from and where it puts it.":"";}},
      {id:"scan",w:1,label:"The worker looks for rows that still need filling on the replica.",
        why:"Finding them is a four-hundred-million-row scan. The replica is already paid for and the primary has a product to serve.",
        test:function(g){return g.edge("worker","replica","reads");}},
      {id:"readrep",w:1,label:"Product reads still go to the replica.",test:function(g){return g.edge("service","replica","reads");}},
      {id:"repl",w:1,label:"The replica still follows the primary.",test:function(g){return g.edge("db","replica","replicates");}},
      {id:"answer",w:1,label:"Something comes back to the caller.",test:function(g){return g.edge("lb","client","returns");}}
    ],
    traps:[
      {id:"viaapi",label:"The backfill does not go through the product's own API.",
        test:function(g){return !g.edge("worker","service");},
        detail:function(){return "Four hundred million rows through the HTTP path is a load test with a schema change attached.";}}
    ],
    review:[
      {q:"Why look for the unfilled rows on the replica rather than the primary?",options:[
        {t:"The scan is the expensive half and the replica is already running. The writes still go to the primary, where they have to.",ok:true,
         why:"Split the job by cost: the read is big and can go anywhere, the write is small and has one place to be."},
        {t:"Because the primary would hand back rows the replica has not seen yet.",
         why:"It is the other way round: the replica is the one that is behind. The rows it has not seen were written by code that already fills the column."},
        {t:"Because reading and writing the same table in one transaction deadlocks.",
         why:"It does not. Batched updates can deadlock against product writes, which is an argument for small batches, not for a different machine to read from."}]},
      {q:"Three hours in, replication lag reaches forty seconds. What is the lever?",options:[
        {t:"Slow the backfill down. It is the only load here that nobody is waiting on.",ok:true,
         why:"Lag is the read path's freshness. The backfill is the one write stream you are allowed to make smaller."},
        {t:"Point product reads at the primary until the backfill is done.",
         why:"Then the backfill and 2,400 reads a second share one machine. The lag you were worried about becomes an outage."},
        {t:"Give the replica a bigger machine.",
         why:"Lag here is one stream of changes applied in order. A bigger machine rarely moves that, and not this afternoon."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"lb",x:170,y:160},
        {id:"s3",type:"service",x:330,y:160},{id:"s4",type:"db",x:650,y:40},
        {id:"s5",type:"replica",x:650,y:240},{id:"s6",type:"queue",x:170,y:330},
        {id:"s7",type:"worker",x:400,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"replicates"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s5",label:"reads"},{from:"s7",to:"s4",label:"writes"}]},
    debrief:"Two blocks turned a forty-minute lock into a job with a speed dial on it. Nothing about the product changed: the same requests arrive at the same service, and the migration happens beside them rather than instead of them."
  },
  {
    name:"Two versions at once",xp:95,
    ask:"Survive twenty minutes of the old build and the new build taking writes together.",
    scenario:"Instances are replaced two at a time. For about twenty minutes the old build, which has never heard of the column, and the new build, which fills it, are both taking writes. The product also caches ticket rows for ninety seconds, in the old shape.",
    numbers:[["Instances","6"],["Deploy window","~20 min"],["Writes in the window","310 / s"],["Cache TTL","90 s"],["Cached rows","1.1M"],["Builds serving at once","2"]],
    constraint:"Both builds keep writing. Neither one may leave a row the other cannot read.",
    allowed:["client","lb","service","db","replica","queue","worker","cache","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"The load balancer spreads requests across both builds.",
        test:function(g){return g.edge("client","lb")&&g.edgeCount("lb","service")>=2;},
        near:function(g){return g.count("service")>=2?"Both builds are drawn and the load balancer only reaches one of them.":"";}},
      {id:"two",w:2,label:"Two builds of the service are serving at the same time.",
        why:"This is what a rolling deploy is. Drawing one build is drawing the twenty minutes you are trying to survive out of the picture.",
        link:{label:"Parallel Change",href:PARALLEL},
        test:function(g){return g.count("service")>=2;}},
      {id:"bothwrite",w:2,label:"Both builds write the primary.",
        why:"The old build is not read-only for twenty minutes. It is taking its share of three hundred writes a second.",
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length>=2;}},
      {id:"cache",w:2,label:"Ticket rows are read from the cache.",test:function(g){return g.edge("service","cache","reads");}},
      {id:"inval",w:2,label:"A write clears the cached row.",
        why:"Ninety seconds of a row in the old shape is ninety seconds of a screen that disagrees with the database, and it is the new build's rows that look wrong.",
        test:function(g){return g.edge("service","cache","invalidate");},
        near:function(g){return g.edge("service","cache")?"The cache is wired up. Say what a write does to it.":"";}},
      {id:"backfill",w:2,label:"The backfill is still going.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"readrep",w:1,label:"Product reads still go to the replica.",test:function(g){return g.edge("service","replica","reads");}},
      {id:"repl",w:1,label:"The replica still follows the primary.",test:function(g){return g.edge("db","replica","replicates");}}
    ],
    traps:[
      {id:"viaapi",label:"The backfill still does not go through the product's own API.",
        test:function(g){return !g.edge("worker","service");}}
    ],
    review:[
      {q:"Why must the new column stay nullable while both builds are serving?",options:[
        {t:"The old build inserts rows without it. A NOT NULL column would make every one of those inserts fail.",ok:true,
         why:"The constraint is a promise about every writer. One writer that does not know about the column cannot keep it."},
        {t:"Because the backfill has not reached every row yet.",
         why:"True as well, and it ends when the backfill ends. The old build is the reason the constraint has to wait for the deploy, not the data."},
        {t:"Because a default value would have to be written to all 400 million rows at once.",
         why:"On a modern database a default is recorded once, not written per row. That is not what is blocking the constraint here."}]},
      {q:"Someone suggests giving the new build its own cache so the two never see each other's entries. What is wrong with that?",options:[
        {t:"The same ticket then has two answers, and which one a customer gets depends on which build served them.",ok:true,
         why:"Two caches over one table is two versions of the truth. Clearing on write gives one, which is the thing you actually wanted."},
        {t:"A second cache would double what you spend on memory.",
         why:"It would, and for twenty minutes nobody would care. The problem is correctness."},
        {t:"The old build would stop being able to invalidate the new build's entries.",
         why:"It would, and that is a restatement of the same fault rather than a separate one."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"lb",x:170,y:160},
        {id:"s3",type:"service",x:340,y:40},{id:"s4",type:"service",x:340,y:230},
        {id:"s5",type:"db",x:700,y:40},{id:"s6",type:"replica",x:700,y:230},
        {id:"s7",type:"cache",x:520,y:330},{id:"s8",type:"queue",x:16,y:330},
        {id:"s9",type:"worker",x:180,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"writes"},{from:"s4",to:"s5",label:"writes"},
        {from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"reads"},
        {from:"s3",to:"s7",label:"reads"},{from:"s3",to:"s7",label:"invalidate"},
        {from:"s4",to:"s7",label:"reads"},{from:"s4",to:"s7",label:"invalidate"},
        {from:"s5",to:"s6",label:"replicates"},{from:"s4",to:"s8",label:"enqueue"},
        {from:"s8",to:"s9",label:"consumes"},{from:"s9",to:"s6",label:"reads"},
        {from:"s9",to:"s5",label:"writes"}]},
    debrief:"The twenty minutes nobody draws is the twenty minutes the migration breaks in. Both builds write, both clear the cache, and the column stays nullable because one of the two writers has never heard of it."
  },
  {
    name:"Make it required",xp:140,
    ask:"Set the constraint, take the old column away, and be able to undo it before the next deploy.",
    scenario:"The backfill reported finished. Three of its four thousand batches had failed on rows with bad data, were written to a log line, and were never run again. The old build is off the fleet. Two reports still read the old column.",
    numbers:[["Batches","4,000"],["Batches that failed","3"],["Rows still empty","unknown"],["Builds serving","1"],["Reports on the old column","2"],["Rollback target","under 10 min"]],
    constraint:"A batch that fails is kept, not dropped. The constraint goes on after the count of empty rows is zero, not before.",
    allowed:["client","lb","service","db","replica","queue","worker","cache","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"one",w:2,label:"One build is serving again.",
        why:"The constraint is a promise about every writer. It can only be made once the writer that cannot keep it is gone.",
        link:{label:"Constraints",href:PG+"ddl-constraints.html"},
        test:function(g){return g.count("service")===1;},
        near:function(g){return g.count("service")>1?"Both builds are still drawn. The deploy finished.":"";}},
      {id:"write",w:2,label:"The service writes the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"dead",w:2,label:"A batch that cannot be applied is kept.",
        why:"Three batches went into a log line and out of the system. A dead-letter queue is the same failure with the work still in your hands.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"verify",w:2,label:"Something counts what is still empty, on the replica.",
        why:"\"The job said it finished\" is not the same fact as \"no row is empty\", and the constraint only survives the second one.",
        test:function(g){return g.edge("worker","replica","reads");}},
      {id:"inval",w:2,label:"A write still clears the cached row.",test:function(g){return g.edge("service","cache","invalidate");}},
      {id:"cache",w:1,label:"Rows are still read from the cache.",test:function(g){return g.edge("service","cache","reads");}},
      {id:"apply",w:1,label:"The worker still writes the rows it fixes.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"repl",w:1,label:"The replica still follows the primary.",test:function(g){return g.edge("db","replica","replicates");}}
    ],
    traps:[
      {id:"viaapi",label:"The backfill still does not go through the product's own API.",
        test:function(g){return !g.edge("worker","service");}}
    ],
    review:[
      {q:"Three batches were logged and dropped. Why is a dead-letter queue better than a louder log line?",options:[
        {t:"The batch is still there to run again. A log line tells you work was lost; the queue hands it back.",ok:true,
         why:"The difference is not how loudly you failed. It is whether the failure left you holding the job."},
        {t:"Logs at this volume are sampled, so the lines were probably thrown away anyway.",
         why:"They may well have been. A line you did keep still leaves you with nothing to re-run."},
        {t:"A database can reject a batch without raising an error at all.",
         why:"It raises one. The job swallowed it, and the queue is what makes swallowing it survivable."}]},
      {q:"Why keep the old column on disk after the constraint goes on?",options:[
        {t:"Dropping a constraint takes seconds and the old data is still sitting there. That is the whole rollback.",ok:true,
         why:"Contract last, and contract late. The column costs you storage and buys you a ten-minute way back."},
        {t:"Because the two reports have not been rewritten yet.",
         why:"A real reason to keep it, and one that disappears the week the reports change. The rollback reason outlives that."},
        {t:"Because dropping a column rewrites the whole table.",
         why:"On most databases it is a catalogue change, not a rewrite. Cheapness is not what is keeping it."}]},
      {q:"The count of empty rows comes back as eleven. What does that tell you about the three failed batches?",options:[
        {t:"Less than it looks. Eleven rows is a number to go and look at, and the three batches covered a hundred thousand.",ok:true,
         why:"The count is the fact you trust; the batch report is the one you do not. They disagreeing is the interesting part."},
        {t:"That the three batches were mostly applied before they failed.",
         why:"Possible, and it assumes the batches were partially committed, which is a thing you would want to have designed rather than inferred."},
        {t:"That eleven rows were inserted by the old build during the deploy.",
         why:"The old build has been gone since the start of this stage. These rows predate it."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"lb",x:170,y:160},
        {id:"s3",type:"service",x:340,y:160},{id:"s4",type:"db",x:700,y:40},
        {id:"s5",type:"replica",x:700,y:230},{id:"s6",type:"cache",x:520,y:330},
        {id:"s7",type:"queue",x:16,y:330},{id:"s8",type:"worker",x:180,y:330},
        {id:"s9",type:"dlq",x:344,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"replicates"},
        {from:"s3",to:"s6",label:"reads"},{from:"s3",to:"s6",label:"invalidate"},
        {from:"s3",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s5",label:"reads"},{from:"s8",to:"s4",label:"writes"},
        {from:"s8",to:"s9",label:"on failure"}]},
    debrief:"Expand, migrate, contract, and the contract step waited for two facts rather than one: the last build that could break the promise was gone, and a count said no row was empty. The old column is still on disk, which is the cheapest rollback in this exercise."
  }],
  hints:[
  ["One statement is the problem. Cut the work up and put it somewhere you can stop it.",
   "A four-hundred-million-row scan does not have to happen on the machine serving the product."],
  ["A rolling deploy means two builds, so draw two.",
   "Ninety seconds of a cached row in the old shape is ninety seconds of a wrong screen."],
  ["Three batches failed into a log line. Give them somewhere to land instead.",
   "\"The job finished\" and \"no row is empty\" are two different facts."]
],
  prep:{
  mins:14,
  need:[
    "Expand and contract: add the new column, move the data, remove the old one, as three separate releases.",
    "Why adding a nullable column is cheap and filling it in one statement is not.",
    "That a rolling deploy runs two builds at once, and both of them are writing.",
    "Backfill: working through rows that already exist while new ones keep arriving."
  ],
  read:[
    {t:"Parallel Change",src:"Martin Fowler",href:PARALLEL,
     why:"Expand and contract under its other name, in two pages."},
    {t:"Online migrations at scale",src:"Stripe",href:STRIPE,
     why:"The four-step version of this exercise, with the dual-write period spelled out."},
    {t:"ALTER TABLE",src:"PostgreSQL",href:PG+"sql-altertable.html",
     why:"Which changes take which lock. Worth knowing before you promise no downtime."},
    {t:"gh-ost",src:"GitHub",href:GHOST,
     why:"What it takes to change a large table without locking it, written as a tool."}
  ]
},
};
