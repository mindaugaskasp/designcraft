import type {ReadItem} from "../model/types.ts";
import {AWS, MS} from "./links.ts";

/* Standing reading, as opposed to the links on a stage's prep, which are there
 * to get you through that stage. Nothing here is a course or a cram sheet:
 * these are the long versions of decisions the exercises give you five minutes
 * for. Every link was checked by hand; none of them is an affiliate link. */

export interface LearningGroup {
  name: string;
  note: string;
  items: ReadItem[];
}

export const LEARNING: LearningGroup[] = [
  {
    name: "Books",
    note: "If you read one, read the first. Most of this site is an argument with it.",
    items: [
      {t: "Designing Data-Intensive Applications", src: "Kleppmann", href: "https://dataintensive.net/",
       why: "Replication, partitioning, transactions and consensus, and what each one costs you. " +
         "The book behind most of the exercises here."},
      {t: "Release It!", src: "Nygard", href: "https://pragprog.com/titles/mnee2/release-it-second-edition/",
       why: "What actually breaks in production, and the patterns that stop one failure becoming all of them: " +
         "timeouts, bulkheads, circuit breakers."},
      {t: "Site Reliability Engineering", src: "Google", href: "https://sre.google/books/",
       why: "Free to read in full. How uptime gets budgeted and paid for instead of promised."},
      {t: "Database Internals", src: "Petrov", href: "https://www.databass.dev/",
       why: "What the storage engine and the cluster are doing underneath the query you wrote. " +
         "Read it when \"add an index\" stops being an answer."},
      {t: "Building Microservices", src: "Newman", href: "https://samnewman.io/books/building_microservices_2nd_edition/",
       why: "Where to put a service boundary, and the bill that arrives with every one you draw."},
      {t: "Understanding Distributed Systems", src: "Vitillo", href: "https://understandingdistributed.systems/",
       why: "A shorter way in if you want the shape of the field before the detail."},
    ],
  },
  {
    name: "References",
    note: "Worth having open while you work, rather than read end to end.",
    items: [
      {t: "The System Design Primer", src: "donnemartin", href: "https://github.com/donnemartin/system-design-primer",
       why: "The broadest free index of the topic, with worked examples and the usual numbers."},
      {t: "System design and architecture", src: "puncsky", href: "https://github.com/puncsky/system-design-and-architecture",
       why: "The curriculum this site's running order follows."},
      {t: "Amazon Builders' Library", src: "AWS", href: AWS,
       why: "Short papers by people who run it: timeouts, retries, health checks, load shedding."},
      {t: "Cloud design patterns", src: "Microsoft", href: MS,
       why: "A named pattern per page, each with when not to use it. Good for putting a word to a shape."},
      {t: "martinfowler.com", src: "Fowler", href: "https://martinfowler.com/",
       why: "Where the vocabulary comes from: strangler fig, CQRS, event sourcing, and the arguments against each."},
    ],
  },
  {
    name: "Field notes",
    note: "Where the real numbers and the real failures are written down.",
    items: [
      {t: "Jepsen", src: "Kingsbury", href: "https://jepsen.io/",
       why: "Databases tested against their own consistency claims, and failing. Read one before trusting a datasheet."},
      {t: "The Cloudflare blog", src: "Cloudflare", href: "https://blog.cloudflare.com/",
       why: "Outage write-ups at a scale almost nobody else publishes, with the timeline and the mistake left in."},
      {t: "Stripe engineering", src: "Stripe", href: "https://stripe.com/blog/engineering",
       why: "Idempotency, retries and money that has to balance. The source material for the ledger exercise."},
      {t: "High Scalability", src: "highscalability.com", href: "https://highscalability.com/",
       why: "Architecture teardowns of real systems, going back far enough to see what aged badly."},
      {t: "Brendan Gregg", src: "Gregg", href: "https://brendangregg.com/",
       why: "Performance from the machine up. For when the design is right and it is still slow."},
      {t: "Papers We Love", src: "paperswelove.org", href: "https://paperswelove.org/",
       why: "The original papers, with people explaining why each one mattered."},
    ],
  },
];
