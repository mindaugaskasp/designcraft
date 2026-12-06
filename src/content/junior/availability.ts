import type {Challenge} from "../../model/types.ts";
import {MS, PG, SRE} from "../links.ts";

export const availability: Challenge = {
  id:"availability",title:"When a machine goes away",tags:["availability","stateless","failover"],
  blurb:"Twenty people in one office never noticed a restart. Nine thousand signed-in users do.",
  system:"Support rota",
  premise:"The support team wanted a rota tool. Twenty people, all in one office, and nobody opens it at night.",
  concepts:[
    {name:"Stateless services",text:"A request must not depend on which instance handled the last one. Session state moves to a store every instance can read.",link:{label:"Twelve-Factor: Processes",href:"https://12factor.net/processes"}},
    {name:"Redundancy and health checks",text:"Two instances behind a balancer turn an instance failure into a health check removal instead of an outage.",link:{label:"Azure patterns: Health Endpoint Monitoring",href:MS+"health-endpoint-monitoring"}},
    {name:"Rolling deploys",text:"With more than one instance the balancer drains one, deploys to it, and puts it back. Forty seconds of downtime becomes zero.",link:{label:"Google SRE: Release engineering",href:SRE+"release-engineering/"}}
  ],
  seed:{blocks:[{id:"b1",type:"client",x:52,y:190}],edges:[]},
  stages:[
  {
    name:"Make it work",xp:30,judgeWeight:0.45,
    ask:"Let the team see who is on shift and change it.",
    scenario:"A rota tool for the support team. Everyone is in one office and nobody opens it at night. A deploy at lunchtime is not an incident.",
    numbers:[["Users","20"],["Traffic","2 req/s peak"],["Deploys","once a week"],["Downtime tolerance","minutes"]],
    constraint:"One of each block. Do not build for a failure nobody is paying for.",
    allowed:["client","service","db"],
    checks:[
      {id:"svc",w:2,label:"A service.",test:function(g){return g.has("service");}},
      {id:"db",w:2,label:"A database.",test:function(g){return g.has("db");}},
      {id:"in",w:2,label:"The caller reaches the service.",test:function(g){return g.edge("client","service");}},
      {id:"out",w:2,label:"The service writes to the database.",test:function(g){return g.edge("service","db");}}
    ],
    review:[{q:"When is one server the right answer?",options:[
      {t:"When you can restore it from a backup within the hour.",why:"Recovery time matters. The decision is what that hour costs, not whether you can do it."},
      {t:"When an hour of downtime costs less than running and operating the second one.",ok:true,why:"How much uptime to pay for is a money decision first."},
      {t:"When the service is stateless, so a second one can be added whenever you want.",why:"That is what makes adding the second one easy later. It says nothing about whether you need it now."}
    ]},
    {q:"The team asks for a staging copy of this tool. What changes in the design?",options:[
      {t:"Nothing. It is the same three blocks again, with its own database.",ok:true,why:"Staging is a second copy of the same three blocks, not half of one system."},
      {t:"You add a load balancer to route between the two environments.",why:"Then a staging bug is one routing rule away from real users."},
      {t:"They share the database, since staging data barely matters.",why:"Until a staging test deletes a production row. This is how it usually happens."}
    ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:60,y:190},{id:"s2",type:"service",x:290,y:190},{id:"s3",type:"db",x:520,y:190}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:"writes"}]},
    debrief:"One server is right here. Remember where the sessions are kept. That is what stops you adding a second server."
  },
  {
    name:"Make it scale",xp:70,
    ask:"Keep the rota up when an instance dies, and stop signing everyone out when one restarts.",
    scenario:"The tool became customer-facing. Last month an instance failure took it down for 22 minutes. Sessions live in the memory of whichever instance answered you, so a restart signs everyone out.",
    numbers:[["Peak traffic","180 req/s"],["Signed-in users","9,000 concurrent"],["Session state","in each instance's memory"],["Downtime per deploy","40 s"],["Unplanned outage","22 min last month"],["Target","losing one instance is not an outage"]],
    constraint:"You cannot add a second instance until any instance can serve any request.",
    allowed:["client", "lb", "service", "cache", "db"],
    /* A failover copy of the database is the next stage's lesson, and it is
     * also what somebody who has read the brief properly reaches for. It wins
     * nothing here and it costs nothing either. */
    tolerated:["standby"],
    checks:[
      {id:"lb",w:2,label:"A load balancer fronts the app tier.",test:function(g){return g.has("lb");}},
      {id:"two",w:2,label:"More than one instance.",why:"One instance is one outage, and one deploy is downtime.",link:{label:"Load balancing in the datacenter",href:SRE+"load-balancing-datacenter/"},
        test:function(g){return g.count("service")>=2;}},
      {id:"viaLb",w:2,label:"Traffic reaches instances only through the balancer.",
        test:function(g){return g.onlyVia("client","service","lb");}},
      {id:"shared",w:2,label:"Every instance reads session state from one store outside them.",
        why:"A session in process memory belongs to one instance. Restart it and those users are signed out; lose it and they go with it. A cache or the database both qualify, so long as every instance reads the same one.",
        link:{label:"Twelve-Factor: Processes",href:"https://12factor.net/processes"},
        test:function(g){return g.edgeCount("service","cache")>=2||g.edgeCount("service","db")>=2;},
        near:function(g){
          if(g.has("cache")&&g.edgeCount("service","cache")===1)return "The cache is there, but only one instance reads it.";
          if(g.edgeCount("service","db")===1)return "Only one instance reaches the database, so only its users keep a session.";
          return "";
        }},
      {id:"data",w:1,label:"The database is still there.",test:function(g){return g.edge("service","db");}}
    ],
    traps:[
      {id:"noqueue",label:"No queue. Nothing here is asynchronous.",test:function(g){return !g.has("queue");}},
      {id:"onedb",label:"One database. Sessions do not need a second one of those.",test:function(g){return g.count("db")<=1;}}
    ],
    review:[
      {q:"Why can you not simply add a second instance today?",options:[
        {t:"You can. The balancer spreads the requests and both instances run the same code.",why:"They do run the same code, and only one of them is holding any given session. The request that lands on the other one finds nothing."},
        {t:"A user whose next request lands on the other instance has no session there.",ok:true,why:"Any server has to be able to answer any request before you can add servers."},
        {t:"Both instances would try to run migrations on deploy.",why:"A real deployment problem, solved by running migrations as their own step. It is not what loses a session."}
      ]},
      {q:"Sticky sessions would also work. What do they cost?",options:[
        {t:"They tie you to a load balancer that supports them.",why:"Every balancer worth using supports them. That is not the cost that bites."},
        {t:"Load spreads unevenly, and when an instance dies its users still lose their sessions.",ok:true,why:"You get the extra servers and still lose those sessions when one dies."},
        {t:"They make a rolling deploy slower, because you drain one instance at a time.",why:"You would drain them anyway. The cost is uneven load, and losing those sessions when the instance goes."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:30,y:190},{id:"s2",type:"lb",x:210,y:190},
        {id:"s3",type:"service",x:400,y:80},{id:"s4",type:"service",x:400,y:300},
        {id:"s5",type:"cache",x:600,y:80},{id:"s6",type:"db",x:600,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"reads"},
        {from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"}]},
    debrief:"Staying up takes two things: more than one of each part, and any part able to answer any request. Sessions out of process is what buys the second one, and the store can be a cache or the database you already run - at 180 req/s either holds. Once they are out, a crash is a failed health check and a deploy is a rolling restart."
  },
  {
    name:"Keep it running",xp:95,
    ask:"Survive losing the database host, the way we now survive losing an instance.",
    scenario:"The app survived a bad deploy last month because there are two instances. On Tuesday the database host failed. The site was down for forty minutes while a backup restored, and finance asked what the plan was. There wasn't one.",
    numbers:[["App instances","2"],["Database hosts","1"],["Tuesday's outage","41 minutes"],["Restore time from backup","35-50 minutes"],["Acceptable now","under 5 minutes"],["Acceptable data loss","under 1 minute"]],
    constraint:"Do not add app instances. They were never the problem.",
    allowed:["client","lb","service","cache","db","replica","standby"],
    checks:[
      {id:"keep",w:2,label:"The two app instances and the balancer are still there.",
        test:function(g){return g.has("lb")&&g.count("service")>=2;}},
      {id:"replica",w:2,label:"A second copy of the database exists.",
        why:"You cannot fail over to a backup file. You can fail over to a running follower.",
        link:{label:"High availability",href:PG+"high-availability.html"},
        test:function(g){return g.has("standby")||g.has("replica");}},
      {id:"repl",w:2,label:"Replication from the primary into it is drawn.",
        why:"That arrow is the difference between a second live copy and a spare machine.",
        link:{label:"High availability",href:PG+"high-availability.html"},
        test:function(g){return g.edge("db","standby")||g.edge("db","replica");},
        near:function(g){return (g.has("standby")||g.has("replica"))?"The follower is on the canvas with nothing flowing into it.":"";}},
      {id:"writes",w:2,label:"Writes still go to the primary.",test:function(g){return g.edge("service","db","writes");}},
      {id:"session",w:1,label:"Sessions are still in a store outside the instances.",
        test:function(g){return g.has("cache")||g.edgeCount("service","db")>=2;}}
    ],
    traps:[
      {id:"noextra",label:"No third app instance. The app tier was already redundant.",
        test:function(g){return g.count("service")<=2;}},
      {id:"noqueue",label:"No queue. Nothing here became asynchronous.",test:function(g){return !g.has("queue");}}
    ],
    review:[
      {q:"A nightly backup already existed. Why was it not enough?",options:[
        {t:"Restoring it takes forty minutes and loses up to a day. The new targets are five minutes and one minute.",ok:true,
         why:"A backup is for losing the data. A replica is for losing the machine. You need both, on different days."},
        {t:"A backup runs once a night, so a crash in the afternoon loses the whole day.",
         why:"That is the data-loss half, and the target it misses by most is the other one: forty minutes to restore against five to be back up."},
        {t:"Backups do not capture schema changes.",
         why:"They do. Speed and data loss are what failed the requirement."}
      ]},
      {q:"Who should decide to fail over to the replica?",options:[
        {t:"A person, with a written runbook, because promoting a follower is hard to undo.",ok:true,
         why:"Automatic failover on a flaky health check gives you two primaries and a data merge nobody wants."},
        {t:"Automatically, the moment a health check fails.",
         why:"Defensible for stateless tiers and dangerous for a database. A network blip then costs you a split brain."},
        {t:"Nobody. The replica should take writes continuously.",
         why:"That is multi-primary, which is a far bigger decision than the one in front of you."}
      ]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:24,y:190},{id:"s2",type:"lb",x:180,y:190},
        {id:"s3",type:"service",x:350,y:70},{id:"s4",type:"service",x:350,y:300},
        {id:"s5",type:"cache",x:530,y:70},{id:"s6",type:"db",x:530,y:300},
        {id:"s7",type:"standby",x:640,y:180}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"reads"},
        {from:"s3",to:"s6",label:"reads"},{from:"s4",to:"s6",label:"writes"},
        {from:"s6",to:"s7",label:"replicates"}]},
    debrief:"Two of something protects that one tier and nothing else. Look down the diagram for the box you only have one of."
  }],
  hints:[
    ["One service, one database, one link each way.","Nothing here needs a balancer yet. Twenty people, lunchtime deploys."],
    ["Two instances behind a balancer, and nothing reaching them except through it.","Sessions have to move somewhere both instances can read."],
    ["Count your blocks. Which tier do you only have one of?",
                "A follower is only a failover if something replicates into it."]
  ],
  prep:{
  mins:14,
  need:[
    "Stateless: any instance can answer any request, because nothing is kept in one process's memory.",
    "What a load balancer health check does when an instance stops answering.",
    "Uptime and redundancy are not the same thing. Two servers is not two nines.",
    "A replica is a second copy of the database that follows the primary, so you can promote it if the primary dies."
  ],
  read:[
    {t:"Health Endpoint Monitoring",src:"Microsoft",href:MS+"health-endpoint-monitoring",
     why:"A balancer can only route around failure it can detect."},
    {t:"Load balancing in the datacenter",src:"Google SRE",href:SRE+"load-balancing-datacenter/",
     why:"How requests get spread, and how that goes wrong."},
    {t:"Reliability pillar",src:"AWS",href:"https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html",
     why:"Skim the first pages. It defines the words you will use for the rest of the track."},
    {t:"High availability and replication",src:"PostgreSQL",href:PG+"high-availability.html",
     why:"What a standby copy of the database is, and what promoting one means."}
  ]
},
};
