import type {PickSet} from "../../model/types.ts";

export const exchanges: PickSet = {
id:"exchanges",title:"Where RabbitMQ sends a message",
 blurb:"The exchange decides which queues get a copy. There are four kinds and they answer different questions.",
 mins:6,
 read:[
  {t:"Exchanges",src:"RabbitMQ",href:"https://www.rabbitmq.com/tutorials/amqp-concepts",why:"The four types, with the routing rules written out."},
  {t:"Topic exchange tutorial",src:"RabbitMQ",href:"https://www.rabbitmq.com/tutorials/tutorial-five-python",why:"Pattern matching on routing keys, with worked examples."}
 ],
 questions:[
  {q:"One queue for PDF jobs, one for image jobs. The producer knows which kind each job is. Which exchange?",
   options:[
    {t:"Direct. The routing key is \"pdf\" or \"image\", and each queue binds to its own key.",ok:true,
     why:"An exact match on a known key is what direct does, and nothing simpler is needed."},
    {t:"Topic, so a third kind can be added later without changing the producer.",
     why:"A new kind means a new queue and a new binding either way. Topic earns its place when one message matches several patterns."},
    {t:"Fanout, with each consumer ignoring the jobs that are not for it.",
     why:"Then both queues hold every job and each worker throws half away. The work doubles for no gain."}]},

  {q:"An order is placed. Billing, the warehouse and the audit log each need their own copy. Which exchange is built for that?",
   options:[
    {t:"Fanout. Every bound queue gets a copy and the routing key is ignored.",ok:true,
     why:"Three readers that all want everything is exactly the case fanout is for."},
    {t:"Direct with the routing key \"order\", and all three queues bound to it.",
     why:"That does work. It is fanout with an extra step, and the key implies a choice that is not being made."},
    {t:"Three direct exchanges, one per consumer.",
     why:"Three exchanges to express one broadcast. The producer now publishes three times."}]},

  {q:"Queues want things like \"every event from the EU region\" or \"every payment event, any region\". Which exchange is built for that?",
   options:[
    {t:"Topic. Keys like \"eu.payment.captured\", and bindings like \"eu.#\" or \"*.payment.*\".",ok:true,
     why:"One message matching several patterns at once is the thing topic does and the others cannot."},
    {t:"Direct, with a routing key for every combination.",
     why:"Two regions and five event types is ten keys, and every queue has to bind to all the ones it cares about."},
    {t:"Headers, with region and event type as header fields.",
     why:"That works and is slower, because matching reads a table instead of a string. Headers is for choices that are not strings at all."}]},

  {q:"A message is published to a direct exchange with a routing key that no queue is bound to. What happens?",
   options:[
    {t:"It is dropped, unless the publisher asked to be told or an alternate exchange is set.",ok:true,
     why:"An exchange is not storage. With nowhere to route, the message is gone, silently by default."},
    {t:"It waits in the exchange until a queue binds to that key.",
     why:"Exchanges hold nothing. Only queues hold messages."},
    {t:"It goes to the dead-letter queue.",
     why:"Dead-lettering happens to messages already in a queue. This one never reached one."}]},

  {q:"Every service in the system publishes to one topic exchange with a key naming the event. What goes wrong first?",
   options:[
    {t:"Nobody can say who listens to what, so no event can safely change shape.",ok:true,
     why:"The broker will not tell you who is bound to a pattern. The coupling is still there; it is just no longer visible."},
    {t:"The exchange becomes a throughput bottleneck.",
     why:"Routing is cheap. One exchange handles far more than most systems produce."},
    {t:"Pattern matching gets slow once there are many bindings.",
     why:"Measurable at thousands of bindings, and not what bites a team first."}]}
 ],
 draw:{
  name:"Fan out one event",
  goal:"One order, three teams that each need it.",
  scenario:"Billing charges the card, the warehouse picks the item, and an audit job writes down what happened. Today the service calls all three in turn, so a warehouse outage fails the order.",
  numbers:[["Orders","4,000 / day"],["Readers today","3"],["Readers next quarter","nobody knows"],["Warehouse outage last month","26 minutes"]],
  constraint:"The service publishes once and does not know who is listening.",
  allowed:["service","exchange","queue","worker"],
  seed:{blocks:[{id:"b1",type:"service",x:40,y:190}],edges:[]},
  checks:[
   {id:"ex",w:2,label:"An exchange stands between the service and the readers.",
    why:"It is the piece that lets a fourth reader arrive without the service changing.",
    test:function(g){return g.has("exchange");}},
   {id:"pub",w:2,label:"The service publishes to the exchange.",
    test:function(g){return g.edge("service","exchange");}},
   {id:"once",w:2,label:"It publishes once, not once per reader.",
    why:"Publishing three times puts the list of readers back inside the service.",
    test:function(g){return g.edgeCount("service","exchange")<=1;},
    near:function(g){return g.edgeCount("service","exchange")>1?"There is more than one publish arrow out of the service.":"";}},
   {id:"three",w:2,label:"Three queues, one per reader.",
    why:"Readers that share a queue split the messages between them instead of each seeing all of them.",
    test:function(g){return g.count("queue")>=3;}},
   {id:"bound",w:2,label:"The exchange feeds every queue.",
    test:function(g){return g.everyOf("queue",function(id){return g.anyLink(id,"exchange");});},
    near:function(g){return g.has("queue")?"A queue nothing is bound to never receives anything.":"";}},
   {id:"consume",w:2,label:"Each queue has its own consumer.",
    test:function(g){return g.count("worker")>=3&&g.everyOf("worker",function(id){return g.anyLink(id,"queue");});}},
   {id:"nodirect",w:1,label:"The service does not call the readers itself.",
    test:function(g){return !g.edge("service","worker");}}
  ],
  traps:[
   {id:"shared",label:"No single queue shared by all three readers.",
    test:function(g){return !(g.count("worker")>=2&&g.count("queue")<2);}}
  ],
  solution:{blocks:[{id:"s1",type:"service",x:30,y:190},{id:"s2",type:"exchange",x:225,y:190},
    {id:"s3",type:"queue",x:420,y:40},{id:"s4",type:"queue",x:420,y:190},{id:"s5",type:"queue",x:420,y:340},
    {id:"s6",type:"worker",x:620,y:40},{id:"s7",type:"worker",x:620,y:190},{id:"s8",type:"worker",x:620,y:340}],
   edges:[{from:"s1",to:"s2",label:"sends"},
    {from:"s2",to:"s3",label:"fan-out"},{from:"s2",to:"s4",label:"fan-out"},{from:"s2",to:"s5",label:"fan-out"},
    {from:"s3",to:"s6",label:"consumes"},{from:"s4",to:"s7",label:"consumes"},{from:"s5",to:"s8",label:"consumes"}]},
  debrief:"The exchange is the only part that knows who listens, and it is configuration rather than code. A fourth reader is a new queue and a binding, with nothing redeployed."
 },
};
