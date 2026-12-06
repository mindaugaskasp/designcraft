import type {Challenge} from "../../model/types.ts";
import {MDN, MSB} from "../links.ts";

const HLS = "https://developer.apple.com/streaming/";
const OC = "https://openconnect.netflix.com/en/";

/* ------------------------------------------------------------- SENIOR */
export const streaming: Challenge = {
  id:"streaming",level:"senior",title:"Streaming to a million screens",
  tags:["CDN","transcoding","write volume"],
  blurb:"Nobody streams video from their own servers. The exercise is working out what you do serve, and what decides which file a phone on a train is sent.",
  system:"Video streaming",
  premise:"Forty thousand people are watching, and your own service streams every file back out of object storage.",
  concepts:[
    {name:"The bytes are not your traffic",text:"A player does not open a stream. It fetches a few seconds of video at a time over ordinary HTTP, from an edge cache, like any other file. Your servers answer the small question of what to fetch and never touch the video.",
     link:{label:"Netflix Open Connect",href:OC}},
    {name:"One title is forty files",text:"A 4K master cannot be sent to a phone on a train, and a phone-sized file looks wrong on a television. Every title is encoded into a ladder of resolutions and bitrates, and a manifest lists them so the player can choose and change its mind mid-episode.",
     link:{label:"HTTP Live Streaming",href:HLS}},
    {name:"Writes you can afford to lose",text:"A million players each reporting where they are every ten seconds is a hundred thousand writes a second of data nobody would miss. Treat it like the view counter it is, not like an order.",
     link:{label:"Streaming on the web",href:MDN+"Media/Guides/Streaming"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:40,y:190},{id:"b2",type:"service",x:260,y:190},
      {id:"b3",type:"objstore",x:500,y:190}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:"reads"},
      {from:"b2",to:"b3",label:"serves"}]},
  stages:[
  {
    name:"Get out of the way of the bytes",xp:50,judgeWeight:0.45,
    ask:"Egress is seventy percent of the bill and your servers spend their lives copying bytes. Get them out of the way.",
    scenario:"The player asks your API to play an episode and your service streams the file back out of object storage. Forty thousand people are watching, your egress bill is most of the infrastructure spend, and the application servers spend their lives copying bytes.",
    numbers:[["Concurrent viewers","40,000"],["Average bitrate","4 Mbps"],["Through your servers","160 Gbps"],["Application work per viewer","almost none"],["Egress share of the bill","71%"],["Entitlement check","4 ms"]],
    constraint:"Your service answers who may watch what. It does not carry a single frame.",
    allowed:["client","service","db","objstore","cdn"],
    tolerated:["standby","lb"],
    checks:[
      {id:"ask",w:2,label:"The player asks your service to play something.",test:function(g){return g.enters("client","service");}},
      {id:"entitled",w:2,label:"The service checks what this account may watch.",
        test:function(g){return g.edge("service","db","reads");}},
      {id:"signed",w:2,label:"It hands back a link that is scoped and expires.",
        why:"The whole catalogue is sitting on a CDN. What stops it being public is that a URL only works for a while, for the person who asked.",
        link:{label:"Content delivery networks",href:MSB+"cdn"},
        test:function(g){return g.edge("service","client","presigned URL");},
        near:function(g){return g.edge("service","client")?"Something comes back from the service. Say what kind of link it is.":"";}},
      {id:"edge",w:2,label:"The player fetches the video from the edge.",test:function(g){return g.link("client","cdn");}},
      {id:"origin",w:2,label:"The edge pulls from object storage on a miss.",
        test:function(g){return g.edge("cdn","objstore","reads");},
        near:function(g){return g.has("cdn")?"The edge has nowhere to get the file the first time somebody asks for it.":"";}}
    ],
    traps:[
      {id:"bytes",hard:true,label:"No video passes through your service.",
        test:function(g){return !g.edge("objstore","service")&&!g.edge("service","objstore");},
        detail:function(){return "That arrow is the 160 gigabits. Your service's job is the four milliseconds, not the file.";}}
    ],
    review:[
      {q:"The whole catalogue is now on a CDN. What stops anybody downloading it?",options:[
        {t:"Nothing about the CDN. The URL is signed and short-lived, and that is the entire control.",ok:true,
         why:"Worth being clear-eyed about: you have moved from “only my server can read it” to “anyone with a fresh link can”. Real services add encryption on top, and the link is still the first line."},
        {t:"The CDN only answers requests that came from your player.",
         why:"Referrer and user-agent checks are a speed bump. Anybody can send those headers."},
        {t:"The files are in a private bucket, so the CDN is the only thing that can read them.",
         why:"True and about the origin, not about who can reach the CDN."}]},
      {q:"Someone proposes keeping the service in the path but only for the first few seconds, to start playback faster. What is wrong with it?",options:[
        {t:"The first few seconds are the part everybody requests, so you have kept the busiest slice of the traffic and lost the simplicity.",ok:true,
         why:"The opening segments of popular titles are precisely what caches best. Keeping them is choosing the worst possible slice to own."},
        {t:"Nothing much, as long as the service can be scaled out.",
         why:"You would be scaling out for the one slice of traffic an edge cache would have served from memory."},
        {t:"It would break the signed URL, since two things would serve the same file.",
         why:"You could sign both. Owning the hottest bytes is the objection."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:220,y:60},
        {id:"s3",type:"db",x:460,y:60},{id:"s4",type:"cdn",x:220,y:300},
        {id:"s5",type:"objstore",x:470,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s2",to:"s3",label:"reads"},{from:"s4",to:"s1",label:"serves"},
        {from:"s4",to:"s5",label:"reads"}]},
    debrief:"Five blocks and your application servers do four milliseconds of work per viewer instead of four megabits a second. Everything after this is about the fact that there is only one file, and a phone on a train cannot play it."
  },
  {
    name:"One file is the wrong file",xp:110,
    ask:"Give every device a file it can actually play, from the one master the studio sends.",
    scenario:"The master arrives from the studio as one 4K file. A phone on a train at 600 kbps buffers for two minutes and gives up; a television on fibre gets a picture built for a phone. Nothing in the system turns one file into the forty a player can choose between.",
    numbers:[["New titles","90 / week"],["Master file","up to 180 GB"],["Renditions per title","40"],["Transcode time","3-14 hours"],["Train connection","600 kbps"],["Television","25 Mbps"]],
    constraint:"One upload becomes many files, built where nobody is waiting. The player is told what exists and picks for itself.",
    allowed:["client","service","db","objstore","cdn","queue","worker","external","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"arrive",w:2,label:"The master lands in object storage from the studio.",
        test:function(g){return g.edge("external","objstore","uploads");},
        near:function(g){return g.has("external")?"The studio is on the canvas. Say where the master goes.":"";}},
      {id:"job",w:2,label:"The service puts a transcode job on a queue.",
        why:"Fourteen hours of encoding is not something a request waits for, and ninety a week is not something a person starts by hand.",
        link:{label:"HTTP Live Streaming",href:HLS},
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker");}},
      {id:"encode",w:2,label:"A worker reads the master and writes the renditions.",
        test:function(g){return g.edge("worker","objstore","reads")&&g.edge("worker","objstore","writes");},
        near:function(g){return g.edge("worker","objstore")?"The worker touches storage one way only. It has to read the master and write the ladder.":"";}},
      {id:"ladder",w:2,label:"What exists for a title is written down.",
        why:"The player needs a list of the renditions and their bitrates before it can choose. That list is data, and the worker is what knows it.",
        link:{label:"HTTP Live Streaming",href:HLS},
        test:function(g){return g.edge("worker","db","writes");}},
      {id:"ask",w:2,label:"The player still asks the service, and is still checked.",
        test:function(g){return g.enters("client","service")&&g.edge("service","db","reads");}},
      {id:"signed",w:2,label:"It still hands back a scoped link that expires.",
        test:function(g){return g.edge("service","client","presigned URL");}},
      {id:"edge",w:2,label:"The player still fetches from the edge, which pulls from storage.",
        test:function(g){return g.link("client","cdn")&&g.edge("cdn","objstore","reads");}}
    ],
    traps:[
      {id:"bytes",hard:true,label:"Still no video through your service.",
        test:function(g){return !g.edge("objstore","service")&&!g.edge("service","objstore");}},
      {id:"edgeencode",label:"The renditions are not made on the way to a viewer.",
        test:function(g){return !g.edge("cdn","worker")&&!g.edge("worker","cdn");},
        detail:function(){return "Encoding takes hours. It cannot happen between a player asking and a player playing.";}}
    ],
    review:[
      {q:"Who picks the rendition?",options:[
        {t:"The player, continuously, from the list in the manifest, based on how fast the last segments arrived.",ok:true,
         why:"This is why the server side is so simple. Your job is to publish what exists; the client is the only thing that knows what the train is doing."},
        {t:"Your service, from the device type and the account's plan.",
         why:"Both are inputs to what you allow. Neither knows the connection dropped forty seconds into the episode."},
        {t:"The CDN, which measures the connection and serves the right file.",
         why:"The edge serves the file that was asked for. It has no view of the session."}]},
      {q:"Forty renditions per title and ninety titles a week. What is the cost nobody counted?",options:[
        {t:"Storage and the encode itself, forever, for renditions most titles will never have anybody request.",ok:true,
         why:"The ladder is cheap to specify and expensive to keep. Most catalogues end up encoding fewer rungs for the long tail and the full ladder for the top few hundred titles."},
        {t:"The CDN cache, which now has forty times as many objects to hold.",
         why:"It holds what is requested. A rendition nobody plays is never cached."},
        {t:"The manifest, which grows with every rendition.",
         why:"It is a few kilobytes of text."}]},
      {q:"A title is live and somebody finds the 1080p rendition is broken. What does the design let you do?",options:[
        {t:"Take that rung out of the manifest, and players pick another one on their next segment.",ok:true,
         why:"Because the choice is published rather than decided, withdrawing one option is a data change with no deploy and no interruption."},
        {t:"Re-encode it and let the CDN pick up the new version.",
         why:"You will want to, and meanwhile the edge is serving the broken one under the same URL until it expires."},
        {t:"Point the broken rung's URL at the 720p file.",
         why:"Now a player that asked for 1080p gets something else of a different size, which is how you get a decoder error instead of a lower picture."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:200,y:60},
        {id:"s3",type:"db",x:420,y:60},{id:"s4",type:"cdn",x:200,y:300},
        {id:"s5",type:"objstore",x:430,y:300},{id:"s6",type:"queue",x:16,y:20},
        {id:"s7",type:"worker",x:620,y:170},{id:"s8",type:"external",x:620,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s2",to:"s3",label:"reads"},{from:"s4",to:"s1",label:"serves"},
        {from:"s4",to:"s5",label:"reads"},
        {from:"s8",to:"s5",label:"uploads"},
        {from:"s2",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s5",label:"reads"},{from:"s7",to:"s5",label:"writes"},
        {from:"s7",to:"s3",label:"writes"}]},
    debrief:"The expensive, slow, bursty work is behind a queue, and the result is a list the player reads and acts on. Your service still does four milliseconds per viewer. What it does not yet do is remember where anybody got to."
  },
  {
    name:"Where everyone got to",xp:160,
    ask:"Take a hundred and twenty thousand position writes a second off the catalogue database.",
    scenario:"Continue watching is the most used feature in the product. Every player reports its position every ten seconds, which at 1.2 million concurrent viewers is a hundred and twenty thousand writes a second into the same table the catalogue is in. Playback is fine; everything else on that database is not.",
    numbers:[["Concurrent viewers","1.2 million"],["Position report","every 10 s"],["Writes","120,000 / s"],["Catalogue writes","12 / s"],["Acceptable loss","30 seconds of position"],["Rows that matter","one per viewer per title"]],
    constraint:"Position reports do not go near the catalogue database on the way in. Losing half a minute of somebody's position is acceptable; losing the catalogue is not.",
    allowed:["client","service","db","objstore","cdn","cache","queue","worker","external","dlq"],
    tolerated:["standby","lb"],
    checks:[
      {id:"report",w:2,label:"Players report position to a service.",test:function(g){return g.enters("client","service");}},
      {id:"fast",w:2,label:"The position is written to a store built for that rate.",
        why:"A hundred and twenty thousand small writes a second against a row per viewer is what an in-memory store does all day and what a relational primary does instead of its job.",
        test:function(g){return g.edge("service","cache","writes");},
        near:function(g){return g.has("cache")?"The fast store is drawn and nothing writes to it.":"";}},
      {id:"flush",w:2,label:"A second worker reads them and writes them to the database.",
        why:"Memory is where they land and not where they live. Somebody opening the app on a new television next month needs the position to still exist.",
        test:function(g){return g.count("worker")>=2&&g.edge("worker","cache","reads")&&g.edge("worker","db","writes");},
        near:function(g){return g.edge("worker","cache","reads")?"Something reads the positions and nothing writes them down.":"";}},
      {id:"resume",w:2,label:"Reading where you got to checks the fast store.",
        why:"The last thirty seconds exist only there. A resume that reads the database alone sends people back half a minute every time.",
        test:function(g){return g.edge("service","cache","reads");}},
      {id:"play",w:2,label:"Playback still works: entitlement read, a presigned URL back, the edge reading storage.",
        test:function(g){return g.edge("service","db","reads")&&g.edge("service","client","presigned URL")&&
          g.link("client","cdn")&&g.edge("cdn","objstore","reads");}},
      {id:"encode",w:2,label:"Transcode jobs are still enqueued, and a worker still writes the renditions.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker")&&
          g.edge("worker","objstore","writes");}},
      {id:"arrive",w:1,label:"Masters still arrive from the studio.",test:function(g){return g.edge("external","objstore","uploads");}}
    ],
    traps:[
      {id:"bytes",hard:true,label:"Still no video through your service.",
        test:function(g){return !g.edge("objstore","service")&&!g.edge("service","objstore");}},
      {id:"posdb",label:"Position reports do not go straight into the catalogue database.",
        test:function(g){return !g.edge("service","db","writes");},
        detail:function(){return "A write arrow from the service to the database is the hundred and twenty thousand a second, back where they started.";}}
    ],
    review:[
      {q:"The fast store restarts at peak and loses what has not been flushed. How bad is that?",options:[
        {t:"Up to thirty seconds of position for whoever was watching, which is what the brief says you may lose, and it is the reason this design is allowed.",ok:true,
         why:"The tolerance in the requirement is what buys the design. Check the arithmetic against the budget rather than assuming a loss is fine."},
        {t:"Serious. People resuming an episode would jump back to the start.",
         why:"Back to the last flush, which is seconds, not the start."},
        {t:"Not a problem, since the store can be made durable.",
         why:"It can, and you would pay for durability on all 120,000 writes a second to protect thirty seconds of a progress bar."}]},
      {q:"Why not send position reports through a queue, as you did for transcoding?",options:[
        {t:"You could, and it buys you nothing here: the work is a single tiny write, and the queue would be another hundred thousand messages a second to run.",ok:true,
         why:"A queue is for work that is slow, bursty or must not be lost. This is fast, steady, and allowed to be lost."},
        {t:"A queue cannot sustain a hundred thousand messages a second.",
         why:"Several can, comfortably. The question is what you would gain."},
        {t:"The ordering would be wrong, so an older position could overwrite a newer one.",
         why:"A real hazard, and it exists in the direct write too. The position carries a timestamp either way."}]},
      {q:"Three stages in, what is the single point of failure for watching something?",options:[
        {t:"The service that checks entitlement and signs the link. Nothing plays without it, and it is the only thing left in the path.",ok:true,
         why:"Everything else was deliberately moved out of the way, which concentrates the risk in a small, cheap, easily replicated component. That is a good place for it to be."},
        {t:"The CDN, which serves every byte anybody watches.",
         why:"It is the biggest dependency and the one most likely to be several providers already."},
        {t:"The object store, since the edge pulls from it.",
         why:"On a miss. For anything popular, the edge has not asked it in hours."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:180},{id:"s2",type:"service",x:190,y:60},
        {id:"s3",type:"db",x:420,y:20},{id:"s4",type:"cdn",x:190,y:300},
        {id:"s5",type:"objstore",x:430,y:300},{id:"s6",type:"queue",x:16,y:20},
        {id:"s7",type:"worker",x:630,y:300},{id:"s8",type:"external",x:630,y:180},
        {id:"s9",type:"cache",x:420,y:140},{id:"s10",type:"worker",x:620,y:20}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"presigned URL"},
        {from:"s2",to:"s3",label:"reads"},{from:"s4",to:"s1",label:"serves"},
        {from:"s4",to:"s5",label:"reads"},{from:"s8",to:"s5",label:"uploads"},
        {from:"s2",to:"s6",label:"enqueue"},{from:"s6",to:"s7",label:"consumes"},
        {from:"s7",to:"s5",label:"reads"},{from:"s7",to:"s5",label:"writes"},
        {from:"s7",to:"s3",label:"writes"},
        {from:"s2",to:"s9",label:"writes"},{from:"s2",to:"s9",label:"reads"},
        {from:"s10",to:"s9",label:"reads"},{from:"s10",to:"s3",label:"writes"}]},
    debrief:"The product's busiest write is now a number in memory that somebody tidies up every half minute, and the catalogue database is back to twelve writes a second. The pattern is the same one the view counter taught: find out what you are allowed to lose, then spend nothing protecting it."
  }],
  hints:[
  ["Your service answers a question. Something else sends the file.",
   "The edge needs somewhere to get the file the first time it is asked."],
  ["The master arrives from outside. One file has to become many.",
   "Fourteen hours of encoding does not happen inside a request, and the player needs a list of what came out."],
  ["A hundred and twenty thousand writes a second does not belong on the catalogue's primary.",
   "Memory is where they land. Something has to move them somewhere they survive."]
],
  prep:{
  mins:17,
  need:[
    "A player fetches a few seconds of video at a time over ordinary HTTP, so video delivery is file serving and belongs on an edge cache.",
    "Adaptive bitrate: a title is encoded into a ladder of renditions, listed in a manifest, and the player chooses between them as the connection changes.",
    "A signed, short-lived URL is what stands between a paying viewer and a public catalogue sitting on a CDN.",
    "Position reports are high-volume, low-value writes. The tolerance for losing some is what lets them go somewhere cheap."
  ],
  read:[
    {t:"HTTP Live Streaming",src:"Apple",href:HLS,
     why:"The manifest, the segments and the ladder, from the format most players speak."},
    {t:"Streaming on the web",src:"MDN",href:MDN+"Media/Guides/Streaming",
     why:"What the browser is actually doing, and why it is requests rather than a stream."},
    {t:"Open Connect",src:"Netflix",href:OC,
     why:"How far the “serve it from the edge” answer goes when the edge is appliances inside the network operators."},
    {t:"Content delivery networks",src:"Microsoft",href:MSB+"cdn",
     why:"Cache keys, expiry and invalidation, which is where most CDN bugs live."}
  ]
},
};
