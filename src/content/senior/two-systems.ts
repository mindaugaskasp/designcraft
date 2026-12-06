import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

const STRANGLER = "https://martinfowler.com/bliki/StranglerFigApplication.html";
const BBA = "https://martinfowler.com/bliki/BranchByAbstraction.html";
const NEWMAN = "https://samnewman.io/books/monolith-to-microservices/";

/* ------------------------------------------------------------- SENIOR */
export const twoSystems: Challenge = {
  id:"two-systems",level:"senior",title:"Two systems, one product",
  tags:["migration","dual running","reversibility"],
  blurb:"Carving one capability out is a project. Living with the monolith and three new services both serving customers for eighteen months is the job.",
  system:"Customer platform",
  premise:"The monolith and the first new service are both serving customers, and both will be for eighteen months.",
  concepts:[
    {name:"The transition is the design",text:"Most writing about migration describes the start and the end. The eighteen months in between is where the product actually lives, and it is a system of its own: two codebases, two databases, one customer who should not be able to tell.",
     link:{label:"Monolith to Microservices",href:NEWMAN}},
    {name:"Nobody asks the other for a session",text:"The first thing both systems need is the same answer to who is calling. Done at the edge, once, it is a header both of them trust. Done by one asking the other, the new service is down whenever the monolith is.",
     link:{label:"Strangler fig",href:STRANGLER}},
    {name:"You have to be able to get back",text:"Moving a route is only reversible if going back does not lose what was written while it was moved. That means both systems hear about every change, not only the one that happens to be serving today.",
     link:{label:"Branch by abstraction",href:BBA}}
  ],
  /* Two front doors, two sessions, and each system reaching into the other. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:170},{id:"b2",type:"service",x:200,y:60},
      {id:"b3",type:"service",x:200,y:290},{id:"b4",type:"db",x:440,y:60},
      {id:"b5",type:"db",x:440,y:290}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b1",to:"b3",label:""},
      {from:"b2",to:"b4",label:"reads"},{from:"b2",to:"b4",label:"writes"},
      {from:"b3",to:"b5",label:"reads"},{from:"b3",to:"b5",label:"writes"},
      {from:"b3",to:"b2",label:""}]},
  stages:[
  {
    name:"One answer to who you are",xp:50,judgeWeight:0.45,
    ask:"Sign a customer in once, wherever they land, and stop the new service asking the monolith about every request.",
    scenario:"The monolith and the first new service are both live. Each has its own address and its own idea of a session, so a customer who moves between them signs in twice, and the new service asks the monolith to validate every request it gets.",
    numbers:[["Systems serving customers","2"],["Addresses on the internet","2"],["Sign-ins per visit","up to 2"],["Session checks into the monolith","4,100 / s"],["New service's uptime","capped by the monolith's"],["Months of this ahead","18"]],
    constraint:"One front door. One place decides who the caller is, and neither system asks the other.",
    allowed:["client","gateway","service","db","cache"],
    tolerated:["standby"],
    checks:[
      {id:"door",w:2,label:"Customers reach both systems through one front door.",
        test:function(g){return g.edge("client","gateway")&&g.count("service")>=2&&g.edgeCount("gateway","service")>=2;},
        near:function(g){return g.has("gateway")?"The door is there and it does not reach both systems.":"";}},
      {id:"sess",w:2,label:"The door checks the session against one shared store.",
        why:"Done here, the answer is a header both systems trust. Done in either system, the other one has to ask it.",
        test:function(g){return g.edge("gateway","cache","reads");},
        near:function(g){return g.link("gateway","cache")?"The door reaches the session store. Say that it reads it.":"";}},
      {id:"own",w:2,label:"Each system keeps its own database.",
        why:"Two services and one schema is the arrangement the migration exists to leave. Sharing it now means never finishing.",
        link:{label:"Monolith to Microservices",href:NEWMAN},
        test:function(g){return g.count("db")>=2&&g.everyOf("db",function(id){return g.anyLink(id,"service");});}},
      {id:"write",w:2,label:"Both systems still read and write their own data.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"answer",w:1,label:"The door answers the customer.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"direct",hard:true,label:"Neither system has an address of its own.",
        test:function(g){return !g.edge("client","service");},
        detail:function(){return "A system a customer can reach without the door is a system with its own session problem again.";}},
      {id:"askother",label:"Neither system asks the other who the caller is.",
        test:function(g){return !g.edge("service","service");},
        detail:function(){return "That arrow is the 4,100 session checks a second, and it is why the new service cannot be up while the monolith is down.";}}
    ],
    review:[
      {q:"Why is the session check at the door rather than in a shared library both systems use?",options:[
        {t:"A library has to be released into both, and the monolith's release cycle is the one you are trying to stop waiting for.",ok:true,
         why:"The whole point of the eighteen months is to decouple the deploys. A shared library quietly recouples them at exactly the layer everything depends on."},
        {t:"A library cannot validate a token without a network call anyway.",
         why:"It often can, with a signed token. The coupling is the objection, not the mechanics."},
        {t:"Two copies of the validation logic would drift apart.",
         why:"One library is one copy. The problem is that changing it means two releases."}]},
      {q:"The new service is faster and more available than the monolith. After this stage, is it?",options:[
        {t:"It can be, which it could not before: nothing in its path depends on the monolith being up.",ok:true,
         why:"Before this, the new service's availability was the product of both. Removing that one arrow is the whole of what this stage bought."},
        {t:"No. The front door is shared, so they still fail together.",
         why:"They share a dependency, and it is a small one you control, not a decade-old application."},
        {t:"Yes, and it also means the monolith can be taken down for maintenance.",
         why:"For routes the monolith does not serve. It is still serving most of them."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"gateway",x:190,y:170},
        {id:"s3",type:"service",x:380,y:40},{id:"s4",type:"service",x:380,y:290},
        {id:"s5",type:"db",x:620,y:40},{id:"s6",type:"db",x:620,y:290},
        {id:"s7",type:"cache",x:190,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s2",to:"s7",label:"reads"},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s4",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"}]},
    debrief:"One arrow removed and one added. The new service's availability is no longer the monolith's availability multiplied by its own, which is the difference between a migration that gets easier and one that gets heavier."
  },
  {
    name:"One page, two systems",xp:110,
    ask:"Fill the account page from both systems without the slow one taking the page down.",
    scenario:"The account page shows invoices, which the monolith owns, and orders, which the new service owns. Today the new service fetches each invoice over HTTP while the customer waits, which is slow, and which fails the whole page whenever the monolith is slow.",
    numbers:[["Account page opens","2,800 / s"],["Invoice calls per open","up to 30"],["Monolith p99","1,400 ms"],["Account page p99","6,200 ms"],["Invoice changes","40 / s"],["Staleness allowed on the page","60 seconds"]],
    constraint:"No synchronous call from one system into the other while a customer is waiting. Whoever needs the other's data keeps a copy and is told when it changes.",
    allowed:["client","gateway","service","db","cache","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"door",w:2,label:"Both systems are still behind the one door.",
        test:function(g){return g.edge("client","gateway")&&g.edgeCount("gateway","service")>=2;}},
      {id:"sess",w:2,label:"The door still checks the session.",test:function(g){return g.edge("gateway","cache","reads");}},
      {id:"publish",w:2,label:"The monolith publishes what changed.",
        why:"It does not have to be rewritten to do this. A row of code after the commit, or a reader of its own change log, is enough to start.",
        link:{label:"Strangler fig application",href:STRANGLER},
        test:function(g){return g.edge("service","queue","enqueue");},
        near:function(g){return g.has("queue")?"The stream is drawn and nothing is published onto it.":"";}},
      {id:"apply",w:2,label:"A worker applies those changes into the other system's database.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","db","writes");}},
      {id:"own",w:2,label:"Each system still has its own database.",
        test:function(g){return g.count("db")>=2&&g.everyOf("db",function(id){return g.anyLink(id,"service");});}},
      {id:"local",w:2,label:"The serving system reads and writes its own store.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"answer",w:1,label:"The door still answers.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"direct",hard:true,label:"Still neither system has an address of its own.",
        test:function(g){return !g.edge("client","service");}},
      {id:"sync",hard:true,label:"Neither system calls the other inside a customer's request.",
        test:function(g){return !g.edge("service","service");},
        detail:function(){return "That arrow is the thirty invoice calls and the 6.2 second page. The copy is what replaces it.";}}
    ],
    review:[
      {q:"The copy can be sixty seconds stale. An invoice is paid and the account page still says unpaid. Who decided that was acceptable?",options:[
        {t:"Whoever wrote the sixty seconds into the brief, and it has to be written down somewhere a product person agreed to.",ok:true,
         why:"Staleness is a product decision wearing an engineering hat. The number belongs in the requirements, not in a worker's retry interval."},
        {t:"Nobody needs to. A minute is inside what anyone would notice.",
         why:"For an invoice somebody just paid, a minute is exactly what they are staring at."},
        {t:"The engineer who chose the queue, since it determines the lag.",
         why:"They determine whether the number is met. They should not be the one choosing it."}]},
      {q:"Why have the new service hold a copy of invoices, rather than the gateway calling both and merging?",options:[
        {t:"Both are real designs. The copy survives the monolith being down; composing at the door does not, and it puts product logic in the front door.",ok:true,
         why:"Composition at the edge is simpler and keeps the coupling. A copy is more machinery and is the one that lets the new system outlive the old one."},
        {t:"Composing at the gateway would be too slow at 2,800 a second.",
         why:"It would be about as fast as the slowest of the two, which is the actual objection: it is as available as the slowest too."},
        {t:"A gateway cannot merge two responses.",
         why:"Plenty do. Whether it should is the question."}]},
      {q:"Eighteen months of the monolith publishing changes. What does that oblige you to keep doing?",options:[
        {t:"Treating the published shape as a contract, including every time somebody changes a column in the monolith.",ok:true,
         why:"The stream is now a public interface of a system nobody thought had one. This is the ongoing tax of the transition, and it is why the shape published should not be the table."},
        {t:"Keeping the worker's throughput ahead of 40 changes a second.",
         why:"Real and easy. Forty a second is nothing."},
        {t:"Replaying the whole stream whenever the copy's schema changes.",
         why:"You will want a replay available, and it is a tool rather than an obligation."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"gateway",x:190,y:170},
        {id:"s3",type:"service",x:380,y:40},{id:"s4",type:"service",x:380,y:290},
        {id:"s5",type:"db",x:620,y:40},{id:"s6",type:"db",x:620,y:290},
        {id:"s7",type:"cache",x:190,y:330},{id:"s8",type:"queue",x:380,y:170},
        {id:"s9",type:"worker",x:16,y:20}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s2",to:"s7",label:"reads"},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s4",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s3",to:"s8",label:"enqueue"},{from:"s8",to:"s9",label:"consumes"},
        {from:"s9",to:"s6",label:"writes"}]},
    debrief:"The account page now reads one database, and the price is a copy that is up to a minute behind and a published shape the monolith's team has to keep. That trade is the transition in miniature: less coupling at runtime, more agreement at design time."
  },
  {
    name:"How you get back",xp:160,
    ask:"Moving a route has to be reversible.",
    scenario:"Checkout moved to the new service on a Thursday and was wrong by Friday lunchtime. Rolling back meant a deploy, and the four hours of orders the new service had written were not in the monolith, so finance spent a week on it. The next route is bigger.",
    numbers:[["Routes still to move","26"],["Time to roll back","one deploy, 40 minutes"],["Orders stranded in the rollback","3,900"],["Days of reconciliation","6"],["Routes moved so far","4"],["Appetite for the next one","low"]],
    constraint:"Which system serves a route is read at request time, not deployed. Both systems hear every change, so going back loses nothing.",
    allowed:["client","gateway","service","db","cache","queue","worker","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"door",w:2,label:"Both systems are still behind the one door.",
        test:function(g){return g.edge("client","gateway")&&g.edgeCount("gateway","service")>=2;}},
      {id:"switch",w:2,label:"The door reads which system serves a route, and can write it.",
        why:"A rollback that takes a deploy takes forty minutes, so nobody tries a route on a Friday. A rollback that is a value in a store takes a second, so people move routes often, which is how twenty-six of them get done.",
        link:{label:"Branch by abstraction",href:BBA},
        test:function(g){return g.edge("gateway","cache","reads")&&g.edge("gateway","cache","writes");},
        near:function(g){return g.edge("gateway","cache","reads")?"The door reads the switch. Something has to be able to change it without a deploy.":"";}},
      {id:"bothpub",w:2,label:"Both systems publish their changes onto the stream.",
        why:"While a route is moved, only one of them is writing. If only one of them ever publishes, going back means the other has a hole exactly the size of the experiment.",
        link:{label:"Branch by abstraction",href:BBA},
        test:function(g){return g.edgeCount("service","queue")>=2;},
        near:function(g){return g.edge("service","queue","enqueue")?"One system publishes. Going back needs the other one to have been listening.":"";}},
      {id:"bothapply",w:2,label:"Each system applies what the other published.",
        test:function(g){return g.count("worker")>=2&&g.edgeCount("worker","db")>=2;},
        near:function(g){return g.count("worker")===1?"One worker fills one copy. The other direction needs its own.":"";}},
      {id:"own",w:2,label:"Each system still has its own database.",
        test:function(g){return g.count("db")>=2&&g.everyOf("db",function(id){return g.anyLink(id,"service");});}},
      {id:"local",w:2,label:"Each still reads and writes its own store.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","db","writes");}},
      {id:"dead",w:1,label:"A change that cannot be applied leaves the stream.",
        why:"A stuck message here stops one system hearing about the other, which is the thing the rollback depends on. It has to be loud.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"answer",w:1,label:"The door still answers.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"direct",hard:true,label:"Still neither system has an address of its own.",
        test:function(g){return !g.edge("client","service");}},
      {id:"sync",hard:true,label:"Still neither system calls the other inside a customer's request.",
        test:function(g){return !g.edge("service","service");}}
    ],
    review:[
      {q:"Both systems now publish and both apply. What have you built, and what is the danger in it?",options:[
        {t:"Two-way replication between two schemas, which can loop and can conflict if both ever write the same thing.",ok:true,
         why:"The switch is what keeps it safe: exactly one side serves a route at a time, so there is one writer. That invariant is now load-bearing, and it is a value in a cache."},
        {t:"A distributed transaction, which will not scale to 26 routes.",
         why:"Nothing here is transactional. Each side applies what it hears, late."},
        {t:"An event-sourced system, so the stream is now the record.",
         why:"The databases are still the record. The stream carries changes between them."}]},
      {q:"What makes a route safe to move on a Tuesday afternoon?",options:[
        {t:"That you have moved one before, gone back, and found nothing missing afterwards. The rehearsal is the control.",ok:true,
         why:"Reversibility you have not exercised is a belief. Move something small, roll it back, reconcile, and only then move checkout."},
        {t:"That the switch can be flipped in a second.",
         why:"Necessary and not sufficient. Flipping back fast still leaves whatever the other side did not hear about."},
        {t:"That both systems pass the same test suite for that route.",
         why:"Good practice, and it says nothing about what happens to the data written in between."}]},
      {q:"Eighteen months in, four routes left, and the business asks to stop here. What is the honest position?",options:[
        {t:"That stopping is a decision to run this machinery forever, and it is sometimes the right one, but it has to be chosen rather than drifted into.",ok:true,
         why:"Half-finished migrations are the normal outcome. The cost is two systems, a stream between them and a switch, kept working by people who were told it was temporary."},
        {t:"That the remaining four are the hardest, so stopping now gets most of the benefit for none of the pain.",
         why:"Often true about the effort and wrong about the benefit: the capability you cannot move is usually the one holding everything else."},
        {t:"That the migration must be finished, because dual running is a liability.",
         why:"It is a liability with a cost you can measure. Measure it and let the business decide."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"gateway",x:190,y:170},
        {id:"s3",type:"service",x:380,y:40},{id:"s4",type:"service",x:380,y:290},
        {id:"s5",type:"db",x:620,y:40},{id:"s6",type:"db",x:620,y:290},
        {id:"s7",type:"cache",x:190,y:330},{id:"s8",type:"queue",x:380,y:170},
        {id:"s9",type:"worker",x:16,y:20},{id:"s10",type:"worker",x:190,y:20},
        {id:"s11",type:"dlq",x:620,y:170}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s2",to:"s7",label:"reads"},{from:"s2",to:"s7",label:"writes"},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s4",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s3",to:"s8",label:"enqueue"},{from:"s4",to:"s8",label:"enqueue"},
        {from:"s8",to:"s9",label:"consumes"},{from:"s8",to:"s10",label:"consumes"},
        {from:"s9",to:"s6",label:"writes"},{from:"s10",to:"s5",label:"writes"},
        {from:"s9",to:"s11",label:"on failure"}]},
    debrief:"The switch is a value and the stream runs both ways, so moving a route is a thing you do on a Tuesday and undo before lunch. Nothing here is elegant: it is two systems, a stream and a flag, kept honest by one rule, that exactly one side serves a route at a time. That rule is what you would write at the top of the runbook."
  }],
  hints:[
  ["Two addresses and two sessions. One of each is the stage.",
   "An arrow from one system to the other is the availability problem."],
  ["Thirty calls into the monolith while somebody waits. The copy replaces them.",
   "Whoever serves the page reads its own database."],
  ["A rollback that needs a deploy is a rollback nobody does on a Friday.",
   "While a route is moved, only one side is writing. The other side still needs to hear about it."]
],
  prep:{
  mins:18,
  need:[
    "Dual running: the old system and the new one both serve customers for a long time, and that period is a design in its own right.",
    "Identity at the edge: one place decides who the caller is, so neither system depends on the other to answer a request.",
    "A system that needs another's data keeps a copy fed by a stream, rather than calling it while a customer waits.",
    "Reversibility means both the routing decision and the data: a switch you can flip, and no writes stranded on the side you left."
  ],
  read:[
    {t:"Strangler fig application",src:"Fowler",href:STRANGLER,
     why:"The name and the shape, including the warning about the part nobody budgets for."},
    {t:"Branch by abstraction",src:"Fowler",href:BBA,
     why:"How to have both implementations live at once and switch between them without a long-lived branch."},
    {t:"Anti-corruption layer",src:"Microsoft",href:MS+"anti-corruption-layer",
     why:"What to put between the new model and the old one's shapes, so the old schema does not leak into the new service."},
    {t:"Monolith to Microservices",src:"Newman",href:NEWMAN,
     why:"The book on this specific eighteen months, including when the answer is not to do it."}
  ]
},
};
