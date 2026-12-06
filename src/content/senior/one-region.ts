import type {Challenge} from "../../model/types.ts";
import {AWS, PG, SRE} from "../links.ts";

const WARM = PG + "warm-standby.html";
const DUMP = PG + "backup-dump.html";
const STATIC = AWS + "static-stability-using-availability-zones/";
const INTEG = SRE + "data-integrity/";

/* ------------------------------------------------------------- SENIOR */
export const oneRegion: Challenge = {
  id:"one-region",level:"senior",title:"One region, and it went down",
  tags:["disaster recovery","RPO","failover"],
  blurb:"Everything runs in one region with a dump taken at 2am. The business has just asked for at most fifteen minutes of data loss, and nobody has written down who is allowed to declare a failover.",
  system:"Clinic records",
  premise:"Appointments and notes for 1,100 clinics, all in one region, with a dump taken at 2am and copied to a bucket somewhere else.",
  concepts:[
    {name:"Fifteen minutes is a stream, not a schedule",text:"A number for how much data you may lose rules out anything that runs on a timer longer than that number. Replication is measured in seconds; a nightly dump is measured in hours.",
     link:{label:"PostgreSQL: warm standby",href:WARM}},
    {name:"A follower is not a backup",text:"Replication is very good at copying what you did, including the DELETE that was missing its WHERE clause. It arrives in the other region in under a second. Backups are the only thing that survives you.",
     link:{label:"Google SRE: data integrity",href:INTEG}},
    {name:"Capacity you did not have to build",text:"A second region you stand up during the incident is forty minutes of outage you chose in advance. One that is already running and serving reads is the same forty minutes, paid for monthly.",
     link:{label:"AWS: static stability",href:STATIC}}
  ],
  /* Today: one region, and a dump at two in the morning. */
  seed:{blocks:[{id:"b1",type:"client",x:16,y:170},{id:"b2",type:"lb",x:170,y:170},
      {id:"b3",type:"service",x:340,y:170},{id:"b4",type:"db",x:680,y:60},
      {id:"b5",type:"worker",x:340,y:330},{id:"b6",type:"objstore",x:520,y:330}],
    edges:[{from:"b1",to:"b2",label:""},{from:"b2",to:"b3",label:""},
      {from:"b2",to:"b1",label:"returns"},{from:"b3",to:"b4",label:"reads"},
      {from:"b3",to:"b4",label:"writes"},{from:"b5",to:"b4",label:"reads"},
      {from:"b5",to:"b6",label:"writes"}]},
  stages:[
  {
    name:"Fifteen minutes, not a day",xp:50,judgeWeight:0.45,
    ask:"The only copy outside the region is last night's dump. Fifteen minutes is the number you have been given.",
    scenario:"If the region goes at four in the afternoon, 1,100 clinics lose everything written since two in the morning, including notes taken while the patient was still in the room. The dump also takes four hours to restore, which is a separate conversation nobody has had either.",
    numbers:[["Clinics","1,100"],["Notes written","14,000 / day"],["Dump taken","02:00"],["Worst case today","up to 24 h lost"],["What the business will accept","15 min"],["Restore from dump","4 h"]],
    constraint:"A copy in the other region that is seconds behind, and the dump stays where it is.",
    allowed:["client","lb","service","db","standby","objstore","worker"],
    checks:[
      {id:"front",w:2,label:"Clinics still reach the service through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"primary",w:2,label:"One database still takes the writes.",
        test:function(g){return g.edge("service","db","writes")&&g.edge("service","db","reads");}},
      {id:"stand",w:2,label:"A failover copy follows the primary continuously.",
        why:"Fifteen minutes rules out anything on a timer. Replication lag is measured in seconds and you can watch it.",
        link:{label:"Warm standby",href:WARM},
        test:function(g){return g.edge("db","standby","replicates");},
        near:function(g){return g.has("standby")?"The failover copy is drawn. Say how it keeps up with the primary.":"";}},
      {id:"dump",w:2,label:"The dump is still taken and still goes to storage.",
        why:"Replication copies a mistaken DELETE to the other region in under a second. A dump from this morning is the only thing that survives one.",
        link:{label:"Dumps and restores",href:DUMP},
        test:function(g){return g.edge("worker","db","reads")&&g.edge("worker","objstore","writes");}},
      {id:"ans",w:1,label:"Something comes back to the caller.",test:function(g){return g.edge("lb","client","returns");}}
    ],
    traps:[
      {id:"nobackup",label:"The dump has not been deleted.",
        test:function(g){return g.has("objstore");},
        detail:function(){return "The dump is gone from the diagram. A follower is not a backup: it reproduces your mistakes faithfully, and quickly.";}}
    ],
    review:[
      {q:"The business said fifteen minutes. What question have they not been asked?",options:[
        {t:"How long they can be down, which is a different number and usually the expensive one.",ok:true,
         why:"How much you may lose and how long you may be gone are two numbers. People give you the first and assume the second."},
        {t:"Whether fifteen minutes applies to appointments as well as notes.",
         why:"Worth asking, and it refines one number rather than finding the missing one."},
        {t:"What they are willing to pay for it.",
         why:"They will ask you that. You cannot price it until you know both numbers."}]},
      {q:"Why keep taking the dump once a follower exists?",options:[
        {t:"Because the follower copies corruption and bad deletes as faithfully as it copies good writes.",ok:true,
         why:"The two protect against different things: one against losing the machine, the other against losing the data while the machine is fine."},
        {t:"Because the follower may fall behind during the night.",
         why:"It may, by seconds. That is not what the dump is insuring against."},
        {t:"Because regulators require a point-in-time copy.",
         why:"Here they may well. The engineering reason holds whether or not anybody requires it."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"lb",x:170,y:170},
        {id:"s3",type:"service",x:340,y:170},{id:"s4",type:"db",x:680,y:60},
        {id:"s5",type:"standby",x:680,y:250},{id:"s6",type:"worker",x:340,y:330},
        {id:"s7",type:"objstore",x:520,y:330}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s4",label:"writes"},{from:"s4",to:"s5",label:"replicates"},
        {from:"s6",to:"s4",label:"reads"},{from:"s6",to:"s7",label:"writes"}]},
    debrief:"One block and one arrow moved the worst case from a day to a few seconds, and the dump stayed because it is insurance against a different accident. Nothing yet says who turns any of this on."
  },
  {
    name:"The region holds more than rows",xp:110,
    ask:"Scanned letters, the search over notes and the session store are all in the region you are planning to lose.",
    scenario:"Fifteen minutes was agreed for the notes. Nobody asked about the nine million scanned referral letters, which exist nowhere else and are what a tribunal asks for. The search index is in that region too, and so is the cache holding everybody's session.",
    numbers:[["Letters","9.4M"],["Letters added","6,000 / day"],["Copies of each letter","1"],["Index documents","31M"],["Index rebuild","2 h"],["Cache holds","sessions only"]],
    constraint:"Anything that cannot be rebuilt exists in two regions. Anything that can be rebuilt is not paid for twice.",
    allowed:["client","lb","service","db","standby","objstore","worker","index","cache"],
    checks:[
      {id:"front",w:2,label:"Clinics still reach the service through the load balancer.",
        test:function(g){return g.edge("client","lb")&&g.edge("lb","service");}},
      {id:"upload",w:2,label:"Letters are written to object storage.",
        test:function(g){return g.edge("service","objstore","writes");}},
      {id:"letters",w:2,label:"The letters are copied into a second bucket.",
        why:"A scanned letter cannot be regenerated from anything. It is the one thing here with exactly one copy.",
        link:{label:"Static stability",href:STATIC},
        test:function(g){return g.count("objstore")>=2&&g.edge("objstore","objstore","replicates");},
        near:function(g){return g.count("objstore")>=2?"Two buckets are drawn and nothing connects them.":"";}},
      {id:"rebuild",w:2,label:"The search index is built from the database.",
        why:"Two hours to rebuild from rows you already hold, against paying every month to copy 31 million documents you could regenerate.",
        test:function(g){return g.edge("worker","index","writes")&&g.edge("worker","db","reads");}},
      {id:"search",w:1,label:"The service searches that index.",test:function(g){return g.edge("service","index","reads");}},
      {id:"stand",w:2,label:"The failover copy still follows the primary.",test:function(g){return g.edge("db","standby","replicates");}},
      {id:"dump",w:2,label:"The dump is still taken.",
        test:function(g){return g.edge("worker","db","reads")&&g.edge("worker","objstore","writes");}},
      {id:"primary",w:1,label:"One database still takes the writes.",test:function(g){return g.edge("service","db","writes");}}
    ],
    traps:[
      {id:"nobackup",label:"The dump is still there.",test:function(g){return g.has("objstore");}},
      {id:"onecache",label:"The session cache is not copied to the other region.",
        test:function(g){return g.count("cache")<=1;},
        detail:function(){return "Two caches, replicated. Sessions can be rebuilt by asking people to sign in again, which is a bad morning rather than a disaster, and far cheaper than keeping them in step across regions.";}}
    ],
    review:[
      {q:"Which of these three is the real exposure?",options:[
        {t:"The letters. They are the only copy of something nobody can recreate.",ok:true,
         why:"Sort everything in the region by \"what would it take to make this again\". Whatever comes out as \"you cannot\" is the list."},
        {t:"The index, because searching notes is how clinicians find anything.",
         why:"Painful for two hours and recoverable. Painful and recoverable is a different category from gone."},
        {t:"The cache, because every clinician would be signed out at once.",
         why:"They would, and they would sign in again. That is the cheapest failure on this list."}]},
      {q:"Why not replicate the search index as well, given it is right there?",options:[
        {t:"Because it is derived data, and you would be paying every month to copy something two hours of computation can produce.",ok:true,
         why:"Replicate what is original, rebuild what is derived. It is also one fewer thing to keep in step."},
        {t:"Because search indexes cannot be replicated across regions.",
         why:"Most can. The question is whether it is worth it, and for derived data it usually is not."},
        {t:"Because the index would be stale after a failover anyway.",
         why:"It would be seconds stale, like everything else. Cost is what decides this, not freshness."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"lb",x:170,y:170},
        {id:"s3",type:"service",x:330,y:170},{id:"s4",type:"db",x:680,y:30},
        {id:"s5",type:"standby",x:680,y:200},{id:"s6",type:"worker",x:330,y:330},
        {id:"s7",type:"objstore",x:500,y:330},{id:"s8",type:"objstore",x:680,y:370},
        {id:"s9",type:"index",x:850,y:30},{id:"s10",type:"cache",x:500,y:110}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s3",label:""},
        {from:"s2",to:"s1",label:"returns"},{from:"s3",to:"s4",label:"reads"},
        {from:"s3",to:"s4",label:"writes"},{from:"s4",to:"s5",label:"replicates"},
        {from:"s6",to:"s4",label:"reads"},{from:"s6",to:"s7",label:"writes"},
        {from:"s3",to:"s7",label:"writes"},{from:"s7",to:"s8",label:"replicates"},
        {from:"s6",to:"s9",label:"writes"},{from:"s3",to:"s9",label:"reads"},
        {from:"s3",to:"s10",label:"reads"},{from:"s3",to:"s10",label:"writes"}]},
    debrief:"Three things were in the region and each one got a different answer: the letters are copied because nothing can make them again, the index is rebuilt because something can, and the sessions are allowed to be lost. The test is not how important a thing is. It is what it would take to have it back."
  },
  {
    name:"Who says go",xp:160,
    ask:"The region is unreachable at 09:40 on a Tuesday. Moving the traffic is a decision, and it needs somewhere to move to.",
    scenario:"There is a follower in the other region and a bucket beside it, and nothing running that could answer a request. Building a service tier there takes about forty minutes. When it is up, somebody has to decide to point 1,100 clinics at it, knowing that promoting the follower makes the old primary unusable as a source.",
    numbers:[["Detection to decision","target 10 min"],["Service tier from cold","~40 min"],["Replication lag","1-3 s"],["Clinics","1,100"],["Who may declare it","nobody has said"],["Times tested","0"]],
    constraint:"One address for the clinics. Both regions running. Only one of them takes writes.",
    allowed:["client","lb","service","db","standby","objstore","worker","index","cache","gateway"],
    checks:[
      {id:"global",w:2,label:"One address sits in front of both regions.",
        why:"Failover is a routing change or it is an email asking 1,100 clinics to use a different URL.",
        test:function(g){return g.has("gateway")&&g.edge("client","gateway");}},
      {id:"only",w:2,label:"Nothing reaches a region except through it.",
        test:function(g){return g.onlyVia("client","service","gateway");},
        near:function(g){return g.edge("client","lb")?"A clinic still reaches a region directly, which is the one that will not move.":"";}},
      {id:"two",w:2,label:"Both regions run a load balancer and a service.",
        why:"A tier you build during the incident is forty minutes of clinics with no notes, decided in advance by not having built it.",
        link:{label:"Static stability",href:STATIC},
        test:function(g){return g.count("lb")>=2&&g.count("service")>=2;}},
      {id:"warm",w:2,label:"The second region's service reads the follower.",
        why:"Read-only is most of what a clinic needs in the first ten minutes, and it is how you find out the region works before you need it to.",
        test:function(g){return g.edge("service","standby","reads");},
        near:function(g){return g.count("service")>=2?"The second service is drawn and reaches nothing.":"";}},
      {id:"stand",w:2,label:"The follower still follows the primary.",test:function(g){return g.edge("db","standby","replicates");}},
      {id:"primary",w:2,label:"One database still takes the writes.",test:function(g){return g.edge("service","db","writes");}},
      {id:"letters",w:1,label:"The letters are still copied to the second bucket.",
        test:function(g){return g.edge("objstore","objstore","replicates");}},
      {id:"dump",w:1,label:"The dump is still taken.",test:function(g){return g.edge("worker","objstore","writes");}}
    ],
    traps:[
      {id:"nodirect",label:"No clinic reaches a region directly.",
        test:function(g){return !g.edge("client","lb");},
        detail:function(){return "There is still a line from a clinic straight to a region's balancer. That is the one address you cannot move on the day.";}},
      {id:"onecache",label:"The session cache is still in one region only.",
        test:function(g){return g.count("cache")<=1;}}
    ],
    review:[
      {q:"Who should be allowed to declare a failover?",options:[
        {t:"A named on-call role, against a written threshold, because at 09:40 the person who can see the problem is rarely the person with the authority.",ok:true,
         why:"Write the name of the role and the number that triggers it. Both, before the day, or the first ten minutes go on finding someone."},
        {t:"Whoever notices first, since minutes matter more than process here.",
         why:"It matters until somebody promotes the follower during a thirty-second network blip and you have two primaries."},
        {t:"The most senior engineer available.",
         why:"Seniority is not a rota. At three in the morning the question is who is on call, not who is senior."}]},
      {q:"Why is promoting the follower the step worth delaying longest?",options:[
        {t:"It is the hardest one to undo: the old primary stops being usable as a source, and anything it accepted after the split is stranded.",ok:true,
         why:"Order the steps by how reversible they are. Routing is reversible, promotion is close to not."},
        {t:"Because the follower is a few seconds behind.",
         why:"One to three seconds, which is well inside the fifteen minutes you were given. Reversibility is the harder problem."},
        {t:"Because clinics would see stale notes.",
         why:"They would see notes a few seconds old, which is the arrangement everybody agreed to."}]},
      {q:"The second region has run read-only for a year and has never taken a real failover. What breaks on the day?",options:[
        {t:"Whatever was never exercised: an expired certificate, a secret that was rotated in one region, a firewall rule, a service two versions behind.",ok:true,
         why:"Untested paths are not maintained paths. This is the argument for failing over on purpose, on a Tuesday, while everybody is awake."},
        {t:"Replication lag, grown unnoticed over the year.",
         why:"Lag is the one thing already on a dashboard. It is the unwatched parts that surprise you."},
        {t:"Capacity, because the second region is smaller.",
         why:"A real risk, and a known one you can plan for. The unknown ones are what the rehearsal is for."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:170},{id:"s2",type:"gateway",x:160,y:170},
        {id:"s3",type:"lb",x:320,y:40},{id:"s4",type:"service",x:480,y:40},
        {id:"s5",type:"db",x:680,y:20},{id:"s6",type:"lb",x:320,y:220},
        {id:"s7",type:"service",x:480,y:220},{id:"s8",type:"standby",x:680,y:200},
        {id:"s9",type:"worker",x:320,y:340},{id:"s10",type:"objstore",x:500,y:340},
        {id:"s11",type:"objstore",x:680,y:340},{id:"s12",type:"index",x:850,y:40},
        {id:"s13",type:"cache",x:850,y:200}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s6",label:""},
        {from:"s3",to:"s4",label:""},{from:"s6",to:"s7",label:""},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"writes"},
        {from:"s5",to:"s8",label:"replicates"},{from:"s7",to:"s8",label:"reads"},
        {from:"s9",to:"s5",label:"reads"},{from:"s9",to:"s10",label:"writes"},
        {from:"s4",to:"s10",label:"writes"},{from:"s10",to:"s11",label:"replicates"},
        {from:"s9",to:"s12",label:"writes"},{from:"s4",to:"s12",label:"reads"},
        {from:"s4",to:"s13",label:"reads"},{from:"s4",to:"s13",label:"writes"}]},
    debrief:"The second region is no longer a plan, it is a thing that answers requests today, which is also the only way you find out it works. What the diagram still cannot show is the sentence that matters most: who is allowed to say go, and at what number. Write that next to it."
  }],
  hints:[
  ["Fifteen minutes is shorter than any schedule. It has to be a stream.",
   "A follower copies the bad DELETE too. Keep the dump."],
  ["Sort everything in the region by what it would take to make it again.",
   "Sessions are the cheapest thing here to lose."],
  ["If a clinic knows a region's address, that is the address you cannot move.",
   "A tier you build during the incident is forty minutes you decided on months ago."]
],
  prep:{
  mins:18,
  need:[
    "RPO and RTO: how much data you may lose, and how long you may be gone. Two numbers, usually only one of them given.",
    "Why replication protects against losing a machine and backups protect against losing the data.",
    "Warm standby: a second region already running, so failover is routing rather than building.",
    "That promoting a follower is close to irreversible, and routing traffic is not."
  ],
  read:[
    {t:"Warm standby",src:"PostgreSQL",href:WARM,
     why:"What continuous replication actually is, and what its lag depends on."},
    {t:"Dumps and restores",src:"PostgreSQL",href:DUMP,
     why:"The other copy, and why four hours to restore is a number you should know before the day."},
    {t:"Static stability",src:"AWS",href:STATIC,
     why:"Why the capacity you need during a failure has to exist before it."},
    {t:"Data integrity",src:"Google SRE",href:INTEG,
     why:"The failures replication cannot help with, written by people who have had them."}
  ]
},
};
