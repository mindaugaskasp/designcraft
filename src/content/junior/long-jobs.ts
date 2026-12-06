import type {Challenge} from "../../model/types.ts";
import {MDN, MS, PG} from "../links.ts";

export const longJobs: Challenge = {
  id:"long-jobs",title:"The export that times out",tags:["async request-reply","long jobs","downloads"],
  blurb:"5,000 rows in two seconds is fine. 200,000 rows in four minutes is not.",
  system:"Order export",
  premise:"Finance wanted a CSV of the month's orders. About five thousand rows, two seconds to build.",
  concepts:[
    {name:"Asynchronous request-reply",text:"A long job returns a job id straight away. The client polls a status endpoint until the result is ready.",link:{label:"Azure patterns: Async Request-Reply",href:MS+"async-request-reply"}},
    {name:"Results go to storage",text:"The worker writes the finished file to object storage. The user downloads it from there, not through your application.",link:{label:"AWS S3: Presigned URLs",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html"}},
    {name:"Heavy reads off a follower",text:"A four-minute scan belongs on a replica, not on the box taking writes.",link:{label:"PostgreSQL: High availability and replication",href:PG+"high-availability.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Let finance download this month's orders.",
    scenario:"Finance wants a CSV of the month's orders. That is about 5,000 rows and the query takes two seconds. The user clicks Export and waits.",
    numbers:[["Rows per export","~5,000"],["Build time","~2 s"],["Proxy timeout","30 s"],["Exports","~40 / day"]],
    constraint:"Two seconds is inside the timeout and the user is still looking at the screen.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service builds the file.",test:function(g){return g.has("service");}},
      {id:"read",w:2,label:"It reads the orders.",test:function(g){return g.edge("service","db");}},
      {id:"in",w:2,label:"The request comes from the client.",test:function(g){return g.edge("client","service");}},
      {id:"back",w:2,label:"The file goes back in the response.",test:function(g){return g.edge("service","client");}}
    ],
    review:[{q:"Why build it inline?",options:[
      {t:"The file is small enough to hold in memory.",why:"True at 5,000 rows. That is a reason this works, not a reason to choose it."},
      {t:"Two seconds is well inside the timeout, the user is waiting anyway, and there is no job to track.",ok:true,why:"Going async costs you somewhere to keep job status, a status endpoint, and a client that polls."},
      {t:"Finance only runs it a few times a week.",why:"Low volume means the inline build costs you little. It is not why two seconds is acceptable."}
    ]},
    {q:"Finance asks for XLSX instead of CSV. What changes?",options:[
      {t:"The format. The shape of this design does not depend on it.",ok:true,why:"Telling apart the requirements that change the design from the ones that do not is most of the job."},
      {t:"You need a worker, because XLSX is slower to build.",why:"It is slower. Two seconds becoming four is still well inside the budget."},
      {t:"You need object storage, because XLSX files are bigger.",why:"Only once the file outlives the request. At 5,000 rows it does not."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"The work happens inside the request. You are relying on it finishing before the proxy gives up."
  },
  {
    name:"Make it scale",xp:70,
    ask:"Let finance export the full history without the request dying at thirty seconds.",
    scenario:"Finance now exports the full order history. The request builds the file in memory and streams it back, the proxy kills it at 30 seconds, and the web worker holding it is pinned the whole time.",
    numbers:[["Rows per export","up to 200,000"],["Build time","~4 minutes"],["Proxy timeout","30 s"],["File size","40-90 MB"],["Acceptable wait","minutes, if told"]],
    constraint:"The request that starts an export must return in under a second.",
    allowed:["client", "service", "queue", "worker", "db", "replica", "objstore", "cache", "dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"queue",w:2,label:"A queue holds the pending export.",test:function(g){return g.has("queue");}},
      {id:"enq",w:2,label:"The service enqueues the job.",test:function(g){return g.edge("service","queue");}},
      {id:"worker",w:2,label:"A worker builds the file.",test:function(g){return g.link("queue","worker");}},
      {id:"fast",w:2,label:"The request returns immediately with a job id.",why:"Accepting the work and doing the work are two different jobs.",link:{label:"Async Request-Reply",href:MS+"async-request-reply"},
        test:function(g){return g.edgeIn("service","client",["returns","job status"]);},
        near:function(g){return g.edge("service","client")?"The reply link is there but unlabelled. Label it so it is clear what comes back.":"";}},
      {id:"ask",w:2,label:"The client can ask whether the job is done.",
        why:"You handed back an id. Something has to answer questions about it, or the id is useless.",
        link:{label:"303 See Other",href:MDN+"HTTP/Reference/Status/303"},
        test:function(g){return g.enters("client","service",["polls","job status"]);},
        near:function(g){return g.enters("client","service")?"":
          "Nothing in this drawing lets the client find out the export finished.";}},
      {id:"jobstore",w:2,label:"Job status is written where the service can read it.",
        why:"The worker knows the job finished. The service answers the poll. They need somewhere in common.",
        link:{label:"Async Request-Reply",href:MS+"async-request-reply"},
        test:function(g){
          const w=g.edge("worker","cache")||g.edge("worker","db");
          const r=g.edge("service","cache")||g.edge("service","db");
          return w&&r;},
        near:function(g){
          if(g.edge("worker","cache")||g.edge("worker","db"))return "The worker records status, but the service never reads it.";
          return "Nothing records that the job finished.";}},
      {id:"store",w:2,label:"The worker writes the file to object storage.",why:"Ninety megabytes does not belong in a response body or a database row.",link:{label:"Static Content Hosting",href:MS+"static-content-hosting"},
        test:function(g){return g.edge("worker","objstore");}},
      {id:"dl",w:2,label:"The user downloads from storage.",test:function(g){return g.edge("objstore","client");}},
      {id:"order",w:1,label:"Nothing builds the file inside the request.",why:"If the service can reach the file without the queue, you still have a four-minute request.",link:{label:"Queue-Based Load Leveling",href:MS+"queue-based-load-leveling"},
        test:function(g){return g.onlyVia("service","objstore","queue");}},
      {id:"replica",w:2,label:"The four-minute scan does not run on the write primary.",
        why:"A four-minute scan on the primary slows down every customer write while it runs.",
        link:{label:"High availability",href:PG+"high-availability.html"},
        test:function(g){return g.edge("worker","replica");}}
    ],
    traps:[
      {id:"nocdn",label:"No CDN. Nobody downloads the same export twice.",test:function(g){return !g.has("cdn");}},
      {id:"nodlq",label:"No dead-letter queue. A failed export is retried by a human clicking the button again.",
        test:function(g){return !g.has("dlq");}}
    ],
    review:[
      {q:"Why does the worker write to storage instead of returning the CSV?",options:[
        {t:"A 90 MB response would be a slow download anyway.",why:"It would, and it is the same 90 MB either way. The reason is that there is nobody left to reply to."},
        {t:"The worker has no connection to the user. The request that started the job ended minutes ago.",ok:true,why:"Once you go async there is nobody left to reply to."},
        {t:"Storage lets them fetch the file again if the download drops.",why:"A real benefit. Not the reason the worker cannot simply return it."}
      ]},
      {q:"How does the user learn it is ready, with nothing new to run?",options:[
        {t:"The client polls a status endpoint with the job id until it returns a download link.",ok:true,why:"Polling is the simple answer. A webhook or a push is the same idea with more machinery."},
        {t:"The original request stays open until the file is built.",why:"That is the design being replaced, and the proxy kills it at 30 seconds."},
        {t:"The worker emails them a link when it finishes.",why:"A perfectly good product decision, and it still needs the job status written down somewhere. Polling is the mechanism underneath it."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:170},{id:"s2",type:"service",x:200,y:170},
        {id:"s3",type:"queue",x:380,y:30},{id:"s4",type:"worker",x:600,y:30},
        {id:"s5",type:"replica",x:620,y:170},{id:"s6",type:"objstore",x:380,y:330},
        {id:"s7",type:"cache",x:200,y:330}],
      edges:[{from:"s1",to:"s2",label:"polls"},{from:"s2",to:"s1",label:"job status"},
        {from:"s2",to:"s3",label:"enqueue"},{from:"s3",to:"s4",label:"consumes"},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s4",to:"s7",label:"job status"},{from:"s2",to:"s7",label:"reads"},
        {from:"s6",to:"s1",label:"serves"}]},
    debrief:"Two jobs were mixed together: taking the request, and doing the work. Split apart you get a reply in milliseconds, a job you can retry, and a file the user pulls from storage."
  },
  {
    name:"Keep it running",xp:100,
    ask:"Make every export link expire, and make each download traceable to a person.",
    scenario:"A finance export URL was shared in a public Slack. The link had no expiry and no identity attached, so anyone with it could download the full order history. Security now needs every download to expire and to be traceable to a person.",
    numbers:[["Exports","40 / day"],["File size","40-90 MB"],["Link lifetime today","forever"],["Required lifetime","15 minutes"],["Rows in a full export","200,000"],["Downloads that must pass through your service","none"]],
    constraint:"The file still must not pass through your application servers.",
    allowed:["client","service","queue","worker","db","replica","objstore","cache","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"queue",w:2,label:"The export is still built by a worker off a queue.",
        test:function(g){return g.has("queue")&&g.link("queue","worker");}},
      {id:"store",w:2,label:"The worker still writes the file to object storage.",
        test:function(g){return g.edge("worker","objstore");}},
      {id:"signed",w:2,label:"The service hands back a link that expires.",
        why:"A signed link that expires is the whole mechanism. Storage checks the signature, and your service never sees the file.",
        link:{label:"Presigned URLs",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html"},
        test:function(g){return g.edge("service","client","presigned URL");},
        near:function(g){return g.edge("service","client")?"Something comes back from the service. Say what it is now, because a plain status is what leaked.":"";}},
      {id:"ask",w:2,label:"The client can still ask whether the job is done.",
        test:function(g){return g.enters("client","service",["polls","job status"]);}},
      {id:"download",w:2,label:"The download still comes from storage.",
        test:function(g){return g.edge("objstore","client");}},
      {id:"jobstore",w:1,label:"Job status is still written where the service can read it.",
        test:function(g){
          const w=g.edge("worker","cache")||g.edge("worker","db");
          const r=g.edge("service","cache")||g.edge("service","db");
          return w&&r;}},
      {id:"replica",w:1,label:"The scan still runs off the primary.",test:function(g){return g.edge("worker","replica");}}
    ],
    traps:[
      {id:"noproxy",label:"The file still does not go through your service.",
        test:function(g){return !g.edge("objstore","service");}},
      {id:"nocdn",label:"No CDN. A private file nobody downloads twice does not belong at the edge.",
        test:function(g){return !g.has("cdn");}}
    ],
    review:[
      {q:"The obvious fix is to stream the download through your service so you can check who it is. Why is that the wrong move?",options:[
        {t:"It puts 90 MB per download back through the tier you removed it from, and that was the original bug.",ok:true,
         why:"You would be re-creating the four-minute request you spent stage two deleting. Sign the URL instead."},
        {t:"Your service cannot authenticate the user at that point.",
         why:"It can, easily. The problem is the bytes, not the identity."},
        {t:"You would pay for the same bytes twice, once out of storage and once out of your service.",
         why:"You would, and bandwidth is the cheap half. The expensive half is a 90 MB request back through the tier you just cleared."}
      ]},
      {q:"Fifteen minutes still leaves a window where the link works for anyone who has it. Is that acceptable?",options:[
        {t:"Yes, if the link is single-use or scoped to the person who asked, and you log who it was issued to.",ok:true,
         why:"Expiry shrinks the window. Attribution tells you whose link leaked. You need both, and neither is free."},
        {t:"Yes. Fifteen minutes is too short for a leaked link to reach anyone.",
         why:"A link pasted into a channel is opened in seconds. Short beats forever, and it is still not a guarantee."},
        {t:"No. The download should sit behind a login, whatever that costs.",
         why:"Defensible in a bank. Here it costs you the design you just built, for a risk you can bound more cheaply."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:170},{id:"s2",type:"service",x:200,y:170},
        {id:"s3",type:"queue",x:380,y:30},{id:"s4",type:"worker",x:600,y:30},
        {id:"s5",type:"replica",x:620,y:170},{id:"s6",type:"objstore",x:380,y:330},
        {id:"s7",type:"cache",x:200,y:330}],
      edges:[{from:"s1",to:"s2",label:"polls"},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s2",to:"s3",label:"enqueue"},{from:"s3",to:"s4",label:"consumes"},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s4",to:"s7",label:"job status"},{from:"s2",to:"s7",label:"reads"},
        {from:"s6",to:"s1",label:"serves"}]},
    debrief:"A security rule arrived and the fix was one label on one arrow. Knowing that signed links exist is what stops you rebuilding the slow design to satisfy it."
  }],
  hints:[
    ["Build it in the request and return it. Three blocks.","Draw the response going back."],
    ["Return a job id immediately, then let a worker build the file.","The file goes to storage and the user downloads it from there."],
    ["The download must still come from storage. Change what the service hands back.",
             "A signed URL is a link storage will accept for fifteen minutes and then refuse."]
  ],
  prep:{
  mins:13,
  need:[
    "Why a 90-second request is killed by a proxy before your code finishes.",
    "Async request-reply: take the job, hand back an id, let the client ask later whether it is done.",
    "A finished file should be downloaded from storage, not sent through your app."
  ],
  read:[
    {t:"Asynchronous Request-Reply",src:"Microsoft",href:MS+"async-request-reply",
     why:"The accept, poll, redirect sequence, with the status codes."},
    {t:"303 See Other",src:"MDN",href:MDN+"HTTP/Reference/Status/303",
     why:"How the poll endpoint points at the finished file."},
    {t:"Presigned URLs",src:"AWS",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html",
     why:"A time-limited download link, so the file never passes through your service."}
  ]
},
};
