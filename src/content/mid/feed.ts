import type {Challenge} from "../../model/types.ts";
import {MS} from "../links.ts";

const DDIA = "https://dataintensive.net/";
const ZSET = "https://redis.io/docs/latest/develop/data-types/sorted-sets/";

/* ---------------------------------------------------------------- MID */
export const feed: Challenge = {
  id:"feed",level:"mid",title:"The feed",tags:["fan-out","materialised view","hot keys"],
  blurb:"Nine hundred people follow an average account and two million follow one of them. Only one of those is a fan-out problem.",
  system:"Follower timeline",
  premise:"Four thousand users, each following about forty others. A timeline is one query and it comes back in eleven milliseconds.",
  concepts:[
    {name:"Fan-out on read",text:"Build the timeline when somebody opens the app: find who they follow, find those posts, sort. One query, always current, and it gets slower as the people you follow get busier.",
     link:{label:"Azure patterns: Materialised view",href:MS+"materialized-view"}},
    {name:"Fan-out on write",text:"Build it when somebody posts: push the post into a list for each follower. Reading becomes one lookup of a list that is already sorted. Posting becomes as much work as you have followers.",
     link:{label:"Redis sorted sets",href:ZSET}},
    {name:"The account that breaks it",text:"Fan-out on write is a fine trade until one account has two million followers and one post is two million writes. The usual answer is not to pick one strategy: it is to run both and merge.",
     link:{label:"Designing Data-Intensive Applications",href:DDIA}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:40,y:190}],edges:[]},
  stages:[
  {
    name:"Build it when it is asked for",xp:45,judgeWeight:0.45,
    ask:"Show each person the posts of the people they follow, newest first.",
    scenario:"Four thousand users, each following about forty others. A timeline is one query: the posts by the people you follow, newest first, limit fifty. It comes back in eleven milliseconds.",
    numbers:[["Users","4,000"],["Follows each","~40"],["Posts","2,000 / day"],["Timeline opens","30,000 / day"],["Timeline query","11 ms"],["Reads to writes","15 to 1"]],
    constraint:"One database. Build the timeline when somebody asks for it.",
    allowed:["client","service","db"],
    checks:[
      {id:"front",w:2,label:"The app talks to a service.",test:function(g){return g.enters("client","service");}},
      {id:"read",w:2,label:"The service builds the timeline by querying.",test:function(g){return g.edge("service","db","reads");}},
      {id:"write",w:2,label:"Posting writes to the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"answer",w:1,label:"The timeline comes back.",test:function(g){return g.edge("service","client");}}
    ],
    review:[
      {q:"Why is building the timeline on every open the right answer at this size?",options:[
        {t:"Eleven milliseconds, and the timeline is never stale or wrong because it does not exist until somebody asks.",ok:true,
         why:"A built timeline is a copy, and a copy is something to fill, invalidate and repair. Nothing here is paying for that."},
        {t:"Fifteen reads per write means reads are rare enough to do the work in.",
         why:"Fifteen to one is read-heavy, which is the argument for precomputing. The reason this works is that the query is cheap."},
        {t:"Four thousand users is too few for a cache to hit often.",
         why:"It would hit constantly. A high hit ratio on a query nobody is waiting for still buys nothing."}]},
      {q:"Somebody wants to add “who liked this” to each post. Does that change the design?",options:[
        {t:"Not yet. It is another cheap query against the same database, and the limit of fifty bounds it.",ok:true,
         why:"The question to ask of any addition is whether it is bounded. Fifty posts means fifty lookups, and that is still milliseconds."},
        {t:"Yes. It turns one query into fifty-one.",
         why:"It does if written badly, and the fix is one query over fifty post ids, not a different architecture."},
        {t:"Yes. Likes change far more often than posts, so they need their own store.",
         why:"True later, at a volume nobody here has."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"service",x:260,y:190},
        {id:"s3",type:"db",x:500,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"}]},
    debrief:"Three blocks, and the timeline is a query. Everything after this is about the day that query stops being eleven milliseconds, and what you are prepared to precompute to get it back."
  },
  {
    name:"Build it when it is posted",xp:95,
    ask:"Make opening a timeline cheap again, at eighty opens for every post written.",
    scenario:"Nine hundred thousand users, following nine hundred accounts each. The timeline query now joins the follow table against forty thousand posts a minute and takes 2.2 seconds at the ninety-fifth percentile. Eighty timeline opens happen for every post.",
    numbers:[["Users","900,000"],["Follows each","~900"],["Posts","40,000 / min"],["Timeline opens","3.2M / min"],["Timeline query now","2,200 ms"],["Reads to writes","80 to 1"],["Staleness allowed","10 seconds"]],
    constraint:"A timeline read is one lookup of something already built. Posting is what builds it.",
    allowed:["client","service","db","cache","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"front",w:2,label:"The app still talks to the service.",test:function(g){return g.enters("client","service");}},
      {id:"write",w:2,label:"A post is still written to the database first.",
        why:"The database is what a post is. The timelines are copies, and a copy you can rebuild is worth much less than the thing it was copied from.",
        link:{label:"Designing Data-Intensive Applications",href:DDIA},
        test:function(g){return g.edge("service","db","writes");}},
      {id:"fan",w:2,label:"Posting hands the fan-out to a queue.",
        why:"Nine hundred list writes inside the request that posted is a slow post and a failed one if any of them fails.",
        link:{label:"Materialised view",href:MS+"materialized-view"},
        test:function(g){return g.edge("service","queue","enqueue");},
        near:function(g){return g.has("queue")?"The queue is drawn and nothing is put on it.":"";}},
      {id:"work",w:2,label:"A worker does the fan-out.",test:function(g){return g.link("queue","worker");}},
      {id:"who",w:1,label:"The worker reads who follows the poster.",test:function(g){return g.edge("worker","db","reads");}},
      {id:"build",w:2,label:"The worker writes each follower's timeline.",
        test:function(g){return g.edge("worker","cache","writes");},
        near:function(g){return g.has("cache")?"Nothing fills the timelines. Who writes them?":"";}},
      {id:"serve",w:2,label:"A timeline read is one lookup of the built list.",
        test:function(g){return g.edge("service","cache","reads");}},
      {id:"answer",w:1,label:"The timeline still comes back.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"cachewrite",label:"The timelines are not written from the request that posted.",
        test:function(g){return !g.edge("service","cache","writes");},
        detail:function(){return "That arrow puts nine hundred list writes back inside the post. The queue is there to take them out of it.";}}
    ],
    review:[
      {q:"Eighty reads per write is what justifies this. Why?",options:[
        {t:"You are paying nine hundred writes once to save a 2.2 second query eighty times. The ratio is the whole argument.",ok:true,
         why:"Precomputing is only ever worth it when the thing is read more than it is built. Turn the ratio round and this design is strictly worse."},
        {t:"Because writes are cheaper than reads in a cache.",
         why:"They are about the same. What differs is how many of each there are."},
        {t:"Because the 2.2 seconds is mostly the join, which precomputing removes.",
         why:"It does remove the join, and that is what, not why. Doing it once for eighty reads is why."}]},
      {q:"What breaks if the fan-out worker falls behind by five minutes?",options:[
        {t:"People see an old timeline, and nothing is lost, because the posts themselves are in the database.",ok:true,
         why:"This is why the post is written first. The timelines are a view you can fall behind on and rebuild; the post is not."},
        {t:"Posts made during the backlog never reach anybody's timeline.",
         why:"They reach it late. The queue still holds the work."},
        {t:"The cache serves partial timelines, which look like deleted posts.",
         why:"A timeline missing the last five minutes looks like a quiet five minutes, which is the staleness you budgeted for."}]},
      {q:"Somebody follows a new account. What has to happen to their timeline?",options:[
        {t:"Something has to decide: backfill the new account's recent posts into their list, or accept that the follow only affects posts from now on.",ok:true,
         why:"A built timeline has this question and a query has not. Most products pick “from now on”, and it is a decision rather than an accident."},
        {t:"Nothing. The next read rebuilds it from the follow table.",
         why:"The read is one lookup of a list. Nothing rebuilds it unless you write that."},
        {t:"The whole timeline is recomputed by the worker on the next post.",
         why:"The worker fans one post out to followers. It does not rebuild a follower's history."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:60},{id:"s2",type:"service",x:200,y:60},
        {id:"s3",type:"db",x:430,y:60},{id:"s4",type:"queue",x:200,y:230},
        {id:"s5",type:"worker",x:400,y:230},{id:"s6",type:"cache",x:600,y:230}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"enqueue"},
        {from:"s4",to:"s5",label:"consumes"},{from:"s5",to:"s3",label:"reads"},
        {from:"s5",to:"s6",label:"writes"},{from:"s2",to:"s6",label:"reads"}]},
    debrief:"The work moved from three million reads a minute to forty thousand posts a minute, which is the trade this design is. It holds for every account in the product except about three hundred of them."
  },
  {
    name:"The one with two million followers",xp:140,
    ask:"Stop one account with two million followers holding up everybody else's posts.",
    scenario:"Three hundred accounts have more than half a million followers. The biggest has 2.1 million, and one of their posts takes nine minutes to reach everybody. While it does, every ordinary post is queued behind it, so the whole product is nine minutes stale because one person posted.",
    numbers:[["Accounts over 500k followers","300"],["Largest account","2.1M followers"],["Fan-out for one of their posts","9 minutes"],["Ordinary posts queued behind it","360,000"],["Posts by the big 300","0.4% of all posts"],["Staleness allowed","10 seconds"]],
    constraint:"Posts by the big accounts do not queue with everybody else's. A timeline read merges what was pushed with what has to be fetched.",
    allowed:["client","service","db","cache","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"front",w:2,label:"The app still talks to the service.",test:function(g){return g.enters("client","service");}},
      {id:"write",w:2,label:"A post is still written to the database first.",test:function(g){return g.edge("service","db","writes");}},
      {id:"split",w:2,label:"Big fan-outs go on a queue of their own.",
        why:"Nine minutes of work ahead of a 10 second budget is the problem, and it is a queueing problem rather than a throughput one. Two queues means the 99.6% do not wait on the 0.4%.",
        link:{label:"Queue-based load levelling",href:MS+"queue-based-load-leveling"},
        test:function(g){return g.count("queue")>=2&&g.edgeCount("service","queue")>=2;},
        near:function(g){return g.count("queue")===1?"One queue still puts every post in the same line.":"";}},
      {id:"many",w:2,label:"More than one worker consumes them.",
        test:function(g){return g.count("worker")>=2;},
        near:function(g){return g.count("worker")===1?"One worker, 2.1 million writes. Draw the others.":"";}},
      {id:"build",w:2,label:"Workers still write the timelines.",test:function(g){return g.edge("worker","cache","writes");}},
      {id:"merge",w:2,label:"A timeline read takes the built list and fetches the big accounts' posts.",
        why:"The big accounts are not fanned out at all. Their posts are a second, small query at read time, merged with the list that was pushed.",
        link:{label:"Designing Data-Intensive Applications",href:DDIA},
        test:function(g){return g.edge("service","cache","reads")&&g.edge("service","db","reads");},
        near:function(g){return g.edge("service","cache","reads")?"The built list is read. Nothing fetches the posts that were never pushed.":"";}},
      {id:"who",w:1,label:"Workers still read who follows the poster.",test:function(g){return g.edge("worker","db","reads");}},
      {id:"dead",w:1,label:"A fan-out that keeps failing leaves the queue.",
        test:function(g){return g.link("queue","dlq")||g.link("worker","dlq");}},
      {id:"answer",w:1,label:"The timeline still comes back.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"cachewrite",label:"The timelines are still not written from the request that posted.",
        test:function(g){return !g.edge("service","cache","writes");}}
    ],
    review:[
      {q:"Why not simply add thirty more fan-out workers?",options:[
        {t:"It makes the nine minutes shorter and leaves every ordinary post behind the same 2.1 million writes. The queue is the problem, not the rate.",ok:true,
         why:"Head-of-line blocking. More consumers on one queue helps throughput and does nothing about what is at the front of it."},
        {t:"Thirty workers would overwhelm the cache.",
         why:"Two million small writes is well inside what one is built for."},
        {t:"The database could not serve thirty workers reading follower lists.",
         why:"It is one indexed query per post, not per follower."}]},
      {q:"The big accounts are not fanned out at all now. What does that cost on every timeline read?",options:[
        {t:"A second query, for the recent posts of the big accounts this person follows. Small, bounded, and paid three million times a minute.",ok:true,
         why:"The merge is the price of not fanning out, and it is worth naming: you moved work from 0.4% of posts onto 100% of reads."},
        {t:"Nothing measurable, since the big accounts post rarely.",
         why:"The query runs whether or not they posted, and most people follow at least one of them."},
        {t:"The timeline can show posts out of order, because two sources are merged.",
         why:"Both carry timestamps, so the merge sorts. Ordering is not what this costs."}]},
      {q:"Where is the line between a big account and an ordinary one?",options:[
        {t:"Wherever the fan-out cost beats the merge cost, measured, and it has to be able to move without a deploy.",ok:true,
         why:"It is a number, not a design, and accounts cross it. Hard-coding it is how you end up with a 400,000-follower account melting the queue."},
        {t:"At half a million followers, which is where the nine minutes starts.",
         why:"That is today's number on today's hardware. Fine as a starting value, bad as a constant."},
        {t:"At whatever threshold puts about one percent of accounts on the pull path.",
         why:"A reasonable heuristic for picking the first value, and still a number you have to be able to change."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"service",x:190,y:40},
        {id:"s3",type:"db",x:420,y:40},{id:"s4",type:"queue",x:190,y:180},
        {id:"s5",type:"queue",x:190,y:320},{id:"s6",type:"worker",x:390,y:180},
        {id:"s7",type:"worker",x:390,y:320},{id:"s8",type:"cache",x:600,y:180},
        {id:"s9",type:"dlq",x:600,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s3",label:"reads"},
        {from:"s2",to:"s4",label:"enqueue"},{from:"s2",to:"s5",label:"enqueue"},
        {from:"s4",to:"s6",label:"consumes"},{from:"s5",to:"s7",label:"consumes"},
        {from:"s6",to:"s3",label:"reads"},{from:"s7",to:"s3",label:"reads"},
        {from:"s6",to:"s8",label:"writes"},{from:"s7",to:"s8",label:"writes"},
        {from:"s6",to:"s9",label:"on failure"},{from:"s2",to:"s8",label:"reads"}]},
    debrief:"Two queues, two workers and one extra query on the read path. The design is now two designs at once, which is the honest answer to a population where one account is five hundred times the size of the next: push for the many, pull for the few, merge at the point somebody is looking."
  }],
  hints:[
  ["Three blocks. The timeline is a query.",
   "Fifteen reads a write and eleven milliseconds. Nothing here is asking to be precomputed."],
  ["The post goes in the database first. The timelines are copies.",
   "Nine hundred list writes do not belong inside the request that posted."],
  ["One queue means every post waits behind the biggest one.",
   "The biggest accounts are not pushed anywhere. Something has to fetch their posts when somebody looks."]
],
  prep:{
  mins:14,
  need:[
    "Fan-out on read: assemble the timeline from the posts table when somebody opens the app. Always current, and it gets slower as follows grow.",
    "Fan-out on write: push each post into a per-follower list when it is made. One lookup to read, and as much work to write as the poster has followers.",
    "Which one wins is decided by the ratio of timeline opens to posts, not by how big the product is.",
    "Head-of-line blocking: one enormous job at the front of a queue delays everything behind it, however many consumers you add."
  ],
  read:[
    {t:"Designing Data-Intensive Applications",src:"Kleppmann",href:DDIA,
     why:"Chapter 1 works this exact example through, numbers and all. The shortest good version of it."},
    {t:"Materialised view",src:"Microsoft",href:MS+"materialized-view",
     why:"The pattern name for a built timeline, and what you take on by keeping one."},
    {t:"CQRS",src:"Microsoft",href:MS+"cqrs",
     why:"The general shape: a write model and a separate read model, kept in step by something asynchronous."},
    {t:"Sorted sets",src:"Redis",href:ZSET,
     why:"What a per-follower timeline is usually stored in, and why trimming it to a few hundred entries matters."}
  ]
},
};
