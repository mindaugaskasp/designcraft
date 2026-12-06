/* What each track is for, shown on the overview and the FAQ. */
export interface LevelDef {
  name: string;
  sub: string;
  short: string;
  text: string;
  has: string[];
}

export const LEVEL_DEFS: LevelDef[] = [
  {name:"Junior",sub:"Fundamentals, applied",
   short:"Build the obvious thing correctly, and know which component a number calls for.",
   text:"You can build the obvious thing correctly and you know what the standard components do. Given numbers, you can choose between them and justify the choice. You are graded on whether the system works, whether the parts are in the right order, and whether you left out what the numbers do not need.",
   has:["You can say what a cache, queue, replica and CDN are each for.",
        "You can read a scenario and find the number that decides the design.",
        "You can build the small version first, and defend leaving things out.",
        "You can say why you chose something, not only what you chose."]},
  {name:"Mid",sub:"One hard constraint at a time",
   short:"Design around a stated constraint, and know what every box costs to run.",
   text:"You can take one difficult requirement and design around it: idempotency, ordering, a freshness guarantee, a hot partition, an availability target. You know what each component costs to run, and you can say what breaks first.",
   has:["You can design for one stated constraint instead of a generic system.",
        "You can say what each box costs to run, not only what it does.",
        "You can name the next bottleneck before it arrives.",
        "You can decide what happens when a dependency fails, and write it down."]},
  {name:"Senior",sub:"Trade-offs with no right answer",
   short:"Pick between defensible answers, and get there from the system you already have.",
   text:"The question has more than one defensible answer, and you are judged on which you pick and how you defend it. You weigh consistency, failure domains, cost, the migration from the system that exists today, and who has to operate the result.",
   has:["You can choose a consistency model and live with what it costs.",
        "You can plan the migration, not only draw the destination.",
        "You can weigh money and operability against latency.",
        "You can explain the trade-off so the next team understands it."]}
];
