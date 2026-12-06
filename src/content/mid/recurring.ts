import type {Challenge} from "../../model/types.ts";
import {AWS, MS} from "../links.ts";

const BACKLOG = AWS + "avoiding-insurmountable-queue-backlogs/";
const JITTER = AWS + "timeouts-retries-and-backoff-with-jitter/";

/* ---------------------------------------------------------------- MID */
export const recurring: Challenge = {
  id:"recurring",level:"mid",title:"Midnight, and it ran three times",
  tags:["scheduling","idempotency","backpressure"],
  blurb:"A cron line bills 180,000 subscriptions at midnight. The line is in the image, the image is on six boxes, and last month two thousand customers paid twice.",
  system:"Subscription billing",
  premise:"Finance bills 180,000 subscriptions on the day each one renews. It is a cron line in the application image, and the image is deployed to six instances.",
  concepts:[
    {name:"A schedule is not a trigger",text:"\"At midnight\" says when work becomes due. It does not say who does it. Put the two together in one process and the answer to \"who\" is \"every copy of that process\".",
     link:{label:"Azure patterns: Scheduler Agent Supervisor",href:MS+"scheduler-agent-supervisor"}},
    {name:"Delivered twice is normal",text:"Queues redeliver: a worker that died after charging the card and before acknowledging looks exactly like one that never ran. The protection is a record you write, not a promise you were given.",
     link:{label:"Azure patterns: Competing Consumers",href:MS+"competing-consumers"}},
    {name:"A backlog is a second outage",text:"Six hours of work released at once is a load test aimed at everything downstream. Draining a backlog is its own design problem, with its own speed limit.",
     link:{label:"AWS: avoiding insurmountable queue backlogs",href:BACKLOG}}
  ],
  /* Today: the run is a loop inside the application, on every instance. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:160},{id:"b2",type:"lb",x:170,y:160},
      {id:"b3",type:"service",x:340,y:160},{id:"b4",type:"db",x:700,y:60},
      {id:"b5",type:"external",x:700,y:260}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:""},
      {from:"b2",to:"b1",label:"returns"},{from:"b3",to:"b4",label:"reads"},
      {from:"b3",to:"b4",label:"writes"},{from:"b3",to:"b5",label:"sends"}]},
  stages:[
  {
    name:"One message each",xp:45,judgeWeight:0.45,
    ask:"Three instances ran the renewals and two thousand customers were charged twice. Make the run happen once.",
    scenario:"The cron line is in the application image, so all six instances have it. Three of them fired at midnight, each read the same due list, and each charged the same cards. Nothing in the code is wrong; there are simply three of it.",
    numbers:[["Subscriptions","180,000"],["Due on a busy night","9,400"],["Instances with the line","6"],["Runs that night","3"],["Double charges","2,100"],["Refunds","£41,000"]],
    constraint:"One message per due subscription. A message that arrives twice charges once.",
    allowed:["client","lb","service","db","queue","worker","external","dlq"],
    tolerated:["standby","cache"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"due",w:2,label:"The due list is read from the database.",test:function(g){return g.edge("service","db","reads");}},
      {id:"enqueue",w:2,label:"One message per due subscription goes onto a queue.",
        why:"The run stops being \"charge nine thousand cards\" and becomes \"write nine thousand messages\", which is the half that is safe to get wrong.",
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"consume",w:2,label:"Workers take the messages off it.",test:function(g){return g.link("queue","worker");}},
      {id:"claim",w:2,label:"The worker reads and writes the billing record itself.",
        why:"This subscription, this period, already billed. That row is the only thing standing between a redelivered message and a second charge.",
        link:{label:"Competing Consumers",href:MS+"competing-consumers"},
        test:function(g){return g.edge("worker","db","reads")&&g.edge("worker","db","writes");},
        near:function(g){return g.edge("worker","db")?"The worker reaches the database. It has to look before it charges and write after.":"";}},
      {id:"charge",w:2,label:"The worker is what calls the payment provider.",test:function(g){return g.edge("worker","external","sends");}},
      {id:"answer",w:1,label:"Something comes back to the caller.",test:function(g){return g.edge("lb","client","returns");}}
    ],
    traps:[
      {id:"webcharge",label:"Nothing charges a card inside a web request.",
        test:function(g){return !g.edge("service","external");},
        detail:function(){return "The request path still calls the provider. Billing is a job; a request that charges a card is a different feature with a person waiting at the end of it.";}}
    ],
    review:[
      {q:"The queue delivers one message twice. Where does the protection against a second charge live?",options:[
        {t:"In a row the worker writes: this subscription, this period, billed. The second delivery reads it and stops.",ok:true,
         why:"The guarantee has to be yours, because the charge happens at a company whose database you do not control."},
        {t:"In the queue, which can be set to deliver exactly once.",
         why:"Some queues promise that inside their own boundary. The promise ends at your process, and your process makes an HTTP call to somebody else."},
        {t:"At the provider, which refuses a duplicate amount from the same customer.",
         why:"Most will take it. Several offer an idempotency key, which is worth using, and it is still a key you have to generate and store."}]},
      {q:"Why write nine thousand messages rather than let the job charge the cards itself?",options:[
        {t:"Writing rows is quick and repeatable. Charging cards is slow, and halfway through it you want it to have been nine thousand separate pieces of work.",ok:true,
         why:"The split is between work that is cheap to redo and work that is not. The queue is where the line goes."},
        {t:"Because the queue is faster than calling the provider in a loop.",
         why:"The provider calls still have to happen, at the same rate. The queue does not remove the work."},
        {t:"Because a cron job is not allowed to run for more than an hour.",
         why:"It can run all night. What matters is what you have lost when it dies at three in the morning."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"lb",x:170,y:160},
        {id:"s3",type:"service",x:340,y:160},{id:"s4",type:"db",x:700,y:40},
        {id:"s5",type:"queue",x:340,y:330},{id:"s6",type:"worker",x:520,y:330},
        {id:"s7",type:"external",x:700,y:230}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s5",label:"enqueue"},{from:"s5",to:"s6",label:"consumes"},
        {from:"s6",to:"s4",label:"reads"},{from:"s6",to:"s4",label:"writes"},
        {from:"s6",to:"s7",label:"sends"}]},
    debrief:"The schedule still fires on all six instances. What changed is what firing does: it writes down what is due, and something else decides, once per subscription, whether the money has already moved."
  },
  {
    name:"Six hours behind",xp:95,
    ask:"A bad deploy left the workers dead from midnight until six. Catch up without taking the provider down with you.",
    scenario:"Nine thousand messages waited. When the workers came back they drained as fast as they could, the provider started refusing them, and they retried straight away, which refused them harder. Forty of the messages are for cards that expired last year and will never succeed.",
    numbers:[["Messages waiting","9,400"],["Outage","6 h"],["Provider limit","25 / s"],["Rate at restart","400 / s"],["Rejections in ten minutes","18,000"],["Messages that cannot succeed","40"]],
    constraint:"A rejection is read and obeyed. A message that cannot succeed stops being retried.",
    allowed:["client","lb","service","db","queue","worker","external","dlq"],
    tolerated:["standby","cache"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"enqueue",w:2,label:"Due subscriptions still go onto the queue.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"consume",w:2,label:"Workers still take them off it.",test:function(g){return g.link("queue","worker");}},
      {id:"claim",w:2,label:"The worker still reads and writes the billing record.",
        test:function(g){return g.edge("worker","db","reads")&&g.edge("worker","db","writes");}},
      {id:"charge",w:2,label:"The worker still calls the provider.",test:function(g){return g.edge("worker","external","sends");}},
      {id:"backoff",w:2,label:"The provider's refusal comes back to the worker.",
        why:"The header says how long to wait. Retrying immediately is how a rate limit becomes an outage you built yourself.",
        link:{label:"Timeouts, retries and backoff",href:JITTER},
        test:function(g){return g.edge("external","worker","429 + Retry-After");},
        near:function(g){return g.edge("external","worker")?"There is a line back from the provider. Say what it carries.":"";}},
      {id:"dead",w:2,label:"A message that cannot succeed is set aside.",
        why:"Forty guaranteed failures retried forever are a permanent slice of your throughput, and they bury the failures that matter in the same graph.",
        link:{label:"Queue backlogs",href:BACKLOG},
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"due",w:1,label:"The due list still comes from the database.",test:function(g){return g.edge("service","db","reads");}},
      {id:"answer",w:1,label:"Something still comes back to the caller.",test:function(g){return g.edge("lb","client","returns");}}
    ],
    traps:[
      {id:"webcharge",label:"Still nothing charges a card inside a web request.",
        test:function(g){return !g.edge("service","external");}}
    ],
    review:[
      {q:"The workers come back and drain at four hundred a second against a limit of twenty-five. What is the fix?",options:[
        {t:"Pace against what the provider tells you. The backlog is six hours old and does not get better by arriving in ninety seconds.",ok:true,
         why:"A backlog is work that has already waited. The only thing speed buys you here is being refused."},
        {t:"Add workers so the backlog clears faster.",
         why:"More workers against one provider limit is the same requests arriving sooner and being refused harder."},
        {t:"Drop anything older than an hour and bill those customers tomorrow.",
         why:"A business decision in engineering clothes, and it leaves nine thousand people unbilled for a day."}]},
      {q:"Forty messages fail every single time. Why move them off the queue instead of letting them retry?",options:[
        {t:"They never succeed, so each retry is capacity spent on a certainty, and they drown the failures that would have told you something.",ok:true,
         why:"A dead-letter queue is not a bin. It is the list of things a person has to look at, kept separate from the things a retry will fix."},
        {t:"Because the queue will eventually run out of room.",
         why:"Forty messages is nothing. It is what retrying them costs, not what storing them costs."},
        {t:"Because a message that fails repeatedly is probably corrupt.",
         why:"Usually it is perfectly good data about a card that expired. Valid, and no longer billable."}]},
      {q:"After the catch-up, how do you tell which customers were billed late?",options:[
        {t:"From the billing record the worker writes: the period it was for, and when it was written.",ok:true,
         why:"You already built the thing that answers this, for a different reason. That is usually how this question gets answered."},
        {t:"From the queue, which keeps the time each message was enqueued.",
         why:"The queue forgets a message once it is acknowledged, which is precisely the ones you are asking about."},
        {t:"From the provider's statement.",
         why:"It has the charges but not what they were meant to be for, and it is stamped with their clock."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"lb",x:170,y:160},
        {id:"s3",type:"service",x:340,y:160},{id:"s4",type:"db",x:700,y:30},
        {id:"s5",type:"queue",x:340,y:330},{id:"s6",type:"worker",x:520,y:330},
        {id:"s7",type:"external",x:700,y:220},{id:"s8",type:"dlq",x:170,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s5",label:"enqueue"},{from:"s5",to:"s6",label:"consumes"},
        {from:"s6",to:"s4",label:"reads"},{from:"s6",to:"s4",label:"writes"},
        {from:"s6",to:"s7",label:"sends"},{from:"s7",to:"s6",label:"429 + Retry-After"},
        {from:"s6",to:"s8",label:"on failure"}]},
    debrief:"Two arrows, and both of them are about listening. One is the provider saying how fast it will take work; the other is the system admitting that forty of these will never be done and putting them where a person can see them."
  },
  {
    name:"All of it at midnight",xp:140,
    ask:"Keep six workers inside one provider limit of twenty-five a second.",
    scenario:"Subscriptions were created with a renewal time of midnight, so the due list is nine thousand long at 00:00 and empty at 00:05. Each worker now obeys the provider's limit, on its own, in its own memory. Six workers at twenty-five a second each is a hundred and fifty a second at a provider that allows twenty-five.",
    numbers:[["Due at 00:00","9,400"],["Due at 00:05","0"],["Workers","6"],["Provider limit","25 / s, total"],["Each worker's limit","25 / s"],["Window the business allows","4 h"]],
    constraint:"One limit, shared by every worker, kept somewhere all of them can see it.",
    allowed:["client","lb","service","db","queue","worker","external","dlq","cache"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Requests still come in through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"multi",w:2,label:"More than one worker is drawn.",
        why:"With one worker the problem is invisible, and one worker at twenty-five a second is six minutes of work an hour.",
        test:function(g){return g.count("worker")>=2;}},
      {id:"shared",w:2,label:"A counter outside the workers holds the rate.",
        why:"Six processes counting to twenty-five is a hundred and fifty. The number has to live where all of them see the same one.",
        link:{label:"Redis: INCR",href:"https://redis.io/docs/latest/commands/incr/"},
        test:function(g){return g.edge("worker","cache","reads")&&g.edge("worker","cache","writes");}},
      {id:"every",w:2,label:"Every worker consults it, not just one of them.",
        why:"The worker that skips the counter is the one that spends the whole allowance.",
        test:function(g){return g.everyOf("worker",function(id){return g.anyLink(id,"cache");});},
        near:function(g){return g.has("cache")?"The counter is drawn and at least one worker is not wired to it.":"";}},
      {id:"consume",w:2,label:"The workers still take messages off the queue.",test:function(g){return g.link("queue","worker");}},
      {id:"claim",w:2,label:"The billing record is still read and written.",
        test:function(g){return g.edge("worker","db","reads")&&g.edge("worker","db","writes");}},
      {id:"charge",w:2,label:"The workers still call the provider.",test:function(g){return g.edge("worker","external","sends");}},
      {id:"backoff",w:2,label:"The provider's refusal still comes back.",test:function(g){return g.edge("external","worker","429 + Retry-After");}},
      {id:"dead",w:1,label:"A message that cannot succeed is still set aside.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"enqueue",w:1,label:"Due subscriptions still go onto the queue.",test:function(g){return g.edge("service","queue","enqueue");}}
    ],
    traps:[
      {id:"webcharge",label:"Still nothing charges a card inside a web request.",
        test:function(g){return !g.edge("service","external");}}
    ],
    review:[
      {q:"Why must the counter sit outside the worker process?",options:[
        {t:"Because there are six processes, and six of them counting to twenty-five is a hundred and fifty.",ok:true,
         why:"Anything that has to be true across instances cannot be held inside one of them. The number of instances is the whole argument."},
        {t:"Because a worker restarts and loses its count.",
         why:"It does, and it would still be wrong between restarts. The count of processes breaks it before any restart does."},
        {t:"Because the provider counts per connection rather than per account.",
         why:"Almost always per account. If it were per connection, counting in the process would be right."}]},
      {q:"The counter store goes down at half past midnight. What should the workers do?",options:[
        {t:"Stop calling the provider. Guessing wrong here gets your account limited, and the work can wait four hours.",ok:true,
         why:"Fail closed when the downstream belongs to somebody else and the work is not urgent. That is the opposite of the right answer for a public read path, which is the point."},
        {t:"Carry on without the limit, because billing must not be delayed.",
         why:"That is the right call for a read API where refusing is worse than serving. Here the thing you would break is somebody else's rate limit."},
        {t:"Fall back to each worker counting on its own.",
         why:"That is the bug this stage exists to remove, switched back on automatically by a second failure."}]},
      {q:"The run is now spread over four hours. What has to change for that still to be true next month?",options:[
        {t:"The renewal time each subscription is created with. Spreading the run is a patch over a due list that was always going to arrive in one lump.",ok:true,
         why:"The shape of the work is decided when the row is written, not when the job reads it."},
        {t:"The queue's per-message delivery delay, set by the scheduler.",
         why:"A good way to do the spreading, and the lump comes back the first time somebody enqueues without it."},
        {t:"The number of workers, raised for the midnight hour.",
         why:"More workers against one shared limit move exactly as many charges as fewer workers do."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:150},{id:"s2",type:"lb",x:160,y:150},
        {id:"s3",type:"service",x:320,y:150},{id:"s4",type:"db",x:690,y:20},
        {id:"s5",type:"queue",x:320,y:330},{id:"s6",type:"worker",x:480,y:255},
        {id:"s7",type:"worker",x:480,y:344},{id:"s8",type:"external",x:850,y:220},
        {id:"s9",type:"dlq",x:160,y:330},{id:"s10",type:"cache",x:660,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s5",label:"enqueue"},
        {from:"s5",to:"s6",label:"consumes"},{from:"s5",to:"s7",label:"consumes"},
        {from:"s6",to:"s4",label:"reads"},{from:"s6",to:"s4",label:"writes"},
        {from:"s7",to:"s4",label:"reads"},{from:"s7",to:"s4",label:"writes"},
        {from:"s6",to:"s10",label:"reads"},{from:"s6",to:"s10",label:"writes"},
        {from:"s7",to:"s10",label:"reads"},{from:"s7",to:"s10",label:"writes"},
        {from:"s6",to:"s8",label:"sends"},{from:"s7",to:"s8",label:"sends"},
        {from:"s8",to:"s6",label:"429 + Retry-After"},{from:"s8",to:"s7",label:"429 + Retry-After"},
        {from:"s6",to:"s9",label:"on failure"},{from:"s7",to:"s9",label:"on failure"}]},
    debrief:"Every worker now asks the same question before it spends the allowance, and the answer is in one place rather than six. The lump at midnight is the part a diagram cannot fix: that one was decided when the subscriptions were created."
  }],
  hints:[
  ["Six instances, one cron line each. The schedule is not the problem; doing the work in the same process is.",
   "A queue redelivers. Something has to remember that this period is already paid."],
  ["The provider is telling you how fast it will take work. Draw the line it says it on.",
   "Forty of those messages will fail at midnight tonight as well."],
  ["One worker makes the problem invisible. Draw two.",
   "A limit kept in a process is a limit per process."]
],
  prep:{
  mins:15,
  need:[
    "That a cron line in an application image runs on every instance of that image.",
    "Idempotency: doing the same work twice and getting the same result, usually by writing down that you did it.",
    "Dead-letter queues: where a message goes when retrying it is no longer the answer.",
    "Why a limit that has to hold across processes cannot be counted inside one."
  ],
  read:[
    {t:"Scheduler Agent Supervisor",src:"Microsoft",href:MS+"scheduler-agent-supervisor",
     why:"Splitting \"what is due\" from \"who does it\", which is stage one in one diagram."},
    {t:"Competing Consumers",src:"Microsoft",href:MS+"competing-consumers",
     why:"Many workers on one queue, and what each of them has to assume about redelivery."},
    {t:"Avoiding insurmountable queue backlogs",src:"AWS",href:BACKLOG,
     why:"What a six-hour backlog does when you let it out all at once."},
    {t:"Timeouts, retries and backoff with jitter",src:"AWS",href:JITTER,
     why:"Why every client retrying at the same moment is its own outage, and what to do instead."}
  ]
},
};
