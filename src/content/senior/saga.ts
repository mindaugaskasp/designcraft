import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

const TEMPORAL = "https://docs.temporal.io/evaluate/understanding-temporal";

/* ------------------------------------------------------------- SENIOR */
export const saga: Challenge = {
  id:"saga",level:"senior",title:"The order that half happened",
  tags:["sagas","compensation","workflow engine"],
  blurb:"The card was charged, the stock was never held, and the courier was booked three times. Four steps, three owners, no transaction across them.",
  system:"Checkout",
  premise:"Checkout charges the card, holds the stock and books a courier, one after another, inside the request. Nine thousand orders a day.",
  concepts:[
    {name:"No transaction spans them",text:"Your database can roll back its own rows. It cannot roll back a charge at the payment provider or a booking at the courier. The moment a step leaves your process, commit and rollback stop being one thing.",
     link:{label:"Azure patterns: Saga",href:MS+"saga"}},
    {name:"Compensation, not rollback",text:"You undo a completed step by doing the opposite of it: a refund against a charge, a cancellation against a booking. The undo is a step like any other, so it can be slow, fail and need retrying.",
     link:{label:"Azure patterns: Compensating transaction",href:MS+"compensating-transaction"}},
    {name:"Something has to remember",text:"Halfway through four steps, the only thing that matters is which of them have run. Keep that outside the request, or a restart loses it and nobody can say what the order owes.",
     link:{label:"What Temporal is",href:TEMPORAL}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:40,y:180},{id:"b2",type:"service",x:240,y:180},
      {id:"b3",type:"external",x:470,y:180}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:""}]},
  stages:[
  {
    name:"One owner for the order",xp:50,judgeWeight:0.45,
    ask:"When a step fails the earlier ones stay done. Write the order down before any money moves.",
    scenario:"Checkout charges the card, holds the stock and books a courier, one after another, inside the request. When a step fails the earlier ones stay done. Support finds out from the customer.",
    numbers:[["Orders","9,000 / day"],["Peak","14 / s"],["Charge the card","600 ms"],["Book the courier","900 ms"],["Steps that fail","1.2%"],["Orders half done last month","310"]],
    constraint:"The order exists in your database before the first call leaves the building.",
    allowed:["client","service","external","db"],
    tolerated:["standby","lb"],
    checks:[
      {id:"take",w:2,label:"Checkout receives the order.",test:function(g){return g.enters("client","service");}},
      {id:"record",w:2,label:"The order is written down.",
        why:"If the only record of an order is a variable in a request that is about to fail, you have no record of it.",
        link:{label:"Saga",href:MS+"saga"},
        test:function(g){return g.edge("service","db","writes");}},
      {id:"resume",w:2,label:"Checkout can read back what has already happened to an order.",
        why:"Every later stage of this exercise is an answer to one question: which steps have run? Nothing can answer it unless something writes it down and something reads it back.",
        link:{label:"Saga",href:MS+"saga"},
        test:function(g){return g.edge("service","db","reads");}},
      {id:"pay",w:2,label:"Checkout calls the provider, not the customer's browser.",
        test:function(g){return g.edge("service","external","sends");}},
      {id:"answer",w:1,label:"The customer gets an answer.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"noclientpay",label:"The browser does not call the payment provider itself.",
        test:function(g){return !g.edge("client","external");}}
    ],
    review:[
      {q:"Why write the order down before the first call rather than after the last one?",options:[
        {t:"After the charge succeeds and the courier call fails, the row is the only thing that knows money was taken.",ok:true,
         why:"The record has to exist before the first thing that can go wrong, or the failure takes the evidence with it."},
        {t:"Writing first is faster, because the row is already there when the steps finish.",
         why:"One insert either way. Speed is not what is being bought."},
        {t:"The provider needs an order id to charge against.",
         why:"You can generate an id without storing it. Storing it is what survives the crash."}]},
      {q:"Three steps, each one at a different company. What does “all or nothing” have to mean here?",options:[
        {t:"Every step that ran has a matching step that undoes it, and something is responsible for running those.",ok:true,
         why:"There is no rollback across companies. The nearest honest thing is an undo per step, and a record of which ones need it."},
        {t:"A distributed transaction across the three, coordinated by a two-phase commit.",
         why:"The payment provider will not join your transaction, and would not hold a lock through a courier booking if it would."},
        {t:"Hold your own database transaction open until all three have answered.",
         why:"A transaction held open for a second and a half of other people's APIs, at fourteen a second. It is also no help: the charge is still charged."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:180},{id:"s2",type:"service",x:220,y:180},
        {id:"s3",type:"db",x:460,y:50},{id:"s4",type:"external",x:460,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s4",label:"sends"}]},
    debrief:"Four blocks, and the only thing that has changed is that an order is a row before it is a charge. That row is what every later stage reads to answer the one question this exercise is about: which steps have already run?"
  },
  {
    name:"Undo what already happened",xp:110,
    ask:"A failed step has to undo the ones before it, by itself.",
    scenario:"The courier API fails four percent of the time. Three hundred orders a week are paid for and never shipped, and refunds are worked through a spreadsheet on Fridays. Nobody can say which of the three steps a given order got to.",
    numbers:[["Orders","9,000 / day"],["Courier failures","4%"],["Paid, never shipped","300 / week"],["Refund by hand","11 minutes"],["Charge the card","600 ms"],["Refund the card","700 ms"]],
    constraint:"Checkout stops calling providers. Something outside the request owns the order of the steps and their undo.",
    allowed:["client","service","external","db","workflow","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"take",w:2,label:"Checkout still receives the order and writes it down.",
        test:function(g){return g.enters("client","service")&&g.edge("service","db","writes");}},
      {id:"start",w:2,label:"Checkout hands the order to the workflow engine and stops there.",
        why:"The request's job is now to accept the order. Four steps and two undos is not work for something a customer is waiting on.",
        link:{label:"What Temporal is",href:TEMPORAL},
        test:function(g){return g.edge("service","workflow","enqueue");},
        near:function(g){return g.has("workflow")?"The engine is on the canvas and nothing starts it.":"";}},
      {id:"steps",w:2,label:"The engine drives the steps.",
        test:function(g){return g.link("workflow","worker");},
        near:function(g){return g.has("worker")?"Nothing connects the engine to the thing that runs a step.":"";}},
      {id:"call",w:2,label:"A step is what calls the provider.",test:function(g){return g.edge("worker","external","sends");}},
      {id:"both",w:1,label:"The payment provider and the courier are two different outsiders.",
        why:"They fail on different days, for different reasons, and the undo for one is nothing like the undo for the other.",
        link:{label:"Compensating transaction",href:MS+"compensating-transaction"},
        test:function(g){return g.count("external")>=2;}},
      {id:"before",w:2,label:"A step reads the order's record before it runs.",
        why:"This is what makes an undo possible: you refund the charge only if the charge is written down as having happened.",
        link:{label:"Compensating transaction",href:MS+"compensating-transaction"},
        test:function(g){return g.edge("worker","db","reads");}},
      {id:"outcome",w:2,label:"Every step writes down how it went.",
        test:function(g){return g.edge("worker","db","writes");}},
      {id:"stuck",w:1,label:"An order that cannot be finished and cannot be undone ends up somewhere a person sees.",
        why:"A refund that fails is still money. It belongs in a list, not in a retry loop nobody reads.",
        link:{label:"Compensating transaction",href:MS+"compensating-transaction"},
        test:function(g){return g.link("worker","dlq")||g.link("workflow","dlq");}},
      {id:"answer",w:1,label:"The customer still gets an answer.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"nodirect",label:"Checkout does not call a provider itself any more.",
        test:function(g){return !g.edge("service","external");},
        detail:function(){return "The arrow from checkout to a provider is the thing this stage removes. The engine owns the calls now.";}}
    ],
    review:[
      {q:"Why put the sequence in a workflow engine rather than a queue and a worker that does all three steps?",options:[
        {t:"A queue hands you a message; what has already been done with it is yours to track. An engine holds that state as the job's own.",ok:true,
         why:"You can build it on a queue, and then you are writing the state machine, the retries per step and the undo ordering yourself. That is the thing being bought."},
        {t:"A queue cannot retry a failed step.",
         why:"It can, and that is the easy half. Retrying step three without repeating steps one and two is the hard half."},
        {t:"An engine is faster, because it keeps the steps in memory.",
         why:"It is slower. Every step boundary is a durable write, and that is the point of it."}]},
      {q:"The courier fails. Who should issue the refund?",options:[
        {t:"The engine, as the next step in the same job, because it is the only thing that knows the charge went through.",ok:true,
         why:"Compensation is not error handling. It is more steps, with the same retries, the same record and the same place to land when it fails."},
        {t:"The checkout service, by catching the error from the engine.",
         why:"Checkout answered the customer a second after the order arrived. By the time the courier fails there is nothing left there to catch it."},
        {t:"A nightly job that finds charged orders with no shipment and refunds them.",
         why:"That is the spreadsheet with a cron on it. Better than Fridays, and still hours of a customer's money sitting somewhere it should not."}]},
      {q:"What does the engine actually give you that a column called current_step would not?",options:[
        {t:"The step boundary and the record of it are the same write, so a crash between them is not a state the system can be in.",ok:true,
         why:"Updating a column after a provider call leaves a window where the call happened and the column did not. That window is where the duplicates come from."},
        {t:"It survives restarts, which a column in your database does not.",
         why:"A column survives restarts perfectly well. What it does not survive is the gap between the call and the update."},
        {t:"It gives you a user interface for looking at stuck orders.",
         why:"Most of them do, and it is a convenience rather than the reason."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"service",x:190,y:40},
        {id:"s3",type:"db",x:620,y:30},{id:"s4",type:"workflow",x:190,y:190},
        {id:"s5",type:"worker",x:400,y:190},{id:"s6",type:"external",x:620,y:170},
        {id:"s7",type:"external",x:620,y:310},{id:"s8",type:"dlq",x:400,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s4",label:"enqueue"},{from:"s4",to:"s5",label:"consumes"},
        {from:"s5",to:"s3",label:"reads"},{from:"s5",to:"s3",label:"writes"},
        {from:"s5",to:"s6",label:"sends"},{from:"s5",to:"s7",label:"sends"},
        {from:"s5",to:"s8",label:"on failure"}]},
    debrief:"Checkout got short: take the order, write it down, hand it over, answer. Everything that can half happen now happens where there is a record of each step, which is the only thing that makes an undo something you can write rather than something you do on a Friday."
  },
  {
    name:"The step that never answers",xp:160,
    ask:"Handle a step that never answers, and be able to say where a stuck order got to.",
    scenario:"The courier now accepts a booking and sometimes never replies. Your step times out, the engine retries it, and eleven customers got three couriers each. Then the payment provider was down for forty minutes and 1,100 orders stopped mid-saga, with no way to say which step each one was waiting on.",
    numbers:[["Orders","9,000 / day"],["Courier timeouts","0.9%"],["Duplicate bookings","11 last week"],["Provider outage","40 minutes"],["Orders stuck mid-saga","1,100"],["Support can see","nothing"]],
    constraint:"A retry of a step the provider already accepted must not do it twice. Every stuck order can be asked which step it is on.",
    allowed:["client","service","external","db","workflow","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"take",w:2,label:"Checkout still writes the order down and enqueues it.",
        test:function(g){return g.edge("service","db","writes")&&g.edge("service","workflow","enqueue");}},
      {id:"steps",w:2,label:"The engine still drives the steps.",test:function(g){return g.link("workflow","worker");}},
      {id:"call",w:2,label:"Steps still call the providers.",
        test:function(g){return g.edge("worker","external","sends")&&g.count("external")>=2;}},
      {id:"before",w:2,label:"A step reads its own record of that step before calling again.",
        why:"A timeout tells you nothing about what the provider did. The only thing that can tell you is the key you sent and whether you wrote down sending it.",
        link:{label:"Retry",href:MS+"retry"},
        test:function(g){return g.edge("worker","db","reads");}},
      {id:"outcome",w:2,label:"Steps still write down how they went.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"park",w:2,label:"A step that has run out of tries stops being retried.",
        why:"Forty minutes of a provider being down is 1,100 orders retrying into a closed door, and then retrying the retries.",
        link:{label:"Retry",href:MS+"retry"},
        test:function(g){return g.link("worker","dlq")||g.link("workflow","dlq");}},
      {id:"back",w:2,label:"A parked order can be put back into the engine once the provider is up.",
        why:"Eleven hundred orders are not errors. They are work that was interrupted, and somebody has to be able to press go.",
        test:function(g){return g.edge("dlq","workflow")||g.edge("dlq","worker")||g.edge("dlq","service");},
        near:function(g){return g.has("dlq")?"Nothing leaves the parked list. Those 1,100 orders live there now.":"";}},
      {id:"where",w:2,label:"Support can ask where an order has got to.",
        why:"Every question in this incident was the same question, and nothing in the last stage could answer it.",
        link:{label:"What Temporal is",href:TEMPORAL},
        test:function(g){return g.edge("service","workflow","job status")||g.edge("workflow","service","job status");},
        near:function(g){return g.link("service","workflow")?"There is a link between checkout and the engine. Say that it is asking where the order is.":"";}},
      {id:"answer",w:1,label:"The customer still gets an answer at checkout.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"nodirect",label:"Checkout still does not call a provider itself.",
        test:function(g){return !g.edge("service","external");}}
    ],
    review:[
      {q:"The courier call times out. What do you know?",options:[
        {t:"Nothing about the booking. The request may have arrived, been accepted and the reply lost.",ok:true,
         why:"A timeout is the absence of an answer. Treating it as a failure is how eleven customers got three couriers."},
        {t:"That the booking did not happen, because you got no confirmation.",
         why:"That assumption is the bug. The confirmation and the booking are two different things."},
        {t:"That the courier is down, so the whole saga should be compensated.",
         why:"You would refund a customer whose courier is, as far as the courier knows, booked."}]},
      {q:"So what makes the retry safe?",options:[
        {t:"The step sends a key it chose and wrote down first, so the provider recognises the second attempt as the same one.",ok:true,
         why:"The key has to be written down before the call, not after. Written after, a crash between the two leaves the retry looking new."},
        {t:"The engine only retries steps that returned an explicit error.",
         why:"Then a timed-out step is never retried, and an order that could have gone through sits waiting for a person."},
        {t:"The step asks the provider whether the booking exists before trying again.",
         why:"Good when they offer it, and many do not. It also races: the first call can land while you are asking."}]},
      {q:"Eleven hundred orders are parked. What is the right way to get them moving?",options:[
        {t:"Put them back into the engine, which picks each one up at the step it stopped on.",ok:true,
         why:"The record of which steps ran is the whole asset. Replaying from the start would charge 1,100 cards a second time."},
        {t:"Start them again from the beginning, since the steps are idempotent.",
         why:"They are idempotent within a run, by key. A new run is a new key, and a new charge."},
        {t:"Cancel and refund all of them, and tell the customers to order again.",
         why:"Defensible if the orders were hours old and nothing can be recovered. Here the provider came back and the work is still good."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"service",x:190,y:40},
        {id:"s3",type:"db",x:620,y:30},{id:"s4",type:"workflow",x:190,y:190},
        {id:"s5",type:"worker",x:400,y:190},{id:"s6",type:"external",x:620,y:170},
        {id:"s7",type:"external",x:620,y:310},{id:"s8",type:"dlq",x:400,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s4",label:"enqueue"},{from:"s2",to:"s4",label:"job status"},
        {from:"s4",to:"s5",label:"consumes"},
        {from:"s5",to:"s3",label:"reads"},{from:"s5",to:"s3",label:"writes"},
        {from:"s5",to:"s6",label:"sends"},{from:"s5",to:"s7",label:"sends"},
        {from:"s5",to:"s8",label:"on failure"},{from:"s8",to:"s4",label:"enqueue"}]},
    debrief:"Two arrows and a key. The parked list got a way back into the engine, so an outage became a pause rather than 1,100 refunds, and checkout got a way to ask where an order is, so the next incident has an answer in it. The key written down before the call is what turns a retry from a second courier into the same one."
  }],
  hints:[
  ["Four blocks. The order is a row before it is a charge.",
   "Two arrows to the database: one that writes the order, one that reads it back."],
  ["Checkout's arrow to the provider is the thing this stage deletes.",
   "The payment provider and the courier are two separate outsiders. Draw both.",
   "A refund that fails is money. It needs somewhere to land that a person looks at."],
  ["A timeout is not a failure. The step has to be able to recognise its own earlier attempt.",
   "Eleven hundred parked orders need a way back in, and support needs a way to ask where one is."]
],
  prep:{
  mins:16,
  need:[
    "A saga: a sequence of local transactions, each with a compensating step that undoes it, because no transaction spans the companies involved.",
    "Compensation is a step, not a rollback. It can be slow, it can fail, and it needs retrying like any other.",
    "A workflow engine owns a job of many steps and records which ones are done, so a crash resumes rather than restarts.",
    "An idempotency key is chosen and written down before the call, so a retry after a timeout is recognised as the same attempt."
  ],
  read:[
    {t:"Saga",src:"Microsoft",href:MS+"saga",
     why:"The pattern in a page, with the orchestration and choreography split spelled out."},
    {t:"Compensating transaction",src:"Microsoft",href:MS+"compensating-transaction",
     why:"Why the undo is harder than the do, and what to watch for when it fails."},
    {t:"Understanding Temporal",src:"Temporal",href:TEMPORAL,
     why:"What a workflow engine stores for you, in the words of one that does it."},
    {t:"Sagas (1987)",src:"Garcia-Molina & Salem",href:"https://www.cs.cornell.edu/andru/cs711/2002fa/reading/sagas.pdf",
     why:"The original paper. Short, readable, and forty years ahead of the microservice it describes."}
  ]
},
};
