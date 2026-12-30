import { describe, expect, it } from "vitest";
import { fasr } from "../src/fasr.js";
import { callsNow, dance, DANCERS, formationOf, legalNow, OLDER, PLUS, SQUARED_SET, toAllemande, towardsGrand, type Danced, type SquareCall, type SquareSet } from "../src/square.js";
import { partsIn, rollsAfter, turnedBy } from "../src/turning.js";

const all = (call: SquareCall["call"], more: Partial<SquareCall> = {}): SquareCall => ({ call, who: "all", ...more });
const danced = (set: SquareSet, call: SquareCall): Danced => { const d = dance(set, call); if (d === null) throw new Error(`can't dance ${call.call} from ${String(formationOf(set))}`); return d; };
const after = (...calls: readonly SquareCall[]): SquareSet => calls.reduce<SquareSet>((set, call) => danced(set, call).after, SQUARED_SET);
const FOUR: SquareCall = { call: "square-thru", who: "heads", count: 4 };
const waves = after(FOUR, all("ocean-wave"));
const lefts = after(FOUR, all("ocean-wave", { way: "left" }));
const tidal = after(FOUR, all("slide-thru"), all("ocean-wave"));
const twoFaced = after(FOUR, all("veer-left"));
const where = ({ x, y, facing }: { x: number; y: number; facing: number }) => [x, y, ((facing % 360) + 360) % 360].map((n) => n + 0).join(" ");
const same = (a: SquareSet, b: SquareSet) => { for (const key of DANCERS) expect(where(a[key]), key).toBe(where(b[key])); };
const isCenter = (set: SquareSet, key: keyof SquareSet) => Math.abs(set[key].x) <= 1 && Math.abs(set[key].y) <= 1;

describe("the Plus calls", () => {
  it("are danced for whoever asks, and only among the hints for Plus dancers", () => {
    for (const set of [waves, twoFaced, tidal]) {
      for (const beyond of ["mainstream", "older"] as const) expect(callsNow(set, undefined, beyond).some(({ call }) => PLUS.has(call.call))).toBe(false);
      expect(callsNow(set, undefined, "plus").some(({ call }) => PLUS.has(call.call))).toBe(true);
      expect(callsNow(set, undefined, "plus").some(({ call }) => OLDER.has(call.call))).toBe(callsNow(set, undefined, "older").some(({ call }) => OLDER.has(call.call)));
      expect(legalNow(set).some(({ call }) => PLUS.has(call.call))).toBe(true);
    }
    const hints = towardsGrand(waves, 12, () => true, "plus");
    expect(hints.length).toBeGreaterThan(0);
    expect(toAllemande(waves, 12, () => true, "plus")?.length).toBeLessThanOrEqual(toAllemande(waves)?.length ?? Infinity);
  });
  it("Acey Deucey: the centers trade while the ends circulate, and centers stay centers", () => {
    for (const set of [waves, lefts, twoFaced]) {
      const d = danced(set, all("acey-deucey"));
      expect([d.formation, d.beats]).toEqual([formationOf(set), 4]);
      const [trade, circulate] = [dance(set, { call: "trade", who: "centers" })?.after, dance(set, { call: "circulate", who: "outsides" })?.after];
      for (const key of DANCERS) { expect(isCenter(d.after, key)).toBe(isCenter(set, key)); expect(where(d.after[key])).toBe(where((isCenter(set, key) ? trade : circulate)?.[key] ?? SQUARED_SET["1b"])); }
    }
    expect(dance(SQUARED_SET, all("acey-deucey"))).toBeNull();
  });
  it("Explode the Wave: to couples back to back, by the right with whoever stepped out on the same side", () => {
    const d = danced(waves, all("explode-the-wave"));
    expect([d.formation, d.beats, fasr(d.after)?.arrangement]).toEqual(["lines-facing-out", 6, "normal-couples"]);
    expect(d.steps.map(({ figure, hand }) => `${figure} ${hand}`)).toEqual(["explode none", "pull-by right"]);
    // They were facing the same way in the wave.
    for (const [a, b] of d.steps[1]?.pairs ?? []) expect(waves[a].facing % 360).toBe(waves[b].facing % 360);
    expect([danced(lefts, all("explode-the-wave")).formation, danced(tidal, all("explode-the-wave")).formation]).toEqual(["lines-facing-out", "trade-by"]);
    // It has to be from a wave: facing couples don't step to one for it.
    expect(dance(after(FOUR), all("explode-the-wave"))).toBeNull();
  });
  it("Trade the Wave: ends for centers, a right-hand wave for a left-hand one, and twice is where they were", () => {
    for (const [set, formation] of [[waves, "lh-parallel-waves"], [lefts, "rh-parallel-waves"], [tidal, "lh-tidal-wave"]] as const) {
      const d = danced(set, all("trade-the-wave"));
      expect([d.formation, d.beats]).toEqual([formation, 6]);
      if (set !== tidal) for (const key of DANCERS) expect(isCenter(d.after, key)).toBe(!isCenter(set, key));
      same(danced(d.after, all("trade-the-wave")).after, set);
    }
    expect(dance(twoFaced, all("trade-the-wave"))).toBeNull();
  });
  it("Fan the Top: at right angles, with the centers still centers, and it's how a Spin the Top ends", () => {
    for (const [set, formation] of [[waves, "rh-tidal-wave"], [lefts, "lh-tidal-wave"], [twoFaced, "rh-tidal-two-faced-line"]] as const) {
      const d = danced(set, all("fan-the-top"));
      // From a line that faces two ways it keeps that, whichever hand.
      expect([d.formation.replace(/^lh-tidal-two/, "rh-tidal-two"), d.beats]).toEqual([formation, 4]);
      const [turn] = d.steps;
      const middle = turn?.pairs.flat() ?? [];
      expect(middle.every((key) => isCenter(set, key))).toBe(true);
      for (const key of DANCERS) expect(Math.abs(turnedBy(partsIn(set, d, key)))).toBe(middle.includes(key) ? 270 : 90);
    }
    const spin = danced(waves, all("spin-the-top"));
    same(danced(spin.steps[0]?.after ?? waves, all("fan-the-top")).after, spin.after);
    expect(danced(after(FOUR), all("fan-the-top")).steps[0]?.figure).toBe("step-to-wave");
  });
  it("Chase Right: whoever's on the right goes all the way round to lead, and it ends in a box", () => {
    const out = after(FOUR, all("slide-thru"), all("pass-thru"));
    expect(formationOf(out)).toBe("lines-facing-out");
    const d = danced(out, all("chase-right"));
    expect([d.formation, d.beats]).toEqual(["rh-parallel-waves", 6]);
    const ladies = d.steps[0]?.pairs.map(([lead]) => lead) ?? [];
    for (const key of DANCERS) {
      const leads = ladies.includes(key);
      // Facing as she was, and he's come the way she was going.
      expect((d.after[key].facing - out[key].facing + 720) % 360).toBe(leads ? 0 : 180);
      expect(turnedBy(partsIn(out, d, key))).toBe(leads ? -360 : -180);
    }
    // As the definition has it: she's where whoever was on the right behind her had been, and he's where that one's partner was.
    const at = (set: SquareSet, x: number, y: number) => DANCERS.find((key) => set[key].x === x && set[key].y === y);
    for (const lead of ladies) {
      const was = at(out, d.after[lead].x, d.after[lead].y);
      expect(was !== undefined && ladies.includes(was) && was !== lead).toBe(true);
      expect(was === undefined ? null : (out[was].facing - out[lead].facing + 720) % 360).toBe(180);
    }
    for (const [lead, chaser] of d.steps[0]?.pairs ?? []) { const was = at(out, d.after[chaser].x, d.after[chaser].y); expect(was !== undefined && !ladies.includes(was)).toBe(true); expect(lead).not.toBe(chaser); }
    expect(dance(waves, all("chase-right"))).toBeNull();
  });
  it("& Roll: a quarter more on the spot for whoever was turning, the way they were going", () => {
    const rolled = (from: SquareSet, call: SquareCall) => { const d = danced(from, call); return { d, roll: legalNow(d.after, d).find((n) => n.call.call === "and-roll") }; };
    const box = after(FOUR);
    const lines = after(FOUR, all("slide-thru"));
    for (const [from, call, ends] of [
      [box, all("touch-a-quarter"), "eight-chain-thru"], [box, all("slide-thru"), "eight-chain-thru"], [lines, all("right-and-left-thru"), "rh-columns"], [waves, all("recycle"), "lh-parallel-waves"],
    ] as const) {
      const { d, roll } = rolled(from, call);
      expect([roll?.beats, roll?.formation], call.call).toEqual([2, ends]);
      for (const [i, key] of DANCERS.entries()) {
        const way = roll?.call.rolls?.[i];
        const last = partsIn(from, d, key).at(-1)?.turns.at(-1)?.by ?? 0;
        expect(way, `${call.call} ${key}`).toBe(last > 0 ? "l" : last < 0 ? "r" : "-");
        expect([roll?.after[key].x, roll?.after[key].y]).toEqual([d.after[key].x, d.after[key].y]);
        expect(((roll?.after[key].facing ?? 0) - d.after[key].facing + 720) % 360).toBe(way === "l" ? 90 : way === "r" ? 270 : 0);
      }
    }
    // In a Partner Trade he turns to his right, toward her, and she to her left.
    expect(rollsAfter(SQUARED_SET, danced(SQUARED_SET, all("partner-trade")))).toBe("rlrlrlrl");
    // Touch a Quarter & Roll has them facing back the way they'd come from, with somebody.
    expect(rolled(box, all("touch-a-quarter")).roll?.call.rolls).toBe("rrrrrrrr");
    // Walking when it ended, or only round a ring, there's nothing to go on with; nor twice.
    for (const [from, call] of [[box, all("pass-thru")], [box, all("square-thru", { count: 3 })], [SQUARED_SET, all("circle-left")], [SQUARED_SET, all("right-and-left-grand")], [SQUARED_SET, all("promenade")]] as const) expect(rolled(from, call).roll, call.call).toBeUndefined();
    const { roll } = rolled(box, all("touch-a-quarter"));
    expect(roll && legalNow(roll.after, roll).some(({ call }) => call.call === "and-roll")).toBe(false);
    // It says which way for everybody, so that a list of calls still says where they end.
    expect(dance(box, all("and-roll"))).toBeNull();
    expect(callsNow(waves, danced(waves, all("trade-the-wave")), "plus").some(({ call }) => call.call === "and-roll")).toBe(false);
  });
});
