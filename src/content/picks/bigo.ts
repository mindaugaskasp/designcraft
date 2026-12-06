import type {PickSet} from "../../model/types.ts";

const MDN = "https://developer.mozilla.org/en-US/docs/Web/";

export const bigo: PickSet = {
id:"bigo",title:"What this costs as the data grows",
 blurb:"Big O is not about how fast code is. It is about what happens to it when the input gets ten times bigger.",
 mins:10,
 read:[
  {t:"Big-O notation",src:"Wikipedia",href:"https://en.wikipedia.org/wiki/Big_O_notation",
   why:"The definition, including the part people skip: it is an upper bound on growth, not a measurement."},
  {t:"Time complexity",src:"Wikipedia",href:"https://en.wikipedia.org/wiki/Time_complexity",
   why:"The ladder from constant to exponential, with what sits on each rung."},
  {t:"Array methods",src:"MDN",href:MDN+"JavaScript/Reference/Global_Objects/Array",
   why:"Worth knowing which of these scan and which do not. includes scans; a Set does not."},
  {t:"Amortized analysis",src:"Wikipedia",href:"https://en.wikipedia.org/wiki/Amortized_analysis",
   why:"Why pushing onto a growing array is called constant time when some pushes copy the whole thing."},
  {t:"Latency numbers every programmer should know",src:"Dean",href:"https://static.googleusercontent.com/media/research.google.com/en//people/jeff/stanford-295-talk.pdf",
   why:"The constants Big O throws away, which are the ones that decide most real arguments."}
 ],
 questions:[
  {q:"How does this grow with the number of orders?",
   code:"function hasDuplicateRef(orders) {\n  for (const a of orders) {\n    for (const b of orders) {\n      if (a !== b && a.ref === b.ref) return true;\n    }\n  }\n  return false;\n}",
   options:[
    {t:"O(n²). Ten times the orders is a hundred times the work.",ok:true,
     why:"Two nested loops over the same list. At 1,000 orders that is a million comparisons and nobody notices; at 100,000 it is ten billion and the request times out."},
    {t:"O(n²) in the worst case, but O(n) on average because of the early return.",
     why:"The early return helps when there is a duplicate near the front. The case that hurts is no duplicates at all, where nothing returns early — and that is the normal case."},
    {t:"O(n log n), like a sort.",
     why:"Sorting first and comparing neighbours would be O(n log n), and is a real way to fix this. The code as written does not sort."},
    {t:"O(n), because each order is visited once in the outer loop.",
     why:"Each order is visited once by the outer loop and n times by the inner one. The inner loop is the cost."}]},

  {q:"Same job. What does this one cost?",
   code:"function hasDuplicateRef(orders) {\n  const seen = new Set();\n  for (const o of orders) {\n    if (seen.has(o.ref)) return true;\n    seen.add(o.ref);\n  }\n  return false;\n}",
   options:[
    {t:"O(n) time and O(n) memory: you bought the speed with space.",ok:true,
     why:"One pass, with a constant-time lookup each step. The set grows to the size of the input, which is the trade. Naming the memory cost is half the answer."},
    {t:"O(n). The set makes the lookup free.",
     why:"The time is right and the lookup is not free — it is constant, which is different, and the set holds every ref you have seen."},
    {t:"O(n log n), because a Set keeps its contents ordered.",
     why:"A tree-based set would be log n per operation. JavaScript's Set is hash-based, so lookups are constant on average."},
    {t:"O(1), because it returns as soon as it finds one.",
     why:"Only when a duplicate is near the front. With no duplicates it reads the whole list."}]},

  {q:"The profiler says this is slow. Where is the cost?",
   code:"const activeIds = users.filter(u => u.active).map(u => u.id);\n\nfor (const post of posts) {\n  if (activeIds.includes(post.authorId)) {\n    visible.push(post);\n  }\n}",
   options:[
    {t:"includes scans the array, so this is posts × active users. Make activeIds a Set and it is posts.",ok:true,
     why:"The two lines that look expensive — filter and map — are each one pass. The cheap-looking includes inside a loop is the quadratic one."},
    {t:"filter and map each build a new array, so the list is walked three times.",
     why:"They do, and three passes is still O(n). Three times the work is a constant factor; the loop is the part that changes shape."},
    {t:"push grows the array repeatedly, which copies it.",
     why:"It does sometimes, and it averages out to constant time per push. Not the problem."},
    {t:"Nothing here is worse than O(n). The profiler is pointing at the wrong line.",
     why:"A scan inside a loop is two nested loops with one of them hidden behind a method name."}]},

  {q:"Which of these is the one to worry about first?",
   code:"// A: for each of 500 orders, one indexed database lookup\n// B: one query returning 500 rows, sorted in memory\n// C: a nested loop over 500 orders, in memory",
   options:[
    {t:"A. Each lookup is a network round trip, and 500 of them in series is seconds of waiting on a system that is doing almost no work.",ok:true,
     why:"A is O(n) and C is O(n²), and A is the one that pages you. Big O hides the constant, and the constant here is a millisecond of network against a nanosecond of memory. N+1 queries are the most common slow page there is."},
    {t:"C, because O(n²) beats O(n) for any input that matters.",
     why:"Not at 500. A quarter of a million comparisons in memory is under a millisecond. The crossover is real, and it is much further out than it feels."},
    {t:"B, because sorting 500 rows is O(n log n) work the database could have done.",
     why:"The database would likely do it better. Sorting 500 rows in memory is still microseconds."},
    {t:"None at 500. All three are fine at this size.",
     why:"C and B are. A is 500 round trips, which is seconds even on a fast network."}]},

  {q:"What is the growth here?",
   code:"function findSetting(sorted, key) {\n  let lo = 0, hi = sorted.length - 1;\n  while (lo <= hi) {\n    const mid = (lo + hi) >> 1;\n    if (sorted[mid].key === key) return sorted[mid];\n    if (sorted[mid].key < key) lo = mid + 1;\n    else hi = mid - 1;\n  }\n  return null;\n}",
   options:[
    {t:"O(log n): each step throws away half of what is left, so a million entries is about twenty steps.",ok:true,
     why:"Doubling the input adds one step. That is why log n is treated as nearly free — though it needs the list sorted, which someone had to pay for."},
    {t:"O(n), because in the worst case it reaches the end of the list.",
     why:"It never walks the list. The worst case is running out of halves, which happens after log₂(n) steps."},
    {t:"O(1), because it jumps straight to the middle.",
     why:"It jumps to the middle repeatedly. One jump is constant; the number of jumps grows with the input."},
    {t:"O(n log n), the usual cost of anything involving a sort.",
     why:"That is the cost of doing the sort. This function assumes it has already been done."}]},

  {q:"Someone wants to replace this with a hash map. Are they right?",
   code:"// a list of 8 feature flags, checked on every request\nfunction isOn(flags, name) {\n  return flags.some(f => f.name === name && f.enabled);\n}",
   options:[
    {t:"Not for the complexity. Eight entries is eight comparisons, and a map changes nothing you can measure.",ok:true,
     why:"O(n) with n fixed at 8 is a constant. A map might still be the better code — it says “look this up by name” — but that is a readability argument, and it should be made as one."},
    {t:"Yes. O(1) beats O(n) and a hot path is exactly where that matters.",
     why:"A hot path is where constants matter and where n is usually small. Eight string comparisons is far below anything you could detect."},
    {t:"Yes, because the flag list will grow over time.",
     why:"The honest version of the argument, and still worth the measurement: at eighty flags this is eighty comparisons, which is also nothing."},
    {t:"No, and building a map on every call would be slower.",
     why:"True of a map rebuilt each call, which nobody is proposing. Built once, the lookup is quicker — just not by an amount anyone will notice."}]}
 ]
};
