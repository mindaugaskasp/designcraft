import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

export const search: Challenge = {
  id:"search",level:"mid",title:"Catalogue search",tags:["search","two stores","staleness"],
  blurb:"LIKE '%chair%' over two million rows takes nine seconds. Replace it, and keep the replacement in step.",
  system:"Catalogue search",
  premise:"The catalogue team wanted a search box over eight thousand products. Forty staff, and Postgres full text answers in twenty-five milliseconds.",
  concepts:[
    {name:"Why LIKE stops working",text:"A leading wildcard cannot use an ordinary index, so the database reads every row. That is fine over eight thousand rows and hopeless over two million.",
     link:{label:"PostgreSQL: Full text search",href:"https://www.postgresql.org/docs/current/textsearch-intro.html"}},
    {name:"A second copy of the data",text:"A search index is a copy shaped for searching. The moment you have two copies you have a new question: how does the second one find out that the first one changed?",
     link:{label:"Azure patterns: Materialized View",href:MS+"materialized-view"}},
    {name:"Staleness is a number",text:"Search results may be a minute old. Say the number out loud and the design gets much easier, because you no longer need the two stores to agree instantly.",
     link:{label:"Transactional outbox",href:"https://microservices.io/patterns/data/transactional-outbox.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Search eight thousand rows",xp:45,judgeWeight:0.45,
    ask:"Let staff find a product by name or description.",
    scenario:"An internal tool for the people who manage the catalogue. Eight thousand products, forty staff, and a search box that matches on name and description. Postgres full text over this table answers in twenty-five milliseconds.",
    numbers:[["Products","8,000"],["Searches","1.5 / s"],["Query time","25 ms"],["Staff","40"],["Product edits","60 / day"],["Acceptable staleness","none"]],
    constraint:"One database. Nothing may be stale, because staff edit a product and search for it straight away.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service handles the search.",test:function(g){return g.has("service");}},
      {id:"ask",w:2,label:"The client asks the service.",test:function(g){return g.enters("client","service");}},
      {id:"read",w:2,label:"The service queries the database.",test:function(g){return g.edge("service","db","reads");},
        near:function(g){return g.edge("service","db")?"Label that link reads.":"";}},
      {id:"back",w:1,label:"Results come back to the client.",test:function(g){return g.edge("service","client");}}
    ],
    review:[
      {q:"Why query the database directly instead of running a search engine?",options:[
        {t:"The query is already fast enough, and one store means an edit is searchable the moment it is saved.",ok:true,
         why:"A second store would be a second thing to run, to size, and to keep in step, in exchange for twenty-five milliseconds you already have."},
        {t:"Search engines need far more data than this to work well.",
         why:"They work fine on small sets. The reason to skip one here is that you would gain nothing and owe a copy."},
        {t:"Postgres full text search is as good as a dedicated engine.",
         why:"On ranking, synonyms and typo tolerance it is not. It is good enough for forty staff and eight thousand rows."}
      ]},
      {q:"Staff edit a product and search for it one second later. What does that requirement rule out?",options:[
        {t:"Any copy of the data that is updated after the fact, because for a moment it would disagree with what they just saved.",ok:true,
         why:"Freshness is the requirement that decides this stage. Once you can tolerate a minute, a copy becomes an option."},
        {t:"Matching on part of a word, since that needs an index built ahead of time.",
         why:"An index in the same database is written by the same save. It is ready the moment the edit commits."},
        {t:"Nothing. One second is long enough to update a search index.",
         why:"Sometimes, and not when the queue behind it is busy. Designing for a lucky case is how you get support tickets."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:180},{id:"s2",type:"service",x:260,y:180},
        {id:"s3",type:"db",x:500,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"The cheapest search is the one in the database you already run. It stopped being the right answer at a particular row count, and the next stage is what that looks like."
  },
  {
    name:"Two million rows",xp:95,
    ask:"The catalogue is public now: two million products, and the same query takes nine seconds. Two hundred milliseconds, closest matches first.",
    scenario:"The catalogue is on the public site. Two million products, ninety searches a second at peak, and the same query now takes nine seconds because a leading wildcard reads every row. Shoppers expect results in a fifth of a second, with the closest matches first.",
    numbers:[["Products","2.1M"],["Searches","90 / s at peak"],["Current query","9 s"],["Target","200 ms"],["Product edits","4,000 / day"],["Acceptable staleness","60 s"]],
    constraint:"The database stays the record of what a product is. Search results may be up to a minute old.",
    allowed:["client","service","db","index","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"svc",w:2,label:"A service handles the search.",test:function(g){return g.has("service");}},
      {id:"ask",w:2,label:"The client asks the service.",test:function(g){return g.enters("client","service");}},
      {id:"idx",w:2,label:"A search index answers the search.",
        why:"An inverted index answers “which products mention chair” without reading two million rows.",
        link:{label:"Full text search",href:"https://www.postgresql.org/docs/current/textsearch-intro.html"},
        test:function(g){return g.has("index")&&g.edge("service","index","reads");},
        near:function(g){return g.has("index")?"The index is drawn and nothing searches it.":"";}},
      {id:"truth",w:2,label:"Products are still written to the database.",
        why:"The index is a copy you can rebuild. The database is the thing you cannot.",
        link:{label:"Materialized View",href:MS+"materialized-view"},
        test:function(g){return g.edge("service","db","writes");}},
      {id:"read",w:1,label:"The product page still reads the database.",test:function(g){return g.edge("service","db","reads");}},
      {id:"feed",w:2,label:"Index updates leave the request.",
        why:"Writing to two stores inside one request means one of them can fail and you have no idea which.",
        link:{label:"Transactional outbox",href:"https://microservices.io/patterns/data/transactional-outbox.html"},
        test:function(g){return g.edge("service","queue","enqueue");}},
      {id:"work",w:2,label:"A worker applies the updates to the index.",
        test:function(g){return g.link("queue","worker")&&g.edge("worker","index","writes");},
        near:function(g){return g.link("queue","worker")?"The worker consumes the queue and never touches the index.":"";}}
    ],
    traps:[
      {id:"noclientidx",label:"The client does not query the index itself.",
        test:function(g){return !g.edge("client","index");}},
      {id:"nodualwrite",label:"The request does not write to the index directly.",
        test:function(g){return !g.edge("service","index","writes");},
        detail:function(){return "That is a write to two stores in one request. When the second one fails, the catalogue and the search results disagree and nothing tells you.";}}
    ],
    review:[
      {q:"Why send index updates through a queue instead of writing the index in the same request?",options:[
        {t:"The two writes cannot succeed or fail together, so the queue gives the second one retries instead of a silent gap.",ok:true,
         why:"Two stores, two failures. A queue turns “the index write failed” into “the index write is late”, which your staleness budget already allows."},
        {t:"Writing to a search index is too slow to do in a request.",
         why:"It is often only a few milliseconds. Slowness is not the problem. Partial failure is."},
        {t:"The queue keeps the updates in order, so the index cannot go backwards.",
         why:"Only some queues promise order, and a product edited twice in a second can still land out of order. Plan for the version, not the order."}
      ]},
      {q:"A product is renamed and the index is forty seconds behind. What does a shopper see?",options:[
        {t:"The old name in the search results and the new one on the product page, for up to a minute.",ok:true,
         why:"That is the staleness budget being spent, and it is why the number is written down in the brief and not discovered in production."},
        {t:"Nothing. The search index returns ids and the names come from the database.",
         why:"A reasonable design, and it narrows the window rather than closing it: a renamed product can still match the old word."},
        {t:"An error, because the index points at a product that no longer matches.",
         why:"It still matches an old copy of the row. Stale is not the same as broken."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:170,y:180},
        {id:"s3",type:"db",x:340,y:40},{id:"s4",type:"queue",x:340,y:330},
        {id:"s5",type:"worker",x:520,y:330},{id:"s6",type:"index",x:520,y:120}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s6",label:"reads"},{from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"consumes"},{from:"s5",to:"s6",label:"writes"}]},
    debrief:"Two stores, one of them disposable. The database says what a product is, the index says which products match, and a minute of staleness is what pays for the second copy being easy to keep in step."
  },
  {
    name:"Keep it running",xp:140,
    ask:"Add a field to the index and rank by availability, with the search box up the whole time.",
    scenario:"Forty million products now, and the search team needs a new field in the index so they can rank by availability. Adding it means reindexing everything, which runs at 3,000 documents a second, so just under four hours. Shoppers are searching the whole time and the primary database is already at seventy percent CPU at peak.",
    numbers:[["Products","40M"],["Searches","1,200 / s"],["Reindex rate","3,000 docs/s"],["Rebuild takes","3 h 42 m"],["Primary CPU at peak","70%"],["Search downtime allowed","none"]],
    constraint:"The live index keeps answering during the rebuild. The rebuild does not read the primary.",
    allowed:["client","service","db","replica","index","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"svc",w:2,label:"The service and the live index still answer searches.",
        test:function(g){return g.has("service")&&g.has("index")&&g.edge("service","index","reads");}},
      {id:"truth",w:2,label:"Products are still written to the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"feed",w:2,label:"Edits still reach the index through the queue.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker");}},
      {id:"two",w:2,label:"You build into a second index while the first keeps answering.",
        why:"Rebuilding in place means four hours of half an index. Build beside it and switch when it is complete.",
        link:{label:"Index Table",href:MS+"index-table"},
        test:function(g){return g.count("index")>=2;},
        near:function(g){return g.count("index")===1?"One index, and four hours of rebuilding it. Where do the searches go meanwhile?":"";}},
      {id:"both",w:2,label:"Edits made during the rebuild reach both indexes.",
        why:"Four hours of edits that only went to the old one make the new one wrong the moment you switch to it.",
        link:{label:"Transactional outbox",href:"https://microservices.io/patterns/data/transactional-outbox.html"},
        test:function(g){return g.edgeCount("worker","index")>=2;}},
      {id:"repl",w:2,label:"The rebuild reads a follower, not the primary.",
        why:"Forty million rows at three thousand a second is four hours of scanning. The primary is serving shoppers.",
        test:function(g){return g.has("replica")&&g.edge("db","replica","replicates")&&g.edge("worker","replica","reads");},
        near:function(g){return g.has("replica")?"The follower is drawn. Nothing reads it, and nothing replicates into it.":"";}}
    ],
    traps:[
      {id:"noprimaryscan",label:"The rebuild does not scan the primary.",
        test:function(g){return !g.edge("worker","db","reads");},
        detail:function(){return "Four hours of full-table reads against a primary at seventy percent is how checkout gets slow.";}},
      {id:"noclientidx",label:"The client still does not query an index itself.",
        test:function(g){return !g.edge("client","index");}}
    ],
    review:[
      {q:"Why build a second index instead of adding the field to the one you have?",options:[
        {t:"A rebuild in place leaves the index half-populated for hours, and every search during that time gets part of the catalogue.",ok:true,
         why:"Two indexes and a switch cost you disk. Rebuilding in place costs you four hours of wrong results."},
        {t:"A search index cannot have a field added to it.",
         why:"Many can, and the new field is empty until each document is rewritten. The rewrite is the four hours."},
        {t:"The second index can be built faster because nothing is searching it.",
         why:"A real effect, and small. The reason is that the live one keeps being correct."}
      ]},
      {q:"The rebuild reads the follower, which is twelve seconds behind. Does that matter?",options:[
        {t:"No, because edits during the rebuild are also going to the new index through the queue, so anything missed is applied again.",ok:true,
         why:"Two paths cover each other: a bulk scan that is slightly behind, and a stream of edits that keeps arriving. Applying an edit twice leaves the same document."},
        {t:"Yes. Products edited during those twelve seconds are lost from the new index.",
         why:"They would be, if the bulk scan were the only path. The queue is the second one."},
        {t:"Yes, so the rebuild should pause writes for its duration.",
         why:"Four hours of no edits to the catalogue is a bigger outage than the one you are avoiding."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:190},{id:"s2",type:"service",x:150,y:190},
        {id:"s3",type:"db",x:320,y:30},{id:"s4",type:"replica",x:320,y:150},
        {id:"s5",type:"queue",x:300,y:330},{id:"s6",type:"worker",x:480,y:330},
        {id:"s7",type:"index",x:640,y:220},{id:"s8",type:"index",x:640,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s3",to:"s4",label:"replicates"},
        {from:"s2",to:"s7",label:"reads"},{from:"s2",to:"s5",label:"enqueue"},
        {from:"s5",to:"s6",label:"consumes"},{from:"s6",to:"s7",label:"writes"},
        {from:"s6",to:"s8",label:"writes"},{from:"s6",to:"s4",label:"reads"}]},
    debrief:"Nothing about search changed. What changed is that a copy of forty million rows takes four hours to make, so the rebuild had to happen beside the live index, be fed by the same queue, and read from a follower nobody is waiting on."
  }],
  hints:[
  ["Twenty-five milliseconds. There is nothing to fix yet.",
   "Staff search for what they just saved. That rules out a copy."],
  ["The database still says what a product is. Something else says which products match.",
   "Two writes in one request can half-fail. Give the second one retries."],
  ["Four hours of rebuilding, and no downtime allowed. Build it next to the one that works.",
   "Forty million rows scanned off a primary at seventy percent. There is a copy for that."]
],
  prep:{
  mins:14,
  need:[
    "Why LIKE '%word%' cannot use a normal index, and what an inverted index does instead.",
    "Source of truth: the one store you would rebuild the others from.",
    "Staleness budget: how old an answer is allowed to be, written down as a number.",
    "Dual write: updating two stores in one request, and why the second failure is the one that hurts."
  ],
  read:[
    {t:"Full text search",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/textsearch-intro.html",
     why:"The search you already own, and where it stops being enough."},
    {t:"Transactional outbox",src:"microservices.io",href:"https://microservices.io/patterns/data/transactional-outbox.html",
     why:"How a second store finds out about a change without a dual write."},
    {t:"Materialized View",src:"Microsoft",href:MS+"materialized-view",
     why:"The general idea: a copy shaped for how it is read, rebuilt from the source."},
    {t:"Index Table",src:"Microsoft",href:MS+"index-table",
     why:"Short, and makes the cost of a second copy explicit."}
  ]
},
};
