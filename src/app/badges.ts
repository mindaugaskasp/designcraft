import type {Badge} from "../model/types.ts";
import {juniorDone, passedStages} from "./progress.ts";

/* Shown on the progress screen. Each one is a single sentence about something
 * the player did, not a score. */
export const BADGES: Badge[] = [
  {mark: "01", name: "First build", desc: "Pass one stage.",
   test: () => passedStages() > 0},
  {mark: "=", name: "Right-sized", desc: "Pass a Make it work stage with no traps broken.",
   test: (s) => !!s.flags.sized},
  {mark: "?", name: "Defended it", desc: "Every review question right on one stage.",
   test: (s) => Object.values(s.results).some((r) =>
     Object.values(r.stages || {}).some((st) => st.judge === 1))},
  {mark: "!", name: "Unassisted", desc: "Three stars on a stage with no hint opened.",
   test: (s) => Object.values(s.results).some((r) =>
     Object.values(r.stages || {}).some((st) => st.stars === 3 && !st.hints))},
  {mark: "J", name: "Junior track", desc: "Pass every Junior exercise.",
   test: () => juniorDone()},
];
