import { describe, expect, it } from "vitest";
import { callsNow, dance, DANCERS, isAllemande, isGrand, isHome, legalNow, SQUARED_SET, toAllemande, towardsGrand, wayHome, type Danced, type SquareSet } from "../src/square.js";

/** Where boys and girls are, however the set's turned: nothing a call does depends on which boy or which girl. */
const pattern = (set: SquareSet): string => [0, 1, 2, 3].map((n) => DANCERS.map((k) => {
  let { x, y, facing } = set[k];
  for (let i = 0; i < n; i++) { [x, y] = [-y, x]; facing += 90; }
  return `${String(x + 0)} ${String(y + 0)} ${String(((facing % 360) + 360) % 360)} ${k.slice(1)}`;
}).sort().join("|")).sort()[0] ?? "";
const reachedBy = (now: (set: SquareSet) => readonly Danced[]): ReadonlyMap<string, SquareSet> => {
  const seen = new Map([[pattern(SQUARED_SET), SQUARED_SET]]);
  // A map is walked in the order things were put in, those put in on the way included.
  for (const set of seen.values()) for (const { after } of now(set)) if (!seen.has(pattern(after))) seen.set(pattern(after), after);
  return seen;
};
const standard = reachedBy(callsNow);
const legal = reachedBy(legalNow);
const named = (danced: readonly Danced[]) => danced.map(({ call }) => `${call.call} ${call.who}`);

describe("what's legal", () => {
  it("is everything standard, first and in the same order, and nothing twice", () => {
    for (const set of legal.values()) {
      const [usual, all] = [callsNow(set), legalNow(set)];
      expect(all.slice(0, usual.length)).toEqual(usual);
      const said = all.map(({ call }) => JSON.stringify(Object.entries(call).sort()));
      expect(new Set(said).size).toBe(said.length);
    }
  });
  it("lets couples be any couples, where the definition doesn't say who", () => {
    const sashayed = dance(SQUARED_SET, { call: "half-sashay", who: "heads" })?.after ?? SQUARED_SET;
    expect(named(callsNow(sashayed))).not.toContain("pass-the-ocean heads");
    expect(named(legalNow(sashayed))).toEqual(expect.arrayContaining(["pass-the-ocean heads", "lead-right heads", "half-sashay heads"]));
    // A Courtesy Turn is a man turning a lady, and so is the end of these.
    for (const call of ["ladies-chain heads", "right-and-left-thru heads", "california-twirl heads"]) expect(named(legalNow(sashayed))).not.toContain(call);
  });
  it("has no Four Ladies Chain with a couple sashayed", () => {
    const sashayed = dance(SQUARED_SET, { call: "half-sashay", who: "heads" })?.after ?? SQUARED_SET;
    expect(named(legalNow(SQUARED_SET))).toContain("ladies-chain girls");
    expect(named(legalNow(sashayed))).not.toContain("ladies-chain girls");
  });
  it("never leaves anybody stuck: home, an Allemande Left and a finish can all still be found", { timeout: 30_000 }, () => {
    const beyond = [...legal].filter(([key]) => !standard.has(key)).map(([, set]) => set);
    expect(beyond.length).toBeGreaterThan(0);
    for (const set of beyond) {
      expect(isHome(wayHome(set)?.at(-1)?.after ?? set)).toBe(true);
      expect(isAllemande(toAllemande(set)?.at(-1)?.after ?? set)).toBe(true);
      const hints = towardsGrand(set);
      // Unless it's now: some of what isn't on the charts ends ready for one.
      if (!isAllemande(set) && !isGrand(set)) expect(hints.length).toBeGreaterThan(0);
      for (const { next, then } of hints) { const at = (then.at(-1) ?? next).after; expect(isAllemande(at) || isGrand(at)).toBe(true); }
    }
  });
});
