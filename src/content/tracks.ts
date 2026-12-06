import type {TrackNote} from "../model/types.ts";

/* What is written next in each track. An entry comes out of this list when the
 * exercise it names is playable, and an empty list is a finished track: the
 * "Written next" block disappears with it. */
export const TRACKS: TrackNote[] = [
  {name:"Mid",note:"One hard constraint each.",items:[]},
  {name:"Senior",note:"A system already runs. Change it without breaking it.",items:[]}
];
