import type {Challenge} from "../../model/types.ts";
const MT = "https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/";
const AWSISO = "https://docs.aws.amazon.com/wellarchitected/latest/saas-lens/tenant-isolation.html";
const BOLA = "https://owasp.org/API-Security/editions/2023/en/0x11-t10/";

/* ---------------------------------------------------------------- MID */
export const tenants: Challenge = {
  id:"tenants",level:"mid",title:"Four hundred customers in one table",
  tags:["multi-tenancy","isolation","blast radius"],
  blurb:"Every table has a tenant_id and every query is supposed to carry it. Last month one of them did not, and now one of the four hundred is a bank.",
  system:"Salon platform",
  premise:"Four hundred salon chains share one schema. Every table has a tenant_id and every query is supposed to carry it.",
  concepts:[
    {name:"One WHERE clause from a breach",text:"A shared schema is cheap to run and the cheapest thing to get wrong. Every query is correct until the one that forgets, and a forgotten filter does not throw: it returns somebody else's rows.",
     link:{label:"OWASP: broken object level authorisation",href:BOLA}},
    {name:"Scope it in one place",text:"If four hundred queries each have to remember the tenant, you have four hundred chances to forget. The filter belongs in the one component that reads the rows, applied where nobody writing a query can leave it out.",
     link:{label:"AWS: tenant isolation",href:AWSISO}},
    {name:"Separating one tenant",text:"Sometimes the answer is not a better filter: it is that this customer's rows must not sit next to anyone else's. Moving one of four hundred is a routing problem, not a migration of the whole product.",
     link:{label:"Azure: tenancy models",href:MT+"considerations/tenancy-models"}}
  ],
  /* The broken diagram: two things reach the rows without going through the
   * code that knows about tenants. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:170},{id:"b2",type:"service",x:230,y:170},
      {id:"b3",type:"db",x:470,y:170},{id:"b4",type:"worker",x:230,y:330},
      {id:"b5",type:"external",x:16,y:330}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:"reads"},
      {from:"b2",to:"b3",label:"writes"},{from:"b4",to:"b3",label:"reads"},
      {from:"b5",to:"b3",label:"reads"}]},
  stages:[
  {
    name:"One way to the rows",xp:45,judgeWeight:0.45,
    ask:"Last month a report went out with another chain's invoices in it. Make everything that reads customer rows go through the code that knows about tenants.",
    scenario:"Four hundred salon chains share one schema. The product's own queries carry the tenant. A nightly reporting job and a business-intelligence vendor both query the tables directly, and one of them produced a report last month with another chain's invoices in it.",
    numbers:[["Tenants","400"],["Rows in invoices","31 million"],["Query paths to the tables","3"],["Paths that scope by tenant","1"],["Wrong-tenant incidents","1 (that you know of)"],["Tables with a tenant_id","28"]],
    constraint:"One component reads customer rows. Everything else asks it.",
    allowed:["client","service","db","worker","external"],
    tolerated:["standby","lb"],
    checks:[
      {id:"front",w:2,label:"Customers reach the product through the service.",test:function(g){return g.enters("client","service");}},
      {id:"read",w:2,label:"The service reads the rows.",test:function(g){return g.edge("service","db","reads");}},
      {id:"write",w:2,label:"The service writes the rows.",test:function(g){return g.edge("service","db","writes");}},
      {id:"viajob",w:2,label:"The reporting job asks the service instead of the tables.",
        why:"A job with its own SQL is a second place the tenant filter has to be remembered, written by somebody who was thinking about reports.",
        link:{label:"Tenant isolation",href:AWSISO},
        test:function(g){return g.edge("worker","service");},
        near:function(g){return g.has("worker")?"The job is on the canvas. Say who it gets its data from.":"";}},
      {id:"viavendor",w:2,label:"The vendor asks the service too.",
        why:"Then what they may see is a decision in your code, which you can change, log and switch off.",
        link:{label:"Tenant isolation",href:AWSISO},
        test:function(g){return g.edge("external","service");}},
      {id:"answer",w:1,label:"The service answers.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"jobdb",hard:true,label:"Nothing but the service queries the tables.",
        test:function(g){return !g.edge("worker","db")&&!g.edge("external","db");},
        detail:function(g){
          const who=g.edge("worker","db")?(g.edge("external","db")?"The job and the vendor both query":"The job queries"):"The vendor queries";
          return who+" the tables directly. That is where the wrong tenant came from.";}}
    ],
    review:[
      {q:"Somebody proposes enforcing the filter in the database with row-level security instead. Is that better?",options:[
        {t:"Often yes, and only if every caller connects as somebody the database can identify. Here the job and the vendor share a login, so it would enforce nothing.",ok:true,
         why:"Row-level security is a real answer with a precondition. Meeting the precondition is the same work as routing everything through one service."},
        {t:"No. Application code is the only place that knows which tenant a request is for.",
         why:"The database can know, if you set it per connection or per transaction. Plenty of products do exactly this."},
        {t:"Yes, and it removes the need for the service to filter at all.",
         why:"Two layers is the normal answer. Taking the application filter out the day you add the database one is a lot of faith in one setting."}]},
      {q:"The vendor says calling your API is slower than reading the tables, and it is. What do you tell them?",options:[
        {t:"That the slower path is the one you can bound, and offer them a bulk endpoint or a scheduled export rather than a login.",ok:true,
         why:"Take the complaint seriously and answer it with shape, not with access. The export is coming later in this exercise anyway."},
        {t:"That their access is a security risk and the latency is not your problem.",
         why:"True and useless. They will ask the account manager and get the login back."},
        {t:"That they should cache the results on their side.",
         why:"Reasonable advice, and it does not help the overnight pull of 31 million rows that is their actual job."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"service",x:230,y:170},
        {id:"s3",type:"db",x:470,y:170},{id:"s4",type:"worker",x:230,y:330},
        {id:"s5",type:"external",x:16,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s4",to:"s2",label:""},{from:"s5",to:"s2",label:""}]},
    debrief:"Nothing moved and two arrows turned around. There is now one piece of code between four hundred customers and each other, which is not safety by itself: it is the one place where safety can be written once."
  },
  {
    name:"The one that cannot share",xp:95,
    ask:"Give the bank a database of its own without buying four hundred of them.",
    scenario:"One of the four hundred is a bank. Their regulator will not accept a shared schema, whatever your filter does. Giving all four hundred a database each costs forty times what you spend now and nobody is asking for it.",
    numbers:[["Tenants","400"],["Tenants needing separation","1"],["Shared database cost","£900 / month"],["A database each","£36,000 / month"],["One extra database","£400 / month"],["Code paths that change","1"]],
    constraint:"One tenant moves. The other 399 stay where they are, and nothing above the service knows which is which.",
    allowed:["client","service","db","worker","external"],
    tolerated:["standby","lb"],
    checks:[
      {id:"front",w:2,label:"Customers still reach the product through the service.",test:function(g){return g.enters("client","service");}},
      {id:"two",w:2,label:"There are two databases: the shared one and the separated one.",
        why:"Separation is a different machine, not a different schema on the same one. The regulator's question is about the disk.",
        link:{label:"Tenancy models",href:MT+"considerations/tenancy-models"},
        test:function(g){return g.count("db")>=2;},
        near:function(g){return g.count("db")===1?"One database still holds all four hundred.":"";}},
      {id:"both",w:2,label:"The same service reaches both of them.",
        why:"The routing is the design. One service that picks the connection by tenant is why nothing above it has to know.",
        link:{label:"Tenancy models",href:MT+"considerations/tenancy-models"},
        test:function(g){return g.everyOf("db",function(id){return g.anyLink(id,"service");});},
        near:function(g){return g.count("db")>=2?"One of the two databases is not connected to anything.":"";}},
      {id:"read",w:2,label:"The service reads.",test:function(g){return g.edge("service","db","reads");}},
      {id:"write",w:2,label:"The service writes.",test:function(g){return g.edge("service","db","writes");}},
      {id:"viajob",w:2,label:"The reporting job still asks the service.",test:function(g){return g.edge("worker","service");}},
      {id:"viavendor",w:1,label:"The vendor still asks the service.",test:function(g){return g.edge("external","service");}},
      {id:"answer",w:1,label:"The service still answers.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"jobdb",hard:true,label:"Still nothing but the service queries the tables.",
        test:function(g){return !g.edge("worker","db")&&!g.edge("external","db");}}
    ],
    review:[
      {q:"Why move one tenant rather than give every tenant their own database?",options:[
        {t:"One customer is asking and the other 399 are paying. Forty times the bill for a requirement one of them has is a bad trade you can make later.",ok:true,
         why:"A database per tenant is a real model with real benefits. It is not the answer to one regulator's letter."},
        {t:"Four hundred databases cannot be migrated or backed up reliably.",
         why:"They can, and people run far more than four hundred. The cost is operational and real, not impossible."},
        {t:"The shared schema is faster, so splitting it would slow the product down.",
         why:"Per query it is usually the other way: a smaller table is faster. Cost and operations are what decide this."}]},
      {q:"Which part of this is most likely to break six months from now?",options:[
        {t:"A query written against the shared connection by somebody who did not know a second one exists.",ok:true,
         why:"The routing works until a new code path picks the default. This is why the connection is chosen in one place, and why it should be awkward to get at directly."},
        {t:"The two databases drifting apart in schema.",
         why:"A real cost of this design, and one a migration tool run against both will catch loudly."},
        {t:"The separated tenant outgrowing its own database.",
         why:"One tenant out of four hundred, on hardware sized for all of them. Unlikely to be the first thing."}]},
      {q:"The bank asks what stops your engineers reading their data. What is the honest answer?",options:[
        {t:"Not the separation. That is a different control: who may connect, from where, and what gets recorded when they do.",ok:true,
         why:"Separation bounds what a bug in the product reaches. It says nothing about the people with the credentials."},
        {t:"The separate database, since only their own service connection has the password.",
         why:"Their service connection, and whoever can read the deploy configuration or open a console."},
        {t:"Encryption at rest on the separated database.",
         why:"That protects a stolen disk. An engineer with the connection reads plaintext."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"service",x:230,y:170},
        {id:"s3",type:"db",x:470,y:50},{id:"s4",type:"db",x:470,y:280},
        {id:"s5",type:"worker",x:230,y:330},{id:"s6",type:"external",x:16,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"reads"},{from:"s2",to:"s4",label:"writes"},
        {from:"s5",to:"s2",label:""},{from:"s6",to:"s2",label:""}]},
    debrief:"Six blocks, and the only thing that knows there are two databases is the one component that was already the only thing allowed to read them. That is what the first stage bought: a place to put this."
  },
  {
    name:"Search leaked it too",xp:140,
    ask:"Fix the same leak in the copies: the invoice search and the nightly export.",
    scenario:"Invoice search runs on one shared index, and the tenant filter is part of the query, which is the mistake you just removed one layer down. The nightly export drops every chain's CSV into one bucket, and the link in the email does not expire.",
    numbers:[["Documents in the index","31 million"],["Indexes","1"],["Export files per night","400"],["Buckets","1"],["Link expiry","none"],["Staleness allowed","2 minutes"]],
    constraint:"The separated tenant shares no copy of the data either. An export is fetched with a link that is scoped and expires.",
    allowed:["client","service","db","worker","queue","index","objstore","external","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"front",w:2,label:"Customers still reach the product through the service.",test:function(g){return g.enters("client","service");}},
      {id:"two",w:2,label:"The two databases are still there.",test:function(g){return g.count("db")>=2&&g.edge("service","db","writes");}},
      {id:"idx",w:2,label:"The separated tenant has an index of its own.",
        why:"A shared index is a shared copy. Everything the schema had to answer for, the index has to answer for as well.",
        link:{label:"Tenant isolation",href:AWSISO},
        test:function(g){return g.count("index")>=2;},
        near:function(g){return g.count("index")===1?"One index still holds all four hundred.":"";}},
      {id:"search",w:2,label:"The service searches the indexes.",test:function(g){return g.edge("service","index","reads");}},
      {id:"feed",w:2,label:"Index updates leave the request on a queue.",
        why:"Two stores cannot commit together. The queue is what turns a failed index write into a late one, inside the two minutes you are allowed.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker");}},
      {id:"apply",w:2,label:"A worker writes the indexes.",test:function(g){return g.edge("worker","index","writes");}},
      {id:"export",w:2,label:"Exports are written to object storage.",test:function(g){return g.edge("worker","objstore","writes");}},
      {id:"signed",w:2,label:"The service hands back a link that is scoped and expires.",
        why:"The file is one tenant's whole invoice history. A link that does not expire is a copy of it that outlives the employee who was sent it.",
        link:{label:"API Security Top 10",href:BOLA},
        test:function(g){return g.edge("service","client","presigned URL");},
        near:function(g){return g.edge("service","client")?"Something comes back from the service. Say what kind of link it is.":"";}},
      {id:"fetch",w:1,label:"The file is fetched from storage.",test:function(g){return g.edge("objstore","client");}},
      {id:"viavendor",w:1,label:"The vendor still asks the service.",test:function(g){return g.edge("external","service");}}
    ],
    traps:[
      {id:"jobdb",hard:true,label:"Still nothing but the service queries the tables.",
        test:function(g){return !g.edge("worker","db")&&!g.edge("external","db");}},
      {id:"idxdirect",label:"Nothing outside your code searches the index.",
        test:function(g){return !g.edge("client","index")&&!g.edge("external","index");}}
    ],
    review:[
      {q:"Why does the separated tenant need its own index, when the filter in the service is now correct?",options:[
        {t:"Because the promise was that their data does not sit next to anyone else's, and an index is a copy of the data.",ok:true,
         why:"The regulator's question was about where the bytes are. A correct filter over a shared copy is the arrangement they refused."},
        {t:"Because search filters are easier to get wrong than SQL ones.",
         why:"Arguably true, and the reason here is the promise, not the difficulty."},
        {t:"Because one index of 31 million documents is too large to search quickly.",
         why:"That is a small index. Performance is not what is deciding this."}]},
      {q:"The export link now expires in fifteen minutes. A manager forwards it to a colleague who opens it an hour later. What have you learned?",options:[
        {t:"That expiry bounds the window and nothing more. The control you still want is who the link was issued to, recorded.",ok:true,
         why:"Short links reduce how long a leak lasts. Attribution is what tells you whose leak it was, and the two are different jobs."},
        {t:"That fifteen minutes is too short and should be a day.",
         why:"Then the leaked link works for a day. Make it re-issuable instead of long-lived."},
        {t:"That the export should be emailed as an attachment instead.",
         why:"Now a tenant's whole invoice history is in two mailboxes and a mail server, forever."}]},
      {q:"Everything is scoped and separated. What is still a single point of failure for all four hundred?",options:[
        {t:"The service. It holds the credentials to every store and decides, every time, which tenant is asking.",ok:true,
         why:"Concentrating the decision is what made it reviewable. It also means one bug in it is a bug for all of them, which is the trade you accepted in stage one."},
        {t:"The queue, because index updates for every tenant pass through it.",
         why:"A backlog there costs you freshness for everyone. It does not show one tenant another's data."},
        {t:"The shared database, which still holds 399 of them.",
         why:"It does, and that was true before and is what the separation was for."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:30},{id:"s2",type:"service",x:200,y:110},
        {id:"s3",type:"db",x:400,y:30},{id:"s4",type:"db",x:400,y:170},
        {id:"s5",type:"index",x:600,y:30},{id:"s6",type:"index",x:600,y:170},
        {id:"s7",type:"queue",x:200,y:250},{id:"s8",type:"worker",x:400,y:310},
        {id:"s9",type:"objstore",x:600,y:310},{id:"s10",type:"external",x:16,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s1",label:"presigned URL"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"reads"},{from:"s2",to:"s4",label:"writes"},
        {from:"s2",to:"s5",label:"reads"},{from:"s2",to:"s6",label:"reads"},
        {from:"s2",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s5",label:"writes"},{from:"s8",to:"s6",label:"writes"},
        {from:"s8",to:"s9",label:"writes"},{from:"s9",to:"s1",label:"serves"},
        {from:"s10",to:"s2",label:""}]},
    debrief:"The rule turned out to be about copies, not about tables. The index is a copy, the export is a copy, and each one needed the same answer the database got two stages ago. The service is still the only thing that decides who is asking, which is the single bug worth reviewing hardest."
  }],
  hints:[
  ["Two arrows point at the database that should point at the service.",
   "The vendor needs an answer, not a login."],
  ["Separation means a second database, not a second schema.",
   "Only one component should know there are two."],
  ["An index is a copy of the data, so it gets the same rule the data got.",
   "The export link is a copy of a tenant's history. Scope it and expire it."]
],
  prep:{
  mins:15,
  need:[
    "Shared-schema multi-tenancy: one set of tables with a tenant_id column, filtered on every query.",
    "The filter has to live where it cannot be forgotten, which means one component reads the rows and everything else asks it.",
    "Separating one tenant means a database of its own, with the routing decided in that same one place.",
    "Every copy of the data - an index, an export, a cache - inherits whatever rule the data had."
  ],
  read:[
    {t:"Multitenant architecture",src:"Microsoft",href:MT+"overview",
     why:"The models, from one database for everybody to one each, with the cost of each."},
    {t:"Tenancy models",src:"Microsoft",href:MT+"considerations/tenancy-models",
     why:"The page to read before arguing about shared schema. Includes the mixed model this exercise ends on."},
    {t:"Tenant isolation",src:"AWS",href:AWSISO,
     why:"Where the enforcement goes, and why hoping every query is right is not a model."},
    {t:"OWASP API Security Top 10",src:"OWASP",href:BOLA,
     why:"Broken object level authorisation is first on the list. This exercise is that, one table at a time."}
  ]
},
};
