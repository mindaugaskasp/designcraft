import type {Challenge} from "../../model/types.ts";
import {MDN, MS, MSB} from "../links.ts";

export const photoStorage: Challenge = {
  id:"photo-storage",title:"Photo storage",tags:["object storage","CDN","upload path"],
  blurb:"400 members and a bucket. Then 120,000 members and 2 million photo reads a day.",
  system:"Member photos",
  premise:"A community site wanted profile photos. Four hundred members, twenty uploads a day.",
  concepts:[
    {name:"Valet key",text:"The service hands out a short-lived credential and the client talks to storage directly. Your servers never touch the payload.",link:{label:"Azure patterns: Valet Key",href:MS+"valet-key"}},
    {name:"Static content hosting",text:"Files that never change belong in object storage behind a CDN, not in a database row.",link:{label:"Azure patterns: Static Content Hosting",href:MS+"static-content-hosting"}},
    {name:"Edge caching",text:"A CDN keeps a copy of a file in cities near your readers and answers from there. The second person to ask never reaches your storage at all. You tell it how long to keep a copy; a file that never changes is the easy case, because the answer is a year.",link:{label:"Azure: CDN best practices",href:MSB+"cdn"}},
    {name:"Metadata separation",text:"The database keeps a key, a size and a content type. That is a small row, not eight megabytes.",link:{label:"AWS S3: Object metadata",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingMetadata.html"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Let a member upload a photo, and show it on their profile.",
    scenario:"Four hundred members, twenty uploads a day. You need somewhere to put the file and a way to find it again.",
    numbers:[["Members","400"],["Uploads","20 / day"],["Photo reads","3,000 / day"],["Max file size","8 MB"]],
    constraint:"Decide where the file itself is kept. That is expensive to change later.",
    allowed:["client","service","db","objstore"],
    checks:[
      {id:"obj",w:2,label:"Object storage holds the bytes.",why:"Even at twenty a day. Bytes in a database row is the one choice that is painful to reverse.",link:{label:"Static Content Hosting",href:MS+"static-content-hosting"},
        test:function(g){return g.has("objstore");}},
      {id:"put",w:2,label:"Something writes the file there.",test:function(g){return g.edge("service","objstore")||g.edge("client","objstore");}},
      {id:"meta",w:2,label:"The database keeps the metadata.",test:function(g){return g.edge("service","db");}},
      {id:"in",w:1,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}}
    ],
    review:[{q:"Why object storage at twenty uploads a day?",options:[
      {t:"Because a bytea column works fine and is simpler.",why:"It works until the database is 90 GB and backups take four hours. That is the next stage."},
      {t:"The choice of where bytes live is the hardest one to change later, so make it right while the data is small.",ok:true,why:"Migrating 400 photos is an afternoon. Migrating 120,000 is a project."},
      {t:"Object storage is far cheaper per gigabyte than database storage.",why:"True, and irrelevant for 400 photos. The reason is that this is the choice you cannot undo cheaply."}
    ]},
    {q:"Where do the filename, size and uploader go?",options:[
      {t:"In the database, next to a pointer to the object.",ok:true,why:"You will want to list a member's photos by date. That is a query, and queries need a database."},
      {t:"In the object storage metadata, so everything about a photo lives in one place.",why:"Object stores do carry metadata, and you cannot query it. Finding one member's photos becomes a full bucket listing."},
      {t:"Encoded in the filename.",why:"People really do this. Then renaming means rewriting the object, and you still cannot query it."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:260,y:190},
        {id:"s3",type:"objstore",x:490,y:70},{id:"s4",type:"db",x:490,y:300}],
      edges:[{from:"s1",to:"s2",label:"uploads"},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s4",label:"writes"}]},
    debrief:"The file went to storage and the database row stayed small. The upload still passes through your service. That is fine at 8 MB a day and will not be fine later."
  },
  {
    name:"Make it scale",xp:70,
    ask:"Get the photo bytes off the application. Two million reads a day go through it.",
    scenario:"Every page view loads an avatar, and every upload still routes 8 MB through your application. Application memory and bandwidth are now the bottleneck on both paths.",
    numbers:[["Members","120,000"],["Uploads","~400 / day"],["Photo reads","2.1M / day"],["Max file size","8 MB"],["Egress today","all through the app"]],
    constraint:"The service stays in the loop for authorisation. It should not carry the bytes.",
    allowed:["client", "service", "objstore", "db", "cdn"],
    tolerated:["standby","lb"],
    checks:[
      {id:"obj",w:1,label:"Object storage still holds the bytes.",test:function(g){return g.has("objstore");}},
      {id:"direct",w:2,label:"The client uploads straight to object storage.",why:"8 MB bodies never enter your application memory or bandwidth.",link:{label:"Valet Key",href:MS+"valet-key"},
        test:function(g){return g.edge("client","objstore");},
        near:function(g){return g.has("objstore")?"The bytes still route through your service.":"";}},
      {id:"presign",w:1,label:"The service issues the upload credential.",
        test:function(g){return g.edge("service","client","presigned URL")||g.edge("client","service","presigned URL");}},
      {id:"auth",w:1,label:"The client still talks to the service first.",test:function(g){return g.enters("client","service");}},
      {id:"meta",w:2,label:"The database keeps metadata only.",test:function(g){return g.edge("service","db");}},
      {id:"cdn",w:2,label:"A CDN fronts the reads.",
        why:"A copy near the reader, answered without touching your storage or your servers.",
        link:{label:"Azure: CDN best practices",href:MSB+"cdn"},
        test:function(g){return g.has("cdn");}},
      {id:"cdnread",w:2,label:"Pages load the photo from the CDN.",why:"2.1M daily reads of immutable files is what an edge cache is for.",link:{label:"Static Content Hosting",href:MS+"static-content-hosting"},
        test:function(g){return g.edge("cdn","client")||g.edge("client","cdn");}}
    ],
    traps:[
      {id:"noproxy",label:"The bytes go straight to storage, not through your service.",
        test:function(g){return !g.edge("client","service","uploads");},
        detail:function(g){return g.edge("client","service","uploads")?"The upload arrow points at your service, so your servers carry every byte again.":"";}}
    ],
    review:[
      {q:"Why does the client PUT straight to object storage?",options:[
        {t:"It removes a hop between the phone and the bytes.",why:"It does, and that is a small part of it. The win is that your servers stop handling 8 MB bodies at all."},
        {t:"It keeps 8 MB request bodies, and the memory and bandwidth to hold them, off your application servers.",ok:true,why:"What matters is the work your servers stop doing."},
        {t:"It lets a failed upload resume without involving your service.",why:"A genuine benefit of some clients. Not the reason to change the design."}
      ]},
      {q:"A member uploads a new photo and sees the old one for an hour. Why?",options:[
        {t:"The CDN is still serving a cached copy under the same URL.",ok:true,why:"Put a content hash in the key so a new photo is a new URL."},
        {t:"Replication lag on the database.",why:"The metadata row is tiny and already correct. The stale copy is at the edge."},
        {t:"Object storage is eventually consistent for new objects.",why:"S3 has been strongly consistent for new objects since 2020."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:40,y:190},{id:"s2",type:"service",x:250,y:60},
        {id:"s3",type:"objstore",x:250,y:320},{id:"s4",type:"db",x:470,y:60},{id:"s5",type:"cdn",x:470,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s1",to:"s3",label:"uploads"},{from:"s2",to:"s4",label:"writes"},
        {from:"s3",to:"s5",label:""},{from:"s5",to:"s1",label:"serves"}]},
    debrief:"The client uploads straight to storage and the CDN serves the reads. Your servers carry no photo bytes at all. They only decide who is allowed."
  },
  {
    name:"Keep it running",xp:95,
    ask:"Bring the CDN bill back down. Every thumbnail we serve is a full 8 MB original.",
    scenario:"Your CDN moved to per-gigabyte egress billing and the bill went up fourfold. The gallery shows 60 thumbnails a page, each one shrunk to 320 px by the browser after the full original has crossed the wire. Nobody noticed while egress was flat-rate.",
    numbers:[["Originals","8 MB average"],["Thumbnail shown at","320 px"],["Gallery views","410,000 / day"],["Egress now","41 TB / month"],["Egress if resized","1.2 TB / month"],["New rate","per GB"]],
    constraint:"Keep direct uploads and keep the CDN. Whatever else you store, the original must still be there.",
    allowed:["client","service","objstore","db","cdn","queue","worker","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"keep",w:2,label:"Clients still upload straight to object storage.",
        why:"You took the 8 MB bodies off your servers last stage. Resizing is not a reason to put them back.",
        link:{label:"Valet Key",href:MS+"valet-key"},
        test:function(g){return g.edge("client","objstore");},
        near:function(g){return g.edge("client","service","uploads")?
          "The upload points at a service again, so that service carries every byte. Storage is where the photo should land.":"";}},
      {id:"worker",w:2,label:"Something resizes the image after it lands.",
        why:"Resizing is slow and bursty. It does not belong in the upload request, and the upload no longer goes through you anyway.",
        link:{label:"Queue-Based Load Leveling",href:MS+"queue-based-load-leveling"},
        test:function(g){return g.has("worker");}},
      {id:"trigger",w:2,label:"The upload itself starts that work.",
        why:"The client may close the tab the moment the PUT finishes. Something on your side has to notice the object arrived.",
        link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("objstore","queue")||g.edge("objstore","worker")||g.edge("objstore","service");},
        near:function(g){
          if(g.edge("service","queue")||g.edge("service","worker")){
            return "A service starts the resize, so it only runs for uploads that pass through that service. A photo the client writes to storage starts nothing.";
          }
          return g.has("worker")?"The worker is drawn, and nothing tells it a new photo exists.":"";}},
      {id:"consume",w:2,label:"The worker picks the job up.",test:function(g){return g.link("queue","worker")||g.edge("objstore","worker");}},
      {id:"write",w:2,label:"The resized version is written back to storage.",
        test:function(g){return g.edge("worker","objstore");}},
      {id:"cdn",w:2,label:"The CDN still serves the gallery.",
        why:"Resizing cuts the bytes. The edge cache is what stops them leaving twice.",
        link:{label:"Azure: CDN best practices",href:MSB+"cdn"},
        test:function(g){return g.has("cdn")&&g.edge("cdn","client");}},
      {id:"meta",w:1,label:"The database still holds the metadata.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noproxy",label:"The bytes still go straight to storage, not through your service.",
        test:function(g){return !g.edge("client","service","uploads");},
        detail:function(g){return g.edge("client","service","uploads")?"The upload arrow points at a service, which puts every byte back on your servers.":"";}},
      {id:"nodb",label:"No image bytes in the database. That has not changed.",
        test:function(g){return !g.edge("worker","db")||g.has("objstore");}}
    ],
    review:[
      {q:"Why can the resize not happen while the upload is in flight?",options:[
        {t:"The client uploads straight to storage, so there is no request of yours to do it in.",ok:true,
         why:"The design you chose last stage decided this one for you. That is normal. Earlier choices narrow later ones."},
        {t:"Because resizing is CPU-heavy.",
         why:"It is, and that would be an argument for a worker even if you did control the request. It is not the binding reason here."},
        {t:"Because the original must be kept.",
         why:"True, and you can keep both either way. Not the reason."}
      ]},
      {q:"Resizing on the fly at the CDN edge is also an option. What does it cost?",options:[
        {t:"You pay per transformation and you are deeper into one vendor's product.",ok:true,
         why:"A real and often correct answer. The trade is operational simplicity now against a bill and a dependency that is hard to leave."},
        {t:"You cannot add a new size later without re-uploading the originals.",
         why:"The opposite. A new size is a new URL and nothing to regenerate. That flexibility is what the per-transformation bill is for."},
        {t:"Nothing extra. The CDN resizes on the first request and caches the result.",
         why:"That is how it works, and it is not free: you are billed per transformation, and leaving that vendor later is a project."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"service",x:200,y:40},
        {id:"s3",type:"objstore",x:200,y:320},{id:"s4",type:"db",x:400,y:40},
        {id:"s5",type:"cdn",x:620,y:190},{id:"s6",type:"queue",x:400,y:320},
        {id:"s7",type:"worker",x:600,y:320}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s1",to:"s3",label:"uploads"},{from:"s2",to:"s4",label:"writes"},
        {from:"s3",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s3",label:"writes"},{from:"s3",to:"s5",label:""},
        {from:"s5",to:"s1",label:"serves"}]},
    debrief:"A price change from a supplier is a design change. Nothing was wrong on Monday. The rate moved, and the same diagram became the expensive one. The arrows cannot show the order, so here it is: the client asks your service to upload, the service checks who they are, writes the row, and signs a URL that is good for one key, one PUT and a few minutes; the client sends the bytes to storage with that signature standing in for your permission, which is why storage accepts a write from somebody it has never heard of; storage then announces the new object, and that is what starts the resize. Your servers decide who may write and never carry a photo."
  }],
  hints:[
    ["The bytes go to object storage, the row goes to the database.","Keep it to four blocks."],
    ["Let the service hand back an upload URL and have the client PUT the file itself.","2.1M daily reads of immutable files is a CDN's job."],
    ["Nobody should be waiting while an 8 MB photo is resized.",
                 "The client may close the tab the moment the upload finishes. Something has to notice the object arrived."]
  ],
  prep:{
  mins:12,
  need:[
    "Why the bytes of a file do not belong in a database row.",
    "A presigned upload link: short-lived permission for the client to write one file to storage.",
    "What a CDN caches, and why a file that never changes is the easy case.",
    "How a CDN sits in front of storage: the browser asks the CDN, and the CDN fetches the file once."
  ],
  read:[
    {t:"Valet Key",src:"Microsoft",href:MS+"valet-key",
     why:"The pattern name for letting the client upload directly, with a limited credential."},
    {t:"Presigned URLs",src:"AWS",href:"https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html",
     why:"The concrete version of the same idea."},
    {t:"Static Content Hosting",src:"Microsoft",href:MS+"static-content-hosting",
     why:"Serving files from storage and an edge cache instead of from your app."},
    {t:"Content delivery networks",src:"Microsoft",href:MSB+"cdn",
     why:"What an edge cache does for you, what it costs, and when it is the wrong tool."},
    {t:"HTTP caching",src:"MDN",href:MDN+"HTTP/Guides/Caching",
     why:"The headers that decide how long a CDN keeps your file, and how you change one early."}
  ]
},
};
