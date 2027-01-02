import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  isAllemande, DANCERS, SQUARED_SET, besideOf, callsNow, dance, dancerId, facingOf, formationOf, isHome, isStandard, legalNow, onLeftOf, slotOf, squaredFrom, startOf, wayHome, type Danced, type SquareCall, type SquareDancer, type SquareSet, type Who,
} from "../src/square.js";
import { REACHED, callsTo, keyOf } from "./reached.js";
import { fasr } from "../src/fasr.js";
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
/** How many calls each of them is from home, worked back from home. */
const FROM_HOME = callsTo(isHome);
const isCenter = (set: SquareSet, key: SquareDancer) => Math.abs(set[key].x) <= 1 && Math.abs(set[key].y) <= 1;
const circulates = (set: SquareSet) => callsNow(set).filter((d) => d.call.call === "circulate").map((d) => d.call.who);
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

  const boys = (call: SquareCall["call"]): SquareCall => ({ call, who: "boys" });
  const girls = (call: SquareCall["call"]): SquareCall => ({ call, who: "girls" });

  it("Square Thru 4, Swing Thru, Boys Run, Bend the Line: waves, two-faced lines, facing lines with partners sorted", () => {
    const danced = go(heads("square-thru"), all("swing-thru"), boys("run"), all("bend-the-line"));
    expect(formations(danced)).toEqual(["eight-chain-thru", "rh-parallel-waves", "rh-two-faced-lines", "facing-lines"]);
    // Two beats to step to the wave, then half by the right and half by the left.
    expect(danced[1]?.steps.map((s) => [s.figure, s.hand, s.pairs.length, s.from, s.to])).toEqual([["step-to-wave", "right", 4, 0, 2], ["wave-turn", "right", 4, 2, 5], ["wave-turn", "left", 2, 5, 8]]);
    // Normal couples again: every boy can Star Thru with the girl he faces.
    expect(dance(end(danced), all("star-thru"))?.formation).toBe("eight-chain-thru");
  });

  it("Swing Thru, Boys Run, Wheel and Deal is couples facing, with normal couples", () => {
    const danced = go(heads("square-thru"), all("swing-thru"), boys("run"), all("wheel-and-deal"));
    expect(danced.at(-1)?.formation).toBe("eight-chain-thru");
    expect(dance(end(danced), all("right-and-left-thru"))).not.toBeNull();
  });

  it("Touch a Quarter: waves from an Eight Chain Thru, columns from facing lines, right hands with whoever you faced", () => {
    const box = go(heads("square-thru"));
    expect(formations(go(heads("square-thru"), all("touch-a-quarter")))).toContain("rh-parallel-waves");
    const columns = [heads("square-thru"), all("star-thru"), all("touch-a-quarter")];
    expect(formations(go(...columns, girls("run")))).toEqual(["eight-chain-thru", "facing-lines", "rh-columns", "eight-chain-thru"]);
    expect(go(...columns, boys("run")).at(-1)?.formation).toBe("trade-by");
    const [before, after] = [end(box), end(go(heads("square-thru"), all("touch-a-quarter")))];
    for (const key of DANCERS) expect((before[key].facing - after[key].facing + 360) % 360).toBe(90);
  });

  it("Step to a Wave is everyone's right hand, the girls in the middle, and a Swing Thru carries on from it", () => {
    const wave = end(go(heads("square-thru"), all("ocean-wave")));
    expect(formationOf(wave)).toBe("rh-parallel-waves");
    for (const key of DANCERS) expect(Math.abs(wave[key].x) + Math.abs(wave[key].y)).toBe(key.endsWith("g") ? 2 : 4);
    expect(end(go(heads("square-thru"), all("ocean-wave"), all("swing-thru")))).toEqual(end(go(heads("square-thru"), all("swing-thru"))));
  });

  it("two Trades are nothing, nor are two Runs by the same people, and a trade is by the hand they have", () => {
    for (const lead of [[], [boys("run")]]) {
      const start = [heads("square-thru"), all("swing-thru"), ...lead];
      const from = end(go(...start));
      const who = lead.length === 0 ? boys : girls;
      const [once, twice] = go(...start, who("trade"), who("trade")).slice(-2);
      expect(once?.steps[0]?.hand).toBe(lead.length === 0 ? "left" : "right");
      expect(twice?.after).toEqual(from);
      // The ends aren't next to each other: each goes round to where the other was, and it takes them longer.
      const ends = dance(from, (lead.length === 0 ? girls : boys)("trade"));
      expect([ends?.steps[0]?.figure, ends?.beats, ends?.formation]).toEqual(["trade-over", 4, formationOf(from)]);
    }
    const start = [heads("square-thru"), all("touch-a-quarter")];
    expect(callsNow(end(go(...start))).map((d) => `${d.call.who} ${d.call.call}`)).toEqual(expect.arrayContaining(["boys run", "girls run", "all swing-thru", "centers trade"]));
  });

  it("whoever's called Runs round whoever isn't, and a Swing Thru starts by the right from a left-hand wave too", () => {
    const waves = end(go(heads("square-thru"), all("swing-thru")));
    // The centers round the ends is the ends facing as they did, in the middle; and nobody runs round somebody who's running too.
    expect(dance(waves, { call: "run", who: "centers" })?.formation).toBe("rh-two-faced-lines");
    expect(dance(end(go(heads("square-thru"), all("slide-thru"), all("touch-a-quarter"))), { call: "run", who: "centers" })).toBeNull();
    const sashayed = end(go(heads("square-thru"), all("swing-thru"), girls("run")));
    expect(formationOf(sashayed)).toBe("lh-two-faced-lines");
    expect(callsNow(sashayed).map((d) => d.call.call)).not.toContain("wheel-and-deal");
    expect(dance(sashayed, all("bend-the-line"))?.formation).toBe("facing-lines");
    // Boys in the middle and girls on the ends, left hands: every facing turned about.
    const at = (key: (typeof DANCERS)[number]) => ({ ...waves[key], facing: (waves[key].facing + 180) % 360 });
    const left = { "1b": at("1b"), "1g": at("1g"), "2b": at("2b"), "2g": at("2g"), "3b": at("3b"), "3g": at("3g"), "4b": at("4b"), "4g": at("4g") };
    expect(formationOf(left)).toBe("lh-parallel-waves");
    // Those who can by the right are the centers there, and then everybody by the left.
    const swung = dance(left, all("swing-thru"));
    expect(swung?.steps.map(({ hand, pairs }) => [hand, pairs.length])).toEqual([["right", 2], ["left", 4]]);
    expect(swung?.formation).toBe("lh-parallel-waves");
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

  it("a call for everybody ends where CALLERLAB's definitions have it end, from every position there is", () => {
    for (const { set: from, now } of REACHED.values()) for (const danced of now) {
      const at = formationOf(from);
      const { call, who, count = 4, face } = danced.call;
      // The chart's promenade ends still promenading; ours is Promenade Home. And a Tag the Line's last quarter is its own test.
      if (at === null || who !== "all" || count !== 4 || call === "promenade" || face !== undefined) continue;
      // None of these is on a chart. They have their own tests.
      if (call === "allemande-right" || call === "single-circle-to-a-wave" || call === "balance" || call === "single-file-promenade" || call === "dosado-to-a-wave" || !(call in STANDARD_APPLICATIONS)) continue;
      const apps: readonly StandardApplication[] = STANDARD_APPLICATIONS[call as keyof typeof STANDARD_APPLICATIONS].applications;
      // The chart's own line for this formation, or the one for the smallest group that dances it.
      const lines = apps.some((app) => app.from === at) ? apps.filter((app) => app.from === at) : apps.filter((app) => app.from !== "any" && formationsHolding(app.from).includes(at));
      // Star Thru and Slide Thru turn the boys one way and the girls the other. The chart's endings are for a boy and a girl side by side;
      // these are where two boys and two girls end, worked through by hand.
      const others: Readonly<Record<string, string>> = {
        "facing-lines boys-on-left": "double-pass-thru", "facing-lines girls-on-left": "completed-double-pass-thru",
        "eight-chain-thru boys-outside": "lh-two-faced-lines", "eight-chain-thru girls-outside": "rh-two-faced-lines",
      };
      const other = call === "star-thru" || call === "slide-thru" ? others[`${at} ${fasr(from)?.arrangement ?? ""}`] : undefined;
      if (other !== undefined) {
        if (danced.formation !== other) expect.fail(`${call} from ${keyOf(from)} ended in ${danced.formation}, not ${other}`);
        continue;
      }
      const ends = lines.flatMap((app) => (app.who === undefined && app.to !== undefined ? [app.to === "same" ? at : app.to] : []));
      if (ends.length > 0 && !ends.includes(danced.formation)) expect.fail(`${call} from ${at} ended in ${danced.formation}, not ${ends.join(" or ")}`);
    }
  });

  it("every Circulate, from every position, keeps the formation, and nobody lands on anybody", () => {
    const seen = new Set<string>();
    for (const { set, now } of REACHED.values()) for (const { call, after, formation, beats, steps } of now) {
      if (call.call !== "circulate") continue;
      seen.add(`${call.who} ${String(formationOf(set))}`);
      const [step] = steps;
      const moving = call.who === "couples" ? step?.pairs.flat() ?? [] : step?.alone ?? [];
      const problems = [
        formation !== formationOf(set) && "changed formation",
        beats !== 4 && "isn't four beats",
        new Set(DANCERS.map((k) => `${String(after[k].x)} ${String(after[k].y)}`)).size !== 8 && "two on one spot",
        (call.who === "couples") !== (step?.alone === undefined) && "alone is for everybody but couples",
        // Everybody who's called moves two along or across to the far side, turned about; nobody else does anything.
        DANCERS.some((k) => {
          const [a, b] = [set[k], after[k]];
          if (!moving.includes(k)) return a !== b;
          const rad = (a.facing * Math.PI) / 180;
          const straight = b.facing === a.facing && b.x === a.x + 2 * Math.round(Math.cos(rad)) && b.y === a.y + 2 * Math.round(Math.sin(rad));
          const round = Math.abs(b.facing - a.facing) === 180 && Math.abs(b.x) === Math.abs(a.x) && Math.abs(b.y) === Math.abs(a.y) && (b.x === a.x) !== (b.y === a.y);
          return !straight && !round;
        }) && "somebody went astray",
        // From waves and two-faced lines the ends stay ends.
        !(formation === "rh-columns" || formation === "lh-columns") && DANCERS.some((k) => isCenter(set, k) !== isCenter(after, k)) && "ends and centers mixed",
      ].filter((p) => p !== false);
      if (problems.length > 0) expect.fail(`${call.who} circulate from ${String(formationOf(set))}: ${problems.join(", ")}`);
    }
    const some = ["boys", "girls", "centers", "outsides"];
    expect([...seen].sort()).toEqual([
      ...["rh-parallel-waves", "lh-parallel-waves"].flatMap((f) => some.map((who) => `${who} ${f}`)), "all rh-parallel-waves",
      ...["rh-two-faced-lines", "lh-two-faced-lines"].flatMap((f) => ["all", "couples", ...some].map((who) => `${who} ${f}`)), "all rh-columns", "all lh-columns",
    ].sort());
  });

  it("four Circulates bring everybody back, and Couples Circulate ends where All Eight does", () => {
    for (const lead of [[all("ocean-wave")], [all("swing-thru"), boys("run")], [all("star-thru"), all("touch-a-quarter")]]) {
      const start = [heads("square-thru"), ...lead];
      const round = lead.length === 2 && lead[1]?.call === "touch-a-quarter" ? 8 : 4;
      expect(keyOf(end(go(...start, ...Array.from({ length: round }, () => all("circulate")))))).toBe(keyOf(end(go(...start))));
    }
    const lines = [heads("square-thru"), all("swing-thru"), boys("run")];
    const couples = go(...lines, { call: "circulate", who: "couples" });
    expect(end(couples)).toEqual(end(go(...lines, all("circulate"))));
    // The one on the left first: the boy, because after Boys Run they're normal couples.
    expect(couples.at(-1)?.steps[0]?.pairs.map(([left, right]) => [left.slice(1), right.slice(1)])).toEqual([["b", "g"], ["b", "g"], ["b", "g"], ["b", "g"]]);
  });

  it("Circulate is only offered in the arrangements the charts have", () => {
    const touched = end(go(heads("square-thru"), all("touch-a-quarter")));
    // Boys all facing one way and girls the other: ends and centers of both, so no Boys, and no All Eight.
    expect(circulates(touched)).toEqual(["centers", "outsides"]);
    // The boys would land on girls who are standing still.
    for (const who of ["boys", "girls"] as const) expect(dance(touched, { call: "circulate", who })).toBeNull();
    // All Eight can still be danced by whoever asks.
    expect(dance(touched, all("circulate"))?.formation).toBe("rh-parallel-waves");
    const wave = end(go(heads("square-thru"), all("ocean-wave")));
    expect(circulates(wave)).toEqual(["all", "centers", "outsides", "boys", "girls"]);
    const columns = end(go(heads("square-thru"), all("star-thru"), all("touch-a-quarter")));
    expect(circulates(columns)).toEqual(["all"]);
    // Two boys behind two girls: trade a boy and a girl in each column.
    const swapped = (a: SquareDancer, b: SquareDancer, set: SquareSet): SquareSet => ({ ...set, [a]: set[b], [b]: set[a] });
    const longways = Math.abs(columns["1b"].x) === 3 || DANCERS.some((k) => Math.abs(columns[k].x) === 3);
    const inOrder = [-1, 1].map((short) => DANCERS.filter((k) => (longways ? columns[k].y : columns[k].x) === short).sort((a, b) => (longways ? columns[a].x - columns[b].x : columns[a].y - columns[b].y)));
    const twos = inOrder.reduce((set, [, second, third]) => (second === undefined || third === undefined ? set : swapped(second, third, set)), columns);
    expect(formationOf(twos)).toBe("rh-columns");
    expect(circulates(twos)).toEqual([]);
    for (const who of ["couples", "centers", "boys"] as const satisfies readonly Who[]) expect(dance(columns, { call: "circulate", who })).toBeNull();
    expect(dance(wave, { call: "circulate", who: "couples" })).toBeNull();
    expect(dance(end(go(heads("square-thru"))), all("circulate"))).toBeNull();
    expect(dance(end(go(heads("square-thru"))), { call: "pass-thru", who: "couples" })).toBeNull();
  });

  it("the Ocean Wave Rule: what goes from facing couples goes from a right-hand wave as if they'd stepped back", () => {
    const [box, wave] = [[heads("square-thru")], [heads("square-thru"), all("ocean-wave")]];
    const danced = go(...wave, all("right-and-left-thru")).at(-1);
    expect(danced?.after).toEqual(end(go(...box, all("right-and-left-thru"))));
    expect(danced?.steps.map((s) => [s.figure, s.hand, s.from, s.to])).toEqual([["pull-by", "right", 0, 2], ["courtesy-turn", "left", 2, 6]]);
    // Right hands with whoever they already have by the right.
    expect(danced?.steps[0]?.pairs).toEqual(go(...wave).at(-1)?.steps[0]?.pairs);
    for (const { set, now } of REACHED.values()) if (formationOf(set) === "rh-parallel-waves") {
      const boysOnEnds = DANCERS.every((k) => isCenter(set, k) === k.endsWith("g"));
      if (now.some((d) => d.call.call === "right-and-left-thru") !== boysOnEnds) expect.fail(keyOf(set));
    }
    for (const call of ["pass-thru", "square-thru", "slide-thru", "dosado", "box-the-gnat"] as const) expect(dance(end(go(...wave)), all(call))?.after, call).toEqual(end(go(...box, all(call))));
    // Not one that steps to a wave itself, and not from the left; a Left Square Thru is the one that does.
    expect(dance(end(go(...wave)), all("pass-the-ocean"))).toBeNull();
    const left = end(go(...box, all("left-swing-thru")));
    expect(formationOf(left)).toBe("lh-parallel-waves");
    expect(dance(left, all("square-thru"))).toBeNull();
    expect(dance(left, all("left-square-thru"))?.steps[0]?.hand).toBe("left");
  });

  const centers = (call: SquareCall["call"]): SquareCall => ({ call, who: "centers" });

  it("Centers Swing Thru from a Double Pass Thru steps to a wave first, and is a quarter tag", () => {
    const danced = go(heads("star-thru"), centers("swing-thru")).at(-1);
    expect(danced?.formation).toBe("rh-quarter-tag");
    expect(danced?.steps.map((s) => [s.figure, s.hand, s.pairs.length, s.from, s.to])).toEqual([["step-to-wave", "right", 2, 0, 2], ["wave-turn", "right", 2, 2, 5], ["wave-turn", "left", 1, 5, 8]]);
    // The same as stepping to the wave and then calling it, and the couples outside stand still.
    expect(danced?.after).toEqual(end(go(heads("star-thru"), centers("ocean-wave"), centers("swing-thru"))));
    const before = end(go(heads("star-thru")));
    for (const k of DANCERS) if (!isCenter(before, k)) expect(danced?.after[k]).toEqual(before[k]);
    // From a Trade By the couples outside face out.
    expect(formations(go(heads("star-thru"), centers("pass-thru"), all("pass-thru"), centers("swing-thru"))).at(-1)).toBe("rh-three-quarter-tag");
  });

  it("Centers Square Thru from a Double Pass Thru: out to the empty sides after 2 or 4, to the others after 3", () => {
    const thru = (count: 1 | 2 | 3 | 4) => go(heads("star-thru"), { ...centers("square-thru"), count }).at(-1);
    expect([1, 2, 3, 4].map((n) => thru(n as 1 | 2 | 3 | 4)?.formation)).toEqual(["eight-chain-thru", "inverted-square", "eight-chain-thru", "inverted-square"]);
    expect(thru(4)?.steps.at(-1)?.figure).toBe("back-out");
    expect(thru(4)?.beats).toBe(12);
  });

  it("Extend goes on a wave at a time, from couples facing to couples facing out", () => {
    const start = [heads("star-thru")];
    expect(formations(go(...start, ...Array.from({ length: 4 }, () => all("extend"))))).toEqual(["double-pass-thru", "rh-quarter-tag", "rh-parallel-waves", "rh-three-quarter-tag", "completed-double-pass-thru"]);
    // All the way is a Double Pass Thru, from the start or from the first wave.
    const through = end(go(...start, all("double-pass-thru")));
    expect(end(go(...start, ...Array.from({ length: 4 }, () => all("extend"))))).toEqual(through);
    expect(end(go(...start, all("extend"), all("double-pass-thru")))).toEqual(through);
    // By the left it's the same, from left-hand waves.
    for (const { set, now } of REACHED.values()) for (const { call, after } of now) if (call.call === "extend" && formationOf(set) === "lh-parallel-waves") {
      expect(formationOf(after)).toBe("lh-three-quarter-tag");
      expect(dance(after, all("extend"))?.formation).toBe("completed-double-pass-thru");
    }
  });

  it("the two in the very middle of a tag's wave trade by the left, and the two on its ends go over them", () => {
    const wave = end(go(heads("star-thru"), centers("ocean-wave")));
    const [boysTrade, girlsTrade, traded] = [dance(wave, boys("trade")), dance(wave, girls("trade")), dance(wave, centers("trade"))];
    // Whichever of the boys and the girls are in the middle, the others are on the ends.
    const [middle, ends] = boysTrade?.steps[0]?.figure === "wave-turn" ? [boysTrade, girlsTrade] : [girlsTrade, boysTrade];
    expect([middle?.beats, ends?.steps[0]?.figure, ends?.beats, ends?.formation]).toEqual([3, "trade-over", 4, formationOf(wave)]);
    expect(traded?.steps.map((s) => [s.hand, s.pairs.length])).toEqual([["left", 1]]);
    expect(middle?.after).toEqual(traded?.after);
    expect(traded && dance(traded.after, centers("trade"))?.after).toEqual(wave);
    expect(dance(wave, { call: "trade", who: "outsides" })).toBeNull();
  });

  it("offers Extend only in the arrangements the charts have, but always from the last wave", () => {
    for (const { set, now } of REACHED.values()) {
      const formation = formationOf(set);
      const offered = now.some((d) => d.call.call === "extend");
      if (formation === "rh-three-quarter-tag" || formation === "lh-three-quarter-tag" || formation === "rh-quarter-tag") { if (!offered) expect.fail(`nothing out of ${formation}`); }
      else if (formation === "rh-parallel-waves" || formation === "lh-parallel-waves") {
        const middle = DANCERS.filter((k) => isCenter(set, k)).map((k) => k.slice(1));
        if (offered !== (new Set(middle).size === 1)) expect.fail(`${formation} with ${middle.join("")} in the centers`);
      }
    }
    expect(dance(end(go(heads("square-thru"))), all("extend"))).toBeNull();
    expect(dance(end(go(heads("square-thru"))), all("double-pass-thru"))).toBeNull();
    expect(dance(end(go(heads("star-thru"))), centers("extend"))).toBeNull();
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
  }, 30_000);

  it("everybody who ends up somewhere else, or turned, is in the call, and nobody's in two parts of a step", () => {
    for (const { set, now } of REACHED.values()) for (const { call, after, steps } of now) {
      const named = steps.map((step) => [step, ...(step.also ?? [])].flatMap((part) => [...part.pairs.flat(), ...(part.alone ?? [])]));
      if (named.some((keys) => new Set(keys).size !== keys.length)) expect.fail(`somebody's in two parts of ${call.call}`);
      const all = new Set(named.flat());
      const from = startOf(set, call);
      if (DANCERS.some((k) => !all.has(k) && (from[k].x !== after[k].x || from[k].y !== after[k].y || from[k].facing !== after[k].facing))) expect.fail(`${call.who} ${call.call} from ${keyOf(set)} moved somebody it doesn't name`);
    }
  });

  it("called twice, these put everybody back", () => {
    const twice = new Map<string, number>();
    for (const { set, now } of REACHED.values()) for (const { call, after } of now) {
      if (!["half-sashay", "rollaway", "u-turn-back", "zoom", "couples-trade", "box-the-gnat"].includes(call.call)) continue;
      // Outsides who turn about in lines are still the outsides; heads who turn about at home may not be in reach to be called again.
      const again = dance(after, call);
      if (again === null) continue;
      twice.set(call.call, (twice.get(call.call) ?? 0) + 1);
      if (keyOf(again.after) !== keyOf(startOf(set, call))) expect.fail(`${call.who} ${call.call} twice from ${keyOf(set)}`);
    }
    expect([...twice.keys()].sort()).toEqual(["box-the-gnat", "couples-trade", "half-sashay", "rollaway", "u-turn-back", "zoom"]);
  });

  it("and these come to the same as others: Slide Thru and Star Thru, a Veer Left and a Veer Right and a Pass Thru, Dive Thru and Pass to the Center, either Square Thru", () => {
    const seen = new Set<string>();
    const same = (set: SquareSet, one: readonly SquareCall[], other: readonly SquareCall[]): void => {
      const [a, b] = [one, other].map((calls) => calls.reduce<SquareSet | null>((now, call) => now && (dance(now, call)?.after ?? null), set));
      if (!a || !b || keyOf(a) !== keyOf(b)) expect.fail(`${one.map((c) => c.call).join(", ")} isn't ${other.map((c) => c.call).join(", ")} from ${keyOf(set)}`);
      seen.add(one[0]?.call ?? "");
    };
    for (const { set, now } of REACHED.values()) for (const { call } of now) {
      const { who } = call;
      if (call.call === "slide-thru" && now.some((d) => d.call.call === "star-thru" && d.call.who === who)) same(set, [call], [{ call: "star-thru", who }]);
      if (call.call === "veer-left" && formationOf(set) === "eight-chain-thru") same(set, [call, { call: "veer-right", who }], [{ call: "pass-thru", who }]);
      if (call.call === "dive-thru") same(set, [call], [{ call: "pass-to-the-center", who }]);
      if (call.call === "left-square-thru") same(set, [call], [{ ...call, call: "square-thru" }]);
    }
    expect([...seen].sort()).toEqual(["dive-thru", "left-square-thru", "slide-thru", "veer-left"]);
  });

  // By hand: the Square Thru leaves 1b beside 3g, facing 4g and 4b. The Swing Thru puts 4b next to 4g and 1b next to 3g, they run round them, and the wheel keeps couples together.
  it("Heads Square Thru, Swing Thru, Boys Run and Ferris Wheel is a Double Pass Thru, the heads with their opposites and the sides with their partners", () => {
    const danced = go(heads("square-thru"), all("swing-thru"), { call: "run", who: "boys" }, all("ferris-wheel"));
    expect(formations(danced)).toEqual(["eight-chain-thru", "rh-parallel-waves", "rh-two-faced-lines", "double-pass-thru"]);
    expect(fasr(end(danced))?.relationship.map((r) => r.is)).toEqual(["opposite", "partner", "opposite", "partner"]);
    expect(danced.at(-1)?.steps[0]).toMatchObject({ figure: "wheel", from: 0, to: 6, also: [{ figure: "wheel-in" }] });
  });

  it("Lead Right goes to the couple on the right and Lead Left to the one on the left, and Pass the Ocean leaves the girls in the center of each wave", () => {
    const facing = (call: "lead-right" | "lead-left") => { const danced = go(heads(call)); expect(danced[0]?.formation).toBe("eight-chain-thru"); return fasr(end(danced))?.relationship.filter((r) => r.boy === "1b" || r.boy === "3b").map((r) => r.is); };
    // His corner is the girl on his left, in the couple on that side.
    expect([facing("lead-right"), facing("lead-left")]).toEqual([["right-hand", "right-hand"], ["corner", "corner"]]);
    for (const { set, now } of REACHED.values()) for (const { call, after } of now) if (call.call === "pass-the-ocean" && call.who === "all") {
      if (DANCERS.some((k) => isCenter(after, k) !== k.endsWith("g"))) expect.fail(keyOf(set));
    }
  });

  it("in a Trade By the centers pass while the others trade, over the same beats", () => {
    const from = [...REACHED.values()].find(({ set, now }) => formationOf(set) === "trade-by" && now.some((d) => d.call.call === "trade-by"));
    const step = from?.now.find((d) => d.call.call === "trade-by")?.steps;
    expect(step).toHaveLength(1);
    expect(step?.[0]).toMatchObject({ figure: "pass", from: 0, to: 4, also: [{ figure: "trade", hand: "none" }] });
    expect(from && step?.[0]?.pairs.flat().every((k) => isCenter(from.set, k))).toBe(true);
  });

  it("a Flutterwheel is a Right and Left Thru and a Ladies Chain, a Reverse Flutterwheel is a Ladies Chain, and a Split Two is a Pass Thru", () => {
    const after = (set: SquareSet, ...calls: readonly SquareCall[]) => calls.reduce<SquareSet | null>((now, call) => now && (dance(now, call)?.after ?? null), set);
    const same: Readonly<Record<string, readonly SquareCall["call"][]>> = {
      "flutterwheel": ["right-and-left-thru", "ladies-chain"], "reverse-flutterwheel": ["ladies-chain"], "wheel-around": ["reverse-wheel-around"],
    };
    const seen = new Map<string, number>();
    for (const { set, now } of REACHED.values()) for (const { call, after: to } of now) {
      const other = call.call === "split-two" ? after(set, all("pass-thru")) : same[call.call] && after(set, ...(same[call.call] ?? []).map((id) => ({ call: id, who: call.who })));
      if (other === undefined) continue;
      if (other === null || keyOf(other) !== keyOf(to)) expect.fail(`${call.who} ${call.call} from ${keyOf(set)}`);
      seen.set(call.call, (seen.get(call.call) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual(["flutterwheel", "reverse-flutterwheel", "split-two", "wheel-around"]);
  });

  /** A line facing in, read from its left. */
  const lineOf = (set: SquareSet, key: SquareDancer): string => {
    const { x, y, facing } = set[key];
    const rad = (facing * Math.PI) / 180;
    const [lx, ly] = [-Math.round(Math.sin(rad)), Math.round(Math.cos(rad))];
    return DANCERS.filter((k) => set[k].facing % 360 === facing % 360 && (set[k].x - x) * ly === (set[k].y - y) * lx).sort((a, b) => (set[b].x - set[a].x) * lx + (set[b].y - set[a].y) * ly).join(" ");
  };
  // These five are worked through by hand from the definitions.
  it("Heads Lead Right and Circle to a Line puts couples 1 and 2 in one line, him on the left end", () => {
    const danced = go(heads("lead-right"), all("circle-to-a-line"));
    expect(formations(danced)).toEqual(["eight-chain-thru", "facing-lines"]);
    expect([lineOf(end(danced), "1b"), lineOf(end(danced), "3b")]).toEqual(["1b 1g 2b 2g", "3b 3g 4b 4g"]);
    expect(danced.at(-1)?.beats).toBe(8);
  });

  it("Heads Pass Thru and Separate: round one they squeeze in, round two they hook on, or either way they come into the middle", () => {
    const from = (count: 1 | 2, into?: "middle") => { const danced = go(heads("pass-thru"), { call: "separate", who: "heads", count, ...(into === undefined ? {} : { into }) }); return [danced.at(-1)?.formation, danced.at(-1)?.beats, lineOf(end(danced), "4b"), lineOf(end(danced), "1b")]; };
    expect(from(1)).toEqual(["facing-lines", 6, "4b 1b 3g 4g", "4b 1b 3g 4g"]);
    expect(from(2)).toEqual(["facing-lines", 8, "3g 4b 4g 1b", "3g 4b 4g 1b"]);
    expect(from(1, "middle")).toEqual(["double-pass-thru", 6, "4b 4g", "1b 3g"]);
    expect(from(2, "middle")).toEqual(["squared-set", 10, "4b 4g", "1b 1g"]);
  });

  it("Heads Square Thru, Split Two and Separate Around One is lines with the ones who separated on the ends", () => {
    const danced = go(heads("square-thru"), { call: "split-two", who: "centers" }, { call: "separate", who: "outsides", count: 1 });
    expect(formations(danced)).toEqual(["eight-chain-thru", "trade-by", "facing-lines"]);
    expect(lineOf(end(danced), "4b")).toBe("3g 4b 4g 1b");
  });

  it("Chain Down the Line gives each boy the girl from the other end's middle, facing the other couple", () => {
    // From here, that's everybody's corner: who each boy faced before the Swing Thru.
    const danced = go(heads("square-thru"), all("swing-thru"), { call: "run", who: "boys" }, all("chain-down-the-line"));
    expect(danced.at(-1)?.formation).toBe("facing-lines");
    expect(fasr(end(danced))?.arrangement).toBe("normal-couples");
    expect(fasr(end(danced))?.relationship.map((r) => r.is)).toEqual(["corner", "corner", "corner", "corner"]);
  });

  it("a Double Pass Thru, First Couple Left, Next Right keeps the two couples who set off together in one line, and the first is on their left", () => {
    const danced = (way: "left" | "right") => go(heads("star-thru"), all("double-pass-thru"), { call: "first-couple-go-left", who: "all", way });
    const [left, right] = [end(danced("left")), end(danced("right"))];
    const before = end(danced("left").slice(0, 2));
    const first = DANCERS.filter((k) => !isCenter(before, k));
    for (const set of [left, right]) for (const k of DANCERS) expect(lineOf(set, k).split(" ").sort()).toEqual(DANCERS.filter((o) => before[o].facing === before[k].facing).sort());
    // Facing back, what was their left is their right.
    for (const k of first) { expect(lineOf(left, k).split(" ").indexOf(k)).toBeGreaterThan(1); expect(lineOf(right, k).split(" ").indexOf(k)).toBeLessThan(2); }
  });

  it("a Cloverleaf brings the leaders in to the center, each beside somebody from the other end", () => {
    let seen = 0;
    for (const { set, now } of REACHED.values()) for (const { call, after } of now) if (call.call === "cloverleaf" && call.who === "all") {
      seen++;
      for (const k of DANCERS) {
        const beside = DANCERS.find((o) => o !== k && after[o].facing % 360 === after[k].facing % 360 && isCenter(after, o) === isCenter(after, k));
        if (isCenter(after, k) === isCenter(set, k) || beside === undefined || (set[beside].facing - set[k].facing) % 360 === 0) expect.fail(`${k} in ${keyOf(set)}`);
      }
    }
    expect(seen).toBe(768);
    // By the outsides of a Trade By, it's the empty sides they come in to.
    expect(formations(go(heads("square-thru"), all("pass-thru"), { call: "cloverleaf", who: "outsides" })).at(-1)).toBe("squared-set");
  });

  it("Four Ladies Chain gives every boy his opposite, and twice is home", () => {
    const chain = { call: "ladies-chain", who: "girls" } as const;
    expect(fasr(end(go(chain)))?.relationship.map((r) => r.is)).toEqual(["opposite", "opposite", "opposite", "opposite"]);
    expect(isHome(end(go(chain, chain)))).toBe(true);
  });

  it("Sweep a Quarter is only there straight after a call that's still turning, the way it was turning", () => {
    const sweepsAfter = (...calls: readonly SquareCall[]) => { const last = go(...calls).at(-1); return last === undefined ? [] : callsNow(last.after, last).filter((d) => d.call.call === "sweep-a-quarter").map((d) => [d.call.who, d.call.way, d.formation, d.beats]); };
    expect(sweepsAfter(heads("flutterwheel"))).toEqual([["heads", "left", "double-pass-thru", 2]]);
    expect(sweepsAfter(heads("reverse-flutterwheel"))).toEqual([["heads", "right", "double-pass-thru", 2]]);
    expect(sweepsAfter(heads("ladies-chain"))).toEqual([]);
    const wheel = [heads("square-thru"), all("swing-thru"), { call: "run", who: "boys" }] as const;
    expect(sweepsAfter(...wheel, all("wheel-and-deal"))).toEqual([["all", "left", "facing-lines", 2]]);
    expect(sweepsAfter(...wheel, all("ferris-wheel"))).toEqual([["centers", "left", "squared-set", 4]]);
    // Two are half round, which for facing couples is a Right and Left Thru.
    for (const way of ["left", "right"] as const) {
      const sweep = { call: "sweep-a-quarter", who: "all", way } as const;
      const lines = [heads("lead-right"), all("circle-to-a-line")] as const;
      expect(keyOf(end(go(...lines, sweep, sweep)))).toBe(keyOf(end(go(...lines, all("right-and-left-thru")))));
    }
    expect(callsNow(SQUARED_SET).some((d) => d.call.call === "sweep-a-quarter")).toBe(false);
    expect(dance(SQUARED_SET, heads("sweep-a-quarter"))).toBeNull();
  });

  describe("from waves, lines and columns", () => {
    const waves = () => end(go(heads("square-thru"), all("ocean-wave")));
    const swung = () => end(go(heads("square-thru"), all("swing-thru")));
    const after = (from: SquareSet, ...calls: readonly SquareCall[]): SquareSet => calls.reduce((at, call) => { const d = dance(at, call); if (d === null) throw new Error(`no ${call.who} ${call.call} from ${String(formationOf(at))}`); return d.after; }, from);
    const outsides = (call: SquareCall["call"]): SquareCall => ({ call, who: "outsides" });
    const centers = (call: SquareCall["call"]): SquareCall => ({ call, who: "centers" });
    const need = <T>(x: T | null | undefined): T => { if (x === undefined || x === null) throw new Error("missing"); return x; };
    /** The same place, whichever way round a facing's written. */
    const sameAs = (a: SquareSet, b: SquareSet) => { expect(keyOf(a)).toBe(keyOf(b)); };

    it("a Hinge is half a Trade, and three of them are a Cast Off 3/4", () => {
      for (const { set } of REACHED.values()) {
        const formation = formationOf(set);
        if (formation === null || !/waves?$|columns$/.test(formation)) continue;
        const [once, cast] = [dance(set, all("single-hinge")), dance(set, all("cast-off-three-quarters"))];
        if (once === null) expect.fail(`no hinge from ${formation}`);
        const twice = after(once.after, all("single-hinge"));
        // Each has traded with who they had by the hand, and four quarters is all the way.
        const other = (k: SquareDancer) => ((set[k].facing + 540 - twice[k].facing) % 360 === 0 ? DANCERS.find((o) => set[o].x === twice[k].x && set[o].y === twice[k].y) : undefined);
        if (!DANCERS.every((k) => { const o = other(k); return o !== undefined && other(o) === k; })) expect.fail(`two hinges from ${keyOf(set)}`);
        sameAs(after(twice, all("single-hinge"), all("single-hinge")), set);
        if (cast !== null) sameAs(cast.after, after(twice, all("single-hinge")));
      }
    });
    it("Step to a Wave and Hinge is Touch a Quarter, two Couples Hinges are a Couples Trade, and two Scoot Backs put everybody back", () => {
      sameAs(after(waves(), all("single-hinge")), end(go(heads("square-thru"), all("touch-a-quarter"))));
      const lines = end(go(heads("square-thru"), all("veer-left")));
      expect(formationOf(after(lines, all("couples-hinge")))).toBe("rh-tidal-two-faced-line");
      sameAs(after(lines, all("couples-hinge"), all("couples-hinge")), after(lines, all("couples-trade")));
      const scooted = after(end(go(heads("square-thru"), all("touch-a-quarter"))), all("scoot-back"));
      expect(formationOf(scooted)).toBe("rh-parallel-waves");
      sameAs(after(scooted, all("scoot-back")), end(go(heads("square-thru"), all("touch-a-quarter"))));
    });
    it("Recycle from boys on the ends is couples facing, him on the left, each end with the center who was beside them", () => {
      let seen = 0;
      for (const { set, now } of REACHED.values()) for (const { call, after: to, formation } of now) {
        if (call.call !== "recycle") continue;
        seen++;
        // From a tag it's only the four in the wave, who come out between the couples outside.
        const tag = formationOf(set)?.endsWith("quarter-tag") === true;
        expect(tag ? ["double-pass-thru", "trade-by"] : ["eight-chain-thru", "facing-lines"]).toContain(formation);
        for (const boy of DANCERS.filter((k) => k.endsWith("b") && (!tag || set[k].x === 0 || set[k].y === 0))) {
          const girl = need(besideOf(to, boy));
          if (!onLeftOf(to, boy, girl)) expect.fail(`${boy} isn't on the left after a recycle from ${keyOf(set)}`);
          if (Math.abs(set[boy].x - set[girl].x) + Math.abs(set[boy].y - set[girl].y) !== 2) expect.fail(`${boy} and ${girl} weren't together in ${keyOf(set)}`);
        }
      }
      expect(seen).toBeGreaterThan(100);
    });
    it("Swing Thru and Spin the Top is a tidal wave, for a Right and Left Thru to lines (the chart's own)", () => {
      const spun = after(waves(), all("spin-the-top"));
      expect(formationOf(spun)).toBe("rh-tidal-wave");
      const boysMiddle = after(swung(), all("swing-thru"));
      expect([formationOf(boysMiddle), fasr(boysMiddle)?.arrangement]).toEqual(["rh-parallel-waves", "boys-on-ends"]);
      expect(formationOf(after(spun, all("pass-thru")))).toBe("lines-facing-out");
    });
    it("Girls facing out in waves, Girls Fold, is a Double Pass Thru (Mainstream definitions, 2026, p. 34)", () => {
      const from = [...REACHED.values()].find(({ set }) => formationOf(set) === "rh-parallel-waves" && fasr(set)?.arrangement === "girls-facing-out");
      expect(dance(need(from).set, { call: "fold", who: "girls" })?.formation).toBe("double-pass-thru");
    });
    it("a Fold ends facing where the other was standing, and who's folded round doesn't turn", () => {
      const from = end(go(heads("square-thru"), all("veer-left")));
      expect(formationOf(after(from, outsides("fold")))).toBe("eight-chain-thru");
      // Across, each end is with the center from the other half.
      const crossed = after(waves(), outsides("cross-fold"));
      for (const k of DANCERS) if (waves()[k].x !== 0 && !isCenter(waves(), k)) {
        const facing = need(DANCERS.find((o) => { const [a, b] = [crossed[k], crossed[o]]; const rad = (a.facing * Math.PI) / 180; return b.x === a.x + 2 * Math.round(Math.cos(rad)) && b.y === a.y + 2 * Math.round(Math.sin(rad)); }));
        expect(isCenter(waves(), facing)).toBe(true);
        expect(Math.hypot(waves()[k].x - waves()[facing].x, waves()[k].y - waves()[facing].y)).toBe(4);
      }
    });
    it("Centers Cross Run in waves go to the far ends, and the ends move in without turning", () => {
      const [from, danced] = [waves(), need(dance(waves(), centers("cross-run")))];
      expect(danced.formation).toBe("lh-parallel-waves");
      for (const k of DANCERS) {
        const center = isCenter(from, k);
        expect(isCenter(danced.after, k)).toBe(!center);
        expect(Math.hypot(danced.after[k].x - from[k].x, danced.after[k].y - from[k].y)).toBe(center ? 4 : 2);
        expect(Math.abs(danced.after[k].facing - from[k].facing) % 360).toBe(center ? 180 : 0);
      }
    });
    it("Centers In from a Completed Double Pass Thru is lines facing out with them in the middle, and a Cast Off 3/4 brings the lines to face", () => {
      const from = end(go(heads("star-thru"), all("double-pass-thru")));
      const lines = after(from, all("centers-in"));
      expect(formationOf(lines)).toBe("lines-facing-out");
      for (const k of DANCERS) expect([isCenter(lines, k), lines[k].facing % 360]).toEqual([isCenter(from, k), from[k].facing % 360]);
      expect(formationOf(after(lines, all("cast-off-three-quarters")))).toBe("facing-lines");
    });
    it("goes into an Alamo ring with the corner by the left and the partner by the right, and round it and out", () => {
      const ring = need(dance(SQUARED_SET, all("alamo-style")));
      expect([ring.formation, ring.beats]).toEqual(["alamo-ring", 4]);
      const inFrom = (set: SquareSet, k: SquareDancer) => { const { x, y, facing } = set[k]; const rad = (facing * Math.PI) / 180; return x * Math.cos(rad) + y * Math.sin(rad) < 0; };
      for (const k of DANCERS) expect(inFrom(ring.after, k), k).toBe(k.endsWith("b"));
      const swung = need(dance(ring.after, all("swing-thru")));
      // By the right with their partner, and then by the left with the next.
      expect(swung.steps.map(({ hand, pairs }) => [hand, pairs.map((p) => [...p].sort().join("+")).sort().join(" ")])).toEqual([["right", "1b+1g 2b+2g 3b+3g 4b+4g"], ["left", "1b+2g 1g+4b 2b+3g 3b+4g"]]);
      expect(slotOf(swung.after["1b"])).toBe(2);
      sameAs(after(swung.after, all("left-swing-thru")), ring.after);
      // Out by either hand, to who they'd have from the circle.
      sameAs(after(ring.after, all("allemande-left")), after(SQUARED_SET, all("allemande-left")));
      sameAs(after(ring.after, all("allemande-right")), after(SQUARED_SET, all("allemande-left"), all("allemande-right")));
      // A Touch a Quarter on the circle makes one with the boys facing out, and there's a way out of that too.
      const touched = need(dance(after(SQUARED_SET, all("allemande-left")), all("touch-a-quarter")));
      expect(touched.formation).toBe("alamo-ring");
      for (const k of DANCERS) expect(inFrom(touched.after, k), k).toBe(k.endsWith("g"));
      expect(touched.steps[0]?.pairs.every(([a, b]) => a[0] === b[0])).toBe(true);
      for (const call of ["allemande-left", "allemande-right"] as const) expect(dance(touched.after, all(call))?.formation).toBe("rlg-circle");
    });
    it("goes into the ring from wherever an Allemande Left goes, and balances in waves where they stand", () => {
      const balanced = new Set<string>();
      for (const { set, now } of REACHED.values()) {
        const has = (call: SquareCall["call"]) => now.some((d) => d.call.call === call);
        if (has("alamo-style") !== (has("allemande-left") && formationOf(set) !== "alamo-ring")) expect.fail(keyOf(set));
        const rocked = now.find((d) => d.call.call === "balance");
        if (rocked === undefined) continue;
        balanced.add(String(formationOf(set)));
        if (keyOf(rocked.after) !== keyOf(set) || rocked.beats !== 4) expect.fail(keyOf(set));
      }
      expect([...balanced].sort()).toEqual(["alamo-ring", "lh-parallel-waves", "lh-tidal-wave", "rh-parallel-waves", "rh-tidal-wave"]);
    });
    it("wheels and deals whoever's in the couples, from two-faced lines of either hand, lines facing one way, and all in one line", () => {
      const ends = new Map<string, Set<string>>();
      for (const { set, now } of REACHED.values()) {
        const from = String(formationOf(set));
        const danced = dance(set, all("wheel-and-deal"));
        if (danced === null) { if (/two-faced|^facing-lines$|lines-facing-out/.test(from)) expect.fail(keyOf(set)); continue; }
        ends.set(from, (ends.get(from) ?? new Set()).add(danced.formation));
        // Everybody's half turned, and still beside the one they were beside.
        for (const k of DANCERS) if (((danced.after[k].facing - set[k].facing) % 360 + 360) % 360 !== 180 || besideOf(danced.after, k) !== besideOf(set, k)) expect.fail(`${k} from ${keyOf(set)}`);
        // Offered as standard only with normal couples.
        if (now.some((d) => d.call.call === "wheel-and-deal") && !DANCERS.every((k) => { const other = besideOf(set, k); return other !== null && onLeftOf(set, k, other) === k.endsWith("b"); })) expect.fail(`offered from ${keyOf(set)}`);
      }
      expect(Object.fromEntries([...ends].map(([from, to]) => [from, [...to].join()]))).toEqual({
        "rh-two-faced-lines": "eight-chain-thru", "lh-two-faced-lines": "eight-chain-thru", "lines-facing-out": "double-pass-thru", "facing-lines": "completed-double-pass-thru",
        "rh-tidal-two-faced-line": "facing-lines", "lh-tidal-two-faced-line": "facing-lines",
      });
      // From lines facing out it's the couple on the right who are in front: nearer the middle, and facing in.
      const out = after(SQUARED_SET, heads("square-thru"), all("slide-thru"), all("pass-thru"));
      const rightward = DANCERS.filter((k) => { const right = { x: Math.cos(((out[k].facing - 90) * Math.PI) / 180), y: Math.sin(((out[k].facing - 90) * Math.PI) / 180) }; return out[k].x * right.x + out[k].y * right.y > 0; });
      const dealt = after(out, all("wheel-and-deal"));
      for (const k of DANCERS) expect(Math.max(Math.abs(dealt[k].x), Math.abs(dealt[k].y)), k).toBe(rightward.includes(k) ? 1 : 3);
    });
    it("leads a Flutterwheel with whoever's on the right, and a Reverse with whoever's on the left", () => {
      let danced = 0;
      for (const { set } of REACHED.values()) for (const [call, side] of [["flutterwheel", false], ["reverse-flutterwheel", true]] as const) {
        const f = formationOf(set);
        const d = dance(set, { call, who: f === "double-pass-thru" || f === "trade-by" ? "centers" : f === "squared-set" ? "heads" : "all" });
        if (d === null) { if (["double-pass-thru", "trade-by", "squared-set", "facing-lines", "eight-chain-thru"].includes(String(f))) expect.fail(keyOf(set)); continue; }
        danced++;
        for (const [lead] of need(d.steps[1]).pairs) {
          const other = besideOf(set, lead);
          if (other === null || onLeftOf(set, lead, other) !== side) expect.fail(`${lead} leads from ${keyOf(set)}`);
          // They come back to their own place, with whoever they faced beside them.
          if (d.after[lead].x !== set[lead].x || d.after[lead].y !== set[lead].y) expect.fail(`${lead} isn't back from ${keyOf(set)}`);
        }
      }
      expect(danced).toBeGreaterThan(5000);
    });
    it("promenades the heads or the sides round the outside by quarters, and everybody all the way", () => {
      const go4 = (who: SquareCall["who"], count?: 1 | 2 | 3 | 4) => dance(SQUARED_SET, { call: "promenade", who, ...(count === undefined ? {} : { count }) });
      expect(([1, 2, 3, 4] as const).map((n) => [need(go4("heads", n)).formation, need(go4("heads", n)).beats])).toEqual([["double-pass-thru", 4], ["squared-set", 8], ["double-pass-thru", 12], ["squared-set", 16]]);
      // Nobody says how far: all the way, and home.
      for (const who of ["heads", "sides", "all"] as const) expect([need(go4(who)).beats, isHome(need(go4(who)).after)]).toEqual([16, true]);
      expect(go4("all", 2)).toBeNull();
      expect(go4("boys")).toBeNull();
      // A quarter counterclockwise puts couple 1 behind couple 2, facing in; and three quarters behind couple 4.
      const [one, three] = [need(go4("heads", 1)).after, need(go4("heads", 3)).after];
      expect([slotOf(one["1b"]), slotOf(three["1b"])]).toEqual([slotOf(SQUARED_SET["2b"]), slotOf(SQUARED_SET["4b"])]);
      expect([one["1b"].facing % 360, Math.abs(one["2b"].x)]).toEqual([180, 1]);
      // Halfway, each boy's still with his own partner, where the other couple was.
      const half = need(go4("sides", 2)).after;
      expect([slotOf(half["2b"]), besideOf(half, "2b")]).toEqual([slotOf(SQUARED_SET["4b"]), "2g"]);
      // From a circle too, and it's still the Grand's Promenade that goes home from the Grand circle.
      const circle = after(SQUARED_SET, { call: "circle-left", who: "all", count: 2 });
      expect(need(dance(circle, { call: "promenade", who: "heads", count: 1 })).formation).toBe("double-pass-thru");
      const from = new Set<string>();
      for (const { set, now } of REACHED.values()) for (const d of now) if (d.call.call === "promenade") from.add(`${String(formationOf(set))} ${d.call.who}`);
      expect([...from].sort()).toEqual(["circle heads", "circle sides", "lh-two-faced-lines all", "rlg-circle all", "squared-set all", "squared-set heads", "squared-set sides"]);
    });
    it("promenades the wrong way, clockwise, and ends where the other way round would have the rest of it to go", () => {
      for (const who of ["heads", "sides"] as const) for (const [n, other] of [[1, 3], [2, 2], [3, 1], [4, 4]] as const) {
        const [wrong, right] = [need(dance(SQUARED_SET, { call: "wrong-way-promenade", who, count: n })), need(dance(SQUARED_SET, { call: "promenade", who, count: other }))];
        sameAs(wrong.after, right.after);
        expect(wrong.beats).toBe(4 * n);
      }
      expect(isHome(need(dance(SQUARED_SET, all("wrong-way-promenade"))).after)).toBe(true);
    });
    it("goes on from four boys' left hand star to a Star Promenade, each to his own home with the girl beside him", () => {
      for (const [count, beats, girl] of [[2, 10, "3g"], [3, 7, "4g"], [4, 16, "1g"]] as const) {
        const star = need(dance(SQUARED_SET, { call: "left-hand-star", who: "boys", count }));
        const on = legalNow(star.after, star).find((d) => d.call.call === "star-promenade");
        expect(on?.beats).toBe(beats);
        expect(slotOf(need(on).after["1b"])).toBe(slotOf(SQUARED_SET["1b"]));
        expect(besideOf(need(on).after, "1b")).toBe(girl);
      }
      // Only while the star's turning, by the boys, and by the left.
      expect(legalNow(SQUARED_SET).some((d) => d.call.call === "star-promenade")).toBe(false);
      const right = need(dance(SQUARED_SET, { call: "right-hand-star", who: "boys", count: 4 }));
      expect(legalNow(right.after, right).some((d) => d.call.call === "star-promenade")).toBe(false);
    });
    it("goes on from four girls' right hand star too, the wrong way round to his home, with whoever she's come to", () => {
      for (const [count, girl, picks] of [[2, "3g", undefined], [3, "4g", "corner"], [4, "1g", "partner"]] as const) {
        const star = need(dance(SQUARED_SET, { call: "right-hand-star", who: "girls", count }));
        const on = need(legalNow(star.after, star).find((d) => d.call.call === "star-promenade"));
        expect([on.call.who, on.steps[0]?.hand, on.picksUp]).toEqual(["girls", "right", picks]);
        expect(on.formation).toBe("squared-set");
        // The boys haven't gone anywhere, so for them it's all the way round.
        expect(slotOf(on.after["1b"])).toBe(slotOf(SQUARED_SET["1b"]));
        expect(besideOf(on.after, "1b")).toBe(girl);
        expect(on.beats).toBe(16);
      }
      const left = need(dance(SQUARED_SET, { call: "left-hand-star", who: "girls", count: 4 }));
      expect(legalNow(left.after, left).some((d) => d.call.call === "star-promenade")).toBe(false);
    });
    it("promenades single file: everybody home, or the boys or girls round the inside", () => {
      expect([need(dance(SQUARED_SET, all("single-file-promenade"))).beats, isHome(after(SQUARED_SET, all("single-file-promenade")))]).toEqual([16, true]);
      const quarter = after(SQUARED_SET, { call: "circle-left", who: "all", count: 1 });
      expect([need(dance(quarter, all("single-file-promenade"))).beats, isHome(after(quarter, all("single-file-promenade")))]).toEqual([4, true]);
      for (const who of ["boys", "girls"] as const) expect([need(dance(SQUARED_SET, { call: "single-file-promenade", who })).beats, isHome(after(SQUARED_SET, { call: "single-file-promenade", who }))]).toEqual([8, true]);
    });
    it("promenades home from left-hand two-faced lines, when the couples are in order", () => {
      let danced = 0;
      for (const { set } of REACHED.values()) {
        const home = formationOf(set) === "lh-two-faced-lines" ? dance(set, all("promenade")) : null;
        if (home === null) continue;
        danced++;
        // Every boy's on his own spot, with the girl he had.
        for (const k of DANCERS) if (k.endsWith("b") ? slotOf(home.after[k]) !== slotOf(SQUARED_SET[k]) : besideOf(home.after, k) !== besideOf(set, k)) expect.fail(`${k} from ${keyOf(set)}`);
      }
      expect(danced).toBe(64);
    });
    it("walks a Grand Square: everybody in their own quarter, never two in one place, and all of it back again", () => {
      for (const who of ["heads", "sides"] as const) {
        const d = need(dance(SQUARED_SET, { call: "grand-square", who }));
        expect([d.beats, d.steps.length, isHome(d.after)]).toEqual([32, 8, true]);
        const places = [SQUARED_SET, ...d.steps.map((x) => x.after)];
        const spots = (set: SquareSet, k: SquareDancer) => `${String(set[k].x)} ${String(set[k].y)}`;
        for (const [n, set] of places.entries()) {
          expect(new Set(DANCERS.map((k) => spots(set, k))).size).toBe(8);
          for (const k of DANCERS) {
            expect([Math.sign(set[k].x), Math.sign(set[k].y)]).toEqual([Math.sign(SQUARED_SET[k].x), Math.sign(SQUARED_SET[k].y)]);
            // The second sixteen beats is the first backwards.
            expect(spots(set, k)).toBe(spots(need(places[8 - n]), k));
            const before = places[n - 1];
            if (before !== undefined) expect(Math.abs(set[k].x - before[k].x) + Math.abs(set[k].y - before[k].y)).toBe(2);
          }
        }
        // Whoever's called faces their partner and backs away; the others go straight in, to be face to face with theirs, and back away from there.
        const first = need(d.steps[0]).after;
        for (const k of DANCERS) expect(Math.max(Math.abs(first[k].x), Math.abs(first[k].y)), k).toBe((Math.abs(SQUARED_SET[k].y) === 3) === (who === "heads") ? 3 : 1);
        expect(facingOf(first, who === "heads" ? "2b" : "1b")).toBe(who === "heads" ? "4g" : "3g");
      }
      expect(dance(SQUARED_SET, all("grand-square"))).toBeNull();
    });
    it("weaves the ring as the Grand goes, with no hands; and goes the wrong way round with the boys clockwise", () => {
      const circle = after(SQUARED_SET, all("allemande-left"));
      const [grand, weave] = [need(dance(circle, all("right-and-left-grand"))), need(dance(circle, all("weave-the-ring")))];
      sameAs(weave.after, grand.after);
      expect([weave.beats, weave.steps.every((x) => x.hand === "none")]).toEqual([10, true]);
      const other = after(circle, all("allemande-right"));
      expect(dance(other, all("right-and-left-grand"))).toBeNull();
      expect(dance(circle, all("wrong-way-grand"))).toBeNull();
      const wrong = need(dance(other, all("wrong-way-grand")));
      expect([wrong.beats, wrong.formation, wrong.steps.map((x) => x.hand).join()]).toEqual([10, "rlg-circle", "right,left,right,left"]);
      // Halfway round, facing whoever they started with.
      expect(slotOf(wrong.after["1b"])).toBe(((need(slotOf(other["1b"])) - 4) % 8 + 8) % 8);
      expect(wrong.steps[0]?.pairs.map((p) => [...p].sort().join())).toEqual(need(dance(wrong.after, all("wrong-way-grand"))).steps[0]?.pairs.map((p) => [...p].sort().join()));
    });
    it("swings whoever they're facing, or their partner, and ends in a square with her on his right", () => {
      expect(isHome(after(SQUARED_SET, all("swing")))).toBe(true);
      const circle = after(SQUARED_SET, all("allemande-left"));
      expect(besideOf(after(circle, all("swing")), "1b")).toBe("1g");
      // After an Allemande Right it's his corner in front of him, and everybody has a new partner.
      const corner = after(circle, all("allemande-right"), all("swing"));
      expect([formationOf(corner), besideOf(corner, "1b"), slotOf(corner["1b"])]).toEqual(["squared-set", "4g", 0]);
      for (const k of DANCERS) if (k.endsWith("b")) expect(onLeftOf(corner, k, need(besideOf(corner, k)))).toBe(true);
    });
    it("swings the corner from a square, a circle, or a circle where he's facing her, and never anybody else", () => {
      const swing = (set: SquareSet, whom?: "partner" | "corner") => dance(set, { call: "swing", who: "all", ...(whom === undefined ? {} : { with: whom }) });
      // Each boy at home, with the girl who was on his left on his right.
      const home = need(swing(SQUARED_SET, "corner"));
      expect([home.formation, home.steps[0]?.pairs.map((p) => [...p].sort().join()).sort().join(" ")]).toEqual(["squared-set", "1b,4g 1g,2b 2g,3b 3g,4b"]);
      for (const [boy, girl] of [["1b", "4g"], ["2b", "1g"], ["3b", "2g"], ["4b", "3g"]] as const) {
        expect(slotOf(home.after[boy])).toBe(slotOf(SQUARED_SET[boy]));
        expect([besideOf(home.after, boy), onLeftOf(home.after, boy, girl)]).toEqual([girl, true]);
      }
      // Four times brings everybody their own partner back.
      expect(isHome([1, 2, 3, 4].reduce((set) => need(swing(set, "corner")).after, SQUARED_SET))).toBe(true);
      sameAs(need(swing(after(SQUARED_SET, all("circle-left")), "corner")).after, home.after);
      sameAs(need(swing(SQUARED_SET, "partner")).after, need(swing(SQUARED_SET)).after);
      // On the Grand circle it has to be who he's facing.
      const circle = after(SQUARED_SET, all("allemande-left"));
      expect([swing(circle, "corner"), swing(circle, "partner")?.formation]).toEqual([null, "squared-set"]);
      const other = after(circle, all("allemande-right"));
      expect([swing(other, "partner"), swing(other, "corner")?.formation]).toEqual([null, "squared-set"]);
      expect(callsNow(SQUARED_SET).filter((d) => d.call.call === "swing").map((d) => d.call.with)).toEqual([undefined, "corner"]);
    });
    it("dances the center wave of a tag, and turns by the hand across a column", () => {
      const tag = after(SQUARED_SET, heads("pass-the-ocean"));
      const four: SquareCall["who"] = "centers";
      const recycled = need(dance(tag, { call: "recycle", who: four }));
      expect([recycled.formation, recycled.beats]).toEqual(["double-pass-thru", 4]);
      // The couples outside haven't stirred.
      for (const k of ["2b", "2g", "4b", "4g"] as const) expect(recycled.after[k]).toEqual(tag[k]);
      // By the left it's the very middle two first, and then everybody in the wave by the right: a Swing Thru backwards.
      const left = need(dance(tag, { call: "left-swing-thru", who: four }));
      expect(left.steps.map((s) => [s.hand, s.pairs.length])).toEqual([["left", 1], ["right", 2]]);
      sameAs(after(left.after, { call: "swing-thru", who: four }), tag);
      const columns = after(SQUARED_SET, heads("square-thru"), all("slide-thru"), all("touch-a-quarter"));
      const turn = (call: SquareCall) => need(dance(columns, call)).after;
      sameAs(turn({ call: "arm-turn", who: "all", way: "right", count: 2 }), turn(all("scoot-back")));
      sameAs(after(turn({ call: "trade", who: "centers" }), { call: "trade", who: "outsides" }), turn(all("scoot-back")));
      expect(dance(columns, { call: "arm-turn", who: "all", way: "left", count: 2 })).toBeNull();
    });
    it("steps to a wave, touches a quarter and dosados by the left when it's asked to", () => {
      const left = (call: SquareCall["call"], who: SquareCall["who"] = "all"): SquareCall => ({ call, who, way: "left" });
      const box = after(SQUARED_SET, heads("square-thru"));
      const lines = after(box, all("slide-thru"));
      const to = (set: SquareSet, call: SquareCall) => { const d = need(dance(set, call)); return [d.formation, d.steps[0]?.hand, d.beats]; };
      expect([to(box, left("ocean-wave")), to(lines, left("ocean-wave")), to(box, left("touch-a-quarter")), to(lines, left("touch-a-quarter"))]).toEqual([
        ["lh-parallel-waves", "left", 2], ["lh-tidal-wave", "left", 2], ["lh-parallel-waves", "left", 2], ["lh-columns", "left", 2]]);
      expect(to(after(SQUARED_SET, heads("star-thru")), left("ocean-wave", "centers"))[0]).toBe("lh-quarter-tag");
      // A Touch is a Step to a Wave and a Hinge, by either hand.
      sameAs(after(box, left("touch-a-quarter")), after(box, left("ocean-wave"), all("single-hinge")));
      // The heads' is the other box, and everything goes on from it by the left.
      const lefty = after(SQUARED_SET, left("touch-a-quarter", "heads"));
      expect(formationOf(lefty)).toBe("lh-quarter-box");
      expect([dance(lefty, { call: "arm-turn", who: "centers", way: "right", count: 2 }), need(dance(lefty, { call: "arm-turn", who: "centers", way: "left", count: 2 })).formation]).toEqual([null, "lh-quarter-box"]);
      const on: SquareCall = { call: "circulate", who: "centers" };
      sameAs(after(lefty, on, on, on, on), lefty);
      expect(new Set((["boys", "girls"] as const).map((who) => dance(lefty, { call: "run", who })?.formation))).toEqual(new Set(["eight-chain-thru", "double-pass-thru"]));
      // On the Grand circle the boys turn in by the left, where they turn out by the right.
      const grand = after(SQUARED_SET, all("allemande-left"));
      const ring = after(grand, left("touch-a-quarter"));
      expect(formationOf(ring)).toBe("alamo-ring");
      // An Allemande Left goes on from there to the Grand circle, as it does from an Alamo ring.
      expect(dance(ring, all("allemande-left"))?.formation).toBe("rlg-circle");
      // A Left Dosado is back where they were, from left-hand waves too, and not right-hand ones.
      sameAs(after(box, left("dosado")), box);
      expect([dance(after(box, left("ocean-wave")), left("dosado"))?.formation, dance(after(box, all("ocean-wave")), left("dosado"))]).toEqual(["eight-chain-thru", null]);
      expect([...REACHED.values()].some(({ now }) => now.some((d) => d.call.way === "left" && ["ocean-wave", "touch-a-quarter", "dosado"].includes(d.call.call)))).toBe(false);
    });
    it("dosados to a wave in six beats, from facing couples or a right-hand wave", () => {
      const box = after(SQUARED_SET, heads("square-thru"));
      const waves = after(box, all("ocean-wave"));
      const d = need(dance(box, all("dosado-to-a-wave")));
      expect([d.beats, d.formation]).toEqual([6, "rh-parallel-waves"]);
      sameAs(d.after, waves);
      sameAs(need(dance(waves, all("dosado-to-a-wave"))).after, waves);
      expect(dance(after(box, all("slide-thru")), all("dosado-to-a-wave"))?.formation).toBe("rh-tidal-wave");
      expect(dance(after(SQUARED_SET, heads("star-thru")), centers("dosado-to-a-wave"))?.formation).toBe("rh-quarter-tag");
      expect(dance(SQUARED_SET, all("dosado-to-a-wave"))).toBeNull();
    });
    it("circles in fours by halves, three quarters or all the way", () => {
      const circle = (who: SquareCall["who"], count: 1 | 2 | 3 | 4, call: "circle-left" | "circle-right" = "circle-left"): SquareCall => ({ call, who, count });
      const box = after(SQUARED_SET, heads("square-thru"));
      expect(dance(box, circle("all", 1))).toBeNull();
      expect(([2, 3, 4] as const).map((n) => { const d = need(dance(box, circle("all", n))); return [d.formation, d.beats]; })).toEqual([["eight-chain-thru", 4], ["facing-lines", 6], ["eight-chain-thru", 8]]);
      sameAs(after(box, circle("all", 4)), box);
      // Halfway one way is halfway the other, and three quarters each way is nothing.
      sameAs(after(box, circle("all", 2)), after(box, circle("all", 2, "circle-right")));
      sameAs(after(SQUARED_SET, heads("star-thru"), circle("centers", 2), circle("centers", 2, "circle-right")), after(SQUARED_SET, heads("star-thru")));
      // To the left is the way a right-hand star turns, to the same places.
      sameAs(after(box, circle("all", 3)), after(box, { call: "right-hand-star", who: "all", count: 3 }));
      // The heads go in, and three quarters has them face the sides.
      expect(([2, 3, 4] as const).map((n) => need(dance(SQUARED_SET, circle("heads", n))).formation)).toEqual(["squared-set", "double-pass-thru", "squared-set"]);
      // Said to everybody from lines or a square, it's all eight.
      expect([dance(after(box, all("slide-thru")), circle("all", 2))?.formation, dance(SQUARED_SET, circle("all", 2))?.formation]).toEqual(["circle", "circle"]);
    });
    it("turns a partner by the right to a corner, and a corner by the left to a partner", () => {
      const partner: SquareCall = { call: "arm-turn", who: "all", way: "right", with: "partner" };
      const corner: SquareCall = { call: "arm-turn", who: "all", way: "left", with: "corner" };
      const turned = need(dance(SQUARED_SET, partner));
      expect([turned.formation, turned.steps[0]?.hand, turned.steps[0]?.pairs]).toEqual(["rlg-circle", "right", [["1b", "1g"], ["2b", "2g"], ["3b", "3g"], ["4b", "4g"]]]);
      // Then his corner by the left is an Allemande Left, and back to his partner.
      sameAs(after(turned.after, corner), after(SQUARED_SET, all("allemande-left")));
      sameAs(after(turned.after, corner), after(SQUARED_SET, corner));
      sameAs(after(SQUARED_SET, corner, partner), turned.after);
      expect(dance(after(SQUARED_SET, partner, corner), all("right-and-left-grand"))?.steps[0]?.pairs).toEqual(turned.steps[0]?.pairs);
      // His corner by the right goes on to his partner too; and his partner by the left isn't settled.
      const right: SquareCall = { ...corner, way: "right" };
      expect(dance(SQUARED_SET, right)?.steps[0]?.hand).toBe("right");
      sameAs(after(SQUARED_SET, right), after(SQUARED_SET, corner));
      sameAs(after(turned.after, right), after(turned.after, corner));
      // Never somebody else: facing his partner there's no corner to turn, and the other way about.
      expect([dance(after(SQUARED_SET, corner), corner), dance(turned.after, partner), dance(SQUARED_SET, { ...partner, way: "left" })]).toEqual([null, null, null]);
      expect(callsNow(SQUARED_SET).some((d) => d.call.call === "arm-turn")).toBe(false);
    });
    it("swings or courtesy turns who he's facing in an Eight Chain Thru, to normal couples in facing lines", () => {
      const box = after(SQUARED_SET, heads("square-thru"));
      for (const [call, beats] of [["swing", 8], ["courtesy-turn", 4]] as const) for (const from of [box, after(box, all("half-sashay"))]) {
        const d = need(dance(from, all(call)));
        expect([d.formation, need(fasr(d.after)).arrangement, d.beats]).toEqual(["facing-lines", "normal-couples", beats]);
        for (const [a, b] of d.steps[0]?.pairs ?? []) expect([facingOf(from, a), besideOf(d.after, a)]).toEqual([b, b]);
      }
      expect([dance(box, { call: "swing", who: "all", with: "corner" })?.formation, dance(box, { call: "swing", who: "all", with: "partner" })]).toEqual(["facing-lines", null]);
      // On the Grand circle a Courtesy Turn ends where a Swing does, in half the time.
      const grand = after(SQUARED_SET, all("allemande-left"));
      sameAs(after(grand, all("courtesy-turn")), after(grand, all("swing")));
      // Two boys face to face, and two girls, haven't anybody to swing.
      const alike = need([...REACHED.values()].find(({ set }) => formationOf(set) === "eight-chain-thru" && fasr(set)?.arrangement === "outsides-normal")).set;
      expect([dance(alike, all("swing")), dance(alike, all("courtesy-turn"))]).toEqual([null, null]);
    });
    it("says who a Star Promenade picks up, however many stars it came by", () => {
      const star = (count: 1 | 2 | 3 | 4): SquareCall => ({ call: "left-hand-star", who: "boys", count });
      const then = (from: SquareSet, last: Danced | undefined, count: 1 | 2 | 3 | 4) => need(legalNow(from, last).find((d) => d.call.call === "left-hand-star" && d.call.who === "boys" && d.call.count === count));
      const picks = (d: Danced) => need(legalNow(d.after, d).find((n) => n.call.call === "star-promenade")).picksUp;
      const [half, three, full] = ([2, 3, 4] as const).map((n) => need(dance(SQUARED_SET, star(n))));
      expect([picks(need(half)), picks(need(three)), picks(need(full))]).toEqual([undefined, "corner", "partner"]);
      // It really is who they've come to: his corner's the girl of the couple before his.
      for (const [d, by] of [[need(three), 3], [need(full), 0]] as const) for (const [a, b] of need(dance(d.after, { call: "star-promenade", who: "boys" })).steps[0]?.pairs ?? []) expect((Number(b[0]) - Number(a[0]) + 4) % 4).toBe(by);
      // One after another they add up: half and then three quarters is a quarter past, and half twice is all the way.
      expect([picks(then(need(half).after, need(half), 3)), picks(then(need(half).after, need(half), 2)), picks(then(need(full).after, need(full), 3))]).toEqual([undefined, "partner", "corner"]);
    });
    it("sashays or rolls away in a circle, and turns by the arm in the center wave of a tag", () => {
      const circle = after(SQUARED_SET, all("circle-left"));
      for (const call of ["rollaway", "half-sashay"] as const) {
        const d = need(dance(circle, all(call)));
        expect([d.formation, need(fasr(d.after)).arrangement]).toEqual(["circle", "half-sashayed-couples"]);
        sameAs(squaredFrom(d.after), after(squaredFrom(circle), all(call)));
      }
      const tag = after(SQUARED_SET, heads("pass-the-ocean"));
      const turn = (way: "left" | "right", count: 2 | 4): SquareCall => ({ call: "arm-turn", who: "centers", way, count });
      sameAs(after(tag, turn("right", 2), turn("right", 2)), tag);
      sameAs(after(tag, turn("right", 2)), need(need(dance(tag, { call: "swing-thru", who: "centers" })).steps[0]).after);
      expect(dance(tag, turn("left", 2))).toBeNull();
    });
    it("goes to inverted lines and on from them", () => {
      const box = after(SQUARED_SET, heads("square-thru"));
      const inverted = need(dance(box, all("centers-in")));
      expect([inverted.formation, inverted.beats, need(fasr(inverted.after)).arrangement]).toEqual(["inverted-lines-ends-in", 2, "boys-lead-alternating"]);
      const on = (call: SquareCall) => need(dance(inverted.after, call));
      expect([on({ call: "run", who: "centers" }), on({ call: "run", who: "outsides" }), on({ call: "u-turn-back", who: "centers" }), on({ call: "trade", who: "centers" })].map((d) => d.formation)).toEqual(["facing-lines", "lines-facing-out", "facing-lines", "facing-lines"]);
      // The pairs at the two ends of a line turn by different hands. Twice three quarters is half way round and the ends still ends; four times is back.
      expect(need(fasr(on({ call: "u-turn-back", who: "centers" }).after)).arrangement).toBe("normal-couples");
      const cast = on(all("cast-off-three-quarters"));
      expect([cast.formation, cast.steps[0]?.hand, cast.steps[0]?.also?.[0]?.hand, cast.steps[0]?.pairs.length]).toEqual(["inverted-lines-ends-out", "right", "left", 2]);
      const four = all("cast-off-three-quarters");
      sameAs(after(inverted.after, four, four, four, four), inverted.after);
      // From facing lines the ends of both couldn't trade or cross over without going through each other in the middle; facing out, a Cross Run has the floor.
      const facing = after(box, all("slide-thru"));
      expect([dance(facing, { call: "trade", who: "outsides" }), dance(facing, { call: "cross-run", who: "centers" }), dance(inverted.after, { call: "trade", who: "outsides" })]).toEqual([null, null, null]);
      expect(dance(after(facing, all("u-turn-back")), { call: "cross-run", who: "centers" })?.formation).toBe("inverted-lines-ends-in");
      // None of it is ever a hint.
      for (const { now } of REACHED.values()) for (const d of now) if (d.formation.startsWith("inverted-lines")) expect.fail(d.call.call);
    });
    it("scoots back by either hand, from columns, and from a quarter tag to a three-quarter tag", () => {
      const scoot = all("scoot-back");
      const seen = new Map([...REACHED.values()].map(({ set }) => [need(formationOf(set)), set] as const));
      for (const at of ["rh-parallel-waves", "lh-parallel-waves", "rh-columns", "lh-columns"] as const) {
        const from = need(seen.get(at));
        const d = need(dance(from, scoot));
        expect([d.formation, d.beats, d.steps[0]?.hand, d.steps[0]?.pairs.length, d.steps[0]?.also?.[0]?.alone?.length]).toEqual([at, 6, at.startsWith("rh") ? "right" : "left", 2, 4]);
        // It comes to a Trade by everybody with whoever's beside them.
        sameAs(after(d.after, scoot), from);
      }
      for (const hand of ["rh", "lh"] as const) {
        const tag = need(seen.get(`${hand}-quarter-tag`));
        const d = need(dance(tag, scoot));
        expect([d.formation, d.beats, d.steps.map(({ figure }) => figure)]).toEqual([`${hand}-three-quarter-tag`, 6, ["step-to-wave", "wave-turn", "extend"]]);
        // The wave's the same four as it was.
        const wave = (set: SquareSet) => DANCERS.filter((k) => set[k].x === 0 || set[k].y === 0);
        expect(wave(d.after)).toEqual(wave(tag));
      }
    });
    it("has the heads or the sides touch a quarter to a box in the middle, which goes on", () => {
      const touched = need(dance(SQUARED_SET, heads("touch-a-quarter")));
      const box = touched.after;
      expect([touched.formation, touched.beats, need(fasr(box)).arrangement]).toEqual(["rh-quarter-box", 4, "box-boys-facing-in-outsides-normal"]);
      const who = (call: SquareCall["call"], by: SquareCall["who"]) => dance(box, { call, who: by });
      // Boys Run has them face the sides, in normal couples; and the girls' has them back to face each other.
      const run = need(who("run", "boys"));
      expect([run.formation, need(fasr(run.after)).arrangement]).toEqual(["eight-chain-thru", "normal-couples"]);
      expect(need(who("run", "girls")).formation).toBe("double-pass-thru");
      // Four Circulates are nothing, and so are two Trades or Scoot Backs, which come to the same.
      const on: SquareCall = { call: "circulate", who: "centers" };
      expect(need(fasr(need(dance(box, on)).after)).arrangement).toBe("box-girls-facing-in-outsides-normal");
      sameAs(after(box, on, on, on, on), box);
      sameAs(need(who("trade", "centers")).after, need(who("scoot-back", "centers")).after);
      sameAs(need(who("trade", "centers")).after, need(dance(box, { call: "arm-turn", who: "centers", way: "right", count: 2 })).after);
      sameAs(after(box, { call: "scoot-back", who: "centers" }, { call: "scoot-back", who: "centers" }), box);
      expect([who("run", "centers"), who("scoot-back", "all"), who("pass-thru", "centers")]).toEqual([null, null, null]);
      // Not with four of the same in it, who'd have nobody to run round.
      const alike = need([...REACHED.values()].find(({ set }) => fasr(set)?.arrangement === "boys-at-heads")).set;
      for (const call of ["touch-a-quarter", "slide-thru"] as const) expect(dance(alike, heads(call))).toBeNull();
      // The sides too, and from a circle; a hint never says it.
      expect(dance(SQUARED_SET, { call: "touch-a-quarter", who: "sides" })?.formation).toBe("rh-quarter-box");
      expect(dance(after(SQUARED_SET, all("circle-left")), heads("touch-a-quarter"))?.formation).toBe("rh-quarter-box");
      expect(callsNow(SQUARED_SET).some((d) => d.call.call === "touch-a-quarter")).toBe(false);
      expect(legalNow(SQUARED_SET).filter((d) => d.call.call === "touch-a-quarter").map((d) => [d.call.who, d.call.way])).toEqual([["heads", undefined], ["heads", "left"], ["sides", undefined], ["sides", "left"]]);
    });
    it("trades any two in each four, zooms on from a Double Pass Thru, casts off from facing lines, and names each four's centers in a tidal wave", () => {
      const lines = after(SQUARED_SET, heads("square-thru"), all("slide-thru"));
      expect(dance(lines, all("cast-off-three-quarters"))?.formation).toBe("facing-lines");
      const tidal = after(lines, all("ocean-wave"));
      expect(formationOf(tidal)).toBe("rh-tidal-wave");
      for (const who of ["centers", "outsides"] as const) for (const call of ["trade", "run"] as const) {
        const d = need(dance(tidal, { call, who }));
        if (call === "trade") sameAs(need(dance(d.after, { call, who })).after, tidal);
        // It's legal, and no chart has it, so a hint never says it.
        expect(legalNow(tidal).some((n) => n.call.call === call && n.call.who === who)).toBe(true);
        expect(callsNow(tidal).some((n) => n.call.call === call && n.call.who === who)).toBe(false);
      }
      const through = need([...REACHED.values()].find(({ set }) => formationOf(set) === "completed-double-pass-thru")).set;
      const zoomed = need(dance(through, all("zoom")));
      expect([zoomed.formation, zoomed.beats]).toEqual(["completed-double-pass-thru", 4]);
      sameAs(need(dance(zoomed.after, all("zoom"))).after, through);
      // Two side by side is a Partner Trade; two with somebody between go over them.
      const figures = new Set([...REACHED.values()].filter(({ set }) => formationOf(set) === "facing-lines").map(({ set }) => dance(set, { call: "trade", who: "boys" })?.steps[0]?.figure));
      // Nor two on the ends.
      expect(figures).toEqual(new Set(["trade", "trade-over", undefined]));
    });
    it("turns by the arm they have in a wave or a ring, half, three quarters, or all the way", () => {
      const waves = after(SQUARED_SET, heads("square-thru"), all("ocean-wave"));
      const turn = (set: SquareSet, way: "left" | "right", count: 2 | 3 | 4, who: SquareCall["who"] = "all") => dance(set, { call: "arm-turn", who, way, count });
      expect([turn(waves, "right", 2)?.beats, turn(waves, "right", 3)?.beats, turn(waves, "right", 4)?.beats]).toEqual([4, 6, 8]);
      // Twice half is all the way, which is where they were; and it's the first half of a Swing Thru.
      sameAs(need(turn(need(turn(waves, "right", 2)).after, "right", 2)).after, waves);
      sameAs(need(turn(waves, "right", 4)).after, waves);
      sameAs(need(turn(waves, "right", 2)).after, need(need(dance(waves, all("swing-thru"))).steps[0]).after);
      sameAs(need(turn(waves, "right", 3)).after, after(waves, all("cast-off-three-quarters")));
      // By the left it's only the centers who have that hand.
      expect([turn(waves, "left", 2), turn(waves, "left", 2, "centers")?.steps[0]?.pairs.length]).toEqual([null, 2]);
      const ring = after(SQUARED_SET, all("alamo-style"));
      for (const way of ["left", "right"] as const) expect(turn(ring, way, 2)?.formation).toBe("alamo-ring");
      expect(turn(SQUARED_SET, "right", 2)).toBeNull();
      // Every one there is, half is halfway: called twice it's back.
      for (const { set, now } of REACHED.values()) for (const d of now) if (d.call.call === "arm-turn" && d.call.count === 2 && keyOf(after(d.after, d.call)) !== keyOf(set)) expect.fail(keyOf(set));
    });
    it("sashays the men behind a lady, or the ladies behind a man, the way the circle's going", () => {
      const circle = need(dance(SQUARED_SET, all("circle-left")));
      const [men, ladies] = (["girls", "boys"] as const).map((who) => need(dance(circle.after, { call: "ladies-in-men-sashay", who })));
      expect([need(men).formation, need(men).beats]).toEqual(["circle", 4]);
      // The ladies are where they were, and each man's one place on to his left, with his corner for a partner.
      for (const k of DANCERS) expect((need(slotOf(need(men).after[k])) - need(slotOf(circle.after[k])) + 8) % 8).toBe(k.endsWith("g") ? 0 : 6);
      expect(((need(slotOf(need(men).after["4g"])) - need(slotOf(need(men).after["1b"])) + 8) % 8)).toBe(1);
      for (const k of DANCERS) expect((need(slotOf(need(ladies).after[k])) - need(slotOf(circle.after[k])) + 8) % 8).toBe(k.endsWith("b") ? 0 : 6);
      // From a Circle Right they go right.
      const right = need(dance(SQUARED_SET, all("circle-right")));
      const offered = legalNow(right.after, right).filter((d) => d.call.call === "ladies-in-men-sashay");
      expect(offered.map((d) => [d.call.who, d.call.way])).toEqual([["girls", "right"], ["boys", "right"]]);
      expect((need(slotOf(need(offered[0]).after["1b"])) - need(slotOf(right.after["1b"])) + 8) % 8).toBe(2);
      expect(dance(SQUARED_SET, { call: "ladies-in-men-sashay", who: "girls" })).toBeNull();
    });
    it("goes forward and back in eight beats, and leaves everybody where they were", () => {
      const from = new Set<string>();
      for (const { set, now } of REACHED.values()) for (const danced of now) {
        if (danced.call.call !== "forward-and-back") continue;
        from.add(`${String(formationOf(set))} ${danced.call.who}`);
        if (danced.beats !== 8 || keyOf(danced.after) !== keyOf(startOf(set, danced.call))) expect.fail(keyOf(set));
      }
      expect([...from].sort()).toEqual(["circle all", "circle heads", "circle sides", "facing-lines all", "squared-set all", "squared-set heads", "squared-set sides"]);
    });
    it("turns a star by the hand it's called with, and leaves facing couples as far round as it went", () => {
      const star = (call: "right-hand-star" | "left-hand-star", who: SquareCall["who"], count?: 1 | 2 | 3 | 4) => need(dance(SQUARED_SET, { call, who, ...(count === undefined ? {} : { count }) }));
      // Nobody says how far: all the way, and home. Two more beats than a full star's eight to back out.
      expect([star("right-hand-star", "heads").beats, isHome(star("right-hand-star", "heads").after)]).toEqual([10, true]);
      expect([star("left-hand-star", "boys").beats, isHome(star("left-hand-star", "boys").after)]).toEqual([8, true]);
      // By the right is clockwise: three quarters of it has the heads behind the sides, or in front of them.
      const [right, left] = [star("right-hand-star", "heads", 3), star("left-hand-star", "heads", 3)];
      expect([right.formation, right.beats]).toEqual(["double-pass-thru", 6]);
      expect([right.after["1b"].x, right.after["1b"].y]).not.toEqual([left.after["1b"].x, left.after["1b"].y]);
      expect(star("right-hand-star", "heads", 1).after["1b"]).toEqual(left.after["1b"]);
      // Four boys halfway: each is with the girl across the set.
      const half = star("left-hand-star", "boys", 2);
      expect(half.formation).toBe("squared-set");
      expect(besideOf(half.after, "1b")).toBe("3g");
      const ends = new Set<string>();
      for (const { set, now } of REACHED.values()) for (const danced of now) {
        const { call, who, count } = danced.call;
        if ((call !== "right-hand-star" && call !== "left-hand-star") || count === undefined) continue;
        ends.add(`${String(formationOf(set))} ${who}`);
        const [step] = danced.steps;
        if (step?.figure !== "hand-star" || step.pairs.length !== (who === "all" ? 4 : 2) || step.to !== 2 * count) expect.fail(`${call} from ${keyOf(set)}`);
        // Round again the rest of the way, or halfway twice, is where they'd be if they'd gone all the way.
        if (count === 2 && keyOf(after(danced.after, danced.call)) !== keyOf(startOf(set, danced.call))) expect.fail(`${call} twice from ${keyOf(set)}`);
      }
      expect([...ends].sort()).toEqual(["circle boys", "circle girls", "circle heads", "circle sides", "double-pass-thru centers", "eight-chain-thru all", "facing-lines all", "squared-set boys", "squared-set girls", "squared-set heads", "squared-set sides", "trade-by centers"]);
    });
    it("circles by quarters, left clockwise, from a square, a circle or facing lines, and is only home when it's a square again", () => {
      const quarter = need(dance(SQUARED_SET, { call: "circle-left", who: "all", count: 1 }));
      expect([quarter.formation, quarter.beats]).toEqual(["circle", 4]);
      // Couple 1 is where couple 4 was, and couple 2 where couple 1 was.
      expect([slotOf(quarter.after["1b"]), slotOf(quarter.after["2b"])]).toEqual([slotOf(SQUARED_SET["4b"]), slotOf(SQUARED_SET["1b"])]);
      const round = need(dance(SQUARED_SET, all("circle-left")));
      expect([round.beats, isHome(round.after), isHome(squaredFrom(round.after))]).toEqual([16, false, true]);
      for (const { set, now } of REACHED.values()) for (const danced of now) {
        const { call: name, count = 4 } = danced.call;
        if (name !== "circle-left" && name !== "circle-right") continue;
        if (danced.formation !== "circle" || danced.beats !== 4 * count) expect.fail(`${name} ${String(count)} from ${keyOf(set)}`);
        // The rest of the way round, or the same way back, is a full circle from here.
        const full = keyOf(after(set, { ...danced.call, count: 4 }));
        if (count !== 4 && keyOf(after(danced.after, { ...danced.call, count: count === 1 ? 3 : count === 3 ? 1 : 2 })) !== full) expect.fail(`${name} on from ${keyOf(set)}`);
        if (keyOf(after(danced.after, { ...danced.call, call: name === "circle-left" ? "circle-right" : "circle-left" })) !== full) expect.fail(`${name} and back from ${keyOf(set)}`);
      }
    });
    it("goes straight from a circle to an Allemande Left, or to anything the heads or the sides do from a square", () => {
      const half = after(SQUARED_SET, { call: "circle-left", who: "all", count: 2 });
      expect(isAllemande(half)).toBe(true);
      expect(isHome(after(half, all("allemande-left"), all("right-and-left-grand"), all("promenade")))).toBe(true);
      for (const { set, now } of REACHED.values()) {
        if (formationOf(set) !== "circle") continue;
        const theirs = (list: readonly Danced[]) => list.filter(({ call }) => call.who === "heads" || call.who === "sides" || call.call.endsWith("-star")).map((d) => `${d.call.who} ${d.call.call} ${String(d.call.count)} ${keyOf(d.after)}`);
        expect(theirs(now)).toEqual(theirs(callsNow(squaredFrom(set))));
        expect(new Set(now.filter(({ call }) => call.who === "all").map(({ call }) => call.call)).size).toBe(DANCERS.every((k) => (slotOf(set[k]) ?? 0) % 2 === (k.endsWith("b") ? 0 : 1)) ? 6 : 3);
      }
    });
    it("turns by the right in an Allemande Right as it does by the left, with an Allemande Left to follow it", () => {
      const circle = end(go(all("allemande-left")));
      const right = need(dance(circle, all("allemande-right")));
      expect([right.formation, right.beats, right.steps[0]?.hand]).toEqual(["rlg-circle", 8, "right"]);
      expect(fasr(right.after)?.relationship.every((r) => r.is === "corner")).toBe(true);
      // Nobody has moved round, and everybody has turned about, as near as eight ways of facing go.
      for (const k of DANCERS) expect([right.after[k].x, right.after[k].y]).toEqual([circle[k].x, circle[k].y]);
      expect(isAllemande(right.after)).toBe(true);
      sameAs(after(right.after, all("allemande-left")), circle);
      // What goes from a circle with the boys clockwise.
      expect(callsNow(right.after).map((d) => d.call.call)).toEqual(["dosado", "allemande-left", "alamo-style", "wrong-way-grand", "swing", "swing"]);
      expect([...REACHED.values()].flatMap(({ set, now }) => (now.some((d) => d.call.call === "allemande-right") ? [formationOf(set)] : [])).filter((f, i, l) => l.indexOf(f) === i).sort()).toEqual(["alamo-ring", "eight-chain-thru", "rh-parallel-waves", "rlg-circle"]);
      expect(dance(SQUARED_SET, all("allemande-right"))).toBeNull();
    });
    it("dosados whoever they're facing on the Grand circle, and leaves everybody where they were", () => {
      const partners = end(go(all("allemande-left")));
      const corners = after(partners, all("allemande-right"));
      const girlFor = (set: SquareSet, call: SquareCall) => need(dance(set, call)).steps[0]?.pairs.find((p) => p.includes("1b"))?.find((k) => k !== "1b");
      for (const call of [all("dosado"), { call: "dosado", who: "all", way: "left" }] as const) {
        for (const set of [partners, corners]) { const d = need(dance(set, call)); expect([d.beats, d.steps[0]?.pairs.length, d.formation]).toEqual([6, 4, "rlg-circle"]); sameAs(d.after, set); }
        expect([girlFor(partners, call), girlFor(corners, call)]).toEqual(["1g", "4g"]);
      }
      // Ryan's way of teaching them: each Allemande leaves them facing the other one, with a Dosado in between.
      sameAs(after(SQUARED_SET, all("allemande-left"), all("dosado"), all("allemande-right"), all("dosado"), all("allemande-left"), all("dosado"), all("promenade")), SQUARED_SET);
      expect(dance(corners, { call: "dosado", who: "boys" })).toBeNull();
    });
    it("circles two half round to the left and steps them to a wave, wherever they're facing", () => {
      const ends = new Set<string>();
      for (const { set, now } of REACHED.values()) for (const danced of now) {
        if (danced.call.call !== "single-circle-to-a-wave") continue;
        ends.add(`${String(formationOf(set))} ${danced.call.who} ${danced.formation} ${String(danced.beats)}`);
        const wave = need(dance(set, { call: "ocean-wave", who: danced.call.who }));
        // It's the wave a Step to a Wave makes, with each two the other way round in it.
        for (const [a, b] of need(danced.steps[0]).pairs) for (const [k, other] of [[a, b], [b, a]] as const) {
          const [at, was] = [danced.after[k], wave.after[other]];
          if (at.x !== was.x || at.y !== was.y || (at.facing - was.facing) % 360 !== 0) expect.fail(`${k} from ${keyOf(set)}`);
        }
      }
      expect([...ends].sort()).toEqual(["double-pass-thru centers rh-quarter-tag 4", "eight-chain-thru all rh-parallel-waves 4", "facing-lines all rh-tidal-wave 4", "trade-by centers rh-three-quarter-tag 4"]);
    });
    it("tags the line a quarter of the way at a time, passing right shoulders, and then turns the way it's told", () => {
      const lines = end(go(heads("square-thru"), all("veer-left")));
      const tagged = (call: SquareCall["call"], face?: SquareCall["face"]) => need(dance(lines, { call, who: "all", ...(face === undefined ? {} : { face }) }));
      expect((["quarter-tag", "half-tag", "three-quarter-tag", "tag-the-line"] as const).map((call) => [tagged(call).formation, tagged(call).beats])).toEqual([["rh-quarter-tag", 3], ["rh-parallel-waves", 4], ["rh-three-quarter-tag", 5], ["completed-double-pass-thru", 6]]);
      expect((["in", "out", "left", "right"] as const).map((face) => tagged("tag-the-line", face).formation)).toEqual(["facing-lines", "lines-facing-out", "lh-two-faced-lines", "rh-two-faced-lines"]);
      // Each is an Extend from the one before, however far it's gone.
      sameAs(after(tagged("quarter-tag").after, all("extend")), tagged("half-tag").after);
      sameAs(after(tagged("half-tag").after, all("extend")), tagged("three-quarter-tag").after);
      sameAs(after(tagged("three-quarter-tag").after, all("extend")), tagged("tag-the-line").after);
      // Everybody ends on the far side of the middle of their own line, and nobody changes lines.
      for (const { set, now } of REACHED.values()) for (const danced of now) {
        if (danced.call.call !== "tag-the-line" || danced.call.face !== undefined) continue;
        const inX = DANCERS.some((k) => Math.abs(set[k].x) === 3);
        if (!DANCERS.every((k) => { const [a, b] = [set[k], danced.after[k]]; return inX ? Math.sign(a.x) === -Math.sign(b.x) && a.y === b.y : Math.sign(a.y) === -Math.sign(b.y) && a.x === b.x; })) expect.fail(`a tag from ${keyOf(set)}`);
      }
    });
    it("offers each of them somewhere", () => {
      const offered = new Set([...REACHED.values()].flatMap(({ now }) => now.map((d) => d.call.call)));
      for (const call of ["single-hinge", "couples-hinge", "scoot-back", "recycle", "spin-the-top", "cast-off-three-quarters", "fold", "cross-fold", "cross-run", "centers-in"] as const) expect(offered.has(call), call).toBe(true);
    });
  });

  it("there's always something to call next, and always a way home, from every position there is", () => {
    expect(REACHED.size).toBe(16_512);
    expect(FROM_HOME.size).toBe(REACHED.size);
    expect(Math.max(...FROM_HOME.values())).toBe(6);
    for (const { now } of REACHED.values()) if (now.length === 0) expect.fail("a dead end");
  });

  it("the way home that's found gets home, and is the shortest there is", () => {
    // One in every 37, so that all sorts come up.
    for (const [n, [at, { set }]] of [...REACHED].entries()) if (n % 37 === 0) {
      const way = wayHome(set);
      expect(way?.length).toBe(FROM_HOME.get(at));
      let now = set;
      for (const danced of way ?? []) now = dance(now, danced.call)?.after ?? now;
      expect(isHome(now)).toBe(true);
    }
  }, 90_000);

  it("finds a way home without the calls it's told to leave out", () => {
    const from = end(go(heads("square-thru"), all("ocean-wave")));
    const way = wayHome(from, 12, (d) => d.call.call !== "right-and-left-thru" && d.call.call !== "circulate");
    expect(way?.map((d) => d.call.call)).not.toContain("circulate");
    expect(isHome(way?.at(-1)?.after ?? from)).toBe(true);
  });

  it("gives up looking for a way home when it's told to", () => {
    expect(wayHome(end(go(heads("square-thru"))), 1)).toBeNull();
    expect(wayHome(SQUARED_SET)).toEqual([]);
  });
});
