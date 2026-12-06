import type {Challenge} from "../../model/types.ts";
import {MS, PG} from "../links.ts";

const OWASP = "https://owasp.org/API-Security/editions/2023/en/0x11-t10/";
const SECRETS = "https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html";

/* The last junior exercise. Every block has been introduced by now, so the
 * work is not learning a component: it is noticing three doors on a diagram
 * that nobody meant to leave open. */
export const openDoors: Challenge = {
  id:"open-doors",title:"Doors you left open",tags:["secrets","blast radius","one way in"],
  blurb:"The app ships with your database password in it, the partner was given a login, and the reminder job can write to everything. Three diagrams, three doors.",
  system:"Salon bookings",
  premise:"A chain of salons wanted a booking app. Five hundred customers, ninety bookings a day, a text to confirm each one.",
  concepts:[
    {name:"Anything in the client is public",text:"An app on a phone is a file anyone can download and open. A key compiled into it is a key you published, however it was stored. The only fix is for the key to live somewhere the user never gets a copy of.",
     link:{label:"OWASP: Secrets management",href:SECRETS}},
    {name:"One way in",text:"Every address reachable from the internet is something to keep patched, watched and authenticated. Two doors is twice the work and the second one is the one nobody remembers.",
     link:{label:"Azure patterns: Gateway routing",href:MS+"gateway-routing"}},
    {name:"Blast radius",text:"You cannot stop every credential leaking. You can decide in advance how far each one gets. The question to ask of any component is what it would cost you if somebody else were holding its login.",
     link:{label:"OWASP API Security Top 10",href:OWASP}}
  ],
  /* The broken diagram the exercise starts on: the app holds both keys. */
  seed:{blocks:[{id:"b1",type:"client",x:40,y:180},{id:"b2",type:"db",x:470,y:60},
      {id:"b3",type:"external",x:470,y:300}],
    edges:[{from:"b1",to:"b2",label:"reads"},{from:"b1",to:"b3",label:"sends"}]},
  stages:[
  {
    name:"Make it work",xp:35,judgeWeight:0.45,
    ask:"Take the keys out of the app. Somebody pulled them out of the download and spent four thousand pounds of texts.",
    scenario:"A booking app for a chain of salons. The phone app queries the bookings table with a database password compiled into it, and texts the confirmation by calling the SMS provider with your account key. Somebody pulled both keys out of the downloaded app in an afternoon and spent four thousand pounds of texts.",
    numbers:[["Users","500"],["Bookings","90 / day"],["Texts","90 / day"],["Keys in the app bundle","2"],["Texts bought by a stranger","£4,100"],["Changing a key today","a new app release"]],
    constraint:"Nothing the user can download holds a credential. Every key lives on a machine you control.",
    allowed:["client","service","db","external"],
    checks:[
      {id:"front",w:2,label:"The app talks to a service of yours.",test:function(g){return g.edge("client","service");}},
      {id:"read",w:2,label:"The service reads the bookings, not the app.",test:function(g){return g.edge("service","db","reads");}},
      {id:"write",w:2,label:"The service writes the bookings.",test:function(g){return g.edge("service","db","writes");}},
      {id:"sms",w:2,label:"The service holds the provider key and makes the call.",
        why:"The key moves from a file half a million people can download to one process you can change in a deploy.",
        link:{label:"Secrets management",href:SECRETS},
        test:function(g){return g.edge("service","external","sends");}},
      {id:"answer",w:1,label:"The app gets an answer.",test:function(g){return g.edge("service","client");}}
    ],
    traps:[
      {id:"appcalls",hard:true,label:"The app does not call the SMS provider itself.",
        test:function(g){return !g.edge("client","external");},
        detail:function(){return "That arrow is the stolen key. Whatever the app sends it with, the user has a copy.";}}
    ],
    review:[
      {q:"The key was in an encrypted string in the app, not in plain text. Why did that not help?",options:[
        {t:"The app has to decrypt it to use it, so the way to decrypt it is in the app too.",ok:true,
         why:"Obfuscation buys you an afternoon of somebody's time. It does not change who holds the secret."},
        {t:"The encryption was weak. A stronger cipher would have held.",
         why:"The cipher was never the weak part. The key to it shipped alongside."},
        {t:"The key was in the app bundle rather than the device keychain.",
         why:"The keychain protects it from other apps on that phone. It does not protect it from the phone's owner."}]},
      {q:"The app now calls your service. What does that change on the day the SMS key leaks again?",options:[
        {t:"You replace it in one deploy, and nobody has to install anything.",ok:true,
         why:"How fast a secret can be replaced is most of what makes it survivable. A key you can only change in an app release is a key you are stuck with."},
        {t:"Nothing. A leaked key is a leaked key.",
         why:"The leak is the same; what it costs you is not. One is an afternoon, the other is a release and a month of old versions."},
        {t:"The provider can tell your service and the app apart, so they can block one.",
         why:"They see one account either way. The difference is on your side."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:20,y:180},{id:"s2",type:"service",x:230,y:180},
        {id:"s3",type:"db",x:470,y:60},{id:"s4",type:"external",x:470,y:300}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s2",to:"s3",label:"reads"},{from:"s2",to:"s3",label:"writes"},
        {from:"s2",to:"s4",label:"sends"}]},
    debrief:"Four blocks, and the two arrows that mattered are the ones that are gone. Both keys now live in one process you can redeploy in a minute, which is the whole of what you bought."
  },
  {
    name:"Make it scale",xp:75,
    ask:"Every way into the data should be one somebody chose. Two of them are not.",
    scenario:"Forty thousand users. Staff got a booking admin tool, which went live on its own address because that was quickest. A partner who sells gift vouchers asked for booking counts and was given a read-only database login, because that was quickest too. Neither is on any diagram.",
    numbers:[["Users","40,000"],["Bookings","6,000 / day"],["Addresses on the internet","2"],["Outsiders with a database login","1"],["Admin tool authentication","its own"],["Last security review","never"]],
    constraint:"One way in from outside. Nobody outside your network holds a login to your data.",
    allowed:["client","gateway","service","db","external"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"Customers come in through one front door.",test:function(g){return g.edge("client","gateway");}},
      {id:"fan",w:2,label:"That door reaches both the customer service and the admin one.",
        why:"Two services is fine. Two addresses on the internet is two of everything: patching, certificates, authentication, and somewhere for a mistake to hide.",
        link:{label:"Gateway routing",href:MS+"gateway-routing"},
        test:function(g){return g.count("service")>=2&&g.edgeCount("gateway","service")>=2;},
        near:function(g){return g.count("service")<2?"The admin tool is a second service. Draw it.":"";}},
      {id:"partner",w:2,label:"The partner comes in through the same door as everyone else.",
        why:"Then their access is a rule you can read, change and switch off, rather than a password in somebody's email.",
        link:{label:"API Security Top 10",href:OWASP},
        test:function(g){return g.edge("external","gateway");}},
      {id:"read",w:2,label:"Services read the database.",test:function(g){return g.edge("service","db","reads");}},
      {id:"write",w:2,label:"Services write the database.",test:function(g){return g.edge("service","db","writes");}},
      {id:"sms",w:1,label:"Confirmations still go out through the provider.",test:function(g){return g.edge("service","external","sends");}},
      {id:"answer",w:1,label:"The front door answers the app.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"partnerdb",hard:true,label:"No outsider holds a login to your database.",
        test:function(g){return !g.edge("external","db")&&!g.edge("external","replica");},
        detail:function(){return "The arrow from the partner to the database is the door. Everything they may see should be something your code decided to show them.";}},
      {id:"ownaddress",label:"No service has an address of its own on the internet.",
        test:function(g){return !g.edge("client","service");},
        detail:function(){return "A service the app can reach without passing the front door is a second front door.";}}
    ],
    review:[
      {q:"The partner's login was read-only on one view. What is still wrong with it?",options:[
        {t:"It is a standing credential against your data that your code never sees used, so nothing of yours can limit, log or revoke it in a hurry.",ok:true,
         why:"Read-only bounds the damage. It does not give you a way to notice, slow down or shut off whoever is holding it."},
        {t:"A view can be joined against other tables, so read-only is not really limited.",
         why:"Not without rights on those tables. The problem is the standing access, not the view."},
        {t:"Database protocols are not encrypted by default, so the data crosses the internet in the clear.",
         why:"Usually configurable, and often already on. It would be one more thing wrong rather than the thing."}]},
      {q:"The admin tool is only used by eleven staff on the office network. Does it still need to be behind the door?",options:[
        {t:"Yes. It is the service with the most dangerous actions, and “only staff use it” is a habit rather than a control.",ok:true,
         why:"The address is public whether or not the users are. An admin tool is exactly the thing worth being strict about."},
        {t:"No. Restricting it to the office addresses is simpler and achieves the same thing.",
         why:"Closer than nothing, and it breaks the moment one of the eleven works from home, which is when somebody opens it up again."},
        {t:"No. Eleven users will not attract attention.",
         why:"Nothing about this is targeted. The scanners find the address, not the company."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:40},{id:"s2",type:"gateway",x:200,y:120},
        {id:"s3",type:"service",x:400,y:40},{id:"s4",type:"service",x:400,y:200},
        {id:"s5",type:"db",x:620,y:120},{id:"s6",type:"external",x:400,y:330},
        {id:"s7",type:"external",x:16,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s7",to:"s2",label:""},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"writes"},
        {from:"s3",to:"s6",label:"sends"}]},
    debrief:"Nothing was added that the business asked for, and two doors closed. The partner now gets exactly what a piece of your code decided to give them, and the admin tool is no longer a second address for somebody to find."
  },
  {
    name:"Keep it running",xp:100,
    ask:"A contractor's laptop went missing with the deploy credentials on it. Work out what each part of this could reach.",
    scenario:"A contractor's laptop went missing with the deploy credentials on it. The review asks one question about each component: if somebody else were holding its login, what could they do? The reminder job is the worst answer. It only sends texts, and its login can read and write every table.",
    numbers:[["Reminders","6,000 / day"],["What the job needs","read bookings"],["What its login allows","read and write everything"],["Components sharing that login","4"],["Time to change it","unknown"],["Tables it has touched","2"]],
    constraint:"Each component reaches only what it uses. The reminder job never writes.",
    allowed:["client","gateway","service","db","replica","queue","worker","external","dlq"],
    tolerated:["standby"],
    checks:[
      {id:"front",w:2,label:"The front door and both services are still there.",
        test:function(g){return g.edge("client","gateway")&&g.count("service")>=2;}},
      {id:"write",w:2,label:"The services still own the writes.",test:function(g){return g.edge("service","db","writes");}},
      {id:"follower",w:2,label:"A follower of the primary exists.",
        why:"It is what gives the reminder job somewhere to read that is not the machine taking bookings.",
        link:{label:"High availability",href:PG+"high-availability.html"},
        test:function(g){return g.edge("db","replica","replicates");}},
      {id:"wread",w:2,label:"The reminder job reads the follower.",
        why:"Reading a follower is a smaller permission than reading the primary, and it keeps six thousand scans off the machine customers are booking on.",
        link:{label:"API Security Top 10",href:OWASP},
        test:function(g){return g.edge("worker","replica","reads");},
        near:function(g){return g.edge("worker","db","reads")?"The job reads the primary. It only needs a copy, and a copy is the smaller key.":"";}},
      {id:"queued",w:2,label:"Reminders are queued rather than sent from the request.",
        test:function(g){return g.edge("service","queue","enqueue")&&g.link("queue","worker");}},
      {id:"sms",w:2,label:"The job is what talks to the SMS provider.",test:function(g){return g.edge("worker","external","sends");}},
      {id:"answer",w:1,label:"The front door still answers the app.",test:function(g){return g.edge("gateway","client");}}
    ],
    traps:[
      {id:"workerwrite",hard:true,label:"The reminder job cannot write to the primary.",
        test:function(g){return !g.edge("worker","db");},
        detail:function(){return "Any arrow from the job to the primary is the permission the review was about. It sends texts.";}},
      {id:"partnerdb",label:"No outsider holds a login to your data.",
        test:function(g){return !g.edge("external","db")&&!g.edge("external","replica");}}
    ],
    review:[
      {q:"Why is “what could this login do” a better question than “how did they get in”?",options:[
        {t:"You will not prevent every way in, and you decide the answer to the first question in advance, on a normal Tuesday.",ok:true,
         why:"Entry is partly luck. Blast radius is entirely design, and it is the half you control."},
        {t:"The way in is usually impossible to establish after the fact.",
         why:"Often it is, with logs. Both questions are worth asking; only one of them you can answer before the incident."},
        {t:"Because the way in is almost always phishing, so there is nothing to learn.",
         why:"It often is, and knowing that still leaves you to decide what the stolen session could reach."}]},
      {q:"Somebody suggests one login per component is too much to manage. What is the honest reply?",options:[
        {t:"It is more to manage, and the shared one is why a texting job can empty the bookings table.",ok:true,
         why:"Name the cost rather than denying it. Four components on one credential means the smallest of them sets the blast radius for all four."},
        {t:"It is no extra work once you have a secrets manager.",
         why:"There is less than people fear and more than none: rotation, naming, and somebody owning the list."},
        {t:"The database can tell the components apart by connection, so one login is enough.",
         why:"It can log which connection did what. It cannot refuse the write, which is the part that mattered."}]},
      {q:"The job now reads a follower. What has that not fixed?",options:[
        {t:"A stolen reminder login still reads every booking in the business, just from a copy.",ok:true,
         why:"Writes were the sharp edge and the read is still wide. The next step is a login scoped to the columns the job actually uses."},
        {t:"Nothing. Read-only on a follower is as small as the permission gets.",
         why:"It is smaller. Reading six thousand customers' phone numbers is not small."},
        {t:"The follower can lag, so reminders can go out against stale bookings.",
         why:"True and minor: a booking cancelled in the last few seconds. It is not the security answer."}]}
    ],
    solution:{blocks:[{id:"s1",type:"client",x:16,y:30},{id:"s2",type:"gateway",x:180,y:110},
        {id:"s3",type:"service",x:360,y:30},{id:"s4",type:"service",x:360,y:170},
        {id:"s5",type:"db",x:560,y:110},{id:"s6",type:"replica",x:560,y:250},
        {id:"s7",type:"queue",x:180,y:250},{id:"s8",type:"worker",x:360,y:330},
        {id:"s9",type:"external",x:560,y:370},{id:"s10",type:"external",x:16,y:250}],
      edges:[{from:"s1",to:"s2",label:""},{from:"s2",to:"s1",label:"returns"},
        {from:"s10",to:"s2",label:""},
        {from:"s2",to:"s3",label:""},{from:"s2",to:"s4",label:""},
        {from:"s3",to:"s5",label:"reads"},{from:"s3",to:"s5",label:"writes"},
        {from:"s4",to:"s5",label:"reads"},{from:"s4",to:"s5",label:"writes"},
        {from:"s5",to:"s6",label:"replicates"},
        {from:"s3",to:"s7",label:"enqueue"},{from:"s7",to:"s8",label:"consumes"},
        {from:"s8",to:"s6",label:"reads"},{from:"s8",to:"s9",label:"sends"}]},
    debrief:"The texting job can no longer change a booking, and it reads a copy rather than the machine customers are booking on. Nothing here stops a laptop being stolen. It decides what the next stolen laptop is worth, which is the only half of that you own."
  }],
  hints:[
  ["Both arrows leaving the app are the exercise. Something of yours has to stand between them.",
   "Two keys, one place to keep them."],
  ["The admin tool is a second service, and it should not have a second address.",
   "The partner is an outsider who needs an answer, not a login."],
  ["The reminder job needs to read bookings. Nothing else.",
   "A follower is a smaller key than the primary, and it keeps the scans off the booking machine."]
],
  prep:{
  mins:12,
  need:[
    "Anything shipped to a user's device is readable by that user, including keys, however they are stored or obfuscated.",
    "A credential's worth is how far it reaches and how fast you can replace it, not how long it is.",
    "Least privilege: every component gets the smallest access that lets it do its job, decided before anything goes wrong.",
    "One way in from outside means one place to patch, authenticate and watch."
  ],
  read:[
    {t:"OWASP API Security Top 10",src:"OWASP",href:OWASP,
     why:"The ten ways APIs are broken into. Broken object level authorisation is first for a reason."},
    {t:"Secrets management",src:"OWASP",href:SECRETS,
     why:"Where a key should live, how it gets there, and how it is replaced."},
    {t:"Gateway routing",src:"Microsoft",href:MS+"gateway-routing",
     why:"One address in front of several services, and what the front door is for beyond routing."},
    {t:"Valet key",src:"Microsoft",href:MS+"valet-key",
     why:"Handing out access that is narrow and expires, instead of a credential that does not."}
  ]
},
};
