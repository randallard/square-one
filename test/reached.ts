import { DANCERS, SQUARED_SET, callsNow, type Danced, type SquareSet } from "../src/square.js";

/** Couple 4 faces 360 at home and 0 when they've come back to it; it's the same way. */
export const keyOf = (set: SquareSet): string => DANCERS.map((k) => `${String(set[k].x)} ${String(set[k].y)} ${String(set[k].facing % 360)}`).join("|");
export interface Reached { readonly set: SquareSet; readonly now: readonly Danced[] }
/** Every position the calls reach from home, and what can be called from each. */
export const REACHED: ReadonlyMap<string, Reached> = (() => {
  const reached = new Map<string, Reached>();
  const waiting: SquareSet[] = [SQUARED_SET];
  for (let set = waiting.pop(); set !== undefined; set = waiting.pop()) {
    if (reached.has(keyOf(set))) continue;
    const now = callsNow(set);
    reached.set(keyOf(set), { set, now });
    waiting.push(...now.map((danced) => danced.after));
  }
  return reached;
})();
/** How many calls each position is from the nearest one that `is` what's wanted, worked back from all of those by the calls that `may` be used. */
export function callsTo(is: (set: SquareSet) => boolean, may: (danced: Danced) => boolean = () => true): ReadonlyMap<string, number> {
  const before = new Map<string, string[]>();
  for (const [from, { now }] of REACHED) for (const danced of now) {
    if (!may(danced)) continue;
    const list = before.get(keyOf(danced.after));
    if (list === undefined) before.set(keyOf(danced.after), [from]);
    else list.push(from);
  }
  const far = new Map<string, number>();
  for (const [at, { set }] of REACHED) if (is(set)) far.set(at, 0);
  // A map is walked in the order things were put in, those put in on the way included.
  for (const [at, calls] of far) for (const from of before.get(at) ?? []) if (!far.has(from)) far.set(from, calls + 1);
  return far;
}
