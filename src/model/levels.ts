import type {Level} from "./types.ts";

/* Ranks and the XP that opens them. The junior track at three stars is worth
 * 1,995, which is Mid I exactly: finishing it ranks you up. */
export const LEVELS: Level[] = [
  {xp: 0, name: "Junior I"}, {xp: 550, name: "Junior II"}, {xp: 1150, name: "Junior III"},
  {xp: 1995, name: "Mid I"}, {xp: 2600, name: "Mid II"}, {xp: 3400, name: "Senior"},
];

/** The rank this much XP has reached, and the one it is working towards. */
export function levelFor(xp: number): {cur: Level; next: Level | null} {
  let cur = LEVELS[0];
  let next: Level | null = null;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].xp) cur = LEVELS[i];
    else { next = LEVELS[i]; break; }
  }
  return {cur, next};
}
