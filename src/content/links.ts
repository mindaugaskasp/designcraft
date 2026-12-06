import type {ReadItem} from "../model/types.ts";

/* The source sites the reading links into. One place, so a moved docs site
 * is one edit. */

export const MS = "https://learn.microsoft.com/en-us/azure/architecture/patterns/";
export const AWS = "https://aws.amazon.com/builders-library/";
export const MDN = "https://developer.mozilla.org/en-US/docs/Web/";
export const SRE = "https://sre.google/sre-book/";
export const PG = "https://www.postgresql.org/docs/current/";
export const MSB = "https://learn.microsoft.com/en-us/azure/architecture/best-practices/";

/* The reading behind the whole track, shown on the FAQ screen. */
export const SOURCES: ReadItem[] = [
  {t:"System design and architecture",src:"puncsky",href:"https://github.com/puncsky/system-design-and-architecture",
   why:"Theory first, then case studies. The track order here follows it."},
  {t:"The System Design Primer",src:"donnemartin",href:"https://github.com/donnemartin/system-design-primer",
   why:"One long page covering every component you will place on the canvas."},
  {t:"Amazon Builders' Library",src:"AWS",href:"https://aws.amazon.com/builders-library/",
   why:"Short papers on what actually breaks in production, written by people on call for it."},
  {t:"Site Reliability Engineering",src:"Google",href:"https://sre.google/sre-book/table-of-contents/",
   why:"Free book. Read the chapters on SLOs and overload before you argue about nines."},
  {t:"Cloud design patterns",src:"Microsoft",href:"https://learn.microsoft.com/en-us/azure/architecture/patterns/",
   why:"The pattern names used in interviews, each with a diagram and a when-not-to-use."}
];
