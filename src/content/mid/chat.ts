import type {Challenge} from "../../model/types.ts";
import {MDN, MS, PG} from "../links.ts";

export const chat: Challenge = {
  id:"chat",level:"mid",title:"Chat",tags:["real-time","fan-out","presence"],
  blurb:"Polling is right for 40 colleagues. 50,000 open connections is a different system.",
  system:"Team chat",
  premise:"One office, forty colleagues. They want to send messages and see the history when they open the app.",
  concepts:[
    {name:"Polling before pushing",text:"Polling is a loop you already understand. It stops working when the empty replies cost more than the messages.",link:{label:"MDN: Server-sent events",href:MDN+"API/Server-sent_events"}},
    {name:"Socket server",text:"Open sockets are state. Keep them in a tier whose only job is holding connections, so you can still restart the app tier.",link:{label:"MDN: The WebSocket API",href:MDN+"API/WebSockets_API"}},
    {name:"Fan-out and presence",text:"One message goes to many people, some of them offline. The ones online get it now. The rest is background work.",link:{label:"Azure patterns: Publisher-Subscriber",href:MS+"publisher-subscriber"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:40,judgeWeight:0.45,
    ask:"Send a message, and show the history.",
    scenario:"One workspace, one office. People want to send messages and see history when they open the app. Eight people are typically online at once.",
    numbers:[["Users","40"],["Concurrent","~8"],["Messages","600 / day"],["Poll interval","3 s"],["Resulting load","~3 req/s"],["History","kept forever"]],
    constraint:"The client asks every three seconds. Do not open a socket for eight people.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service handles send and fetch.",test:function(g){return g.has("service");}},
      {id:"store",w:2,label:"Messages are stored durably.",test:function(g){return g.edge("service","db","writes");},
        near:function(g){return g.edge("service","db")?"Label that link writes. Messages have to survive a restart.":"";}},
      {id:"poll",w:2,label:"The client talks to the service.",test:function(g){return g.edge("client","service");}},
      {id:"back",w:2,label:"New messages come back on the poll.",test:function(g){return g.edge("service","client");}}
    ],
    review:[{q:"Why is polling every three seconds acceptable here?",options:[
      {t:"Eight people polling every three seconds is under three requests a second, and a message is at most three seconds late.",ok:true,why:"Polling costs you one endpoint. Sockets cost you a socket server to run and keep up."},
      {t:"Polling works through every proxy and balancer with no configuration.",why:"True, and a real reason teams start there. It is not why it is acceptable here. The request volume is."},
      {t:"Not everyone leaves the tab open, so the real poll rate is lower than that.",why:"Probably true, and the arithmetic already works even if all forty did."}
    ]},
    {q:"Where does the message history live?",options:[
      {t:"In the database. It is the only copy, and forty people will not trouble it.",ok:true,why:"Chat is written once and read many times. That is a database table."},
      {t:"In the service's memory, since the team is small.",why:"A deploy loses the conversation. People notice."},
      {t:"On the clients, with the server relaying between them.",why:"That works until someone opens it on a new laptop and has no history."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"},{from:"s2",to:"s1",label:"returns"}]},
    debrief:"Three blocks and a three-second delay nobody notices. Polling is a good answer until the empty replies outnumber the useful ones."
  },
  {
    name:"Make it scale",xp:90,
    ask:"Carry fifty thousand people at once without asking for messages that are not there.",
    scenario:"The product is public. Polling now means 16,000 requests a second that mostly answer nothing. Messages must arrive in under half a second, offline members need a push notification, and history goes back two years.",
    numbers:[["Concurrent connections","50,000"],["Messages","1.2M / day"],["Peak","400 msg/s"],["Recipients per message","~12"],["Delivery target","under 500 ms"],["History","2 years"]],
    constraint:"Messages are durable before they are delivered. Offline recipients still get a push.",
    allowed:["client", "lb", "conn", "service", "cache", "db", "queue", "worker", "external", "dlq"],
    tolerated:["standby"],
    checks:[
      {id:"gw",w:2,label:"A socket server holds the open connections.",why:"Fifty thousand sockets is state. Keep it out of the tier you redeploy every day.",link:{label:"The WebSocket API",href:MDN+"API/WebSockets_API"},
        test:function(g){return g.has("conn");}},
      {id:"lb",w:1,label:"A load balancer in front of it.",test:function(g){return g.has("lb");}},
      {id:"via",w:2,label:"Live messages go out through the socket server.",
        why:"Only the tier holding the socket can push. The app tier has nothing to write to.",
        link:{label:"The WebSocket API",href:MDN+"API/WebSockets_API"},
        test:function(g){return g.edge("conn","client");},
        near:function(g){return g.has("conn")?"The socket server is drawn but nothing is delivered through it.":"";}},
      {id:"durable",w:2,label:"The message is written before it is delivered.",why:"A message that exists only in a socket buffer is a message you will lose.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"presence",w:2,label:"Presence and recent history sit in memory.",why:"Who is online changes constantly and is worthless after a restart.",
        test:function(g){return g.edge("service","cache");}},
      {id:"fanout",w:2,label:"Fan-out leaves the send path.",why:"Twelve recipients should not make the sender wait for twelve deliveries.",link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("service","queue");}},
      {id:"worker",w:2,label:"A worker consumes the fan-out.",test:function(g){return g.link("queue","worker");}},
      {id:"push",w:2,label:"Offline members get a push through a provider.",test:function(g){return g.edge("worker","external");}},
      {id:"down",w:1,label:"The fan-out reaches the socket server.",
        why:"The worker knows who to deliver to. The socket server knows how.",
        link:{label:"Publisher-Subscriber",href:MS+"publisher-subscriber"},
        test:function(g){return g.edge("worker","conn")||g.edge("service","conn");}}
    ],
    traps:[
      {id:"noobj",label:"No object storage. Attachments are not in this scenario.",test:function(g){return !g.has("objstore");}},
      {id:"nocdn",label:"No CDN. Messages are not static files.",test:function(g){return !g.has("cdn");}}
    ],
    review:[
      {q:"Why does polling stop working at this size?",options:[
        {t:"Fifty thousand clients at one poll every three seconds is around 16,000 requests a second, nearly all of them returning nothing.",ok:true,why:"You pay full request cost for an empty answer, and you still have up to three seconds of delay."},
        {t:"Three seconds of delay is too long once a room is busy.",why:"It was three seconds at forty people and acceptable. The delay did not change. The volume did."},
        {t:"You would buy a lot more web servers just to absorb the polls.",why:"True, and that is the bill rather than the reason. You would be buying servers to return empty answers."}
      ]},
      {q:"A recipient is offline when the message is sent. What happens?",options:[
        {t:"The message is dropped, and they will not see it.",why:"It was written to the store before delivery was attempted, so it is still there."},
        {t:"It is already durable, so the worker sends a push notification and they read it from history on reconnect.",ok:true,why:"Writing it down first is what makes being offline an ordinary case instead of a special one."},
        {t:"The socket server holds it in memory until they return.",why:"That turns a stateless tier into a mailbox, and a restart loses the mail."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:190},{id:"s2",type:"lb",x:170,y:190},
        {id:"s3",type:"conn",x:320,y:190},{id:"s4",type:"service",x:470,y:190},
        {id:"s5",type:"cache",x:620,y:40},{id:"s6",type:"db",x:620,y:190},
        {id:"s7",type:"queue",x:470,y:340},{id:"s8",type:"worker",x:620,y:340},
        {id:"s9",type:"external",x:320,y:340}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s6",label:"writes"},{from:"s4",to:"s5",label:"reads"},
        {from:"s4",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s9",label:"sends"},{from:"s8",to:"s3",label:"pushes"},
        {from:"s3",to:"s1",label:"serves"}]},
    debrief:"Write it down first, deliver it second. The socket server holds the sockets, the app tier stays safe to restart, and the slow part of delivery goes to a worker where nobody is waiting."
  },
  {
    name:"Keep it running",xp:110,
    ask:"Stop losing messages when a phone's connection drops for nine seconds.",
    scenario:"Over half your traffic is now mobile. A socket drops on a train, reconnects nine seconds later, and anything sent in between is gone, because delivery is a push down a connection that was not there. Users describe it as the app losing messages, which is exactly what it is.",
    numbers:[["Concurrent connections","50,000"],["Mobile share","58%"],["Reconnects","1,900 / minute"],["Average gap","4-12 seconds"],["Messages lost per day","~6,000"],["History kept","2 years"]],
    constraint:"The message is already stored. Nothing fetches it when a client comes back.",
    allowed:["client","lb","conn","service","cache","db","queue","worker","external","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"keep",w:2,label:"The socket server and the live push are still there.",
        test:function(g){return g.has("conn")&&g.edge("conn","client");}},
      {id:"durable",w:2,label:"The message is still written before it is delivered.",
        test:function(g){return g.edge("service","db","writes");}},
      {id:"catchup",w:2,label:"A reconnecting client can ask for what it missed.",
        why:"A push is best effort. The client knows the last message it saw, so let it ask for everything after it.",
        link:{label:"Server-sent events",href:MDN+"API/Server-sent_events"},
        test:function(g){return g.edgeIn("client","service",["polls","reads"]);},
        near:function(){return "Nothing in this drawing lets a client that was away find out what happened while it was gone.";}},
      {id:"answer",w:2,label:"That request is answered with the missed messages.",
        test:function(g){return g.edge("service","client","returns");}},
      {id:"fanout",w:1,label:"Live fan-out still works for everyone who is connected.",
        test:function(g){return g.edge("service","queue")&&g.link("queue","worker");}},
      {id:"push",w:1,label:"Offline members still get a push notification.",
        test:function(g){return g.edge("worker","external");}}
    ],
    traps:[
      {id:"nomailbox",label:"The socket server is not storing undelivered messages.",
        test:function(g){return !g.edge("conn","db")&&!g.edge("conn","cache");}},
      {id:"noobj",label:"No object storage. Attachments are still not in this scenario.",
        test:function(g){return !g.has("objstore");}}
    ],
    review:[
      {q:"Why not have the socket server hold undelivered messages until the client returns?",options:[
        {t:"It turns a stateless tier you restart freely into a mailbox that loses mail on deploy.",ok:true,
         why:"The reason the sockets live in their own tier is that it holds nothing you cannot throw away."},
        {t:"It would use too much memory.",
         why:"Six thousand messages is nothing. The problem is what a restart does to them."},
        {t:"The socket server cannot see the database.",
         why:"You could wire it. The question is whether you should, and the answer is no."}
      ]},
      {q:"How does the client know what it missed?",options:[
        {t:"It sends the id of the last message it has, and asks for everything after it.",ok:true,
         why:"A cursor the client owns. No server state, and it works whether the gap was nine seconds or nine days."},
        {t:"The server tracks each client's position and pushes the difference.",
         why:"Then the server knows and the client does not, and that position is per-connection state on a server the client may not reconnect to."},
        {t:"It reloads the whole conversation.",
         why:"That is paying not to know: two years of history for a nine-second gap, 1,900 times a minute."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:190},{id:"s2",type:"lb",x:160,y:190},
        {id:"s3",type:"conn",x:300,y:190},{id:"s4",type:"service",x:450,y:190},
        {id:"s5",type:"cache",x:620,y:40},{id:"s6",type:"db",x:620,y:190},
        {id:"s7",type:"queue",x:450,y:340},{id:"s8",type:"worker",x:620,y:340},
        {id:"s9",type:"external",x:300,y:340}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s3",to:"s4",label:""},
        {from:"s4",to:"s6",label:"writes"},{from:"s4",to:"s5",label:"reads"},
        {from:"s4",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s9",label:"sends"},{from:"s8",to:"s3",label:"pushes"},
        {from:"s3",to:"s1",label:"serves"},
        {from:"s1",to:"s4",label:"polls"},{from:"s4",to:"s1",label:"returns"}]},
    debrief:"Real networks drop. If delivery down the socket is the only copy, messages are lost, and retrying the push does not fix it. The fix is a client that can ask what it missed."
  }],
  hints:[
    ["Client polls the service, service writes to the database and answers.","Three blocks."],
    ["Sockets live in their own tier, in front of the app.","Write the message first, then fan out to recipients through a queue."],
    ["The message is in the database. Nothing goes back for it.",
        "Let the client say which message it saw last, and answer with the rest."]
  ],
  prep:{
  mins:16,
  need:[
    "The difference between polling, server-sent events and WebSockets.",
    "An open connection is state. Fifty thousand of them do not fit next to your request handling.",
    "Fan-out: one message is written once, then delivered to everyone in the room who is connected."
  ],
  read:[
    {t:"The WebSocket API",src:"MDN",href:MDN+"API/WebSockets_API",
     why:"What a persistent connection is and what it costs to hold one."},
    {t:"Server-sent events",src:"MDN",href:MDN+"API/Server-sent_events",
     why:"The simpler option. Often enough, and worth knowing before you reach for sockets."},
    {t:"Publisher-Subscriber",src:"Microsoft",href:MS+"publisher-subscriber",
     why:"How a message reaches every connection server that has someone in that room."},
    {t:"LISTEN / NOTIFY",src:"PostgreSQL",href:PG+"sql-notify.html",
     why:"Optional. Proof that small-scale fan-out needs no new infrastructure."}
  ]
},
};
