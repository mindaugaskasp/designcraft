import type {Challenge} from "../../model/types.ts";
import {SRE} from "../links.ts";

const OTEL = "https://opentelemetry.io/docs/concepts/signals/traces/";
const BURN = "https://sre.google/workbook/alerting-on-slos/";
const INST = "https://sre.google/sre-book/monitoring-distributed-systems/";

/* ---------------------------------------------------------------- MID */
export const observability: Challenge = {
  id:"observability",level:"mid",title:"Two per cent fail and nobody can say why",
  tags:["observability","tracing","SLO"],
  blurb:"Two bookings in a hundred end on an error page. Six services, eighteen boxes, one log file each, and the way anyone finds anything is by guessing which box to open.",
  system:"Travel booking",
  premise:"A booking crosses six of your services and three companies you do not own. Two per cent of attempts end in an error and nobody can name the step that caused it.",
  concepts:[
    {name:"A log on a box is not evidence",text:"Instances are replaced, scaled down and rebuilt. Anything you want to read after the fact has to leave the machine before the machine goes.",
     link:{label:"Google SRE: monitoring distributed systems",href:INST}},
    {name:"One request, one thread to pull",text:"Six services each logging truthfully still cannot tell you about one booking, unless every line carries the same id and the id is minted at the door.",
     link:{label:"OpenTelemetry: traces",href:OTEL}},
    {name:"Alert on what the customer feels",text:"Machines being busy is not an incident. A target for the thing people care about, and an alarm that fires when you are burning through the allowance too fast, is.",
     link:{label:"Google SRE workbook: alerting on SLOs",href:BURN}}
  ],
  /* Today: six services, and nothing leaves the boxes they run on. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:40},{id:"b2",type:"gateway",x:170,y:40},
      {id:"b3",type:"service",x:340,y:20},{id:"b4",type:"service",x:340,y:140},
      {id:"b5",type:"db",x:540,y:20}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b1",label:"returns"},
      {from:"b2",to:"b3",label:""},{from:"b2",to:"b4",label:""},
      {from:"b3",to:"b5",label:"reads"},{from:"b3",to:"b5",label:"writes"}]},
  stages:[
  {
    name:"Get it off the box",xp:45,judgeWeight:0.45,
    ask:"Nobody can read eighteen log files at once. Put every line somewhere one person can search.",
    scenario:"Each service writes to a file on the instance it happens to be running on. Instances are replaced several times a day, so by the time anyone asks about this morning's errors, a third of the evidence has been deleted by the scheduler.",
    numbers:[["Services","6"],["Instances","18"],["Bookings","140 / min"],["Failing","2%"],["Log lines","4.1M / h"],["Instances replaced daily","~40"]],
    constraint:"Lines leave the instance as they are written. Searching them is not a thing the booking path waits for.",
    allowed:["client","gateway","service","db","queue","worker","index","objstore","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Bookings still come in through the front door.",
        test:function(g){return g.edge("client","gateway")&&g.edge("gateway","service");}},
      {id:"two",w:2,label:"More than one service is behind it.",
        why:"One service hides the whole problem. The question this exercise asks only exists because there are six.",
        test:function(g){return g.edgeCount("gateway","service")>=2;}},
      {id:"ship",w:2,label:"Every service sends its lines off the box.",
        why:"The service that is not wired up is the one the incident will be about.",
        link:{label:"Monitoring distributed systems",href:INST},
        test:function(g){return g.everyOf("service",function(id){return g.outTo(id,"queue");});},
        near:function(g){return g.has("queue")?"The stream is drawn and at least one service is not feeding it.":"";}},
      {id:"ingest",w:2,label:"A worker reads the stream and writes the search index.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","index","writes");}},
      {id:"search",w:2,label:"The person on call searches the index.",
        why:"A pipeline nobody queries is a bill. Draw the engineer; they are part of this system.",
        test:function(g){return g.edge("client","index","reads");}},
      {id:"raw",w:1,label:"The raw lines are also kept in object storage.",
        why:"Indexing is the expensive half. Keep a searchable fortnight and a cheap year.",
        test:function(g){return g.edge("worker","objstore","writes");}},
      {id:"data",w:1,label:"The services still read and write their own data.",
        test:function(g){return g.edge("service","db","reads");}}
    ],
    traps:[
      {id:"direct",label:"No service writes straight into the search index.",
        test:function(g){return !g.edge("service","index");},
        detail:function(){return "A service writing to the index does it while a customer waits. A slow index is then a slow booking, and a full one is a failed booking.";}}
    ],
    review:[
      {q:"Why send the lines through a queue instead of having each service write to the index?",options:[
        {t:"Because the index would then be in the booking path: slow index, slow booking, and a full index takes the product down with it.",ok:true,
         why:"Telemetry must not be able to break the thing it is watching. The queue is where that promise is kept."},
        {t:"Because the index cannot take four million writes an hour.",
         why:"It can, given enough of it. The coupling is the objection, and it is the one that bites during an incident."},
        {t:"Because the queue compresses the lines and the index does not.",
         why:"Some do. That is a line on a bill, not the reason the pipeline is this shape."}]},
      {q:"Why keep the raw lines in object storage when they are already indexed?",options:[
        {t:"Indexing is what costs money, so you index a short window and keep the cheap copy for the month nobody planned for.",ok:true,
         why:"Two tiers for two questions: what happened this week, and what was happening in March."},
        {t:"Because the search index can lose documents.",
         why:"It can. A copy you cannot search in a hurry is not much of an answer to that."},
        {t:"Because the raw lines hold fields the index strips out.",
         why:"That is a choice you made when you configured it. Cost is what decides this one."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"gateway",x:170,y:40},
        {id:"s3",type:"service",x:340,y:20},{id:"s4",type:"service",x:340,y:140},
        {id:"s5",type:"db",x:540,y:20},{id:"s6",type:"queue",x:170,y:240},
        {id:"s7",type:"worker",x:400,y:260},{id:"s8",type:"index",x:620,y:260},
        {id:"s9",type:"objstore",x:800,y:260},{id:"s10",type:"client",x:16,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s4",to:"s6",label:"enqueue"},
        {from:"s6",to:"s7",label:"consumes"},{from:"s7",to:"s8",label:"writes"},
        {from:"s7",to:"s9",label:"writes"},{from:"s10",to:"s8",label:"reads"}]},
    debrief:"The engineer is on the canvas now, which is the part people leave off. Everything else is one pipeline: lines leave the instance the moment they are written, and the expensive copy and the cheap copy are two different decisions."
  },
  {
    name:"Follow one booking",xp:95,
    ask:"Let somebody follow one booking across every service that touched it.",
    scenario:"The lines are all searchable and all unrelated. A booking calls one of your services, which calls another, which calls a payment company, an airline and a hotel supplier. Each step logs truthfully about itself and none of them agree on what to call the booking.",
    numbers:[["Lines per hour","4.1M"],["Lines for one booking","11"],["Services in the chain","6"],["Companies in the chain","3"],["Time to find one booking","~40 min"],["Bookings phoned in daily","60"]],
    constraint:"The id is minted at the front door and every line carries it, the front door's own lines included.",
    allowed:["client","gateway","service","db","queue","worker","index","objstore","external","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Bookings still come in through the front door.",
        test:function(g){return g.edge("client","gateway")&&g.edge("gateway","service");}},
      {id:"chain",w:2,label:"The call from one service to the next is on the diagram.",
        why:"The chain is the thing you are trying to see. Six services drawn side by side is six systems, not one booking.",
        link:{label:"OpenTelemetry: traces",href:OTEL},
        test:function(g){return g.edge("service","service");}},
      {id:"third",w:2,label:"A service calls the outside company and gets an answer back.",
        why:"Two per cent of bookings fail and three of the steps are somebody else's. Those steps have to be in the picture to be ruled out.",
        test:function(g){return g.edge("service","external","sends")&&g.edge("external","service","returns");}},
      {id:"gwship",w:2,label:"The front door sends its own lines too.",
        why:"The id is minted there. Without the door's line you cannot tell a slow service from a request that queued before it reached your code.",
        test:function(g){return g.everyOf("gateway",function(id){return g.outTo(id,"queue");});}},
      {id:"ship",w:2,label:"Every service still sends its lines off the box.",
        test:function(g){return g.everyOf("service",function(id){return g.outTo(id,"queue");});}},
      {id:"ingest",w:2,label:"A worker still writes the index.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","index","writes");}},
      {id:"search",w:1,label:"The person on call still searches it.",test:function(g){return g.edge("client","index","reads");}},
      {id:"raw",w:1,label:"The raw lines are still kept.",test:function(g){return g.edge("worker","objstore","writes");}}
    ],
    traps:[
      {id:"direct",label:"Still no service writes straight into the search index.",
        test:function(g){return !g.edge("service","index");}}
    ],
    review:[
      {q:"The gateway mints the id. What has to happen at every hop after that?",options:[
        {t:"It is read from the request, put on every line, and passed on to the next call, including the ones to other companies.",ok:true,
         why:"A trace is a convention that every participant keeps. One service that drops the header is a gap exactly where you were going to look."},
        {t:"Each service generates its own id and records which one it was called by.",
         why:"That is the span, and it is the other half. Without a shared id tying them together you have six chains and no rope."},
        {t:"The id is written to the database with the booking, and the logs are joined to it later.",
         why:"That gives you the successful bookings. The two per cent you care about never got as far as a row."}]},
      {q:"A supplier takes eleven seconds and your service times out at ten. Where does that show up?",options:[
        {t:"As your service's error, unless the call out and the answer back are both recorded against the same booking.",ok:true,
         why:"Every outage is somebody's dependency. Which one is a question your own logs cannot answer by themselves."},
        {t:"At the supplier, who will have logged the slow response.",
         why:"They will. Getting it out of them during an incident is not a plan."},
        {t:"In the gateway, as a raised response time for that route.",
         why:"It tells you the route is slow. It does not tell you which of the three companies in it was."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"gateway",x:170,y:40},
        {id:"s3",type:"service",x:340,y:20},{id:"s4",type:"service",x:340,y:140},
        {id:"s5",type:"db",x:540,y:20},{id:"s6",type:"queue",x:170,y:240},
        {id:"s7",type:"worker",x:400,y:260},{id:"s8",type:"index",x:620,y:260},
        {id:"s9",type:"objstore",x:800,y:260},{id:"s10",type:"client",x:16,y:320},
        {id:"s11",type:"external",x:540,y:140}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s3",to:"s4",label:""},{from:"s4",to:"s11",label:"sends"},
        {from:"s11",to:"s4",label:"returns"},
        {from:"s2",to:"s6",label:"enqueue"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s4",to:"s6",label:"enqueue"},
        {from:"s6",to:"s7",label:"consumes"},{from:"s7",to:"s8",label:"writes"},
        {from:"s7",to:"s9",label:"writes"},{from:"s10",to:"s8",label:"reads"}]},
    debrief:"Three arrows were added and one of them is the front door's own line. The chain is now something you can read end to end, which is what turns \"the booking failed\" into \"the hotel supplier answered in eleven seconds\"."
  },
  {
    name:"Something worth waking up for",xp:140,
    ask:"The dashboards are green and two per cent of customers cannot book. Make one alarm that means something, and make it survive the index being down.",
    scenario:"Every alert you have is about machines: processor, memory, disk. All of them are quiet. The alarm that should exist is about bookings, and the obvious place to compute it is the search index, which is the component most likely to be ill at the same time as everything else.",
    numbers:[["Objective","99.0% of bookings succeed"],["Last 30 days","98.0%"],["Allowance for the month","1,800 failures"],["Spent by day 9","3,600"],["Alerts that fired","0"],["Machine alerts a week","40"]],
    constraint:"The stream feeds more than one consumer. The thing that pages a person does not depend on the search index.",
    allowed:["client","gateway","service","db","queue","worker","index","objstore","external","exchange","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Bookings still come in through the front door.",
        test:function(g){return g.edge("client","gateway")&&g.edge("gateway","service");}},
      {id:"ship",w:2,label:"Every service publishes to the stream.",
        test:function(g){return g.everyOf("service",function(id){return g.outTo(id,"exchange");});},
        near:function(g){return g.has("exchange")?"The exchange is drawn and at least one service still feeds something else.":"";}},
      {id:"fan",w:2,label:"The stream fans out to more than one queue.",
        why:"One queue hands each line to one consumer. Two jobs that both need every line need a copy each.",
        test:function(g){return g.edgeCount("exchange","queue")>=2;}},
      {id:"ingest",w:2,label:"One branch still writes the search index.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","index","writes");}},
      {id:"alert",w:2,label:"A second worker takes the other copy.",
        why:"Counting failures against an objective is a different job from indexing text, with a different speed and a different budget.",
        test:function(g){return g.count("worker")>=2;}},
      {id:"page",w:2,label:"It pages a person through something that is not your system.",
        why:"A pager built out of your own components goes quiet in exactly the incident it was bought for.",
        link:{label:"Alerting on SLOs",href:BURN},
        test:function(g){return g.edge("worker","external","sends");}},
      {id:"search",w:1,label:"The person on call can still search.",test:function(g){return g.edge("client","index","reads");}},
      {id:"raw",w:1,label:"The raw lines are still kept.",test:function(g){return g.edge("worker","objstore","writes");}},
      {id:"chain",w:1,label:"The chain between services is still drawn.",test:function(g){return g.edge("service","service");}}
    ],
    traps:[
      {id:"indep",label:"Nothing that pages a person reads the search index.",
        test:function(g){return g.blocks.filter(function(b){
          return b.type==="worker"&&g.outTo(b.id,"external");
        }).every(function(b){return !g.anyLink(b.id,"index");});},
        detail:function(){return "The branch that pages you goes through the search index. That is the component most likely to be unwell during the incident the page is for.";}},
      {id:"direct",label:"Still no service writes straight into the search index.",
        test:function(g){return !g.edge("service","index");}}
    ],
    review:[
      {q:"Why alert on the share of bookings that fail rather than on processor and memory?",options:[
        {t:"Because a customer cannot tell how busy your machines are, and two per cent of them could not book while every machine was fine.",ok:true,
         why:"Alert on the symptom people feel. Machine numbers are for working out why, once you already know there is a why."},
        {t:"Because machine alerts fire too often to be useful.",
         why:"Forty a week is the symptom of the same mistake, and quietening them does not get you the alarm you are missing."},
        {t:"Because the objective is a number the business agreed to.",
         why:"That is what makes it defensible in a meeting. It is not what makes it the right signal."}]},
      {q:"The allowance for the month was spent by the ninth. What should the alarm have done?",options:[
        {t:"Fired on the rate it was being spent at, days earlier, rather than on the total being gone.",ok:true,
         why:"Burn rate turns a month-end verdict into something you can act on while the month is still happening."},
        {t:"Fired the moment any single booking failed.",
         why:"Then it fires a hundred and forty times an hour on a good day, and nobody reads it."},
        {t:"Fired on the first day the daily share dipped below ninety-nine per cent.",
         why:"Better, and it still treats one bad hour on a quiet Sunday the same as one bad hour on Black Friday."}]},
      {q:"Why must the alerting branch have its own queue rather than share the indexing one?",options:[
        {t:"A queue gives each line to one consumer. Shared, each job would see about half the traffic and both answers would be wrong.",ok:true,
         why:"This is the distinction the exchange exists for: one publisher, two independent readers, each with its own backlog."},
        {t:"Because the alerting job needs the lines sooner than the indexer does.",
         why:"It does, and that is an argument for separate queues once you have them, not the reason they cannot be one."},
        {t:"Because the indexing worker acknowledges messages more slowly.",
         why:"True and secondary. Even at identical speeds, one queue means each line is seen once."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"gateway",x:170,y:40},
        {id:"s3",type:"service",x:340,y:20},{id:"s4",type:"service",x:340,y:130},
        {id:"s5",type:"db",x:540,y:20},{id:"s11",type:"external",x:540,y:130},
        {id:"s12",type:"exchange",x:170,y:230},{id:"s6",type:"queue",x:330,y:240},
        {id:"s13",type:"queue",x:330,y:350},{id:"s7",type:"worker",x:490,y:240},
        {id:"s14",type:"worker",x:490,y:350},{id:"s8",type:"index",x:660,y:240},
        {id:"s9",type:"objstore",x:830,y:240},{id:"s15",type:"external",x:660,y:350},
        {id:"s10",type:"client",x:16,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s3",to:"s4",label:""},{from:"s4",to:"s11",label:"sends"},
        {from:"s11",to:"s4",label:"returns"},
        {from:"s2",to:"s12",label:"enqueue"},{from:"s3",to:"s12",label:"enqueue"},
        {from:"s4",to:"s12",label:"enqueue"},
        {from:"s12",to:"s6",label:"fan-out"},{from:"s12",to:"s13",label:"fan-out"},
        {from:"s6",to:"s7",label:"consumes"},{from:"s13",to:"s14",label:"consumes"},
        {from:"s7",to:"s8",label:"writes"},{from:"s7",to:"s9",label:"writes"},
        {from:"s14",to:"s15",label:"sends"},{from:"s10",to:"s8",label:"reads"}]},
    debrief:"The stream now has two readers that cannot starve each other, and the one that wakes a person up touches nothing that the incident is likely to have taken down. Everything else on this canvas was built in the two stages before it, for other reasons."
  }],
  hints:[
  ["An instance that has been replaced took its log file with it.",
   "Somebody has to read all this. Put them on the canvas."],
  ["Six services logging about themselves is six systems. Draw the call between them.",
   "The id is minted at the door, so the door's own lines matter."],
  ["One queue hands each line to one consumer. You now want two consumers to see all of them.",
   "The thing that pages you should not go through the thing that is on fire."]
],
  prep:{
  mins:16,
  need:[
    "Why a log file on an instance stops being evidence as soon as the instance is replaced.",
    "Trace and span: one id for the whole request, passed from hop to hop and written on every line.",
    "SLO and error budget: a target for the thing customers feel, and an allowance for missing it.",
    "The difference between a queue, where each message goes to one consumer, and a fan-out to several."
  ],
  read:[
    {t:"Monitoring distributed systems",src:"Google SRE",href:INST,
     why:"The four signals, and why alerting on causes rather than symptoms gives you forty pages a week."},
    {t:"Alerting on SLOs",src:"Google SRE workbook",href:BURN,
     why:"Burn rate, in the detail you need before stage three's numbers make sense."},
    {t:"Traces",src:"OpenTelemetry",href:OTEL,
     why:"What is actually propagated between services, and what a span records."},
    {t:"Service level objectives",src:"Google SRE",href:SRE+"service-level-objectives/",
     why:"Where the 99.0% comes from and how to pick one you can keep."}
  ]
},
};
