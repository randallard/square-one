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
  it("are danced for whoever asks, and only among the hints for Plus dancers", { timeout: 20_000 }, () => {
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
  const columns = after(FOUR, all("slide-thru"), all("touch-a-quarter"));
  const out = after({ call: "star-thru", who: "heads" }, all("double-pass-thru"));
  const hands = (d: Danced) => d.steps.map(({ figure, hand, pairs }) => `${figure} ${hand} ${String(pairs.length)}`);
  const turning = (set: SquareSet, d: Danced) => DANCERS.map((key) => turnedBy(partsIn(set, d, key)));
  it("Grand Swing Thru: all along the tidal wave by the right, and then the left, or the other way about", () => {
    const d = danced(tidal, all("grand-swing-thru"));
    expect([d.formation, d.beats, ...hands(d)]).toEqual(["rh-tidal-wave", 6, "wave-turn right 4", "wave-turn left 3"]);
    // The two at the very ends have nobody for the second one.
    const [, second] = d.steps;
    expect(DANCERS.filter((key) => second?.pairs.flat().includes(key) === false).every((key) => Math.max(Math.abs(d.after[key].x), Math.abs(d.after[key].y)) === 7)).toBe(true);
    expect(hands(danced(tidal, all("grand-swing-thru", { way: "left" })))).toEqual(["wave-turn left 3", "wave-turn right 4"]);
    expect(danced(after(FOUR, all("slide-thru")), all("grand-swing-thru")).steps[0]?.figure).toBe("step-to-wave");
    expect(dance(waves, all("grand-swing-thru"))).toBeNull();
  });
  it("Follow Your Neighbor: three quarters round for all of them, to waves of the other hand with whoever faced out on the ends", () => {
    for (const [set, formation, by] of [[waves, "lh-parallel-waves", -270], [lefts, "rh-parallel-waves", 270]] as const) {
      const d = danced(set, all("follow-your-neighbor"));
      expect([d.formation, d.beats]).toEqual([formation, 6]);
      expect(turning(set, d)).toEqual(DANCERS.map(() => by));
      const loops = d.steps[0]?.also?.[0]?.alone ?? [];
      for (const key of DANCERS) expect(isCenter(d.after, key)).toBe(!loops.includes(key));
      // As the definition has it: the four who face in do a Cast Off Three Quarters once they've Extended.
      expect(d.steps[0]?.pairs.flat().every((key) => !loops.includes(key))).toBe(true);
    }
  });
  it("Triple Scoot: everybody to the place across the column, facing back, three pairs by the arm", () => {
    expect(formationOf(columns)).toMatch(/columns$/);
    const d = danced(columns, all("triple-scoot"));
    expect([d.formation, d.beats, d.steps[0]?.pairs.length, d.steps[0]?.also?.[0]?.alone?.length]).toEqual([formationOf(columns), 6, 3, 2]);
    same(danced(d.after, all("triple-scoot")).after, columns);
    // The same places as a Scoot Back in each half, by three pairs in place of two.
    same(d.after, danced(columns, all("scoot-back")).after);
  });
  it("Track 2: to right-hand waves, with whoever was on the left of each couple on the ends", () => {
    const d = danced(out, all("track-2"));
    expect([formationOf(out), d.formation, d.beats, fasr(d.after)?.arrangement]).toEqual(["completed-double-pass-thru", "rh-parallel-waves", 8, "boys-on-ends"]);
    expect(turning(out, d)).toEqual([-180, 180, -180, 180, -180, 180, -180, 180]);
    // Whoever was in front still is: they've gone on past the middle.
    for (const key of DANCERS) expect(Math.abs(d.after[key].x) + Math.abs(d.after[key].y)).toBe(key.endsWith("b") ? 4 : 2);
  });
  it("Linear Cycle: Hinge, fold, by, and peel, to couples facing", () => {
    for (const [set, formation, arrangement] of [[waves, "facing-lines", "normal-couples"], [lefts, "facing-lines", "normal-couples"], [tidal, "eight-chain-thru", "normal-couples"]] as const) {
      const d = danced(set, all("linear-cycle"));
      expect([d.formation, d.beats, ...hands(d)].slice(0, 2)).toEqual([formation, 9]);
      expect(d.steps.map(({ figure }) => figure)).toEqual(["hinge", "cycle"]);
      if (set !== tidal) expect(fasr(d.after)?.arrangement).toBe(arrangement);
      // From a wave of theirs to couples: each two are still beside each other.
      for (const [a, b] of d.steps[1]?.pairs ?? []) expect(Math.hypot(d.after[a].x - d.after[b].x, d.after[a].y - d.after[b].y)).toBe(2);
      expect(new Set(d.steps[1]?.pairs.map(([a]) => Math.abs(turnedBy(partsIn(set, d, a)))))).toEqual(new Set([450]));
      expect(new Set(d.steps[1]?.pairs.map(([, b]) => Math.abs(turnedBy(partsIn(set, d, b)))))).toEqual(new Set([270]));
    }
  });
  it("Peel Off: everybody half round, away from the middle, with whoever was in front on the ends", () => {
    const inside = after({ call: "star-thru", who: "heads" });
    for (const [set, formation] of [[out, "facing-lines"], [inside, "lines-facing-out"], [waves, "lh-tidal-two-faced-line"], [lefts, "rh-tidal-two-faced-line"]] as const) {
      const d = danced(set, all("peel-off"));
      expect([d.formation, d.beats]).toEqual([formation, 4]);
      for (const by of turning(set, d)) expect(Math.abs(by)).toBe(180);
      for (const key of DANCERS) expect((d.after[key].facing - set[key].facing + 720) % 360).toBe(180);
    }
    const lines = danced(out, all("peel-off")).after;
    for (const key of DANCERS) expect(Math.abs(lines[key].y)).toBe(3 * Number(Math.abs(out[key].x) === 3) + Number(Math.abs(out[key].x) === 1));
  });
  it("Peel the Top: whoever's in front peels, and they Fan the Top", () => {
    for (const [set, formation, between] of [[waves, "lh-parallel-waves", "lh-tidal-wave"], [lefts, "rh-parallel-waves", "rh-tidal-wave"]] as const) {
      const d = danced(set, all("peel-the-top"));
      expect([d.formation, d.beats, formationOf(d.steps[0]?.after ?? set), d.steps.length]).toEqual([formation, 6, between, 2]);
      same(danced(d.steps[0]?.after ?? set, all("fan-the-top")).after, d.after);
    }
    expect(dance(out, all("peel-the-top"))).toBeNull();
  });
  it("Explode and (Anything): half of Explode the Wave, and they do whatever's next from there", () => {
    const d = danced(waves, all("explode-and"));
    expect([d.formation, d.beats]).toEqual(["facing-lines", 2]);
    same(d.after, danced(waves, all("explode-the-wave")).steps[0]?.after ?? waves);
    expect(danced(tidal, all("explode-and")).formation).toBe("eight-chain-thru");
  });
  it("Load the Boat: everybody straight across, the ends round the outside to face in as couples, and the centers out between them", () => {
    const lines = after(FOUR, all("slide-thru"));
    const d = danced(lines, all("load-the-boat"));
    expect([d.formation, d.beats, fasr(d.after)?.arrangement]).toEqual(["eight-chain-thru", 12, "normal-couples"]);
    // They pass right shoulders all the way, so whoever goes round to the left is inside; and everybody goes three quarters round.
    for (const key of DANCERS) { expect([d.after[key].x, d.after[key].y]).toEqual([-lines[key].x, lines[key].y]); expect(Math.abs(turnedBy(partsIn(lines, d, key)))).toBe(270); }
    // The centers' own bit, a call at a time: Pass Thru, a quarter out, Partner Trade, Pass Thru.
    const [boy] = DANCERS.filter((key) => key.endsWith("b") && isCenter(lines, key));
    expect(boy !== undefined && isCenter(d.after, boy)).toBe(true);
    // The same with the lines along the other way.
    const other = after({ ...FOUR, who: "sides" }, all("slide-thru"));
    expect(danced(other, all("load-the-boat")).formation).toBe("eight-chain-thru");
    expect(dance(d.after, all("load-the-boat"))).toBeNull();
  });
  it("Crossfire: to columns, with whoever was on the ends beside the centers", () => {
    for (const way of ["left", "right"] as const) {
      const lines = after(FOUR, all(way === "left" ? "veer-left" : "veer-right"));
      const d = danced(lines, all("crossfire"));
      expect([d.formation, d.beats]).toEqual([way === "left" ? "rh-columns" : "lh-columns", 6]);
      // The centers' Trade turns them half round, and the ends' Cross Fold turns them, too.
      for (const key of DANCERS) expect(Math.abs(turnedBy(partsIn(lines, d, key)))).toBe(180);
    }
    expect(dance(waves, all("crossfire"))).toBeNull();
  });
  it("Coordinate: from columns to two-faced lines by the same hand, three pairs trading on the way", () => {
    for (const [way, by] of [["right", -1], ["left", 1]] as const) {
      const from = after(FOUR, all("slide-thru"), all("touch-a-quarter", way === "left" ? { way } : {}));
      const d = danced(from, all("coordinate"));
      expect([d.formation, d.beats, hands(d)]).toEqual([way === "left" ? "lh-two-faced-lines" : "rh-two-faced-lines", 8, [`coordinate ${way} 3`]]);
      const alone = d.steps[0]?.also?.[0]?.alone ?? [];
      expect(alone).toHaveLength(2);
      // Working it out a call at a time: once they've Circulated, whoever's across from somebody in the next half place is who they trade with.
      const round = danced(danced(from, all("circulate")).after, all("circulate")).after;
      const now = danced(from, all("circulate")).after;
      const half = (key: keyof SquareSet) => [(now[key].x + round[key].x) / 2, (now[key].y + round[key].y) / 2] as const;
      for (const [a, b] of d.steps[0]?.pairs ?? []) { const [p, q] = [half(a), half(b)]; expect(Math.hypot(p[0] - q[0], p[1] - q[1]), `${a} ${b}`).toBe(2); }
      // Whoever was at the front has gone round the end and traded.
      expect(turning(from, d).map((t) => t * by).sort((a, b) => a - b)).toEqual([180, 180, 180, 180, 180, 180, 360, 360]);
      // Those with nobody are on the ends, and so are the two from the very middle.
      for (const key of alone) expect(Math.max(Math.abs(d.after[key].x), Math.abs(d.after[key].y))).toBe(3);
    }
    expect(dance(waves, all("coordinate"))).toBeNull();
  });
  it("Dixie Grand: right, left and right, going round a circle by the end, with their left hands next", () => {
    for (const who of ["heads", "sides"] as const) for (const other of [false, true]) {
      let from = after({ call: "star-thru", who });
      // The same with the boys on the right of the girls.
      if (other) from = Object.fromEntries(DANCERS.map((key) => [key, from[(key[0] ?? "") + (key.endsWith("b") ? "g" : "b") as typeof key]])) as unknown as SquareSet;
      const d = danced(from, all("dixie-grand"));
      expect([d.formation, d.beats, ...hands(d)]).toEqual(["rlg-circle", 6, "pull-by right 2", "pull-by left 4", "pull-by right 4"]);
      // Whoever each has gone by is somebody of the other kind, and never the same one twice.
      for (const key of DANCERS) {
        const met = d.steps.flatMap(({ pairs }) => pairs.filter((two) => two.includes(key)).map(([a, b]) => (a === key ? b : a)));
        expect(new Set(met).size).toBe(met.length);
        expect(met.every((k) => k.endsWith("b") !== key.endsWith("b"))).toBe(true);
      }
      expect(legalNow(d.after, d).some(({ call }) => call.call === (other ? "allemande-right" : "allemande-left"))).toBe(true);
    }
    // Two boys in one lane and two girls in the other don't go round by turns.
    expect(dance(after(FOUR), all("dixie-grand"))).toBeNull();
  });
  it("& Spread: the centers slide apart and the ends go in between, once, after another call", () => {
    const spread = (from: SquareSet, call: SquareCall) => { const d = danced(from, call); return { d, slid: legalNow(d.after, d).find((n) => n.call.call === "and-spread") }; };
    const lines = after(FOUR, all("slide-thru"));
    for (const [from, call, formation] of [[waves, all("follow-your-neighbor"), "rh-parallel-waves"], [tidal, all("grand-swing-thru"), "lh-tidal-wave"], [twoFaced, all("acey-deucey"), "rh-two-faced-lines"], [twoFaced, all("ferris-wheel"), "facing-lines"], [lines, all("pass-thru"), "lines-facing-out"]] as const) {
      const { d, slid } = spread(from, call);
      expect([slid?.formation, slid?.beats], call.call).toEqual([formation, 2]);
      for (const key of DANCERS) {
        expect(((slid?.after[key].facing ?? 1) - d.after[key].facing + 720) % 360).toBe(0);
        if (d.formation !== "double-pass-thru" && !d.formation.includes("tidal") && slid) expect(isCenter(slid.after, key)).toBe(!isCenter(d.after, key));
      }
      expect(slid && legalNow(slid.after, slid).some(({ call: { call: next } }) => next === "and-spread")).toBe(false);
    }
    // It's not for a column or a circle, nor by itself, and nobody's hinted it.
    expect(spread(columns, all("triple-scoot")).slid).toBeUndefined();
    expect(legalNow(waves).some(({ call }) => call.call === "and-spread")).toBe(false);
    expect(callsNow(waves, danced(lefts, all("trade-the-wave")), "plus").some(({ call }) => call.call === "and-spread")).toBe(false);
  });
  describe("diamonds", () => {
    const twoFacedBy = (way: "left" | "right", who: "heads" | "sides" = "heads") => after({ ...FOUR, who }, all(way === "left" ? "veer-left" : "veer-right"));
    const hinged = (lines: SquareSet): Danced => dance(lines, { call: "single-hinge", who: "girls" }) ?? danced(lines, { call: "single-hinge", who: "boys" });
    const cases = [["left", "rh", "girls"], ["right", "lh", "boys"]] as const;
    it("come from the four in the middle of two-faced lines Hinging, and go back by the same call", () => {
      for (const side of ["heads", "sides"] as const) for (const [way, hand, who] of cases) {
        const lines = twoFacedBy(way, side);
        const d = hinged(lines);
        expect([d.formation, d.beats, d.call.who, d.steps[0]?.hand, fasr(d.after)?.arrangement]).toEqual([`${hand}-diamonds`, 2, who, hand === "rh" ? "right" : "left", who === "girls" ? "boys-on-points" : "girls-on-points"]);
        // Nobody on the ends moves, and who's with whom is as it was.
        for (const key of DANCERS) if (!isCenter(lines, key)) expect(d.after[key].facing % 360).toBe(lines[key].facing % 360);
        expect(fasr(d.after)?.relationship).toEqual(fasr(lines)?.relationship);
        // Two Hinges are half round, so four come back to where they were.
        const on = danced(d.after, { call: "single-hinge", who });
        same(on.after, danced(lines, { call: "trade", who: "centers" }).after);
        // It's not for the ends, nor for everybody. It's hinted to dancers who know what to do in a diamond; and Mainstream dancers can always get out.
        expect(dance(lines, { call: "single-hinge", who: who === "girls" ? "boys" : "girls" })).toBeNull();
        const hints = (beyond: "mainstream" | "older" | "plus") => callsNow(lines, undefined, beyond).some(({ formation }) => formation.endsWith("diamonds"));
        expect([hints("mainstream"), hints("older"), hints("plus")]).toEqual([false, false, true]);
        expect(toAllemande(d.after)?.[0]?.call.call).toBe("single-hinge");
      }
    });
    it("Diamond Circulate: a quarter on, points to centers and centers to points, and home in four", () => {
      for (const [way, hand] of cases) {
        const from = hinged(twoFacedBy(way)).after;
        const d = danced(from, all("diamond-circulate"));
        expect([d.formation, d.beats]).toEqual([`${hand}-diamonds`, 3]);
        expect(turning(from, d)).toEqual(DANCERS.map(() => (hand === "rh" ? -90 : 90)));
        const point = (set: SquareSet, key: keyof SquareSet) => set[key].x !== 0 && set[key].y !== 0;
        for (const key of DANCERS) expect(point(d.after, key)).toBe(!point(from, key));
        same([1, 2, 3, 4].reduce((set) => danced(set, all("diamond-circulate")).after, from), from);
      }
    });
    it("Flip and Cut the Diamond: to waves, or two-faced lines, by the same hand, with the points in the middle", () => {
      for (const [way, hand] of cases) {
        const from = hinged(twoFacedBy(way)).after;
        const point = (key: keyof SquareSet) => from[key].x !== 0 && from[key].y !== 0;
        const [flip, cut, on] = [danced(from, all("flip-the-diamond")), danced(from, all("cut-the-diamond")), danced(from, all("diamond-circulate"))];
        expect([flip.formation, flip.beats, cut.formation, cut.beats]).toEqual([`${hand}-parallel-waves`, 3, `${hand}-two-faced-lines`, 6]);
        for (const d of [flip, cut]) for (const key of DANCERS) {
          expect(isCenter(d.after, key)).toBe(point(key));
          // The centers face as they would after a Circulate, and the points have gone half round.
          if (point(key)) expect(Math.abs(turnedBy(partsIn(from, d, key)))).toBe(180);
          else expect((d.after[key].facing - on.after[key].facing + 720) % 360).toBe(0);
        }
        // They differ by which of the points is where: a Trade by the centers of the one, but for the way they face.
        for (const key of DANCERS) if (point(key)) expect([cut.after[key].x, cut.after[key].y]).not.toEqual([flip.after[key].x, flip.after[key].y]);
      }
      expect(dance(waves, all("flip-the-diamond"))).toBeNull();
    });
  });
  it("All 8 Spin the Top: half by the arm, the star on three quarters, and back to the same one, with the other four in the star", () => {
    for (const [into, formation, by] of [["allemande-thar", "thar", 1], ["wrong-way-thar", "wrong-way-thar", -1]] as const) {
      const from = after(all(into));
      const d = danced(from, all("all-8-spin-the-top"));
      expect([d.formation, d.beats, d.steps.length, formationOf(d.steps[0]?.after ?? from)]).toEqual([formation, 10, 2, formation]);
      const arm = (set: SquareSet, key: keyof SquareSet) => DANCERS.find((k) => k !== key && Math.sign(set[k].x) === Math.sign(set[key].x) && Math.sign(set[k].y) === Math.sign(set[key].y));
      for (const key of DANCERS) {
        expect(isCenter(d.after, key)).toBe(!isCenter(from, key));
        expect(arm(d.after, key)).toBe(arm(from, key));
        // Half round by the arm, and then the star's three quarters are the other way from the outside's one.
        expect(partsIn(from, d, key).map((part) => turnedBy([part]))).toEqual([180 * by, (isCenter(d.after, key) ? -270 : 90) * by]);
      }
      // Four times each way is where they began, and twice has the same four in the star.
      same(Array.from({ length: 8 }).reduce<SquareSet>((set) => danced(set, all("all-8-spin-the-top")).after, from), from);
      // With the girls in it, they go on from there as the boys would: to whoever's next, facing.
      for (const call of ["shoot-the-star", "shoot-the-star-full-around", "slip-the-clutch"] as const) {
        const on = danced(d.after, all(call));
        expect(on.formation).toBe(call === "slip-the-clutch" ? formation : "rlg-circle");
        expect(new Set(DANCERS.map((key) => Math.abs(turnedBy(partsIn(d.after, on, key))))).size).toBeLessThanOrEqual(2);
      }
      for (const beyond of ["older", "plus"] as const) expect(toAllemande(d.after, 12, () => true, beyond)).not.toBeNull();
    }
    expect(dance(waves, all("all-8-spin-the-top"))).toBeNull();
  });
  it("Ping Pong Circulate: the couples in to the wave and the four who come out of it to face in, and there again in some more", () => {
    const quarterTags = [...legalNow(SQUARED_SET), ...legalNow(after({ call: "star-thru", who: "heads" })), ...legalNow(after({ call: "star-thru", who: "sides" }))].filter(({ formation }) => formation === "rh-quarter-tag" || formation === "lh-quarter-tag").map((d) => d.after);
    expect(new Set(quarterTags.map(formationOf)).size).toBe(2);
    for (const from of quarterTags) {
      const d = danced(from, all("ping-pong-circulate"));
      expect([d.formation, d.beats, formationOf(d.steps[0]?.after ?? from)?.includes("three-quarter-tag")]).toEqual([formationOf(from), 6, true]);
      const wave = (set: SquareSet, key: keyof SquareSet) => set[key].x === 0 || set[key].y === 0;
      for (const key of DANCERS) { expect(wave(d.after, key)).toBe(!wave(from, key)); expect(Math.abs(turnedBy(partsIn(from, d, key)))).toBe(wave(from, key) ? 180 : 0); }
      // It's two paths of four places each.
      same(Array.from({ length: 4 }).reduce<SquareSet>((set) => danced(set, all("ping-pong-circulate")).after, from), from);
    }
    expect(dance(waves, all("ping-pong-circulate"))).toBeNull();
  });
  describe("the long ones", () => {
    /** That nobody's on anybody else's place, and that everybody's turning adds up to where they face, all the way through. */
    const sound = (from: SquareSet, d: Danced): void => {
      let at = from;
      const parts = DANCERS.map((key) => partsIn(from, d, key));
      d.steps.forEach((step, i) => {
        expect(new Set(DANCERS.map((key) => `${String(step.after[key].x)} ${String(step.after[key].y)}`)).size).toBe(8);
        DANCERS.forEach((key, k) => { const part = parts[k]?.[i]; expect(((step.after[key].facing - at[key].facing - turnedBy(part ? [part] : [])) % 360 + 360) % 360, `${step.figure} ${key}`).toBe(0); });
        at = step.after;
      });
    };
    const from = [waves, lefts, after({ ...FOUR, who: "sides" }, all("ocean-wave")), after(FOUR, all("touch-a-quarter"))];
    it("Relay the Deucey: six turns, three pairs and then two by turns, to waves by the same hand with the ends still ends", () => {
      for (const set of from) {
        const d = danced(set, all("relay-the-deucey"));
        const [one, other] = formationOf(set) === "rh-parallel-waves" ? ["right", "left"] : ["left", "right"];
        expect([d.formation, d.beats, ...hands(d)]).toEqual([formationOf(set), 20, `wave-turn ${one} 4`, `cast ${other} 2`, `wave-turn ${one} 3`, `wave-turn ${other} 2`, `wave-turn ${one} 3`, `cast ${other} 2`]);
        sound(set, d);
        for (const key of DANCERS) expect(isCenter(d.after, key)).toBe(isCenter(set, key));
        // Whoever isn't turning is going on round the outside, but for the first of them, when everybody is.
        for (const { pairs, also } of d.steps.slice(1)) expect(pairs.length * 2 + (also?.[0]?.alone?.length ?? 0)).toBe(8);
      }
    });
    it("Spin Chain the Gears, and Exchange: two stars, and back to waves by the same hand", () => {
      for (const set of from) {
        const [gears, exchange] = [danced(set, all("spin-chain-the-gears")), danced(set, all("spin-chain-and-exchange-the-gears"))];
        expect([gears.formation, gears.beats, exchange.formation, exchange.beats]).toEqual([formationOf(set), 24, formationOf(set), 26]);
        expect(gears.steps.map(({ figure }) => figure)).toEqual(["wave-turn", "cast", "wave-turn", "gear", "wave-turn", "cast"]);
        expect(exchange.steps.map(({ figure }) => figure)).toEqual(["wave-turn", "cast", "wave-turn", "gear", "exchange"]);
        for (const d of [gears, exchange]) sound(set, d);
        // They're the same as far as the stars, and one Spin Chain Thru as far as the turn in the middle.
        exchange.steps.slice(0, 4).forEach((step, i) => { same(step.after, gears.steps[i]?.after ?? set); });
        const stars = [exchange.steps[3], ...(exchange.steps[3]?.also ?? [])].map((part) => part?.alone ?? []);
        expect(stars.map((four) => four.length)).toEqual([4, 4]);
        // Each star goes to the other end of the set, keeping its four together.
        const middle = (at: SquareSet, four: readonly (keyof SquareSet)[]) => [four.reduce((n, key) => n + at[key].x, 0), four.reduce((n, key) => n + at[key].y, 0)].map(Math.sign);
        const before = exchange.steps[3]?.after ?? set;
        for (const four of stars) expect(middle(exchange.after, four)).toEqual(middle(before, four).map((v) => 0 - v));
        // Four in a star, one behind the last, and the first of them is nearest the other star.
        for (const four of [exchange.steps[4], ...(exchange.steps[4]?.also ?? [])].map((part) => part?.alone ?? [])) { const [first] = four; expect(first !== undefined && Math.abs(before[first].x) + Math.abs(before[first].y)).toBe(1); }
      }
      // From facing couples they step to a wave first.
      for (const call of ["relay-the-deucey", "spin-chain-the-gears", "spin-chain-and-exchange-the-gears"] as const) { const d = danced(after(FOUR), all(call)); expect(d.steps[0]?.figure).toBe("step-to-wave"); same(d.after, danced(waves, all(call)).after); }
    });
    it("Teacup Chain: from home to home in 32 beats, each lady turned by every man, by a star every other time", () => {
      for (const who of ["heads", "sides"] as const) {
        const d = danced(SQUARED_SET, { call: "teacup-chain", who });
        expect([d.formation, d.beats, d.steps.length]).toEqual(["squared-set", 32, 8]);
        same(d.after, SQUARED_SET);
        sound(SQUARED_SET, d);
        for (const lady of ["1g", "2g", "3g", "4g"] as const) {
          const turns = d.steps.flatMap(({ figure, hand, pairs, also }) => [{ figure, hand, pairs }, ...(also ?? [])]);
          const met = turns.filter(({ figure }) => figure === "arm-turn" || figure === "courtesy-turn").flatMap(({ hand, pairs }) => pairs.filter((two) => two.includes(lady)).map(([man]) => [man, hand]));
          const n = Number(lady[0]);
          const mine = (n % 2 === 1) === (who === "heads");
          // On a man at a time, counterclockwise: her corner first, and her partner last.
          expect(met).toEqual((mine ? ["left", "right", "right", "left"] : ["right", "right", "left", "left"]).map((hand, k) => [`${String(((n + k) % 4) + 1)}b`, hand]));
          const stars = turns.filter(({ figure, pairs }) => figure === "cup-star" && pairs.some((two) => two.includes(lady))).map(({ hand }) => hand);
          expect(stars).toEqual(mine ? ["right", "left"] : ["left", "right"]);
        }
      }
      expect(dance(SQUARED_SET, all("teacup-chain"))).toBeNull();
      expect(dance(waves, { call: "teacup-chain", who: "heads" })).toBeNull();
    });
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
    // Some of them walk out of it, and don't: the middle two of a Coordinate, the centers of a Crossfire or a Load the Boat, and everybody in a Track 2.
    const who = (from: SquareSet, call: SquareCall) => { const rolls = rollsAfter(from, danced(from, call)) ?? "--------"; return DANCERS.filter((_, i) => rolls[i] !== "-"); };
    expect(who(columns, all("coordinate"))).toHaveLength(6);
    expect(who(twoFaced, all("crossfire"))).toEqual(DANCERS.filter((key) => !isCenter(twoFaced, key)));
    expect(who(lines, all("load-the-boat"))).toEqual(DANCERS.filter((key) => !isCenter(lines, key)));
    expect(who(out, all("track-2"))).toEqual([]);
    expect(who(out, all("peel-off"))).toEqual([...DANCERS]);
    // It says which way for everybody, so that a list of calls still says where they end.
    expect(dance(box, all("and-roll"))).toBeNull();
    expect(callsNow(waves, danced(waves, all("trade-the-wave")), "plus").some(({ call }) => call.call === "and-roll")).toBe(false);
  });
});
