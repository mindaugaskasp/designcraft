import type {Challenge} from "../../model/types.ts";

const LOGGING = "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html";
const NIST = "https://csrc.nist.gov/pubs/sp/800/61/r2/final";
const BOLA = "https://owasp.org/API-Security/editions/2023/en/0x11-t10/";

/* ------------------------------------------------------------- SENIOR */
export const whoReadIt: Challenge = {
  id:"who-read-it",level:"senior",title:"Who read it",
  tags:["audit","insider","detection"],
  blurb:"A support agent read sixty thousand customer records over five weeks. Nothing refused it, nothing noticed it, and nobody can say which sixty thousand.",
  system:"Customer CRM",
  premise:"Nine hundred agents and four million customer records. Every read goes through the service and every agent signs in.",
  concepts:[
    {name:"The diagram is not wrong",text:"Everything here already goes through one service with a login behind it. The design has no broken arrow. What it has is no answer to the question an incident asks, which is a different kind of missing.",
     link:{label:"OWASP: logging",href:LOGGING}},
    {name:"Reads are the unlogged half",text:"Most systems keep a careful history of writes and nothing at all about reads. Then the breach is a read, and the honest answer to what was taken is everything that account could reach.",
     link:{label:"NIST: incident handling",href:NIST}},
    {name:"A limit on volume, not on rate",text:"Rate limits stop a machine hammering you. They do nothing about an account quietly taking three hundred records a day for five weeks. The number worth bounding is how much one account may see.",
     link:{label:"OWASP API Security Top 10",href:BOLA}}
  ],
  /* Nothing on this diagram is drawn wrongly. That is the point of it. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:160},{id:"b2",type:"service",x:220,y:160},
      {id:"b3",type:"db",x:460,y:160}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:"reads"},
      {from:"b2",to:"b3",label:"writes"}]},
  stages:[
  {
    name:"Say who read what",xp:50,judgeWeight:0.45,
    ask:"An agent read sixty thousand records over five weeks and nobody can say which. Be able to answer that question.",
    scenario:"A CRM used by nine hundred agents. Every read goes through the service and every agent signs in, so no arrow on the diagram is wrong. The incident review asks which records the agent opened. Nothing in the system knows.",
    numbers:[["Agents","900"],["Record reads","400 / s"],["Customer records","4.1 million"],["Reads recorded","0"],["Records the account could reach","4.1 million"],["Answer given to customers","“we cannot say”"]],
    constraint:"Every read of a customer record is written down, and not in the database it describes. A read must not fail because the recording did.",
    allowed:["client","service","db","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"serve",w:2,label:"The service still reads and writes customer records.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"log",w:2,label:"Every read puts an access record on a queue.",
        why:"Four hundred a second, and the read must not wait on the recording or fail with it. The queue is what buys that, and it is also what you give up: a crash can lose the last few.",
        link:{label:"OWASP: logging",href:LOGGING},
        test:function(g){return g.edge("service","queue","enqueue");},
        near:function(g){return g.has("queue")?"The queue is drawn and nothing is put on it.":"";}},
      {id:"apply",w:2,label:"A worker consumes them.",test:function(g){return g.link("queue","worker");}},
      {id:"separate",w:2,label:"The access records live somewhere other than the records they describe.",
        why:"An account that can change a customer should not be able to change the record of having looked at one. Same machine, same credentials, same blast radius.",
        link:{label:"OWASP: logging",href:LOGGING},
        test:function(g){return g.count("db")>=2;},
        near:function(g){return g.count("db")===1?"One database holds the customers and would hold their access history too.":"";}},
      {id:"store",w:2,label:"The worker writes the access records down.",test:function(g){return g.edge("worker","db","writes");}},
      {id:"answer",w:1,label:"The agent still gets an answer.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"auditread",label:"The service does not read the access records while serving agents.",
        test:function(g){return g.count("db")<2||g.edgeCount("service","db")<=2;},
        detail:function(){return "Writing the history and serving from it are different jobs on different schedules. Keep the agent's path to the one database it needs.";}}
    ],
    review:[
      {q:"Recording a read through a queue means a crash can lose the last few seconds of history. Why take that?",options:[
        {t:"Because the alternative is a read that fails when the audit store does, and an audit system that can take the product down gets turned off.",ok:true,
         why:"The honest trade. A small, bounded gap in history beats a control nobody is willing to leave switched on."},
        {t:"Because four hundred synchronous writes a second is more than a database can take.",
         why:"It is not. A modest machine does far more. Coupling the read's fate to the audit store's is the problem."},
        {t:"Because the queue preserves the order of the reads, which the audit needs.",
         why:"Most do not promise order, and the record carries its own timestamp anyway."}]},
      {q:"Why not keep the access records in the same database, in their own table?",options:[
        {t:"Because the credential that reaches the customers would reach the history of who read them, and that is the credential under suspicion.",ok:true,
         why:"An audit trail an insider can edit is a story rather than evidence. Separation here is about who can write, not about disk."},
        {t:"Because the audit table would grow faster than the customer tables and slow them down.",
         why:"It would grow faster. Partitioning handles that, and it is not why it has to be elsewhere."},
        {t:"Because joining audit rows against customer rows would be too slow at this size.",
         why:"You rarely want that join, and when you do it is a reporting query nobody is waiting on."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:160},{id:"s2",type:"service",x:200,y:160},
        {id:"s3",type:"db",x:420,y:40},{id:"s4",type:"queue",x:200,y:310},
        {id:"s5",type:"worker",x:400,y:310},{id:"s6",type:"db",x:600,y:310}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},{from:"s4",to:"s5",label:"consumes"},
        {from:"s5",to:"s6",label:"writes"}]},
    debrief:"Two blocks and a queue, and the system can now answer the question it was asked. It still cannot refuse anything and still has nobody watching, which are the next two stages. Note what this cost: four hundred extra writes a second, forever, for a question you hope never to ask."
  },
  {
    name:"Nobody pulls the whole book",xp:110,
    ask:"Bound how much one account may see.",
    scenario:"The agent used search with an empty term, five hundred records at a time, a hundred and twenty times a day. Every request was ordinary. The per-minute rate limit on the API never came near firing, because nothing about this was fast.",
    numbers:[["Requests that tripped the rate limit","0"],["Records per request","up to 500"],["Requests per day by that account","120"],["Records a normal agent opens","60 / day"],["Records that account took","60,000"],["Days to notice","35"]],
    constraint:"One place counts how many records an account has seen today, shared across every instance, and refuses past the limit.",
    allowed:["client","gateway","service","db","cache","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"door",w:2,label:"Agents come in through one front door.",
        test:function(g){return g.edge("client","gateway")&&g.edge("gateway","service");}},
      {id:"counter",w:2,label:"The door counts against a store outside itself.",
        why:"Six instances with a counter each is six times the limit, and it resets on every deploy. You met this with request rates; records are the same arithmetic.",
        test:function(g){return g.edge("gateway","cache","reads")&&g.edge("gateway","cache","writes");},
        near:function(g){return g.link("gateway","cache")?"The counter is reached but only one way. The door has to read it and add to it.":"";}},
      {id:"refuse",w:2,label:"An account over the limit is refused, and told so.",
        test:function(g){return g.edge("gateway","client","429 + Retry-After");}},
      {id:"serve",w:2,label:"The service still reads and writes customer records.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"log",w:2,label:"Reads are still recorded on the queue.",test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"store",w:2,label:"A worker still writes them to their own store.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes")&&g.count("db")>=2;}},
      {id:"answer",w:1,label:"The door answers the agent.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"bypass",hard:true,label:"Nothing reaches the service except through the door.",
        test:function(g){return !g.edge("client","service");},
        detail:function(){return "An agent who can reach the service directly is an agent the counter never sees.";}}
    ],
    review:[
      {q:"What is the limit counting?",options:[
        {t:"Records returned, because that is the thing being taken. Requests are only the container they came in.",ok:true,
         why:"Five hundred records in one request and one record in five hundred requests are the same loss and opposite rate-limit readings."},
        {t:"Requests per account per day, which is simpler and close enough.",
         why:"Close enough until somebody raises the page size, which is a parameter they control."},
        {t:"Bytes returned, which covers records of any size.",
         why:"Harder to reason about and easy to move with a field selection. Records are the unit people were harmed in."}]},
      {q:"An agent handling a large migration genuinely needs four thousand records today. What does the design need?",options:[
        {t:"A way to raise one account's limit deliberately, recorded, with an expiry.",ok:true,
         why:"Every real limit needs a documented way over it, or the first legitimate case gets the limit removed for everybody."},
        {t:"A limit set high enough that real work never meets it.",
         why:"That is the limit the agent in this scenario was already under."},
        {t:"An exemption for accounts with the migration role.",
         why:"Workable, and a role is permanent and gets handed out. An expiry is what keeps it honest."}]},
      {q:"The counter is in a cache. It restarts and every count is zero. How bad is that?",options:[
        {t:"Annoying rather than serious, because the access records are the real history and they are in a database.",ok:true,
         why:"The counter is an enforcement convenience; the audit store is the record. Knowing which of your two copies is authoritative is the whole answer."},
        {t:"Serious. The day's enforcement is gone and somebody could take the whole book.",
         why:"They would still be recorded doing it, and the watcher in the next stage reads that, not the counter."},
        {t:"Not a problem, since the cache can be made durable.",
         why:"It can, and you would be paying for durability on a counter whose authoritative copy is already somewhere else."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:30},{id:"s2",type:"gateway",x:180,y:110},
        {id:"s3",type:"service",x:370,y:30},{id:"s4",type:"db",x:580,y:30},
        {id:"s5",type:"cache",x:180,y:250},{id:"s6",type:"queue",x:370,y:170},
        {id:"s7",type:"worker",x:370,y:310},{id:"s8",type:"db",x:580,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s1",label:"429 + Retry-After"},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s5",label:"reads"},{from:"s2",to:"s5",label:"writes"},
        {from:"s3",to:"s4",label:"reads"},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s8",label:"writes"}]},
    debrief:"The fast version of this theft is now impossible and the slow one is not. Sixty thousand records over thirty-five days is seventeen hundred a day, and any limit low enough to catch that is low enough to stop the agents doing their jobs. That is the next stage, and it is not a limit."
  },
  {
    name:"Thirty-five days",xp:160,
    ask:"Somebody has to be reading the access records.",
    scenario:"The limit holds. An account taking three hundred records a day, every day, stays under it forever and the history of it sits in a database nobody opens. The review's last finding is that stopping the account took a deploy.",
    numbers:[["Daily limit","2,000 records"],["Normal agent","60 / day"],["The slow version","300 / day"],["Days under the limit","forever"],["People reading the access records","0"],["Time to stop an account","one deploy"]],
    constraint:"Something reads the access records and raises what it finds. Stopping an account is a change to the thing the door already reads, not a release.",
    allowed:["client","gateway","service","db","cache","queue","worker","external","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"door",w:2,label:"The door and the shared counter are still there.",
        test:function(g){return g.edge("client","gateway")&&g.link("gateway","cache");}},
      {id:"refuse",w:2,label:"An account over the limit is still refused.",
        test:function(g){return g.edge("gateway","client","429 + Retry-After");}},
      {id:"log",w:2,label:"Reads are still enqueued, consumed, and written to their own store.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker")&&
          g.edge("worker","db","writes")&&g.count("db")>=2;}},
      {id:"watch",w:2,label:"Something reads the access records looking for a pattern.",
        why:"The history was complete and correct for thirty-five days. Nothing read it, so it answered a question nobody had asked yet.",
        link:{label:"NIST: incident handling",href:NIST},
        test:function(g){return g.count("worker")>=2&&g.edge("worker","db","reads");},
        near:function(g){return g.count("worker")<2?"One worker writes the history. Something else has to read it.":"";}},
      {id:"raise",w:2,label:"What it finds reaches a person.",
        why:"A detection with no way out of the system is a row in a table, which is what you already had.",
        link:{label:"Practical alerting",href:"https://sre.google/sre-book/practical-alerting/"},
        test:function(g){return g.edge("worker","external","sends");}},
      {id:"stop",w:2,label:"An account can be stopped without a deploy.",
        why:"The door already reads a shared store on every request. Stopping somebody is a write to it, and it takes effect on their next call.",
        link:{label:"NIST: incident handling",href:NIST},
        test:function(g){return g.edge("worker","cache","writes");},
        near:function(g){return g.has("cache")?"The door reads the shared store on every request. Nothing else writes to it.":"";}},
      {id:"serve",w:2,label:"The service still reads and writes customer records.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"answer",w:1,label:"The door still answers the agent.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"bypass",hard:true,label:"Nothing still reaches the service except through the door.",
        test:function(g){return !g.edge("client","service");}},
      {id:"watcherwrite",label:"The watcher does not write to the access records it reads.",
        test:function(g){return !g.edge("worker","db","invalidate");}}
    ],
    review:[
      {q:"What should the watcher compare three hundred records a day against?",options:[
        {t:"What that agent, and agents like them, normally do. Sixty is the number that makes three hundred interesting.",ok:true,
         why:"A fixed threshold is either so high it misses this or so low it fires all day. The baseline is what carries the signal."},
        {t:"The daily limit, alerting at some percentage of it.",
         why:"Three hundred against a limit of two thousand is fifteen percent, which looks like a quiet day."},
        {t:"The total records in the system, alerting on any account reading an unusual share.",
         why:"Three hundred out of 4.1 million is nothing, every day, forever."}]},
      {q:"The watcher will produce false alarms. What decides whether this survives contact with the team?",options:[
        {t:"Whether the first action is cheap and reversible. Asking a manager beats suspending an account.",ok:true,
         why:"Detection that only has an expensive response gets tuned until it fires at nothing. Give it something small to do and it stays switched on."},
        {t:"How accurate the baseline is. Get the false positive rate low enough and the problem goes away.",
         why:"At nine hundred agents, even a very low rate is several a week. You are designing for the alarms, not against them."},
        {t:"Whether the alerts go to a team whose job it is, rather than to engineering.",
         why:"It matters a great deal and it is downstream of the first question: they will stop reading them either way if acting on one is costly."}]},
      {q:"Stopping an account is now a write to the counter store. What is the objection, and is it fatal?",options:[
        {t:"A security decision now lives in something treated as a cache, so it is lost on a restart. Not fatal, if the authoritative list is in a database and the store is refilled from it.",ok:true,
         why:"Cache as the fast path, database as the truth, refill on start. The same shape as every other derived copy in these exercises."},
        {t:"No objection. The door has to read something fast, and this is that thing.",
         why:"The speed is right and the durability is not. A suspended account that un-suspends itself on a Redis failover is a bad surprise."},
        {t:"It is fatal. Enforcement belongs in the identity system, not in a cache.",
         why:"Belongs there eventually, and that is a change to another team's system. This works tomorrow and does not stop you doing that."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:30},{id:"s2",type:"gateway",x:180,y:110},
        {id:"s3",type:"service",x:370,y:30},{id:"s4",type:"db",x:580,y:30},
        {id:"s5",type:"cache",x:180,y:250},{id:"s6",type:"queue",x:370,y:170},
        {id:"s7",type:"worker",x:370,y:310},{id:"s8",type:"db",x:580,y:250},
        {id:"s9",type:"worker",x:16,y:370},{id:"s10",type:"external",x:580,y:370}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s1",label:"429 + Retry-After"},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s5",label:"reads"},{from:"s2",to:"s5",label:"writes"},
        {from:"s3",to:"s4",label:"reads"},{from:"s3",to:"s4",label:"writes"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s8",label:"writes"},
        {from:"s9",to:"s8",label:"reads"},{from:"s9",to:"s5",label:"writes"},
        {from:"s9",to:"s10",label:"sends"}]},
    debrief:"Three arrows from one new worker: it reads the history, it tells somebody, and it can shut a door that is already being checked on every request. None of this would have stopped the first day of the theft. It would have ended it on about the third, which is the number the customers were actually asking about."
  }],
  hints:[
  ["Nothing on the starting diagram is drawn wrongly. What is missing is a record of reads.",
   "Four hundred a second. The read must not wait on the recording, and must not fail with it.",
   "The history does not belong on the machine it is a history of."],
  ["Six instances with a counter each is six times the limit.",
   "The thing to count is records returned, not requests."],
  ["One worker writes the history. Something else has to read it.",
   "The door already reads a shared store on every request. That is where a stop takes effect."]
],
  prep:{
  mins:16,
  need:[
    "Most systems record writes and not reads, so after a breach the honest answer to what was taken is everything that account could reach.",
    "An audit trail is only evidence if the people under suspicion cannot change it, which means a different store and different credentials.",
    "A rate limit bounds speed. Bounding exposure means counting the records an account has seen, not the requests it made.",
    "Detection needs a baseline of normal and a first response cheap enough that nobody switches the alerting off."
  ],
  read:[
    {t:"Logging",src:"OWASP",href:LOGGING,
     why:"What to record, what never to record, and where it should go."},
    {t:"OWASP API Security Top 10",src:"OWASP",href:BOLA,
     why:"Unrestricted resource consumption and broken authorisation, which are both halves of this exercise."},
    {t:"Computer Security Incident Handling Guide",src:"NIST",href:NIST,
     why:"What an incident review will ask you, which is the specification for what to record now."},
    {t:"Site Reliability Engineering",src:"Google",href:"https://sre.google/sre-book/practical-alerting/",
     why:"Alerting that people keep reading. The chapter is about availability and the lesson transfers exactly."}
  ]
},
};
