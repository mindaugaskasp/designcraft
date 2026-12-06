import type {PickSet} from "../../model/types.ts";

export const pickdb: PickSet = {
id:"pickdb",title:"Picking a database",
 blurb:"Most of the time the answer is the relational one you already run. These are the cases where it is not.",
 mins:7,
 read:[
  {t:"When to use which data store",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/data-store-overview",why:"A plain list of store types against the shapes of data they suit."},
  {t:"Indexes",src:"PostgreSQL",href:"https://www.postgresql.org/docs/current/indexes.html",why:"Most \"we need a different database\" problems are a missing index."}
 ],
 questions:[
  {q:"Orders, customers, invoices. Reports join across all three. Twelve thousand rows a day. What do you pick?",
   options:[
    {t:"A relational database. The data has relations and the reports are joins.",ok:true,
     why:"Joins and transactions across related rows are what it is for, and 12,000 rows a day is small."},
    {t:"A document store, keeping each order with its customer and lines inside it.",
     why:"Reads of one order get fast. The reports then join documents by hand in your code, and a customer's name is now stored in a thousand places."},
    {t:"A relational database for writes and a document store for the reports.",
     why:"Two stores and a sync job before anything has been measured."}]},

  {q:"Product pages. Each category has its own fields, and marketing adds fields without asking. What do you pick?",
   options:[
    {t:"A document store, or a JSON column in the relational database you already run.",ok:true,
     why:"Fields that differ per row and change often are what a document holds well. A JSON column gets you that without a second database."},
    {t:"A relational table with a column per field, added by migration.",
     why:"Defensible while the fields are few. It stops being defensible when marketing adds one a week."},
    {t:"A key-value store with the whole page under one key.",
     why:"Fine until someone asks which products have free shipping. You cannot query inside the value."}]},

  {q:"Session data. One key, read on every request, gone after an hour. What do you pick?",
   options:[
    {t:"A key-value store. One key, one value, a time-to-live, and nothing to query.",ok:true,
     why:"No relations, no queries, no durability need past the hour. Everything else is weight you do not use."},
    {t:"A relational table with a session id and an expiry column.",
     why:"It works, and you are now writing to the database you were trying to keep idle, on every request."},
    {t:"The application's memory, with sticky sessions at the balancer.",
     why:"Then a restart signs everyone out and the balancer has to keep each user on one instance."}]},

  {q:"\"Find every article mentioning refunds, ranked by relevance, with typos forgiven.\" What do you pick?",
   options:[
    {t:"A search index, kept up to date from the database that owns the data.",ok:true,
     why:"Ranking, stemming and fuzzy matching are a search engine's job. The database stays the source of truth."},
    {t:"Full-text search in PostgreSQL.",
     why:"A real answer for one language and modest volume, and it runs out at ranking and typo tolerance."},
    {t:"A LIKE query with wildcards on both sides.",
     why:"No ranking, no stemming, and no index can help it."}]},

  {q:"A query over two million rows takes nine seconds. What comes first?",
   options:[
    {t:"Read the query plan. A missing index explains most of these.",ok:true,
     why:"Two million rows is small. Nine seconds usually means a sequential scan, and the fix is one index."},
    {t:"Add a read replica so the slow query stops blocking everything else.",
     why:"That moves the nine seconds somewhere else. It is still nine seconds."},
    {t:"Move the table to a store built for large scans.",
     why:"A migration to escape a missing index."}]},

  {q:"Nine thousand sensor readings a second, kept for ninety days, always queried by time range. What do you pick?",
   options:[
    {t:"A time-series database, or a relational table partitioned by time.",ok:true,
     why:"Append-only, queried by range, dropped by age. Partitioning by time makes deletion a dropped partition instead of a long delete."},
    {t:"A relational table with an index on the timestamp.",
     why:"Writes stay fine for a while. Deleting ninety-day-old rows is what starts hurting."},
    {t:"A key-value store keyed by sensor and second.",
     why:"Writes are easy. \"The last six hours for this sensor\" then means reading 21,600 keys."}]}
 ],
};
