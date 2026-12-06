import type {Challenge} from "../../model/types.ts";
import {AWS, MS} from "../links.ts";

export const asyncWork: Challenge = {
  id:"async-work",title:"Slow work in the background",tags:["queues","workers","failure handling"],
  blurb:"Sending the email during signup is fine at 50 a day. At 3,000 it is not.",
  system:"Product signup",
  premise:"Marketing wanted a signup page for the new product. They said about fifty people a day would use it.",
  concepts:[
    {name:"Queue-based load levelling",text:"A queue between the two lets them run at different speeds, and be down at different times. The request stops waiting on another company.",link:{label:"Azure patterns: Queue-Based Load Leveling",href:MS+"queue-based-load-leveling"}},
    {name:"Competing consumers",text:"Workers pull from the same queue. Add workers to drain a backlog faster; the queue is the buffer.",link:{label:"Azure patterns: Competing Consumers",href:MS+"competing-consumers"}},
    {name:"Dead letters",text:"After a few failed attempts a message has to land somewhere a person can see, or the failures disappear quietly.",link:{label:"Azure patterns: Retry",href:MS+"retry"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Create the account and send a welcome email.",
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
    ask:"The campaign landed and signups are up sixty times. Keep signup fast, and lose no email.",
    scenario:"Signup p99 is 2.4 seconds, 1.9 of it the provider call. When the provider errors, signup returns a 500 even though the account was created. The welcome email may arrive up to two minutes late.",
    numbers:[["Signups","3,000 / day"],["Signup p99 today","2,400 ms"],["Provider p50","1,900 ms"],["Provider p99","9,000 ms"],["Provider errors","0.4%"],["Acceptable delay","2 minutes"]],
    constraint:"No email may be dropped. An hour of provider downtime has to drain afterwards.",
    allowed:["client", "service", "db", "queue", "worker", "external", "dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"queue",w:2,label:"A durable queue sits between the two.",test:function(g){return g.has("queue");}},
      {id:"enqueue",w:2,label:"The service enqueues instead of calling out.",
        test:function(g){return g.edge("service","queue");},
        near:function(g){return g.has("queue")?"The queue is on the canvas but nothing writes to it.":"";}},
      {id:"worker",w:2,label:"A worker consumes the queue.",
        test:function(g){return g.link("queue","worker");}},
      {id:"send",w:2,label:"The worker calls the provider.",test:function(g){return g.edge("worker","external");}},
      {id:"order",w:2,label:"Every route to the provider passes through the queue.",why:"The request path never waits on a third party again.",link:{label:"Queue-Based Load Leveling",href:MS+"queue-based-load-leveling"},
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
      {q:"The worker crashes after calling the provider but before marking the job done. What does the member get?",options:[
        {t:"The email is lost.",why:"The opposite. The job was never acknowledged, so it comes back."},
        {t:"The job is redelivered and the member gets a second welcome email.",ok:true,why:"At-least-once is the default. Fine here, not fine for invoices."},
        {t:"The job stays hidden until its visibility timeout expires, then another worker picks it up.",why:"That is the mechanism, correctly described, and it is not what the member gets. What they get is the email a second time."}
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
  },
  {
    name:"Keep it running",xp:100,
    ask:"Live inside the provider's hundred a minute, and clear a backlog the same day.",
    scenario:"The email provider now caps you at 100 messages a minute and returns 429 above it. Your worker retries immediately, gets 429 again, and keeps the same job at the head of the queue. A marketing send pushed 4,000 signups through in an hour and the queue did not drain for a day and a half.",
    numbers:[["Provider cap","100 / min"],["Backlog after the send","4,100 jobs"],["Worker retry delay","immediate"],["Time to drain","34 hours"],["Jobs stuck at the head","1"],["Acceptable delay","2 minutes"]],
    constraint:"One worker. More workers hit the same cap sooner.",
    allowed:["client","service","db","queue","worker","external","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"queue",w:2,label:"The queue and worker are still there.",test:function(g){return g.has("queue")&&g.has("worker");}},
      {id:"enqueue",w:2,label:"The service still enqueues instead of sending.",test:function(g){return g.edge("service","queue");}},
      {id:"leave",w:2,label:"A job that keeps failing leaves the main queue.",
        why:"One bad job at the front of the queue stops every job behind it. It has to be able to step aside.",
        link:{label:"Queue backlogs",href:AWS+"avoiding-insurmountable-queue-backlogs/"},
        test:function(g){return g.link("queue","dlq")||g.edge("worker","dlq");},
        near:function(g){return g.has("dlq")?"The dead-letter queue is drawn and nothing routes to it.":"";}},
      {id:"back",w:2,label:"Those jobs can be put back once the provider recovers.",
        why:"A dead-letter queue with no way out is a folder of emails nobody ever sends.",
        link:{label:"Retry",href:MS+"retry"},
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
  }],
  hints:[
    ["Service writes the user, service calls the provider. Both inline.","Four blocks."],
    ["The service should finish once the user row is committed.","Add the failure destination. Retries, then somewhere a human looks."],
    ["The queue is fine. The problem is the one job sitting at the front of it.",
              "A dead-letter queue is only half of it. Draw the way back."]
  ],
  prep:{
  mins:15,
  need:[
    "Why a slow call to another company inside your request makes your request slow.",
    "Queue and worker: the request puts a job on a queue, and something else does the work.",
    "What retries and a dead-letter queue are for: somewhere for jobs that keep failing."
  ],
  read:[
    {t:"Queue-Based Load Leveling",src:"Microsoft",href:MS+"queue-based-load-leveling",
     why:"The reason to put a queue between a request and slow work."},
    {t:"Competing Consumers",src:"Microsoft",href:MS+"competing-consumers",
     why:"How you add throughput: more workers on the same queue."},
    {t:"Avoiding insurmountable queue backlogs",src:"AWS",href:AWS+"avoiding-insurmountable-queue-backlogs/",
     why:"Queues fail in ways a diagram hides. Read this before you add one everywhere."},
    {t:"Celery: introduction",src:"docs",href:"https://docs.celeryq.dev/en/stable/getting-started/introduction.html",
     why:"Optional. What this looks like in code if you have never wired one up."}
  ]
},
};
