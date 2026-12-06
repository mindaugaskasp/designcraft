import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

export const ledger: Challenge = {
  id:"ledger",level:"senior",title:"The ledger",tags:["money","append-only","reconciliation"],
  blurb:"Payments, refunds and chargebacks are written by three different code paths and disagree with the bank by four thousand a month.",
  system:"Money ledger",
  premise:"Payments, refunds and chargebacks are written by three different code paths, each with its own idea of what a negative amount means.",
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
    ask:"The month-end total is four thousand out and nobody can explain it. Put every movement of money through one place.",
    scenario:"Checkout writes payment rows. The admin tool writes refund rows. The provider's chargeback webhook writes its own. Each has its own idea of what a negative amount means, and the month-end total is about four thousand off.",
    numbers:[["Payments","14,000 / day"],["Refunds","600 / day"],["Chargebacks","40 / day"],["Code paths writing money","3"],["Monthly gap","€4,100"],["People who can explain it","0"]],
    constraint:"One block writes the money tables. Everything else asks it.",
    allowed:["client","external","service","db"],
    tolerated:["standby","lb"],
    checks:[
      {id:"owner",w:2,label:"A service of its own owns the money tables.",
        test:function(g){return g.count("service")>=2;},
        near:function(g){return g.count("service")===1?"One service still does everything. Where is the one that owns the money?":"";}},
      {id:"single",w:2,label:"Exactly one block writes them.",
        why:"Three writers is three sets of rules about what a row means. That is the four thousand euros.",
        link:{label:"Event Sourcing",href:"https://martinfowler.com/eaaDev/EventSourcing.html"},
        test:function(g){return g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length===1;},
        near:function(g){const n=g.edges.filter(function(e){
          return g.type(e.from)==="service"&&g.type(e.to)==="db"&&e.label==="writes";}).length;
          return n>1?n+" services write the money tables. That is the problem you were asked to remove.":"";}},
      {id:"through",w:2,label:"The other paths ask it instead of writing.",test:function(g){return g.edge("service","service");}},
      {id:"hook",w:2,label:"Chargebacks come in through the same door.",
        why:"A webhook that writes money rows directly is the third code path wearing a hat.",
        test:function(g){return g.edge("external","service");}},
      {id:"cust",w:1,label:"Customers and staff reach the application.",test:function(g){return g.enters("client","service");}}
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
      {q:"The chargeback webhook now calls the ledger service instead of writing rows. What did that buy you?",options:[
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
    ask:"Be able to prove the numbers, and find out the same day when they are wrong.",
    scenario:"The single write path stopped new gaps appearing, but rows are still updated in place, so a balance has no history and a wrong one cannot be explained. The bank drops a settlement file every morning at two and nobody compares it to anything.",
    numbers:[["Entries","44,000 / day"],["Bank file","daily, 02:00"],["Balance queries","30 / s"],["Rows updated in place","all of them"],["Time to answer “why”","a day"],["Unexplained gap","€4,100 / month"]],
    constraint:"Entries are appended, never edited. Yesterday's file is compared to yesterday's entries every morning.",
    allowed:["client","external","service","db","objstore","queue","worker","dlq"],
    tolerated:["standby","lb"],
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
        link:{label:"Accounting for developers",href:"https://www.moderntreasury.com/journal/accounting-for-developers-part-i"},
        test:function(g){return g.edge("worker","objstore","reads")&&g.edge("worker","db","reads");},
        near:function(g){return g.has("worker")?"The worker is drawn. It has to read both the file and the entries to compare them.":"";}},
      {id:"proj",w:2,label:"A worker keeps a running balance up to date.",
        why:"Thirty balance queries a second cannot each add up 44,000 entries.",
        link:{label:"Materialized View",href:MS+"materialized-view"},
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
    ask:"Keep card payments working while finance runs month-end over the same tables.",
    scenario:"Finance runs forty reports over the money tables in the last three days of the month, at the same time as the nightly comparison scans a month of entries. The primary sits at eighty-five percent CPU and card payments time out. The provider has also moved to hourly files, and three days of them arrived at once after their outage.",
    numbers:[["Entries","44,000 / day"],["Month-end reports","40"],["Primary CPU","85%"],["Payment timeouts","1.2%"],["Files","hourly"],["Backlog after their outage","72 files"]],
    constraint:"Reporting and reconciliation stay off the primary. Taking payments is what the primary is for.",
    allowed:["client","external","service","db","replica","objstore","queue","worker","dlq"],
    tolerated:["standby","lb"],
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
        link:{label:"Queue-based load levelling",href:MS+"queue-based-load-leveling"},
        test:function(g){return g.has("queue")&&g.link("queue","worker");}},
      {id:"proj",w:1,label:"The running balance is still kept up to date.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"flag",w:1,label:"Mismatches still go somewhere a person works through.",
        test:function(g){return g.link("worker","dlq")||g.link("queue","dlq");}}
    ],
    traps:[
      {id:"noscan",label:"The comparison does not scan the primary.",
        test:function(g){return !g.edge("worker","db","reads");},
        detail:function(){return "A month of entries scanned off the primary at eighty-five percent CPU is the timeout you were asked to remove.";}}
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
  }],
  hints:[
  ["Three writers, one of them a webhook. They all need to go through the same door.",
   "Count the arrows that write to the money tables. The number is one."],
  ["A balance you cannot explain is a balance that was updated in place.",
   "The bank's file is the only opinion in this system that is not yours."],
  ["Payments own the primary. Everything that can be seconds late reads the copy.",
   "Seventy-two files at once is a burst, and you already know what absorbs a burst."]
],
  prep:{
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
},
};
