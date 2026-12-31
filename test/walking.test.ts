import { describe, expect, it } from "vitest";
import { fasr } from "../src/fasr.js";
import { besideOf, callsNow, dance, DANCERS, formationOf, goingRound, isAllemande, isGrand, isHome, legalNow, squaredUp, SQUARED_SET, startOf, toAllemande, wayHome, wayRound, type Danced, type SquareCall, type SquareSet } from "../src/square.js";
import { partsIn, turnedBy } from "../src/turning.js";

const all = (call: SquareCall["call"], more: Partial<SquareCall> = {}): SquareCall => ({ call, who: "all", ...more });
const WALK = { into: "walking" } as const;
const danced = (set: SquareSet, call: SquareCall): Danced => { const d = dance(set, call); if (d === null) throw new Error(`can't dance ${call.call}`); return d; };
const after = (...calls: readonly SquareCall[]): SquareSet => calls.reduce<SquareSet>((set, call) => danced(set, call).after, SQUARED_SET);
const isBoyKey = (key: string): boolean => key.endsWith("b");
const KINDS = [["promenade", "promenade", 1], ["wrong-way-promenade", "wrong-way-promenade", -1], ["single-file-promenade", "single-file-promenade", 1]] as const;

describe("a promenade that keeps walking", () => {
  it("sets off from a square or a circle, a quarter round, and is still going", () => {
    for (const from of [SQUARED_SET, after(all("circle-left"))]) for (const [call, formation, way] of KINDS) {
      const d = danced(from, all(call, WALK));
      expect([d.formation, d.beats, goingRound(d.after)]).toEqual([formation, 4, way]);
      // Going past home isn't being there.
      for (const on of [1, 2, 3] as const) expect(isHome(startOf(d.after, all("backtrack", { on })))).toBe(false);
      expect(isHome(d.after)).toBe(false);
    }
    expect(after(all("allemande-left"), all("right-and-left-grand"), all("promenade", WALK))).not.toBeNull();
    // Promenade by itself still takes them home.
    expect(isHome(after(all("promenade")))).toBe(true);
  });
  it("puts the one on the left inside, or outside if they're going the wrong way", () => {
    const inside = (set: SquareSet) => DANCERS.filter((k) => Math.max(Math.abs(set[k].x), Math.abs(set[k].y)) === 1).map((k) => k[1]);
    expect(inside(after(all("promenade", WALK)))).toEqual(["b", "b", "b", "b"]);
    expect(inside(after(all("wrong-way-promenade", WALK)))).toEqual(["g", "g", "g", "g"]);
    // As a couple they swap sides of the ring; by themselves they don't, so then she's on his left.
    const [wheeled, turned] = [after(all("promenade", WALK), all("wheel-around")), after(all("promenade", WALK), all("u-turn-back"))];
    expect([inside(wheeled)[0], fasr(wheeled)?.arrangement]).toEqual(["g", "normal-couples"]);
    expect([inside(turned)[0], fasr(turned)?.arrangement]).toEqual(["b", "half-sashayed-couples"]);
    for (const set of [wheeled, turned]) { expect(formationOf(set)).toBe("wrong-way-promenade"); for (const k of DANCERS) expect(besideOf(set, k)?.[0]).toBe(k[0]); }
  });
  it("goes home from wherever they've got to, and always can", { timeout: 20_000 }, () => {
    for (const [call, , way] of KINDS) {
      const going = after(all(call, WALK));
      for (const [on, beats] of [[undefined, 12], [1, 8], [2, 4], [3, 16]] as const) {
        const home = danced(going, all(call, on === undefined ? {} : { on }));
        expect([isHome(home.after), home.beats], `${call} ${String(on)}`).toEqual([true, beats]);
      }
      expect(wayHome(going)?.map((d) => d.call.call)).toEqual([call]);
      expect(toAllemande(going)).toHaveLength(1);
      expect(way).toBe(goingRound(going));
    }
    // Not from an order they couldn't go home in, as there'd be no way on.
    const lost = after(all("circle-left"), { call: "ladies-in-men-sashay", who: "girls" });
    for (const d of legalNow(lost)) if (d.call.into === "walking") expect(legalNow(d.after).some((n) => n.call.call === d.call.call && n.formation === "squared-set")).toBe(true);
  });
  it("backtracks out of a single file: each away from the middle, to go the other way, and back again", () => {
    const file = after(all("single-file-promenade", WALK));
    const back = danced(file, all("backtrack"));
    expect([back.formation, back.beats, goingRound(back.after)]).toEqual(["reverse-single-file-promenade", 2, -1]);
    for (const k of DANCERS) {
      expect([back.after[k].x, back.after[k].y]).toEqual([file[k].x, file[k].y]);
      // Counterclockwise the outside is on the right.
      expect(turnedBy(partsIn(file, back, k))).toBe(-180);
    }
    expect(danced(back.after, all("backtrack")).after).toEqual(file);
    expect(isHome(danced(back.after, all("single-file-promenade")).after)).toBe(true);
    // Couples side by side aren't one behind another, and standing still there's nothing to turn back from.
    for (const set of [SQUARED_SET, after(all("promenade", WALK)), after(all("allemande-left"))]) expect(dance(set, all("backtrack"))).toBeNull();
  });
  it("lets half of them backtrack: they go round outside the other way, and everybody passes somebody new each eighth", () => {
    for (const [call, way] of [["promenade", 1], ["wrong-way-promenade", -1], ["single-file-promenade", 1]] as const) for (const who of ["boys", "girls"] as const) {
      const going = after(all(call, WALK));
      const back = danced(going, { call: "backtrack", who });
      expect(back.formation).toBe(way === 1 ? "opposed-circles" : "reverse-opposed-circles");
      expect(fasr(back.after)?.arrangement).toBe(`${who}-outside`);
      for (const k of DANCERS) { const turns = isBoyKey(k) === (who === "boys"); expect(wayRound(back.after, k)).toBe(turns ? -way : way); expect(Math.abs(turnedBy(partsIn(going, back, k)))).toBe(turns ? 225 : 45); }
      const met = ([undefined, 0.5, 1, 1.5, 2, 2.5, 3, 3.5] as const).map((on) => fasr(on === undefined ? back.after : startOf(back.after, all("swing", { on })))?.relationship.map((r) => r.is));
      for (const each of met) expect(new Set(each).size).toBe(1);
      const by = met.map((each) => each?.[0]);
      // An eighth on already, each side of their partners.
      expect(new Set([by[0], by[2]])).toEqual(new Set(["corner", "right-hand"]));
      expect(new Set([by[1], by[3]])).toEqual(new Set(["partner", "opposite"]));
      expect(by.slice(4)).toEqual(by.slice(0, 4));
    }
  });
  it("goes on from two circles with whoever they're passing: an Allemande Left if that's their corner, and a Grand if it's their partner", () => {
    const back = after(all("promenade", WALK), { call: "backtrack", who: "girls" });
    const places = ([undefined, 0.5, 1, 1.5] as const).map((on) => ({ on, at: on === undefined ? back : startOf(back, all("swing", { on })) }));
    const met = (at: SquareSet) => fasr(at)?.relationship[0]?.is;
    for (const { at } of places) expect([isGrand(at), isAllemande(at)]).toEqual([met(at) === "partner", met(at) === "corner"]);
    const [partner, corner] = (["partner", "corner"] as const).map((who) => places.find(({ at }) => met(at) === who)?.at ?? back);
    expect(isHome(danced(danced(partner ?? back, all("right-and-left-grand")).after, all("promenade")).after)).toBe(true);
    const left = danced(corner ?? back, all("allemande-left"));
    expect(left.steps[0]?.pairs.every(([a, b]) => { const [boy, girl] = isBoyKey(a) ? [a, b] : [b, a]; return Number(girl[0]) % 4 === (Number(boy[0]) + 3) % 4; })).toBe(true);
    expect(isHome(danced(danced(left.after, all("right-and-left-grand")).after, all("promenade")).after)).toBe(true);
    // There's always a way home, from every eighth of the way round.
    for (const who of ["boys", "girls"] as const) for (const call of ["promenade", "wrong-way-promenade"] as const) {
      const from = after(all(call, WALK), { call: "backtrack", who });
      for (const on of [0.5, 1, 1.5, 2, 2.5, 3, 3.5] as const) { const at = startOf(from, all("swing", { on })); expect(isHome(wayHome(at)?.at(-1)?.after ?? at)).toBe(true); }
    }
    // Halves are only for two circles.
    expect(dance(after(all("promenade", WALK)), all("promenade", { on: 0.5 }))).toBeNull();
    expect(dance(back, all("backtrack"))).toBeNull();
  });
  it("is read as the square they'd make if they stopped, and isn't on any chart", () => {
    for (const [call, formation] of KINDS) {
      const going = after(all(call, WALK));
      expect(fasr(going)).toMatchObject({ formation, arrangement: "normal-couples", sequence: { boys: true, girls: true } });
      expect(squaredUp(going)).not.toBeNull();
      expect(callsNow(going)).toEqual([]);
    }
    expect(squaredUp(SQUARED_SET)).toBeNull();
    expect(callsNow(SQUARED_SET).some((d) => d.call.into === "walking")).toBe(false);
    expect(legalNow(SQUARED_SET).filter((d) => d.call.into === "walking")).toHaveLength(3);
  });
});
