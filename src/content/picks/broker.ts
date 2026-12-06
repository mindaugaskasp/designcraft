import type {PickSet} from "../../model/types.ts";

export const broker: PickSet = {
id:"broker",title:"Queue or log",
 blurb:"RabbitMQ hands a job to one worker. Kafka keeps the record and lets many readers pass over it.",
 mins:6,
 read:[
  {t:"What is a message broker",src:"IBM",href:"https://www.ibm.com/think/topics/message-brokers",why:"The two shapes side by side, without a vendor pitch."},
  {t:"Kafka design",src:"Apache Kafka",href:"https://kafka.apache.org/documentation/#design",why:"Why the log is a file on disk and what that buys."},
  {t:"Queues",src:"RabbitMQ",href:"https://www.rabbitmq.com/docs/queues",why:"What a queue holds and what happens after a message is taken."}
 ],
 questions:[
  {q:"Five hundred emails an hour. Each one is sent once and then it is finished. Which fits?",
   options:[
    {t:"A queue. One worker takes the job, sends the email, and the job is gone.",ok:true,
     why:"Nothing later needs to read that email again. Once it is sent, the record has no second reader."},
    {t:"A log. Keeping every sent email for seven days helps when support asks what went out.",
     why:"That is a reason to write a log line, not a reason to deliver the work through a log."},
    {t:"Either. At 500 an hour the volume decides nothing.",
     why:"The volume decides nothing, which is why the shape of the work decides instead: one worker, one job, done."}]},

  {q:"Orders must be read by billing, by the warehouse, and by a reporting job that is written next quarter. Which fits?",
   options:[
    {t:"A log. Each reader keeps its own position, and the quarter-late reader can start from the beginning.",ok:true,
     why:"This is the one thing a log does that a queue does not: the same record is read more than once, by readers that do not exist yet."},
    {t:"A queue per reader, and the producer writes the order into all three.",
     why:"Workable, and the producer now has to know every reader. The fourth one means a code change in the producer."},
    {t:"One queue. Billing, the warehouse and reporting all take from it.",
     why:"Then each order goes to whichever one takes it first. Three readers sharing a queue split the work; they do not each see it."}]},

  {q:"A job fails. What is the difference between the two?",
   options:[
    {t:"A queue can hand it back for another try and move it aside after a few. A log just leaves the reader stuck at that position.",ok:true,
     why:"Retry and dead-lettering are queue features. With a log, handling a bad record is your code's problem."},
    {t:"A log retries automatically because the record is still there.",
     why:"The record being there is not a retry. Something has to decide to read it again."},
    {t:"Neither retries. Both need a dead-letter queue.",
     why:"A broker retries and dead-letters for you. That is part of what you are paying it for."}]},

  {q:"Every change to one customer's account has to be handled in the order it happened, and there are two million customers. What gives you that?",
   options:[
    {t:"Partition the log by customer id. One partition is ordered, and one reader handles it at a time.",ok:true,
     why:"Order holds inside a partition, not across the topic. The key you partition by is the unit of ordering you get."},
    {t:"Any log. Records come out in the order they went in.",
     why:"Within one partition, yes. Across partitions there is no order, and a topic usually has several."},
    {t:"A queue with one worker.",
     why:"Order for every customer at the price of one worker for all two million. A real answer at low volume, a dead end here."}]},

  {q:"Thirty jobs a day, one service, a Postgres database already running. What is the honest answer?",
   options:[
    {t:"A table with a status column. Thirty rows a day does not pay for a broker to run and watch.",ok:true,
     why:"A broker is a service to deploy, monitor and upgrade. At this volume the table costs nothing and you already back it up."},
    {t:"A queue. Starting with the right tool avoids a migration later.",
     why:"The migration is one afternoon if it ever comes. The broker is forever."},
    {t:"A log, so the job history is kept.",
     why:"The table keeps the history too, and you can query it with SQL."}]}
 ],
};
