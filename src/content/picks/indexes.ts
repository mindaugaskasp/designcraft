import type {PickSet} from "../../model/types.ts";
import {PG} from "../links.ts";

export const indexes: PickSet = {
id:"indexes",title:"Indexes, B-trees, and when they stop helping",
 blurb:"A B-tree turns a scan of a hundred million rows into four page reads. It also makes every write do more work.",
 mins:10,
 read:[
  {t:"Index types",src:"PostgreSQL",href:PG+"indexes-types.html",
   why:"B-tree, hash, GiST, GIN and BRIN, each with the queries it is for."},
  {t:"Use The Index, Luke",src:"Winand",href:"https://use-the-index-luke.com/",
   why:"The free book on this. Start with the chapter on the leftmost prefix."},
  {t:"Database Internals",src:"Petrov",href:"https://www.databass.dev/",
   why:"What the pages look like on disk, and why B-trees and LSM trees make opposite trades."},
  {t:"MVCC introduction",src:"PostgreSQL",href:PG+"mvcc-intro.html",
   why:"Why an UPDATE can leave old row versions behind, and what that costs every index on the table."}
 ],
 questions:[
  {q:"A table has 100 million rows and a B-tree index on email. Roughly how many page reads to find one address?",
   options:[
    {t:"About four. Each page holds hundreds of keys, so the tree is only a few levels deep.",ok:true,
     why:"The branching factor is what makes it work. Depth grows like the logarithm of the rows in a base of several hundred, so it barely grows at all."},
    {t:"About twenty-seven, one per level of a binary tree.",
     why:"That is a binary tree. A B-tree node is a whole disk page with many keys in it, which is the entire point."},
    {t:"One, because the index maps the value straight to a location.",
     why:"That is a hash index. A B-tree is ordered, and the ordering is what you get in exchange for the extra reads."}]},

  {q:"What does adding an index cost?",
   options:[
    {t:"Every insert, update and delete of an indexed column now maintains a second structure, and the table takes more disk.",ok:true,
     why:"Six indexes on a hot table means six trees to keep in order on every write. It is the cost people forget because reads got faster."},
    {t:"Reads of unindexed columns get slower.",
     why:"They are unaffected. The planner either uses an index or it does not."},
    {t:"Only disk. The write cost is absorbed by the write-ahead log.",
     why:"The log makes it durable, not free. The index pages have to be found, changed and written too."}]},

  {q:"You have an index on (customer_id, created_at). Which query does it fail to help?",
   options:[
    {t:"WHERE created_at > '2026-01-01', with no customer named.",ok:true,
     why:"The tree is sorted by customer first. Without that column you have no place to start, so the index is a whole second table to scan."},
    {t:"WHERE customer_id = 7 ORDER BY created_at DESC.",
     why:"This is the case the index was built for: find the customer, then walk their rows in order."},
    {t:"WHERE customer_id = 7.",
     why:"The leftmost column alone is fine. The rest of the key just sits there unused."}]},

  {q:"There is an index on status, and the planner ignores it for WHERE status = 'active'. Why?",
   options:[
    {t:"Most rows are active, so following the index and then fetching each row costs more than reading the table straight through.",ok:true,
     why:"An index is a detour that pays off when it eliminates most of the table. Past roughly a tenth of the rows, sequential reading wins."},
    {t:"Text columns cannot use a B-tree efficiently.",
     why:"They can. Ordering strings is ordinary work for a B-tree."},
    {t:"The statistics are stale and need refreshing.",
     why:"Worth checking, and here the planner is probably right."}]},

  {q:"SELECT total FROM orders WHERE customer_id = 7 is slow even with an index on customer_id. What would fix it?",
   options:[
    {t:"Put total into the index as well, so the answer is read from the index without touching the table.",ok:true,
     why:"An index-only scan skips the random fetch per matching row, which is where the time went when a customer has thousands."},
    {t:"Add a second index on total.",
     why:"Nothing in the query filters on total, so that index has no way in."},
    {t:"Increase the cache size so the table pages stay in memory.",
     why:"It helps, and it treats the symptom. The row fetches are still happening."}]},

  {q:"Searching product descriptions with LIKE '%chair%' does not use the B-tree on that column. What is the reason?",
   options:[
    {t:"The tree is ordered by the start of the string, and a leading wildcard gives it no prefix to seek to.",ok:true,
     why:"Ordering is the whole mechanism. 'chair%' works; '%chair' has nowhere to begin."},
    {t:"LIKE is not an indexable operator.",
     why:"It is, for anchored patterns. The wildcard position is what matters."},
    {t:"Text columns need a separate full-text column type.",
     why:"For real search, yes, and the reason is the same one: a different structure, not a different type."}]},

  {q:"When is a B-tree the wrong structure?",
   options:[
    {t:"When you want the words inside a document, not the document's order. That is an inverted index, which maps each word to the rows containing it.",ok:true,
     why:"Full-text search, tags and arrays all need the same thing: a key per value inside the column, which an ordered tree on the whole column does not give you."},
    {t:"When the table is very large. B-trees degrade past a few hundred million rows.",
     why:"Depth grows logarithmically. A billion rows is one more level than a hundred million."},
    {t:"When the column is a timestamp, because the values keep moving.",
     why:"Appending at the right-hand edge is the easiest case a B-tree has."}]},

  {q:"An ingest table takes 40,000 inserts a second and read latency does not matter much. What does an LSM tree do differently?",
   options:[
    {t:"It buffers writes in memory and writes sorted files out in batches, so writing is sequential and reads may have to check several files.",ok:true,
     why:"The trade is reversed: cheap writes, more expensive reads, plus compaction running in the background to keep the file count down."},
    {t:"It keeps the same structure but skips the write-ahead log.",
     why:"There is still a log. The difference is the shape of what gets written to disk."},
    {t:"It indexes on insert order, so lookups by key are unsupported.",
     why:"Lookups by key are the normal access path. They just may touch more than one file."}]},

  {q:"Only 0.2% of your 80 million orders have status = 'disputed', and that is the only status you query by. What is the cheapest index?",
   options:[
    {t:"A partial index covering only the disputed rows, so the tree holds 160,000 entries rather than 80 million.",ok:true,
     why:"Smaller tree, less write cost on the 99.8% of rows that will not match, and it stays in memory."},
    {t:"A plain B-tree on status.",
     why:"It works, and you maintain an entry for every row to serve a query that wants a fraction of them."},
    {t:"A hash index on status.",
     why:"Equality lookups are its case, and you still index all 80 million rows."}]},

  {q:"A table has twelve indexes and bulk updates have become unbearably slow. What is the first thing to establish?",
   options:[
    {t:"Which of the twelve are actually used by a query, because the database records that and teams rarely look.",ok:true,
     why:"Unused indexes are pure cost. Dropping them is usually the largest single write-performance win available, and it is reversible."},
    {t:"Whether the updates can be batched into fewer transactions.",
     why:"Helps with lock time. It does not reduce the per-row index maintenance."},
    {t:"Whether the hardware can take faster disks.",
     why:"Buying your way out before you know which of the twelve earn their keep."}]}
 ],
};
