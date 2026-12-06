import type {PickSet} from "../../model/types.ts";
import {PG} from "../links.ts";

export const replication: PickSet = {
id:"replication",title:"Replication, and the log underneath it",
 blurb:"A replica does not re-run your queries. It replays a log of what the primary already decided.",
 mins:10,
 read:[
  {t:"Write-Ahead Logging",src:"PostgreSQL",href:PG+"wal-intro.html",
   why:"The log every durable database keeps, and why it exists before replication is mentioned."},
  {t:"Logical replication",src:"PostgreSQL",href:PG+"logical-replication.html",
   why:"Shipping rows rather than disk pages, and what that makes possible."},
  {t:"Debezium architecture",src:"Debezium",href:"https://debezium.io/documentation/reference/stable/architecture.html",
   why:"The same log, read by something that is not a database, to feed caches, search and other services."},
  {t:"Replication",src:"Kleppmann",href:"https://dataintensive.net/",
   why:"Chapter 5 is the long version of every question in this set."}
 ],
 questions:[
  {q:"The primary applies an UPDATE that touches 400 rows. What reaches the replica?",
   options:[
    {t:"Entries from the log the primary already wrote for durability, describing the change it made.",ok:true,
     why:"The log exists first, so the database can survive a crash. Replication is a second reader of it, which is why it costs so little to turn on."},
    {t:"The SQL statement, which the replica runs against its own copy.",
     why:"Some systems can do this and most moved away from it, because NOW(), random ids and non-deterministic functions drift apart."},
    {t:"A periodic diff of the changed pages.",
     why:"Nothing has to diff anything. The record of what changed was written as it happened."}]},

  {q:"Statement-based and row-based logging. What is the practical difference?",
   options:[
    {t:"A statement is small but has to mean the same thing twice; a row image is bigger and leaves nothing to interpret.",ok:true,
     why:"Row-based is the default now because correctness beat bandwidth. One UPDATE touching a million rows is where you feel the cost."},
    {t:"Row-based keeps the schema in step, statement-based does not.",
     why:"Neither carries your schema. A mismatched schema breaks both, in different ways."},
    {t:"Statement-based supports more storage engines.",
     why:"Not the distinction. The deciding factor is whether re-execution gives the same answer."}]},

  {q:"Your replication is asynchronous. The primary's disk dies. What have you lost?",
   options:[
    {t:"Everything committed on the primary that had not reached a replica yet, with no way to list it.",ok:true,
     why:"Asynchronous means the commit was confirmed to the client before anyone else had it. That window is your data loss, and it is usually measured in seconds."},
    {t:"Nothing, if a replica is promoted quickly enough.",
     why:"Speed of promotion limits downtime. It does not recover writes that never left the dead machine."},
    {t:"Only writes from the last checkpoint.",
     why:"Checkpoints are about the primary's own recovery. The replica is behind by whatever the network and its own apply rate left behind."}]},

  {q:"Semi-synchronous replication waits for one replica to acknowledge. What did you buy, and what did you pay?",
   options:[
    {t:"A commit is on two machines before the client hears yes, and every write now waits for the slower of the two.",ok:true,
     why:"You moved the loss window to near zero and tied your write latency, and your availability, to the replica."},
    {t:"The replica is now guaranteed to be up to date for reads.",
     why:"It has received the log. Applying it is a separate step, so reads can still be behind."},
    {t:"Failover becomes automatic.",
     why:"Unrelated. Deciding to promote is a separate mechanism with its own split-brain problems."}]},

  {q:"A user saves their profile and the next page shows the old name. What happened?",
   options:[
    {t:"The write went to the primary, the read went to a replica that had not applied it yet.",ok:true,
     why:"Read-after-write is the first thing replica reads break. The usual fix is to send that user's reads to the primary for a short window."},
    {t:"The cache was not invalidated.",
     why:"A cache would do this too. With a replica in the picture, the lag is the simpler explanation and needs no cache to exist."},
    {t:"The write did not commit.",
     why:"Then the primary would show the old name too."}]},

  {q:"One replica is twenty minutes behind and the others are fine. What is the likely cause?",
   options:[
    {t:"It is applying the log in a single stream and one long transaction, or one slow disk, is holding the whole queue.",ok:true,
     why:"Replay is far more serial than the primary's own work. One heavy statement on the primary becomes one heavy statement at a time on the replica."},
    {t:"The network between them is saturated.",
     why:"Worth checking, and it would normally show as a receive backlog rather than an apply backlog."},
    {t:"It is serving too many read queries.",
     why:"Reads compete for CPU and I/O, and rarely on their own produce twenty minutes."}]},

  {q:"Physical replication copies disk pages. Logical replication sends rows. What does the second one let you do?",
   options:[
    {t:"Replicate between different major versions, send only some tables, and feed things that are not that database.",ok:true,
     why:"Pages are tied to the exact on-disk format. Rows are not, which is how upgrades with minutes of downtime and change-data-capture both work."},
    {t:"Replicate without the primary keeping a log.",
     why:"The log is still the source. Logical replication decodes it."},
    {t:"Guarantee the replica stays in step under load.",
     why:"Decoding adds work. It is usually the one that falls behind first."}]},

  {q:"You want your search index updated when an order changes. Why read the database log rather than write to both?",
   options:[
    {t:"The log already holds every committed change, in order, including the ones your code did not know it was making.",ok:true,
     why:"Writing to both leaves two systems that can disagree whenever the second write fails. Reading the log means there is one source and the index is derived from it."},
    {t:"It is faster than an extra write in the request.",
     why:"It is, and the reason to choose it is correctness, not latency."},
    {t:"It avoids needing a queue.",
     why:"There is still a stream between them, and it behaves like a queue."}]},

  {q:"Someone argues the nightly backup can be dropped because there are three replicas. What is wrong with that?",
   options:[
    {t:"A replica copies your mistakes in seconds. A DROP TABLE is on all three before anyone notices.",ok:true,
     why:"Replicas protect against a machine dying. Backups protect against a change you wish you had not made, which is the more common disaster."},
    {t:"Replicas are not consistent enough to restore from.",
     why:"They are, as of some point in time. That is not the problem with this plan."},
    {t:"Backups compress better and cost less.",
     why:"True and beside the point."}]}
 ],
};
