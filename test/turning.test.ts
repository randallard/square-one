import { describe, expect, it } from "vitest";
import { startOf, DANCERS, dance, SQUARED_SET, type Danced, type SquareCall, type SquareDancer, type SquareSet } from "../src/square.js";
import { flowOf, partsIn, turnedBy, type Part } from "../src/turning.js";
import { REACHED } from "./reached.js";

const need = <T>(x: T | null | undefined): T => { if (x === undefined || x === null) throw new Error("missing"); return x; };
const c = (call: SquareCall["call"], who: SquareCall["who"] = "all", more: Partial<SquareCall> = {}): SquareCall => ({ call, who, ...more });
interface Done { readonly from: SquareSet; readonly danced: Danced }
/** These calls from home, each with where it started. */
function run(...calls: readonly SquareCall[]): readonly Done[] {
  let from = SQUARED_SET;
  return calls.map((call) => { const danced = need(dance(from, call)); const done = { from, danced }; from = danced.after; return done; });
}
const parts = ({ from, danced }: Done, dancer: SquareDancer): readonly Part[] => partsIn(from, danced, dancer);
const turns = (done: readonly Done[], dancer: SquareDancer): readonly number[] => done.map((d) => turnedBy(parts(d, dancer)));
const last = (done: Done, dancer: SquareDancer): Part => need(parts(done, dancer).at(-1));
const first = (done: Done, dancer: SquareDancer): Part => need(parts(done, dancer)[0]);

describe("what's published", () => {
  it("turns the heads 540 degrees after a Lead Right (Choreographic Guidelines, p. 9)", () => {
    const done = run(c("lead-right", "heads"), c("veer-left"), c("circulate", "couples"), c("wheel-and-deal"), c("veer-left"), c("circulate", "couples"));
    for (const head of ["1b", "1g", "3b", "3g"] as const) {
      // Every bit of it to the right, and the Lead Right's own quarter isn't in the 540.
      expect(turns(done, head)).toEqual([-90, 0, -180, -180, 0, -180]);
      expect(turnedBy(done.slice(1).flatMap((d) => parts(d, head)))).toBe(-540);
    }
    for (const side of ["2b", "2g", "4b", "4g"] as const) expect(turnedBy(done.slice(1).flatMap((d) => parts(d, side)))).toBe(-180);
  });
  it("has two of the couples turning far more than the others (Smooth Body Flow, 4)", () => {
    const done = run(c("square-thru", "heads", { count: 4 }), c("swing-thru"), c("run", "boys"), c("circulate", "couples"), c("wheel-and-deal"), c("pass-thru"), c("trade-by"));
    const all = (dancer: SquareDancer) => turns(done.slice(1), dancer).reduce((sum, by) => sum + Math.abs(by), 0);
    expect(DANCERS.map(all)).toEqual([360, 360, 720, 720, 360, 360, 720, 720]);
  });
  it("has his right hand ready after a Star Thru, and not after a Right and Left Thru (Smooth Body Flow, 2)", () => {
    const star = last(need(run(c("star-thru", "heads"))[0]), "1b");
    expect(star.hands.at(-1)).toMatchObject({ hand: "right", ready: true });
    const thru = need(run(c("square-thru", "heads", { count: 4 }), c("right-and-left-thru"))[1]);
    expect(last(thru, "1b").hands.find(({ hand }) => hand === "right")).toEqual({ hand: "right", with: "partner", until: "end" });
    expect(first(thru, "1b").hands[0]?.hand).toBe("right");
  });
  it("has the boys backing up out of a Right and Left Thru, and going forward into a Reverse Flutterwheel (Smooth Body Flow, 4)", () => {
    const [, thru, wheel] = run(c("square-thru", "heads", { count: 4 }), c("right-and-left-thru"), c("reverse-flutterwheel"));
    // The better one: Pass Thru, Partner Trade, Reverse Flutterwheel.
    const [, , trade, better] = run(c("square-thru", "heads", { count: 4 }), c("pass-thru"), c("partner-trade"), c("reverse-flutterwheel"));
    for (const boy of ["1b", "2b", "3b", "4b"] as const) {
      expect([last(need(thru), boy).flow.end, first(need(wheel), boy).flow.start]).toEqual(["back", "forward"]);
      expect([last(need(trade), boy).flow.end, first(need(better), boy).flow.start]).toEqual(["forward", "forward"]);
    }
  });
  it("turns nobody in a Dosado", () => {
    const [done] = run(c("dosado", "heads"));
    for (const dancer of DANCERS) expect(parts(need(done), dancer).flatMap((p) => p.turns)).toEqual([]);
  });
});

describe("the definitions", () => {
  const eight = c("square-thru", "heads", { count: 4 });
  /** How far couple 1's boy and girl turn in the last of these. */
  const both = (...calls: readonly SquareCall[]) => { const done = need(run(...calls).at(-1)); return [turnedBy(parts(done, "1b")), turnedBy(parts(done, "1g"))]; };
  it("turns each of them the way the definition says", () => {
    expect(both(eight, c("right-and-left-thru"))).toEqual([180, 180]);
    expect(both(c("california-twirl"))).toEqual([-180, 180]);
    expect(both(c("partner-trade"))).toEqual([-180, 180]);
    expect(both(c("star-thru", "heads"))).toEqual([-90, 90]);
    expect(both(c("slide-thru", "heads"))).toEqual([-90, 90]);
    expect(both(c("box-the-gnat", "heads"))).toEqual([-180, 180]);
    expect(both(c("half-sashay"))).toEqual([0, 0]);
    expect(both(c("rollaway"))).toEqual([0, 360]);
    expect(both(c("lead-left", "heads"))).toEqual([90, 90]);
    expect(both(c("pass-thru", "heads"), c("wheel-around", "heads"))).toEqual([180, 180]);
    expect(both(c("pass-thru", "heads"), c("reverse-wheel-around", "heads"))).toEqual([-180, -180]);
    // Whoever leads, all the way round and back to where they were; whoever they bring, half.
    expect(both(c("flutterwheel", "heads"))).toEqual([-180, -360]);
    expect(both(c("reverse-flutterwheel", "heads"))).toEqual([360, 180]);
    // Away from each other: him to his left, her to her right.
    expect(both(c("star-thru", "heads"), c("zoom"))).toEqual([360, -360]);
  });
  it("counts a promenade by how far round it goes", () => {
    const grand = [eight, c("allemande-left"), c("right-and-left-grand")] as const;
    const once = need(run(...grand, c("promenade")).at(-1));
    const beats = once.danced.beats;
    expect(turnedBy(parts(once, "1b"))).toBe((beats / 4) * 90 + 90);
    expect(turnedBy(parts(once, "1g"))).toBe((beats / 4) * 90 - 90);
  });
  it("backs up whoever it says, and says so when it doesn't say", () => {
    const flow = (dancer: SquareDancer, ...calls: readonly SquareCall[]) => last(need(run(...calls).at(-1)), dancer).flow.end;
    const out = c("pass-thru", "heads");
    expect(["1b", "1g"].map((d) => flow(d as SquareDancer, out, c("wheel-around", "heads")))).toEqual(["back", "forward"]);
    expect(["1b", "1g"].map((d) => flow(d as SquareDancer, out, c("reverse-wheel-around", "heads")))).toEqual(["forward", "back"]);
    const line = [eight, c("veer-left")] as const;
    for (const dancer of DANCERS) {
      const [bend] = [last(need(run(...line, c("bend-the-line")).at(-1)), dancer)];
      expect(["forward", "back"]).toContain(bend.flow.end);
      const wheel = last(need(run(...line, c("wheel-and-deal")).at(-1)), dancer);
      expect(wheel.open).toEqual(wheel.flow.end === "still" ? ["flow"] : undefined);
    }
  });
  it("holds a Flutterwheel's arm all the way, and a couple's hand once they're a couple", () => {
    const [done] = run(c("flutterwheel", "heads"));
    const [arm, wheel] = parts(need(done), "1g");
    expect(arm?.hands).toEqual([{ hand: "right", with: "partner", until: "kept" }]);
    expect(wheel?.hands).toEqual([{ hand: "right", with: "partner", until: "end" }, { hand: "left", with: "beside", until: "kept" }]);
  });
});

describe("every call from everywhere", () => {
  it("ends facing the way the dance does, uses no hand twice at once, and is the same for whoever's opposite", () => {
    const OPPOSITE: Readonly<Record<SquareDancer, SquareDancer>> = { "1b": "3b", "1g": "3g", "2b": "4b", "2g": "4g", "3b": "1b", "3g": "1g", "4b": "2b", "4g": "2g" };
    const wrong = new Set<string>();
    let seen = 0;
    for (const { set, now } of REACHED.values()) {
      // One in seven is every call from every formation, and a good deal quicker.
      if (seen++ % 7 !== 0) continue;
      for (const danced of now) danced.steps.forEach((step, n) => {
        const before = danced.steps[n - 1]?.after ?? startOf(set, danced.call);
        for (const dancer of DANCERS) {
          const part = flowOf(set, danced, n, dancer);
          const name = `${danced.call.who} ${danced.call.call}, ${step.figure}`;
          if ((((before[dancer].facing + turnedBy([part]) - step.after[dancer].facing) % 360) + 360) % 360 !== 0) wrong.add(`${name}: facing`);
          if (new Set(part.hands.map(({ hand }) => hand)).size !== part.hands.length) wrong.add(`${name}: hands`);
          // Home from the back of a two-faced line is nearly once round, and in.
          // A Swing goes round more than once.
          const most = step.figure === "swing" ? 720 : step.figure === "promenade-out" ? 450 : 390;
          if (part.turns.some(({ by }) => by === 0 || Math.abs(by) > most)) wrong.add(`${name}: turns`);
          if (JSON.stringify(part) !== JSON.stringify(flowOf(set, danced, n, OPPOSITE[dancer]))) wrong.add(`${name}: opposite`);
        }
      });
    }
    expect([...wrong]).toEqual([]);
    expect(seen).toBeGreaterThan(10000);
  }, 60000);
});
