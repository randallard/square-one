import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  AT_LEAST, DANCERS, SQUARED_SET, callsNow, dance, dancerId, facingOf, formationOf, isHome, isStandard, slotOf, wayHome, type Danced, type SquareCall, type SquareDancer, type SquareSet, type Who,
} from "../src/square.js";
import { REACHED, callsTo, keyOf } from "./reached.js";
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
      expect(dance(from, (lead.length === 0 ? girls : boys)("trade"))).toBeNull();
    }
    const start = [heads("square-thru"), all("touch-a-quarter")];
    expect(callsNow(end(go(...start))).map((d) => `${d.call.who} ${d.call.call}`)).toEqual(expect.arrayContaining(["boys run", "girls run", "all swing-thru", "centers trade"]));
  });

  it("only mixed couples Run, only normal ones Wheel and Deal, and nobody Swings Thru from a left-hand wave", () => {
    const waves = end(go(heads("square-thru"), all("swing-thru")));
    expect(dance(waves, { call: "run", who: "centers" })).toBeNull();
    const sashayed = end(go(heads("square-thru"), all("swing-thru"), girls("run")));
    expect(formationOf(sashayed)).toBe("lh-two-faced-lines");
    expect(callsNow(sashayed).map((d) => d.call.call)).not.toContain("wheel-and-deal");
    expect(dance(sashayed, all("bend-the-line"))?.formation).toBe("facing-lines");
    // Boys in the middle and girls on the ends, left hands: every facing turned about.
    const at = (key: (typeof DANCERS)[number]) => ({ ...waves[key], facing: (waves[key].facing + 180) % 360 });
    const left = { "1b": at("1b"), "1g": at("1g"), "2b": at("2b"), "2g": at("2g"), "3b": at("3b"), "3g": at("3g"), "4b": at("4b"), "4g": at("4g") };
    expect(formationOf(left)).toBe("lh-parallel-waves");
    expect(dance(left, all("swing-thru"))).toBeNull();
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
      const { call, who, count = 4 } = danced.call;
      // The chart's promenade ends still promenading; ours is Promenade Home.
      if (at === null || who !== "all" || count !== 4 || call === "promenade") continue;
      const apps: readonly StandardApplication[] = STANDARD_APPLICATIONS[call].applications;
      // The chart's own line for this formation, or the one for the smallest group that dances it.
      const lines = apps.some((app) => app.from === at) ? apps.filter((app) => app.from === at) : apps.filter((app) => app.from !== "any" && formationsHolding(app.from).includes(at));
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
      ...["rh-two-faced-lines", "lh-two-faced-lines"].flatMap((f) => ["all", "couples", ...some].map((who) => `${who} ${f}`)), "all rh-columns",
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

  it("the Ocean Wave Rule: Right and Left Thru from a right-hand wave is the one from facing couples, and only that", () => {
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
    for (const call of ["pass-thru", "square-thru"] as const) expect(dance(end(go(...wave)), all(call))).toBeNull();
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

  it("only the two in the very middle of a tag's wave trade, by the left, and Boys or Girls only if that's who they are", () => {
    const wave = end(go(heads("star-thru"), centers("ocean-wave")));
    const [boysTrade, girlsTrade, traded] = [dance(wave, boys("trade")), dance(wave, girls("trade")), dance(wave, centers("trade"))];
    expect([boysTrade, girlsTrade].filter((d) => d !== null).length).toBe(1);
    expect(traded?.steps.map((s) => [s.hand, s.pairs.length])).toEqual([["left", 1]]);
    expect((boysTrade ?? girlsTrade)?.after).toEqual(traded?.after);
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
  });

  it("there's always something to call next, and always a way home, from every position there is", () => {
    expect(REACHED.size).toBe(6464);
    expect(FROM_HOME.size).toBe(REACHED.size);
    expect(Math.max(...FROM_HOME.values())).toBe(8);
    for (const { now } of REACHED.values()) if (now.length === 0) expect.fail("a dead end");
  });

  it("nobody's nearer home than their formation says anybody could be, so the way home is the shortest there is", () => {
    for (const [at, { set }] of REACHED) {
      const formation = formationOf(set);
      const least = formation === null ? undefined : AT_LEAST[formation];
      if (least === undefined || (FROM_HOME.get(at) ?? 0) < least) expect.fail(`${String(formation)} is ${String(FROM_HOME.get(at))} from home`);
    }
    // One in every 37, so that all sorts come up.
    for (const [n, [at, { set }]] of [...REACHED].entries()) if (n % 37 === 0) {
      const way = wayHome(set);
      expect(way?.length).toBe(FROM_HOME.get(at));
      let now = set;
      for (const danced of way ?? []) now = dance(now, danced.call)?.after ?? now;
      expect(isHome(now)).toBe(true);
    }
  });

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
