import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

const EVO = "https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html";
const FOWLER = "https://martinfowler.com/articles/201701-event-driven.html";

/* ------------------------------------------------------------- SENIOR */
export const eventChange: Challenge = {
  id:"event-change",level:"senior",title:"The event five teams depend on",
  tags:["events","schema evolution","consumers"],
  blurb:"order-placed carries a field that has to change shape. Five teams read it, two of them you cannot deploy with, and one of them you only found out about last week.",
  system:"Grocery orders",
  premise:"Orders publishes order-placed. Billing, picking, analytics, loyalty and one partner's integration all read it, and nobody owns the list of who reads it.",
  concepts:[
    {name:"A queue is not a broadcast",text:"A queue hands each message to one reader. Five teams on one queue is five teams each seeing a fifth of the traffic, and nothing anywhere says so.",
     link:{label:"Azure patterns: Publisher-Subscriber",href:MS+"publisher-subscriber"}},
    {name:"Your event is an API",text:"Once somebody consumes it you cannot change its shape on your own schedule, any more than you could change an endpoint's response because it suited you.",
     link:{label:"Confluent: schema evolution and compatibility",href:EVO}},
    {name:"Add, then remove, much later",text:"Publish the new shape next to the old one, let each consumer move when it can, and take the old one away only when you can show nobody is reading it.",
     link:{label:"Martin Fowler: what do you mean by event-driven?",href:FOWLER}}
  ],
  /* Today: one queue, and whoever gets there first. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:180},{id:"b2",type:"service",x:170,y:180},
      {id:"b3",type:"db",x:360,y:50},{id:"b4",type:"queue",x:400,y:260},
      {id:"b5",type:"worker",x:600,y:260}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:"writes"},
      {from:"b2",to:"b4",label:"enqueue"},{from:"b4",to:"b5",label:"consumes"}]},
  stages:[
  {
    name:"One queue is not five readers",xp:50,judgeWeight:0.45,
    ask:"Give all five teams every order, instead of a fifth each.",
    scenario:"Billing sees about a fifth of the orders. Picking sees a different fifth. Analytics has been building a weekly report on a fifth of the data since March and the number looked plausible, so nobody checked.",
    numbers:[["Consumers","5"],["Queues","1"],["Orders","22,000 / day"],["Share each team sees","~20%"],["Teams who noticed","1"],["Months like this","9"]],
    constraint:"Every consumer sees every order. A consumer that falls behind does not slow the others down.",
    allowed:["client","service","db","exchange","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"write",w:2,label:"The order is written down before it is published.",
        why:"The event announces something that has happened. Publishing first means announcing an order that may not exist in a second's time.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"publish",w:2,label:"Orders publishes to an exchange, not to a queue.",
        why:"The publisher should not know who is listening. An exchange is the thing that lets a sixth team appear without orders being redeployed.",
        link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("service","exchange","enqueue");},
        near:function(g){return g.has("exchange")?"The exchange is drawn and orders is still publishing somewhere else.":"";}},
      {id:"fan",w:2,label:"It feeds a queue for each consumer.",
        why:"The queue is where one team's backlog lives. Shared, a team that stops consuming is a team that steals everybody else's messages.",
        test:function(g){return g.edgeCount("exchange","queue")>=3;}},
      {id:"own",w:2,label:"Every queue has a consumer of its own.",
        test:function(g){return g.everyOf("queue",function(id){return g.anyLink(id,"worker");});},
        near:function(g){return g.count("queue")>=2?"One of the queues has nothing reading it.":"";}},
      {id:"many",w:2,label:"Three or more consumers are drawn.",
        test:function(g){return g.count("worker")>=3;}},
      {id:"in",w:1,label:"Orders still takes requests.",test:function(g){return g.enters("client","service");}}
    ],
    traps:[
      {id:"readdb",label:"No consumer reaches into the orders database.",
        test:function(g){return !g.edge("worker","db");},
        detail:function(){return "A consumer reading the publisher's tables is the coupling the event was meant to remove. Orders could never change a column again.";}}
    ],
    review:[
      {q:"Analytics has nine months of reports built on a fifth of the orders. What do you do about the history?",options:[
        {t:"Say so, publicly, with the dates. Numbers that were quietly wrong stay in slide decks until somebody names them.",ok:true,
         why:"The engineering fix takes an afternoon. The nine months of decisions made on those numbers are the actual incident."},
        {t:"Replay the missing events into analytics once the queues are split.",
         why:"Worth doing if you can, and it fixes the data rather than the decisions already made on it."},
        {t:"Nothing. A fifth is a sample, and the trends will have been right.",
         why:"It is not a random sample. It is whichever messages that consumer happened to win, which correlates with its own uptime."}]},
      {q:"Why give each consumer its own queue rather than have them share one and filter?",options:[
        {t:"Because the queue is where a consumer's backlog lives. Sharing one means a team that stops reading holds everyone else's messages.",ok:true,
         why:"Isolation of failure is the point. One slow consumer should be one slow consumer."},
        {t:"Because filtering on the consumer side wastes network traffic.",
         why:"It does, and at 22,000 a day nobody would notice. Backlog isolation is the reason."},
        {t:"Because a shared queue cannot guarantee ordering.",
         why:"Ordering is about partitions rather than consumer count, and it is a separate argument from this one."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:170,y:180},
        {id:"s3",type:"db",x:360,y:40},{id:"s4",type:"exchange",x:330,y:250},
        {id:"s5",type:"queue",x:500,y:30},{id:"s6",type:"queue",x:500,y:140},
        {id:"s7",type:"queue",x:500,y:250},{id:"s8",type:"worker",x:680,y:30},
        {id:"s9",type:"worker",x:680,y:140},{id:"s10",type:"worker",x:680,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"fan-out"},{from:"s4",to:"s6",label:"fan-out"},
        {from:"s4",to:"s7",label:"fan-out"},
        {from:"s5",to:"s8",label:"consumes"},{from:"s6",to:"s9",label:"consumes"},
        {from:"s7",to:"s10",label:"consumes"}]},
    debrief:"One block went in and the arrows changed meaning. Orders no longer knows who is listening, each team owns a backlog nobody else can fill, and a sixth consumer is now a queue and a binding rather than a conversation with the orders team."
  },
  {
    name:"Both shapes at once",xp:110,
    ask:"The field has to change shape, and two of the five cannot deploy on your date.",
    scenario:"order-placed carries total as a whole number of pence, with the currency assumed. The business is opening in Ireland, so it has to become an amount and a currency. The partner is on a six-week release train and the loyalty service belongs to a team of one who is on leave until the end of the month.",
    numbers:[["Consumers","5"],["Can deploy with you","3"],["Cannot","2"],["Partner's release train","6 weeks"],["Events a day","22,000"],["Downtime available","none"]],
    constraint:"The new shape is published. Nobody is forced to change on your date, and nobody maintains two publishers.",
    allowed:["client","service","db","exchange","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"write",w:2,label:"The order is still written before it is published.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"publish",w:2,label:"Orders still publishes once, to the exchange.",
        why:"Publishing two shapes from the application is two code paths that drift apart the first time somebody adds a field to one of them.",
        test:function(g){return g.edge("service","exchange","enqueue");}},
      {id:"fan",w:2,label:"The exchange still feeds a queue per consumer.",
        test:function(g){return g.edgeCount("exchange","queue")>=3;}},
      {id:"translate",w:2,label:"Something turns the new shape back into the old one.",
        why:"One small translator you own beats two publishers and five teams' calendars. It is also a thing you can delete, which two publishers never are.",
        link:{label:"Schema evolution",href:EVO},
        test:function(g){return g.edge("worker","queue","enqueue")||g.edge("worker","exchange","enqueue");},
        near:function(g){return g.count("worker")>=4?"There is a spare consumer drawn and nothing comes out of it.":"";}},
      {id:"own",w:2,label:"Every queue, old shape included, has a consumer.",
        test:function(g){return g.everyOf("queue",function(id){return g.anyLink(id,"worker");});}},
      {id:"many",w:2,label:"Four or more consumers are drawn, counting the translator.",
        test:function(g){return g.count("worker")>=4;}},
      {id:"in",w:1,label:"Orders still takes requests.",test:function(g){return g.enters("client","service");}}
    ],
    traps:[
      {id:"readdb",label:"Still no consumer reaches into the orders database.",
        test:function(g){return !g.edge("worker","db");}}
    ],
    review:[
      {q:"Why translate rather than publish both shapes from the orders service?",options:[
        {t:"Two publishers is two code paths to keep in step forever. The translator is one thing you own, and one thing you can delete.",ok:true,
         why:"Put the compatibility somewhere with an obvious end date. Code in the publisher never gets that end date."},
        {t:"Because the orders service would have to be deployed twice.",
         why:"It would be deployed once with both. The cost is what happens on the fiftieth change after that."},
        {t:"Because the old shape cannot be derived from the new one.",
         why:"Here it can, which is exactly why this works. When it cannot, you are in a harder conversation."}]},
      {q:"The new shape adds a currency field. Which change would have been much worse?",options:[
        {t:"Removing a field, or giving an existing one a new meaning, because no consumer can tell from the message that anything changed.",ok:true,
         why:"Added fields are ignorable; removed and redefined ones are not. The second kind is the one that needs a new event name, not a new version."},
        {t:"Renaming the field, since every consumer references it by name.",
         why:"Bad, and at least it fails loudly on the first message. Silent changes of meaning are worse."},
        {t:"Changing the field from an integer to a string.",
         why:"It breaks parsing, which is loud. Loud breakage is the recoverable kind."}]},
      {q:"When should the translator be switched off?",options:[
        {t:"When you can show the old queue has had no consumer for long enough, not when the teams say they have moved.",ok:true,
         why:"Ask the system, not the owners. People answer about what they intended to do."},
        {t:"At the end of the partner's six-week release train.",
         why:"That is the earliest it could be possible, which is not the same as the date it is true."},
        {t:"Once the loyalty team is back from leave and confirms.",
         why:"One of five, and a confirmation rather than evidence."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:170,y:180},
        {id:"s3",type:"db",x:360,y:40},{id:"s4",type:"exchange",x:330,y:250},
        {id:"s5",type:"queue",x:500,y:30},{id:"s6",type:"queue",x:500,y:140},
        {id:"s7",type:"queue",x:500,y:250},{id:"s8",type:"worker",x:680,y:30},
        {id:"s9",type:"worker",x:680,y:140},{id:"s10",type:"worker",x:680,y:250},
        {id:"s11",type:"queue",x:680,y:360},{id:"s12",type:"worker",x:850,y:360}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"fan-out"},{from:"s4",to:"s6",label:"fan-out"},
        {from:"s4",to:"s7",label:"fan-out"},
        {from:"s5",to:"s8",label:"consumes"},{from:"s6",to:"s9",label:"consumes"},
        {from:"s7",to:"s10",label:"consumes"},{from:"s10",to:"s11",label:"enqueue"},
        {from:"s11",to:"s12",label:"consumes"}]},
    debrief:"One consumer that publishes. The teams who could move did, on your date, and the two who could not are reading a shape nobody is maintaining by hand. The translator is now the thing with the end date on it, which is the only part of this anybody will remember to delete."
  },
  {
    name:"Take the old shape away",xp:160,
    ask:"Get the translator out, once you can see who is still reading the old shape.",
    scenario:"It has been four months. Two teams say they have moved; one of them is the partner, who said the same about a different change last year. The queues keep four days of messages, so a consumer that breaks on Friday evening and is fixed on Monday has lost a weekend of orders.",
    numbers:[["Months of the translator","4"],["Teams who say they moved","2"],["Teams you can verify","0"],["Events a day","22,000"],["Queue retention","4 days"],["Replay window wanted","30 days"]],
    constraint:"Every event is kept somewhere it can be sent again. A consumer that rejects one does not lose it.",
    allowed:["client","service","db","exchange","queue","worker","dlq","objstore"],
    tolerated:["standby","lb"],
    checks:[
      {id:"publish",w:2,label:"Orders still publishes once, to the exchange.",
        test:function(g){return g.edge("service","exchange","enqueue");}},
      {id:"fan",w:2,label:"The exchange still feeds a queue per consumer.",
        test:function(g){return g.edgeCount("exchange","queue")>=3;}},
      {id:"archive",w:2,label:"Every event is also written to storage.",
        why:"Four days of queue retention is four days of forgiveness. A team that breaks on a Friday needs thirty.",
        test:function(g){return g.edge("worker","objstore","writes");},
        near:function(g){return g.has("objstore")?"Storage is drawn and nothing is writing the stream into it.":"";}},
      {id:"replay",w:2,label:"Those events can be put back into the stream.",
        why:"An archive you cannot replay is a receipt. The point is to be able to hand a team its missing weekend.",
        link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("worker","objstore","reads")&&
          (g.edge("worker","exchange","enqueue")||g.edge("worker","queue","enqueue"));}},
      {id:"dead",w:2,label:"A message a consumer rejects is kept.",
        why:"The alternative is a consumer that drops what it cannot parse, which is how you find out about a breaking change six weeks later.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"own",w:2,label:"Every queue still has a consumer.",
        test:function(g){return g.everyOf("queue",function(id){return g.anyLink(id,"worker");});}},
      {id:"many",w:1,label:"The consumers are still drawn.",test:function(g){return g.count("worker")>=4;}},
      {id:"write",w:1,label:"The order is still written before it is published.",
        test:function(g){return g.edge("service","db","writes");}}
    ],
    traps:[
      {id:"readdb",label:"Still no consumer reaches into the orders database.",
        test:function(g){return !g.edge("worker","db");}}
    ],
    review:[
      {q:"How do you establish that nobody reads the old shape, rather than being told?",options:[
        {t:"Watch the old queue: whether anything is consuming it, and whether the backlog grows when you stop the translator for an hour.",ok:true,
         why:"A consumer that is really gone leaves a queue filling up and nobody complaining. That is evidence, and it took an hour."},
        {t:"Ask each of the five teams to confirm in writing.",
         why:"You have two of those already and one of them is wrong. Written confirmation is not measurement."},
        {t:"Remove the old queue and wait for someone to raise an incident.",
         why:"That is a test, and the subject of it is somebody else's production system."}]},
      {q:"Why keep the archive once every consumer has moved?",options:[
        {t:"Because the next consumer, and the next bug, both want history that the queues never kept.",ok:true,
         why:"A new consumer that can start from thirty days ago is a new consumer that does not need a backfill written for it."},
        {t:"Because regulators require a record of every order.",
         why:"The orders table is that record. This is about the event stream, which is a different thing."},
        {t:"Because the exchange cannot be trusted to deliver every message.",
         why:"It can, within its retention. The archive is about the window, not about doubt."}]},
      {q:"A consumer's dead-letter queue has 400 messages in it from one Tuesday. What does that most likely mean?",options:[
        {t:"Something changed that this consumer could not handle, and the messages are still there to be run again once it can.",ok:true,
         why:"A dead-letter queue with a shape to it is a dated record of a breaking change, which is the thing nobody had before."},
        {t:"The consumer was down on Tuesday.",
         why:"A consumer that is down does not reject messages; they wait in its queue. Rejection means it read them and could not cope."},
        {t:"The messages are corrupt and should be discarded.",
         why:"Four hundred corrupt messages in one day from your own publisher is a far stranger story than a change it could not parse."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:190},{id:"s2",type:"service",x:160,y:190},
        {id:"s3",type:"db",x:160,y:60},{id:"s4",type:"exchange",x:330,y:190},
        {id:"s5",type:"queue",x:500,y:20},{id:"s6",type:"queue",x:500,y:130},
        {id:"s7",type:"queue",x:500,y:240},{id:"s14",type:"queue",x:500,y:350},
        {id:"s8",type:"worker",x:680,y:20},{id:"s9",type:"worker",x:680,y:130},
        {id:"s10",type:"worker",x:680,y:240},{id:"s13",type:"worker",x:680,y:350},
        {id:"s11",type:"queue",x:850,y:240},{id:"s12",type:"worker",x:850,y:350},
        {id:"s15",type:"objstore",x:850,y:130},{id:"s16",type:"dlq",x:330,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"fan-out"},{from:"s4",to:"s6",label:"fan-out"},
        {from:"s4",to:"s7",label:"fan-out"},{from:"s4",to:"s14",label:"fan-out"},
        {from:"s5",to:"s8",label:"consumes"},{from:"s6",to:"s9",label:"consumes"},
        {from:"s7",to:"s10",label:"consumes"},{from:"s14",to:"s13",label:"consumes"},
        {from:"s10",to:"s11",label:"enqueue"},{from:"s11",to:"s12",label:"consumes"},
        {from:"s13",to:"s15",label:"writes"},{from:"s13",to:"s15",label:"reads"},
        {from:"s13",to:"s4",label:"enqueue"},
        {from:"s8",to:"s16",label:"on failure"},{from:"s9",to:"s16",label:"on failure"}]},
    debrief:"The question \"who still reads the old shape\" turned out to be answerable by watching a queue rather than by asking five teams. The archive is what makes turning the translator off a reversible decision, and a reversible decision is one somebody will actually make."
  }],
  hints:[
  ["A queue gives each message to one reader. Five teams on one queue is five fifths.",
   "The publisher should not have to know who is listening."],
  ["Two publishers is two things to keep in step. One translator is one thing to delete.",
   "The teams who can move should not wait for the teams who cannot."],
  ["Four days of retention is four days of forgiveness.",
   "You can find out who still reads the old shape by watching, rather than by asking."]
],
  prep:{
  mins:17,
  need:[
    "The difference between a queue, where each message goes to one consumer, and a topic or exchange that copies it to several.",
    "That a published event is a public interface, with the same compatibility rules as an endpoint.",
    "Backward and forward compatible changes: adding a field versus removing or redefining one.",
    "Replay: keeping the stream somewhere it can be sent again after the queues have forgotten it."
  ],
  read:[
    {t:"Publisher-Subscriber",src:"Microsoft",href:MS+"publisher-subscriber",
     why:"Why the publisher should not know the consumers, and what the exchange is doing in stage one."},
    {t:"Schema evolution and compatibility",src:"Confluent",href:EVO,
     why:"Which changes are safe in which direction. The vocabulary for the argument in stage two."},
    {t:"What do you mean by event-driven?",src:"Martin Fowler",href:FOWLER,
     why:"Four different things people mean by events, and why the differences decide this exercise."},
    {t:"Competing Consumers",src:"Microsoft",href:MS+"competing-consumers",
     why:"The pattern the five teams accidentally built, described as the thing it is actually for."}
  ]
},
};
