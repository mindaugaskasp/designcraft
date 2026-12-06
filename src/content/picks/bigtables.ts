import type {PickSet} from "../../model/types.ts";
import {PG} from "../links.ts";

export const bigtables: PickSet = {
id:"bigtables",title:"Changing a table with a hundred million rows",
 blurb:"The migration runs in two seconds on your laptop. In production it holds a lock behind a report that started an hour ago.",
 mins:11,
 read:[
  {t:"ALTER TABLE",src:"PostgreSQL",href:PG+"sql-altertable.html",
   why:"Which changes rewrite the table and which only touch the catalogue. The notes at the bottom are the useful part."},
  {t:"gh-ost",src:"GitHub",href:"https://github.com/github/gh-ost",
   why:"How an online schema change is actually done: shadow table, backfill, cut over."},
  {t:"pt-online-schema-change",src:"Percona",href:"https://docs.percona.com/percona-toolkit/pt-online-schema-change.html",
   why:"The older approach, with triggers, and the failure modes that sent GitHub looking for another one."},
  {t:"strong_migrations",src:"ankane",href:"https://github.com/ankane/strong_migrations",
   why:"A list of the dangerous statements with the safe rewrite next to each. Read it as a checklist."}
 ],
 questions:[
  {q:"UPDATE orders SET region = 'eu' WHERE region IS NULL touches 60 million rows in one statement. What goes wrong first?",
   options:[
    {t:"One transaction holds locks and piles up undo for as long as it runs, and a rollback near the end costs as much again.",ok:true,
     why:"It is the length of the transaction that hurts, not the row count. Everything else in the database has to live alongside it the whole time."},
    {t:"The statement runs out of memory building the result set.",
     why:"An UPDATE streams. Memory is rarely the wall here."},
    {t:"The replicas reject a statement that large.",
     why:"They accept it and then apply it one transaction at a time, which is its own problem but not the first one."}]},

  {q:"So you batch it. What makes a batch loop safe rather than merely slower?",
   options:[
    {t:"Walk the primary key in ranges, commit each batch, and pause between them so replicas and vacuum can keep up.",ok:true,
     why:"Keyed ranges stay cheap as you go. The pause is what stops the backfill becoming an outage by starving everything else."},
    {t:"Use LIMIT with an increasing OFFSET, committing every ten thousand rows.",
     why:"Each batch rescans everything before it, so batch nine thousand reads ninety million rows to find ten thousand."},
    {t:"Keep one transaction open and commit at the end, so the whole change is atomic.",
     why:"That is the statement you were trying to avoid, with extra steps."}]},

  {q:"What do you give up by committing in batches?",
   options:[
    {t:"Atomicity. The table spends hours half-migrated, so the application has to behave correctly in that state.",ok:true,
     why:"This is the real decision, and it is a code decision rather than a database one. Make the new column optional until the backfill finishes."},
    {t:"The ability to roll back at all.",
     why:"You can write the reverse backfill. It is work, not an impossibility."},
    {t:"Consistency of the reads during the migration.",
     why:"Each batch is still a transaction, so readers see whole batches. They just see some and not others."}]},

  {q:"You need a new NOT NULL column with a default on a 400 million row table. What is the trap?",
   options:[
    {t:"On older engines, writing the default into every existing row rewrites the whole table under an exclusive lock.",ok:true,
     why:"Modern Postgres and MySQL store the default in the catalogue and skip the rewrite. Knowing which version you are on is the difference between instant and an hour."},
    {t:"NOT NULL columns cannot be added to a populated table.",
     why:"They can, with a default. The question is what it costs."},
    {t:"The default has to be computed per row, so it cannot be done in one statement.",
     why:"A constant default can. A computed one is a backfill, which is a different question."}]},

  {q:"Your ALTER TABLE needs the lock for two milliseconds. It hangs for forty minutes and the site goes down. Why?",
   options:[
    {t:"It queued behind a long-running query, and every new query then queued behind it.",ok:true,
     why:"The lock queue is fair, so a waiting exclusive lock blocks the readers arriving after it. The cheap statement took the site down without ever running."},
    {t:"The two millisecond estimate was wrong for a table that size.",
     why:"For a catalogue-only change the size genuinely does not matter. The waiting did."},
    {t:"Another migration was running at the same time.",
     why:"Possible. A reporting query or an idle transaction left open is the more common culprit."}]},

  {q:"What is the defence against that?",
   options:[
    {t:"Set a short lock timeout and retry, so a migration that fails to get the lock quickly gives up instead of forming a queue.",ok:true,
     why:"A few seconds, then fail and try again. It turns a site outage into a migration that needs a second run."},
    {t:"Run migrations during a quiet window.",
     why:"It reduces the chance and does not remove it. One nightly report is enough."},
    {t:"Kill long-running queries before the migration starts.",
     why:"Sometimes right, and you have to be sure of what you are killing. The timeout protects you without that judgement call."}]},

  {q:"You need to rename customer_name to full_name. The application is deployed continuously. What is the shape of the change?",
   options:[
    {t:"Add the new column, write both, backfill the old rows, move reads over, stop writing the old one, drop it. Six deploys, each safe on its own.",ok:true,
     why:"Expand and contract. At no point is there a version of the code running against a schema it does not understand, which is what a rename guarantees."},
    {t:"Rename it in one migration and deploy the code in the same release.",
     why:"There is a window where old and new code both run. One of them is wrong whichever order you pick."},
    {t:"Add a database view with the old name over the new column, and drop it later.",
     why:"A reasonable shortcut for reads. Writes through the view and ORM metadata are where it usually comes apart."}]},

  {q:"During the dual-write window, which part is most often got wrong?",
   options:[
    {t:"The backfill races the live writes, so rows changed during the backfill get the old value copied over the new one.",ok:true,
     why:"Backfill only where the new column is still null, and run it again afterwards to catch the stragglers."},
    {t:"The new column is forgotten in one of the write paths.",
     why:"Common, and it shows up immediately in testing. The race does not."},
    {t:"The old column runs out of space.",
     why:"Not a thing that happens here."}]},

  {q:"Adding an index to a live 100 million row table. What do you reach for, and what is its catch?",
   options:[
    {t:"Build it without blocking writes, and accept that it takes longer, runs outside a transaction, and can leave an invalid index behind if it fails.",ok:true,
     why:"CREATE INDEX CONCURRENTLY, and the clean-up step nobody remembers: check it is valid afterwards, and drop and rebuild it if not."},
    {t:"A plain CREATE INDEX inside the migration transaction, so it rolls back cleanly on failure.",
     why:"It rolls back cleanly and blocks every write to the table until it finishes."},
    {t:"Build it on a replica and promote that replica.",
     why:"An expensive way round, and the index has to exist on the primary anyway."}]},

  {q:"The migration is written and tested. What is the last thing to check before running it on production?",
   options:[
    {t:"Whether it belongs in the deploy at all, or should be run on its own where someone is watching it.",ok:true,
     why:"A deploy pipeline has timeouts and will abandon a backfill halfway. Long data changes are an operation, not a release step."},
    {t:"That it has been run against a copy of production-sized data.",
     why:"Do this too, and it tells you the duration rather than what happens when it is interrupted."},
    {t:"That a rollback migration exists.",
     why:"Worth having. For a half-finished backfill it is rarely the thing you actually use."}]}
 ],
};
