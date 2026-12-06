import type {Challenge} from "../../model/types.ts";
import {AWS, MS, PG} from "../links.ts";

const SHED = AWS + "using-load-shedding-to-avoid-overload/";
const INCR = "https://redis.io/docs/latest/commands/incr/";
const ISO = PG + "transaction-iso.html";

/* ------------------------------------------------------------- SENIOR */
export const oversell: Challenge = {
  id:"oversell",level:"senior",title:"Two hundred and forty people bought the last one",
  tags:["reservations","hot rows","consistency"],
  blurb:"Checkout works. On the November drop it sold 240 pairs that did not exist, because everybody read the stock and then took ten minutes to pay.",
  system:"Flash sale shop",
  premise:"A shop that runs timed drops. Checkout reads the stock count, the customer fills in a ten-minute form, and the count comes down when the payment clears.",
  concepts:[
    {name:"Read then write is a gap",text:"Between \"there are eight left\" and \"now there are seven\" is however long the customer takes. Everything that goes wrong here goes wrong inside that gap, and the gap is ten minutes wide.",
     link:{label:"PostgreSQL: transaction isolation",href:ISO}},
    {name:"A hold is not a lock",text:"Holding a database lock through a payment form is a lock held across a human being. A row that says who holds what until when is the same promise, with nothing blocked while it is kept.",
     link:{label:"Azure patterns: Asynchronous Request-Reply",href:MS+"async-request-reply"}},
    {name:"Say no early",text:"Four thousand people want eight hundred pairs. Three thousand two hundred of them are going to be disappointed, and the only question is whether they find out in forty milliseconds or after a minute of spinner.",
     link:{label:"AWS: using load shedding to avoid overload",href:SHED}}
  ],
  /* Today: read the count, take the money, write the count down. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:170},{id:"b2",type:"lb",x:170,y:170},
      {id:"b3",type:"service",x:340,y:170},{id:"b4",type:"db",x:700,y:60},
      {id:"b5",type:"external",x:700,y:250}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:""},
      {from:"b2",to:"b1",label:"returns"},{from:"b3",to:"b4",label:"reads"},
      {from:"b3",to:"b4",label:"writes"},{from:"b3",to:"b5",label:"sends"},
      {from:"b5",to:"b3",label:"returns"}]},
  stages:[
  {
    name:"Hold it, do not lock it",xp:50,judgeWeight:0.45,
    ask:"Stop the stock being available the moment somebody starts checking out, without holding anything open while they pay.",
    scenario:"Checkout reads the count, shows the item as available, and takes it down after the payment clears. In between is a ten-minute form. On the November drop, four hundred people were inside that gap at once and 240 of them were sold a pair that was already gone.",
    numbers:[["Pairs in the drop","800"],["Checkouts started","4,100"],["Checkout form","up to 10 min"],["Oversold","240"],["Refunds and apologies","£19,000"],["Abandoned checkouts","61%"]],
    constraint:"The stock moves in one short write at the start. Nothing is held open while the customer pays.",
    allowed:["client","lb","service","db","queue","worker","external","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"hold",w:2,label:"Starting a checkout writes the hold down.",
        why:"The hold is a row with an owner and an expiry. Writing it is the moment the pair stops being for sale, and it takes a millisecond rather than ten minutes.",
        link:{label:"Transaction isolation",href:ISO},
        test:function(g){return g.edge("service","db","writes");}},
      {id:"left",w:2,label:"What is left is read from the same place the holds are written.",
        why:"Stock minus live holds is one question. Asking it of two different stores is how you get two different answers.",
        test:function(g){return g.edge("service","db","reads");}},
      {id:"expire",w:2,label:"Something puts unpaid holds back on sale.",
        why:"Sixty-one per cent of these carts are abandoned. Without an expiry the drop sells out in holds and ships nothing.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");},
        near:function(g){return g.has("worker")?"The worker is drawn. Say where it takes work from and what it writes.":"";}},
      {id:"sched",w:1,label:"The expiry is scheduled when the hold is taken.",
        why:"The alternative is noticing a stale hold when the next customer happens to ask, which is the same race again.",
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"pay",w:2,label:"Payment happens after the hold exists, not before.",
        test:function(g){return g.edge("service","external","sends");}},
      {id:"ans",w:1,label:"Something comes back to the caller.",test:function(g){return g.edge("lb","client","returns");}}
    ],
    traps:[
      {id:"onestore",label:"Stock and holds are in the same store.",
        test:function(g){return g.count("db")<=1;},
        detail:function(){return "The holds are in a different store from the stock they hold. Two stores means the count and the hold cannot be taken together, which is the bug you came here to fix.";}}
    ],
    review:[
      {q:"Why not hold a database lock on the stock row until the payment clears?",options:[
        {t:"It is a lock held across a person. One slow customer blocks everybody, and a closed laptop holds it until something times out.",ok:true,
         why:"Locks are for microseconds inside your own process. The moment a human is inside the critical section, you need a row instead."},
        {t:"Because row locks do not survive a connection being reused by the pool.",
         why:"A real operational hazard, and the ten-minute form is the objection that stands on its own."},
        {t:"Because the database cannot hold four thousand locks.",
         why:"It can. The problem is the duration of each one, not how many there are."}]},
      {q:"A hold expires after fifteen minutes. The customer pays at minute sixteen. What should happen?",options:[
        {t:"The payment is accepted only if the pair can be taken again, and refunded within the hour if it cannot.",ok:true,
         why:"The expiry is a promise to the other customers, not to this one. The apology is cheap; shipping a pair you do not have is not."},
        {t:"The payment is refused, because the hold is gone.",
         why:"Defensible, and it throws away a sale that was probably still possible. Try to take the stock before deciding."},
        {t:"The hold is extended, because the customer is clearly still there.",
         why:"Then the expiry means nothing, and the pair has been off sale for sixteen minutes for somebody who may still abandon."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"lb",x:170,y:170},
        {id:"s3",type:"service",x:340,y:170},{id:"s4",type:"db",x:700,y:60},
        {id:"s5",type:"queue",x:340,y:330},{id:"s6",type:"worker",x:520,y:330},
        {id:"s7",type:"external",x:700,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s4",label:"writes"},{from:"s3",to:"s7",label:"sends"},
        {from:"s7",to:"s3",label:"returns"},{from:"s3",to:"s5",label:"enqueue"},
        {from:"s5",to:"s6",label:"consumes"},{from:"s6",to:"s4",label:"writes"}]},
    debrief:"Two blocks, and the ten-minute gap closed. Availability is now stock minus live holds, which is one read of one store, and the thing that reopens an abandoned cart is scheduled at the moment the cart is made rather than discovered later by somebody unlucky."
  },
  {
    name:"One row, four thousand people",xp:110,
    ask:"Take four thousand attempts a second on one product without queueing inside the database.",
    scenario:"Four thousand attempts a second all update one row. The database serialises them, each one waits for the one before, and the queue inside the database grows faster than it drains. The row can take about eight hundred updates a second and the eight hundred pairs are gone in one of them.",
    numbers:[["Attempts","4,100 / s"],["Products in the drop","1"],["Updates that row can take","~800 / s"],["Pairs","800"],["Median wait at peak","9 s"],["Timeouts","34%"]],
    constraint:"Most attempts are answered without touching the row. Whoever gets through is still recorded in the database.",
    allowed:["client","lb","service","db","queue","worker","external","cache","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"gate",w:2,label:"A counter outside the database decides who gets to try.",
        why:"One atomic decrement in memory answers in under a millisecond and never queues behind the one before it.",
        link:{label:"Redis: INCR",href:INCR},
        test:function(g){return g.edge("service","cache","reads")&&g.edge("service","cache","writes");},
        near:function(g){return g.has("cache")?"The counter is drawn. It has to be read and changed in the same step.":"";}},
      {id:"reject",w:2,label:"Everyone the counter turns away is told so straight away.",
        why:"Three thousand two hundred people are not getting a pair. A fast no is a better product than a slow maybe, and it is the only thing that keeps the queue short.",
        link:{label:"Load shedding",href:SHED},
        test:function(g){return g.edge("service","client","429 + Retry-After");}},
      {id:"record",w:2,label:"Whoever gets through is still written into the database.",
        why:"The counter is a gate, not a ledger. What was sold has to survive the counter being flushed.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"back",w:2,label:"An expired hold puts its pair back into the counter.",
        why:"Otherwise sixty-one per cent of the drop is sold to abandoned carts and never offered again.",
        test:function(g){return g.edge("worker","cache","writes");}},
      {id:"expire",w:2,label:"The expiry still writes the database too.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"pay",w:2,label:"Payment still happens after the hold.",test:function(g){return g.edge("service","external","sends");}},
      {id:"left",w:1,label:"The database is still read.",test:function(g){return g.edge("service","db","reads");}}
    ],
    traps:[
      {id:"onestore",label:"Stock and holds are still in the same store.",
        test:function(g){return g.count("db")<=1;}}
    ],
    review:[
      {q:"The counter says there is one left and the database says none. Which is wrong?",options:[
        {t:"Neither has to be. The counter is a fast gate that is allowed to be slightly generous, and the database is the record that decides.",ok:true,
         why:"Letting one extra person through to be refused by the database is cheap. Letting the counter be the record is the overselling you started with."},
        {t:"The counter, which should be rebuilt from the database on every mismatch.",
         why:"Rebuilding under load is a stampede on the row you were protecting. Reconcile it when the drop is over."},
        {t:"The database, because the counter saw the sale first.",
         why:"The counter sees attempts. Only one of those two stores survives a restart, and it is not the counter."}]},
      {q:"The counter store goes down mid-drop. What should checkout do?",options:[
        {t:"Fall back to the database row and shed most of the traffic, because selling slowly beats selling things twice.",ok:true,
         why:"Fail towards the thing that is correct, and protect it by refusing load rather than by hoping."},
        {t:"Carry on without the gate and let the database sort it out.",
         why:"Four thousand a second at a row that takes eight hundred. The database does not sort it out; it stops."},
        {t:"Return an error to everybody until the counter is back.",
         why:"Safe, and it turns a degraded drop into a cancelled one. Shedding most of the traffic keeps some of it working."}]},
      {q:"Somebody proposes putting the four thousand attempts on a queue instead of refusing them. What is the cost?",options:[
        {t:"Everybody gets a slow yes or a slow no, and three thousand two hundred of them wait in line for a no.",ok:true,
         why:"Queueing turns a rejection into latency. It is the right answer when the work must happen and the wrong one when most of it must not."},
        {t:"Queued attempts would be processed out of order.",
         why:"They would be roughly in order, and for a drop that is arguably fairer than first-to-the-row. Not the main cost."},
        {t:"The queue would not keep up with four thousand a second.",
         why:"It would. Queues take that easily. What does not keep up is the row at the other end."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"lb",x:170,y:170},
        {id:"s3",type:"service",x:340,y:170},{id:"s4",type:"db",x:700,y:40},
        {id:"s5",type:"queue",x:340,y:330},{id:"s6",type:"worker",x:520,y:330},
        {id:"s7",type:"external",x:700,y:230},{id:"s8",type:"cache",x:540,y:40}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s1",label:"429 + Retry-After"},
        {from:"s3",to:"s4",label:"reads"},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s8",label:"reads"},{from:"s3",to:"s8",label:"writes"},
        {from:"s3",to:"s7",label:"sends"},{from:"s7",to:"s3",label:"returns"},
        {from:"s3",to:"s5",label:"enqueue"},{from:"s5",to:"s6",label:"consumes"},
        {from:"s6",to:"s4",label:"writes"},{from:"s6",to:"s8",label:"writes"}]},
    debrief:"The hot row is still there and almost nobody reaches it. The counter answers four thousand people in a millisecond each, the database records the eight hundred who matter, and the expiry now has two things to put right instead of one, which is the price of the gate."
  },
  {
    name:"Somebody else's payment system",xp:160,
    ask:"Deal with a charge that never answers, without shipping nothing or charging twice.",
    scenario:"A charge that fails has to put the pair back. A charge that times out might still have gone through, so putting the pair back is how you ship nothing and charge somebody anyway. About forty a drop end up in a state no automatic rule should decide.",
    numbers:[["Charges per drop","800"],["Median","1.9 s"],["99th","91 s"],["Timeouts","2.4%"],["Needing a person","~40"],["Hold window","15 min"]],
    constraint:"No checkout request waits on the provider. A timeout releases nothing until somebody has asked the provider what happened.",
    allowed:["client","lb","service","db","queue","worker","external","cache","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"async",w:2,label:"A worker makes the charge, not the request.",
        why:"Ninety seconds is longer than any browser, proxy or patience in the path. The request's job ends once the hold and the intent are written down.",
        link:{label:"Asynchronous Request-Reply",href:MS+"async-request-reply"},
        test:function(g){return g.edge("worker","external","sends");}},
      {id:"status",w:2,label:"The customer can ask where their order got to.",
        why:"The moment the answer stops coming back in the same response, something has to hold it and hand it over when asked.",
        test:function(g){return g.edge("lb","client","job status")||g.edge("service","client","job status");},
        near:function(g){return g.edge("lb","client")?"Something comes back to the customer. Say what it is now that the answer is not immediate.":"";}},
      {id:"release",w:2,label:"A failed charge puts the pair back in both places.",
        why:"The database holds the record and the counter holds the gate. Returning it to one of them is an oversell or a pair nobody can buy.",
        test:function(g){return g.edge("worker","db","writes")&&g.edge("worker","cache","writes");}},
      {id:"dead",w:2,label:"A charge nobody can resolve goes where a person will see it.",
        why:"Forty a drop is a morning's work for one human being, and no rule you write at midnight will get all forty right.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"gate",w:2,label:"The counter still decides who gets to try.",
        test:function(g){return g.edge("service","cache","reads")&&g.edge("service","cache","writes");}},
      {id:"record",w:1,label:"The hold is still written to the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"reject",w:1,label:"The turned-away are still told so.",test:function(g){return g.edge("service","client","429 + Retry-After");}}
    ],
    traps:[
      {id:"syncpay",hard:true,label:"No checkout request waits on the provider.",
        test:function(g){return !g.edge("service","external");},
        detail:function(){return "The request path still calls the provider. At the 99th percentile that is ninety-one seconds of somebody's browser, and a connection that drops mid-charge leaves you with no idea whether it happened.";}},
      {id:"onestore",label:"Stock and holds are still in the same store.",
        test:function(g){return g.count("db")<=1;}}
    ],
    review:[
      {q:"A charge times out. Why is releasing the hold the wrong default?",options:[
        {t:"A timeout says you do not know. The charge may have succeeded, and then you have sold the pair twice and taken the money once.",ok:true,
         why:"Timeouts are the hardest state in distributed work precisely because they are neither outcome. Ask before you act on one."},
        {t:"Because releasing it would break the counter's total.",
         why:"The counter can be adjusted either way. It is the customer who may already have paid that decides this."},
        {t:"Because the provider will retry the charge itself.",
         why:"Some do, most do not, and relying on it means your correctness depends on another company's retry policy."}]},
      {q:"What makes it safe for the worker to be given the same charge twice?",options:[
        {t:"An idempotency key, generated when the hold was written and sent with every attempt, so the provider recognises the second one.",ok:true,
         why:"The key has to come from the thing that is stable across retries. The hold is; the attempt is not."},
        {t:"Checking the database for an existing charge before calling.",
         why:"Worth doing and not sufficient: the gap between the check and the call is where the double charge was already living."},
        {t:"A unique constraint on the orders table.",
         why:"That stops two orders. It does not stop two charges for one order, which is the money moving twice."}]},
      {q:"Forty charges a drop land in the dead-letter queue. What does a good morning routine look like?",options:[
        {t:"Ask the provider what happened to each one, then either complete the order or refund it, and record which was chosen.",ok:true,
         why:"The provider is the record of whether money moved. Your job is to make your side agree with it, visibly."},
        {t:"Retry them all once, and refund whatever still fails.",
         why:"Retrying a charge whose outcome you do not know is how the second charge happens."},
        {t:"Refund them all and ask the customers to buy again.",
         why:"The pairs are gone by then. You have refunded people and lost the sale on stock you did hold."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"lb",x:170,y:170},
        {id:"s3",type:"service",x:340,y:170},{id:"s4",type:"db",x:700,y:40},
        {id:"s5",type:"queue",x:340,y:330},{id:"s6",type:"worker",x:520,y:330},
        {id:"s7",type:"external",x:830,y:230},{id:"s8",type:"cache",x:540,y:40},
        {id:"s9",type:"dlq",x:170,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s2",to:"s1",label:"job status"},
        {from:"s1",to:"s2",label:"polls"},{from:"s3",to:"s1",label:"429 + Retry-After"},
        {from:"s3",to:"s4",label:"reads"},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s8",label:"reads"},{from:"s3",to:"s8",label:"writes"},
        {from:"s3",to:"s5",label:"enqueue"},{from:"s5",to:"s6",label:"consumes"},
        {from:"s6",to:"s4",label:"writes"},{from:"s6",to:"s8",label:"writes"},
        {from:"s6",to:"s7",label:"sends"},{from:"s7",to:"s6",label:"returns"},
        {from:"s6",to:"s9",label:"on failure"}]},
    debrief:"The money now moves somewhere nobody is waiting, which is the only place it can take ninety seconds safely. The three outcomes are no longer two: succeeded, failed, and do not know, and the third one is a queue with a person at the end of it rather than a rule that guesses."
  }],
  hints:[
  ["The ten minutes is the problem. Make the stock move at the start of it, not at the end.",
   "Sixty-one per cent of carts are abandoned. Something has to reopen them."],
  ["One row cannot answer four thousand questions a second. Answer most of them somewhere else.",
   "Three thousand two hundred people need to be told no, quickly."],
  ["Ninety seconds is longer than any browser will wait. Move the charge off the request.",
   "A timeout is not a failure. Do not give the pair back on one."]
],
  prep:{
  mins:18,
  need:[
    "Why read-then-write across a slow step is a race, and what a reservation row does about it.",
    "Hot rows: what happens when thousands of updates a second all target the same one.",
    "Idempotency keys, and why the key has to come from something stable across retries.",
    "The three outcomes of a call to another company: succeeded, failed, and no answer."
  ],
  read:[
    {t:"Transaction isolation",src:"PostgreSQL",href:ISO,
     why:"What the database does and does not promise between your read and your write."},
    {t:"Using load shedding to avoid overload",src:"AWS",href:SHED,
     why:"Why refusing most of the traffic is the thing that keeps the rest working."},
    {t:"INCR",src:"Redis",href:INCR,
     why:"One atomic decrement, which is the whole of the gate in stage two."},
    {t:"Asynchronous Request-Reply",src:"Microsoft",href:MS+"async-request-reply",
     why:"What you owe the caller once the answer stops arriving in the same response."}
  ]
},
};
