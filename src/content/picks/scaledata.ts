import type {PickSet} from "../../model/types.ts";

export const scaledata: PickSet = {
id:"scaledata",title:"Replicas, failover and shards",
 blurb:"Three different answers to three different problems. Picking the wrong one adds a machine and fixes nothing.",
 mins:6,
 read:[
  {t:"Data partitioning",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning",why:"What sharding buys and what it takes away."},
  {t:"High availability",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/high-availability.html",why:"Replication, standbys and failover from the database's own side."}
 ],
 questions:[
  {q:"Reads are 95% of the traffic and the primary is at 80% CPU. What helps?",
   options:[
    {t:"A read replica, with read queries pointed at it.",ok:true,
     why:"Read load is the one problem a replica actually removes from the primary."},
    {t:"Sharding by customer id.",
     why:"That splits writes and data size. Every shard still carries its own share of the reads."},
    {t:"A bigger primary.",
     why:"A fair answer for one more year, and it buys time rather than changing the shape."}]},

  {q:"Writes are 90% of the traffic and the primary is at 80% CPU. What helps?",
   options:[
    {t:"Sharding, so each machine takes a slice of the writes.",ok:true,
     why:"Every replica applies every write. Only splitting the data splits the write load."},
    {t:"More read replicas.",
     why:"Each new replica is another machine replaying all of those writes. It adds load rather than removing it."},
    {t:"A failover replica, so writes can move there under pressure.",
     why:"It takes writes only after a failover, and then it is the primary and the problem is unchanged."}]},

  {q:"What is the difference between a read replica and a failover replica?",
   options:[
    {t:"What you do with it. One answers reads; the other waits to be promoted. Often the same machine, two jobs.",ok:true,
     why:"Both follow the primary. Whether you also send it reads is the choice, and loading the one you plan to promote means the failover lands on a busy machine."},
    {t:"A failover replica copies the whole machine; a read replica copies the data.",
     why:"Both follow the data. Disk-level copies are a third thing and rarer."},
    {t:"A failover replica sits in another region; a read replica sits in the same one.",
     why:"Either can be either. Where it sits is a separate decision from what it is for."}]},

  {q:"A read replica is three seconds behind. A user saves a profile and the next page shows the old name. What is the fix?",
   options:[
    {t:"Read from the primary just after a write by that user, and from the replica otherwise.",ok:true,
     why:"The staleness is real and only matters to the person who just wrote. Route that narrow case to the primary."},
    {t:"Send every read to the primary.",
     why:"That removes the problem and the replica's reason to exist."},
    {t:"Make replication synchronous.",
     why:"Then every write waits for the replica, and a slow replica becomes a slow site."}]},

  {q:"You are sharding orders. What matters most about the shard key?",
   options:[
    {t:"That the queries you actually run can reach one shard with it.",ok:true,
     why:"A key that spreads data evenly but is in none of your queries means every query asks every shard."},
    {t:"That it spreads rows evenly across shards.",
     why:"Necessary, and not sufficient. A random key spreads perfectly and makes every query a fan-out."},
    {t:"That it never changes for a given row.",
     why:"True and worth having, because a changed key means moving the row. It is still second to whether queries can use it."}]},

  {q:"When is sharding the wrong move, even though the database is struggling?",
   options:[
    {t:"When one index, one query rewrite or one cache would have done it.",ok:true,
     why:"Sharding costs you cross-shard joins, global uniqueness and a rebalancing job, forever. It is the last tool, not the first."},
    {t:"When the data is under a terabyte.",
     why:"Size is a weak signal. Plenty of smaller databases need splitting and plenty of larger ones do not."},
    {t:"When the team has not used it before.",
     why:"A reason to be careful, not a reason to rule it out."}]}
 ],
};
