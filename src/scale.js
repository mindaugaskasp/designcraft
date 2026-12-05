/* ===================== the load each stage is designed for =====================
   One headline figure per stage, shown above the brief. A design is only right or
   wrong against a number, and this is the number. */

var SCALE={
"short-links":[
  "0.002 req/s · 200 clicks a day",
  "10 req/s at peak · 40,000 clicks a day",
  "10 req/s · plus 15 edits a day"],
"availability":[
  "2 req/s · 20 users",
  "180 req/s · 9,000 users signed in",
  "180 req/s · one database host"],
"photo-storage":[
  "0.04 req/s · 3,000 photo reads a day",
  "25 req/s · 2.1M photo reads a day",
  "25 req/s · 41 TB leaving a month"],
"read-scaling":[
  "0.03 req/s · 400 products",
  "90 req/s at peak · 50 reads per write",
  "90 req/s · 2,000 prices changed at once"],
"rate-limiting":[
  "30 req/s · one instance",
  "1,200 req/s · four instances",
  "1,200 req/s · three services, three teams"],
"async-work":[
  "0.001 req/s · 50 signups a day",
  "0.03 req/s · 3,000 signups a day",
  "0.03 req/s · provider caps you at 100 a minute"],
"long-jobs":[
  "40 exports a day · 2 seconds each",
  "40 exports a day · 4 minutes each",
  "40 exports a day · links must die after 15 minutes"],
"hot-counters":[
  "0.002 req/s · 200 views a day",
  "9,000 writes/s · 50 hot rows",
  "9,000 writes/s · £400k billed on the total"],
"flaky-dependency":[
  "0.03 req/s · 2 checkouts a minute",
  "40 req/s · their slowest reply is 12 s",
  "40 req/s · their reply is wrong, not slow"],
"gateway":[
  "1 service · 3 calls per screen",
  "4 services · 14 calls per screen",
  "4 services · one of them takes 8 s"],
"chat":[
  "3 req/s · 40 users",
  "50,000 connections · 400 messages/s",
  "50,000 connections · 1,900 reconnects a minute"]
};

CHALLENGES.forEach(function(c){
  var sc=SCALE[c.id]||[];
  c.stages.forEach(function(st,i){st.scale=sc[i]||"";});
});

/* ===================== running order =====================
   Each exercise assumes the ones before it. A block is introduced once and then
   reused: queue and worker in async-work, replica in availability and read-scaling,
   object storage in photo-storage. The last three are the hardest to get right. */
var ORDER=["short-links","availability","read-scaling","async-work","photo-storage",
           "gateway","hot-counters","long-jobs","rate-limiting","flaky-dependency",
           "chat"];
CHALLENGES.sort(function(a,b){return ORDER.indexOf(a.id)-ORDER.indexOf(b.id);});
