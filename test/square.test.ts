import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  DANCERS, SQUARED_SET, callsNow, dance, dancerId, facingOf, formationOf, isHome, isStandard, slotOf, wayHome, type Danced, type SquareCall, type SquareSet,
} from "../src/square.js";
import { formationsHolding } from "../src/formations.js";
import { STANDARD_APPLICATIONS, type StandardApplication } from "../src/standard-applications.js";

const go = (...calls: readonly SquareCall[]): readonly Danced[] => {
  let at: SquareSet = SQUARED_SET;
  return calls.map((call) => {
    const danced = dance(at, call);
    if (danced === null) throw new Error(`${call.who} ${call.call} can't be called from ${String(formationOf(at))}`);
    at = danced.after;
    return danced;
  });
};
const all = (call: SquareCall["call"]): SquareCall => ({ call, who: "all" });
const heads = (call: SquareCall["call"]): SquareCall => ({ call, who: "heads" });
const sides = (call: SquareCall["call"]): SquareCall => ({ call, who: "sides" });
const formations = (danced: readonly Danced[]) => danced.map((d) => d.formation);
const end = (danced: readonly Danced[]): SquareSet => danced.at(-1)?.after ?? SQUARED_SET;

/** A walk through whatever can be called, chosen by `picks`. */
const wander = (picks: readonly number[]): readonly { readonly from: SquareSet; readonly danced: Danced }[] => {
  let from: SquareSet = SQUARED_SET;
  return picks.flatMap((pick) => {
    const can = callsNow(from);
    const danced = can[pick % can.length];
    if (danced === undefined) return [];
    const step = { from, danced };
    from = danced.after;
    return [step];
  });
};
const picks = fc.array(fc.nat(1000), { minLength: 1, maxLength: 14 });

describe("🧪 the square of eight (2026-12-28)", () => {
  it("starts at home, everyone facing in", () => {
    expect(formationOf(SQUARED_SET)).toBe("squared-set");
    expect(isHome(SQUARED_SET)).toBe(true);
    expect(SQUARED_SET["1b"]).toEqual({ x: -1, y: -3, facing: 90 });
    expect(dancerId("3g")).toEqual({ couple: 3, role: "girl" });
  });

  it("Heads Square Thru 4 finishes face to face with the corner", () => {
    const [d] = go(heads("square-thru"));
    expect(d?.formation).toBe("eight-chain-thru");
    for (const [boy, corner] of [["1b", "4g"], ["2b", "1g"], ["3b", "2g"], ["4b", "3g"]] as const) expect(facingOf(end(go(heads("square-thru"))), boy)).toBe(corner);
    expect(d?.steps.map((s) => [s.hand, s.from, s.to])).toEqual([["right", 0, 2], ["left", 2, 5], ["right", 5, 8], ["left", 8, 10]]);
  });

  it("Heads Star Thru, Centers Pass Thru is the same place as a Square Thru 2", () => {
    const danced = go(heads("star-thru"), { call: "pass-thru", who: "centers" });
    expect(formations(danced)).toEqual(["double-pass-thru", "eight-chain-thru"]);
    expect(end(danced)).toEqual(end(go({ ...heads("square-thru"), count: 2 })));
  });

  it("the Squared Set Convention: they go back to the spots unless they're facing the others", () => {
    expect(formations(go(heads("pass-thru")))).toEqual(["inverted-square"]);
    expect(formations(go(heads("right-and-left-thru")))).toEqual(["squared-set"]);
    expect(formations(go({ ...heads("square-thru"), count: 3 }))).toEqual(["inverted-square"]);
    expect(formations(go({ ...heads("square-thru"), count: 2 }))).toEqual(["eight-chain-thru"]);
    expect(go(heads("pass-thru"))[0]?.beats).toBe(4);
    expect(go(heads("right-and-left-thru"))[0]?.beats).toBe(8);
  });

  it("Square Thru 4, Allemande Left, Grand, Promenade is home", () => {
    const danced = go(heads("square-thru"), all("allemande-left"), all("right-and-left-grand"), all("promenade"));
    expect(formations(danced)).toEqual(["eight-chain-thru", "rlg-circle", "rlg-circle", "squared-set"]);
    expect(isHome(end(danced))).toBe(true);
    expect(danced.map((d) => d.beats)).toEqual([10, 8, 10, 8]);
  });

  it("so is it from the sides, and from home with no square thru", () => {
    expect(isHome(end(go(sides("square-thru"), all("allemande-left"), all("right-and-left-grand"), all("promenade"))))).toBe(true);
    expect(isHome(end(go(all("allemande-left"), all("right-and-left-grand"), all("promenade"))))).toBe(true);
    expect(isHome(end(go(all("right-and-left-grand"), all("promenade"))))).toBe(true);
    // Straight from the Allemande is once round.
    expect(go(all("allemande-left"), all("promenade")).at(-1)?.beats).toBe(16);
  });

  it("the grand is right to your partner, then left, right, left, and meets them again across the set", () => {
    const grand = go(all("allemande-left"), all("right-and-left-grand")).at(-1);
    expect(grand?.steps.map((s) => s.hand)).toEqual(["right", "left", "right", "left"]);
    expect(grand?.steps.map((s) => s.pairs.find(([a, b]) => a === "1b" || b === "1b"))).toEqual([["1b", "1g"], ["1b", "2g"], ["1b", "3g"], ["1b", "4g"]]);
    expect(grand && facingOf(grand.after, "1b")).toBe("1g");
  });

  it("two Star Thrus from an Eight Chain Thru: lines, then back to couples facing", () => {
    expect(formations(go(heads("square-thru"), all("star-thru"), all("star-thru")))).toEqual(["eight-chain-thru", "facing-lines", "eight-chain-thru"]);
  });

  it("only what fits: no grand from lines, no allemande after a Star Thru, nothing for half of a circle", () => {
    const lines = end(go(heads("square-thru"), all("star-thru")));
    expect(dance(lines, all("right-and-left-grand"))).toBeNull();
    expect(dance(lines, all("promenade"))).toBeNull();
    expect(dance(lines, heads("star-thru"))).toBeNull();
    expect(dance(SQUARED_SET, all("star-thru"))).toBeNull();
    expect(dance(SQUARED_SET, { call: "pass-thru", who: "centers" })).toBeNull();
    // Two boys can't Star Thru together.
    const sashayed = end(go(heads("star-thru")));
    expect(dance({ ...sashayed, "1b": sashayed["1g"], "1g": sashayed["1b"] }, { call: "star-thru", who: "centers" })).toBeNull();
    const circle = end(go(all("allemande-left")));
    for (const { call } of callsNow(circle)) expect(call.who).toBe("all");
  });

  it("a call for everybody ends where CALLERLAB's definitions have it end", async () => {
    await fc.assert(fc.property(picks, (list) => {
      for (const { from, danced } of wander(list)) {
        const at = formationOf(from);
        const { call, who, count = 4 } = danced.call;
        // The chart's promenade ends still promenading; ours is Promenade Home.
        if (at === null || who !== "all" || count !== 4 || call === "promenade") continue;
        const apps: readonly StandardApplication[] = STANDARD_APPLICATIONS[call].applications;
        // The chart's own line for this formation, or the one for the smallest group that dances it.
        const lines = apps.some((app) => app.from === at) ? apps.filter((app) => app.from === at) : apps.filter((app) => app.from !== "any" && formationsHolding(app.from).includes(at));
        const ends = lines.flatMap((app) => (app.who === undefined && app.to !== undefined ? [app.to === "same" ? at : app.to] : []));
        if (ends.length > 0) expect(ends, `${call} from ${at}`).toContain(danced.formation);
      }
    }), { numRuns: 500 });
  });

  it("offers only what's standard, and still dances the rest for whoever asks", () => {
    const box = end(go(heads("square-thru")));
    const trade: SquareCall = { call: "partner-trade", who: "centers" };
    expect(dance(box, trade)?.formation).toBe("double-pass-thru");
    expect(callsNow(box).map((d) => d.call)).not.toContainEqual(trade);
    expect(isStandard("right-and-left-grand", "squared-set")).toBe(true);
    expect(isStandard("pass-thru", "inverted-square")).toBe(true);
    expect(isStandard("promenade", "facing-lines")).toBe(false);
    expect(callsNow({ ...SQUARED_SET, "1b": { x: 0, y: 0, facing: 0 } })).toEqual([]);
    expect(slotOf(SQUARED_SET["2g"])).toBe(3);
    expect(slotOf({ x: 1, y: 1, facing: 0 })).toBeNull();
  });

  it("nobody shares a spot or goes missing, and each step carries on from the last", async () => {
    await fc.assert(fc.property(picks, (list) => {
      for (const { danced } of wander(list)) {
        let beat = 0;
        for (const step of danced.steps) {
          expect(new Set(DANCERS.map((k) => `${String(step.after[k].x)} ${String(step.after[k].y)}`)).size).toBe(8);
          expect(step.from).toBe(beat);
          expect(new Set(step.pairs.flat()).size).toBe(2 * step.pairs.length);
          beat = step.to;
        }
        expect(beat).toBe(danced.beats);
      }
    }), { numRuns: 300 });
  });

  it("there's always something to call next, and always a way home", async () => {
    await fc.assert(fc.property(picks, (list) => {
      const last = wander(list).at(-1);
      if (last === undefined) return;
      expect(callsNow(last.danced.after).length).toBeGreaterThan(0);
      const way = wayHome(last.danced.after);
      expect(way, formationOf(last.danced.after) ?? "").not.toBeNull();
      expect(isHome(way?.at(-1)?.after ?? last.danced.after)).toBe(true);
    }), { numRuns: 60 });
  });

  it("gives up looking for a way home when it's told to", () => {
    expect(wayHome(end(go(heads("square-thru"))), 1)).toBeNull();
    expect(wayHome(SQUARED_SET)).toEqual([]);
  });
});
