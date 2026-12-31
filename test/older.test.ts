import { describe, expect, it } from "vitest";
import { callsNow, dance, DANCERS, formationOf, isAllemande, legalNow, OLDER, SQUARED_SET, startOf, toAllemande, towardsGrand, wayHome, type SquareCall, type SquareSet } from "../src/square.js";
import { fasr } from "../src/fasr.js";
import { turnedBy, partsIn } from "../src/turning.js";

/** Dance these one after another from home. */
const after = (...calls: readonly SquareCall[]): SquareSet => calls.reduce<SquareSet>((set, call) => {
  const danced = dance(set, call);
  if (danced === null) throw new Error(`can't dance ${call.call}`);
  return danced.after;
}, SQUARED_SET);
const all = (call: SquareCall["call"], more: Partial<SquareCall> = {}): SquareCall => ({ call, who: "all", ...more });
const FOUR: SquareCall = { call: "square-thru", who: "heads", count: 4 };
const box = after(FOUR);
const lines = after(FOUR, all("slide-thru"));
const waves = after(FOUR, all("ocean-wave"));
const same = (a: SquareSet, b: SquareSet) => { for (const key of DANCERS) expect([a[key].x, a[key].y, ((a[key].facing % 360) + 360) % 360], key).toEqual([b[key].x, b[key].y, ((b[key].facing % 360) + 360) % 360]); };
const ends = (from: SquareSet, call: SquareCall) => dance(from, call)?.formation ?? null;

describe("the older calls", () => {
  it("are danced for whoever asks, and aren't among the hints", () => {
    for (const set of [SQUARED_SET, box, lines, waves]) {
      expect(callsNow(set).filter(({ call }) => OLDER.has(call.call))).toEqual([]);
      expect(legalNow(set).some(({ call }) => OLDER.has(call.call))).toBe(true);
    }
  });
  it("are among the hints for dancers who've been taught them, and only the ones they have", { timeout: 30_000 }, () => {
    const ids = (set: SquareSet) => new Set(callsNow(set, undefined, "older").map(({ call }) => call.call).filter((call) => OLDER.has(call)));
    expect(ids(SQUARED_SET)).toContain("do-paso");
    expect(ids(box)).toContain("eight-chain-thru");
    expect(ids(waves)).toContain("spin-chain-thru");
    expect(ids(after(all("allemande-thar")))).toContain("slip-the-clutch");
    // Nothing the others have is lost by it.
    for (const set of [SQUARED_SET, box, lines, waves]) expect(callsNow(set, undefined, "older").filter(({ call }) => !OLDER.has(call.call))).toEqual(callsNow(set));
    const turns = ({ call }: { readonly call: SquareCall }) => call.call === "turn-thru" || call.call === "trade-by" || call.call === "pass-thru";
    const hinted = (set: SquareSet, may: typeof turns, beyond: "mainstream" | "older") => towardsGrand(set, 12, may, beyond).flatMap(({ next, then }) => [next, ...then]).map(({ call }) => call.call);
    for (const set of [box, lines, waves]) {
      // Whoever hasn't been taught them never has one, though the last resort looks past the charts.
      expect(hinted(set, (d) => turns(d) && !OLDER.has(d.call.call), "older")).not.toContain("turn-thru");
      expect(hinted(set, ({ call }) => !OLDER.has(call.call), "older")).toEqual(hinted(set, () => true, "mainstream"));
      for (const find of [toAllemande, wayHome]) expect(find(set, 12, () => true, "older")?.length).toBeLessThanOrEqual(find(set)?.length ?? Infinity);
    }
    expect(hinted(waves, turns, "older")).toContain("turn-thru");
  });
  it("Turn Thru leaves each in their own place, facing away, from face to face or a wave", () => {
    for (const call of ["turn-thru", "left-turn-thru"] as const) for (const from of [box, lines]) {
      const danced = dance(from, all(call));
      for (const key of DANCERS) expect(danced?.after[key]).toMatchObject({ x: from[key].x, y: from[key].y, facing: (from[key].facing + 180) % 360 });
      expect(danced?.beats).toBe(4);
    }
    same(after(FOUR, all("ocean-wave"), all("turn-thru")), after(FOUR, all("turn-thru")));
    same(after(FOUR, all("ocean-wave", { way: "left" }), all("left-turn-thru")), after(FOUR, all("left-turn-thru")));
    // By the hand they haven't got, there's nobody to turn.
    expect(dance(waves, all("left-turn-thru"))).toBeNull();
    expect(ends(SQUARED_SET, { call: "turn-thru", who: "heads" })).toBe("inverted-square");
  });
  it("Walk and Dodge: a box ends as couples back to back, and couples who are told who walks end in waves", () => {
    expect(ends(waves, all("walk-and-dodge"))).toBe("lines-facing-out");
    expect(ends(after(FOUR, all("touch-a-quarter")), all("walk-and-dodge"))).toBe("lines-facing-out");
    expect(ends(after(FOUR, all("slide-thru"), all("touch-a-quarter")), all("walk-and-dodge"))).toBe("trade-by");
    expect(["boys", "girls"].map((who) => ends(lines, { call: "walk-and-dodge", who: who as "boys" | "girls" })).sort()).toEqual(["lh-parallel-waves", "rh-parallel-waves"]);
    // From couples somebody has to say who.
    expect(dance(lines, all("walk-and-dodge"))).toBeNull();
  });
  it("Eight Chain Thru: all eight hands are back where it began, and an odd hand is a Trade By", () => {
    same(after(FOUR, all("eight-chain-thru")), box);
    expect(dance(box, all("eight-chain-thru"))?.beats).toBe(20);
    expect(dance(box, all("eight-chain-thru", { count: 4 }))?.beats).toBe(10);
    for (const count of [1, 2, 3, 4, 5, 6, 7, 8] as const) expect(ends(box, all("eight-chain-thru", { count }))).toBe(count % 2 === 0 ? "eight-chain-thru" : "trade-by");
    // A Courtesy Turn is a man turning a woman on his right.
    expect(dance(after(FOUR, all("half-sashay")), all("eight-chain-thru"))).toBeNull();
  });
  it("Spin Chain Thru: whoever comes out of the first turn on an end waits there", () => {
    const danced = dance(waves, all("spin-chain-thru"));
    expect(danced?.formation).toBe("rh-parallel-waves");
    expect(danced?.beats).toBe(16);
    const [first, second, third] = danced?.steps ?? [];
    const waiting = DANCERS.filter((key) => !second?.pairs.flat().includes(key));
    expect(waiting).toHaveLength(4);
    for (const key of waiting) expect(danced?.after[key]).toEqual(first?.after[key]);
    // Two in the very middle trade, by the hand the ends have.
    expect(third).toMatchObject({ hand: "right" });
    expect(third?.pairs).toHaveLength(1);
    expect(ends(after(FOUR, all("ocean-wave", { way: "left" })), all("spin-chain-thru"))).toBe("lh-parallel-waves");
    // Half by the right; and those in the center three quarters by the left twice over, two of them with half by the right between.
    if (danced) expect(DANCERS.map((key) => turnedBy(partsIn(waves, danced, key))).sort((a, b) => a - b)).toEqual([-180, -180, -180, -180, 180, 180, 360, 360]);
  });
  it("Do Paso ends at home, by the left, the right and a Courtesy Turn", () => {
    const danced = dance(SQUARED_SET, all("do-paso"));
    same(danced?.after ?? box, SQUARED_SET);
    expect(danced?.beats).toBe(12);
    expect(danced?.steps.map(({ figure, hand }) => `${figure} ${hand}`)).toEqual(["arm-turn left", "arm-turn right", "courtesy-turn left"]);
    expect(danced?.steps.map(({ pairs }) => pairs.find((two) => two.includes("1b"))?.find((k) => k !== "1b"))).toEqual(["1g", "4g", "1g"]);
  });
  it("Walk Around the Corner and See Saw: once round each, and back to their own places", () => {
    const walked = dance(SQUARED_SET, all("walk-around-the-corner"));
    expect(walked?.steps[0]).toMatchObject({ hand: "right" });
    expect(walked?.formation).toBe("rlg-circle");
    expect(dance(walked?.after ?? box, all("right-and-left-grand"))).not.toBeNull();
    const saw = dance(walked?.after ?? box, all("see-saw"));
    // With their backs to their partners, they face their corners.
    expect(saw?.formation).toBe("rlg-circle");
    expect(dance(saw?.after ?? box, all("allemande-left"))).not.toBeNull();
    for (const key of DANCERS) expect([saw?.after[key].x, saw?.after[key].y]).toEqual([SQUARED_SET[key].x, SQUARED_SET[key].y]);
    // It goes on from a Walk Around: at home they aren't facing each other.
    expect(dance(SQUARED_SET, all("see-saw"))).toBeNull();
  });
  it("an Allemande Thar: each boy's in the star with his right-hand lady, and slips the clutch to his corner", () => {
    const danced = dance(SQUARED_SET, all("allemande-thar"));
    expect(danced?.formation).toBe("thar");
    expect(danced?.beats).toBe(12);
    const thar = danced?.after ?? box;
    expect(fasr(thar)).toMatchObject({ arrangement: "girls-outside", sequence: { boys: true, girls: true } });
    expect(fasr(thar)?.relationship.map(({ is }) => is)).toEqual(Array(4).fill("right-hand"));
    const slipped = dance(thar, all("slip-the-clutch"));
    expect(slipped?.formation).toBe("thar");
    expect(slipped?.beats).toBe(2);
    expect(fasr(slipped?.after ?? box)?.relationship.map(({ is }) => is)).toEqual(Array(4).fill("corner"));
    expect(isAllemande(slipped?.after ?? box)).toBe(true);
    expect([isAllemande(thar), toAllemande(thar)?.map(({ call }) => call.call)]).toEqual([false, ["slip-the-clutch"]]);
    // So an Allemande Left has them facing their partners, on the way home.
    const home = dance(dance(slipped?.after ?? box, all("allemande-left"))?.after ?? box, all("right-and-left-grand"));
    expect(home).not.toBeNull();
    // From the Grand circle there's no Allemande first.
    expect(dance(after(all("allemande-left")), all("allemande-thar"))?.steps.map(({ figure, hand }) => `${figure} ${hand}`)).toEqual(["pull-by right", "arm-turn left"]);
    same(after(all("allemande-left"), all("allemande-thar")), thar);
  });
  it("a Wrong Way Thar has their partners by the right, and the two of them the other way about", () => {
    const thar = after(all("wrong-way-thar"));
    expect(formationOf(thar)).toBe("wrong-way-thar");
    expect(fasr(thar)?.relationship.map(({ is }) => is)).toEqual(Array(4).fill("partner"));
    expect(dance(thar, all("allemande-left"))).toBeNull();
    expect(dance(thar, all("allemande-right"))?.formation).toBe("rlg-circle");
    expect(dance(thar, all("slip-the-clutch"))?.formation).toBe("wrong-way-thar");
  });
  it("Shoot the Star: half round leaves him going the other way, and all the way round the way he was facing", () => {
    for (const [thar, hand, half] of [["allemande-thar", "left", 1], ["wrong-way-thar", "right", -1]] as const) for (const [call, beats, way] of [["shoot-the-star", 4, half], ["shoot-the-star-full-around", 6, -half]] as const) {
      const danced = dance(after(all(thar)), all(call));
      expect(danced).toMatchObject({ formation: "rlg-circle", beats });
      expect(danced?.steps).toMatchObject([{ figure: "arm-turn", hand }]);
      const { x, y, facing } = danced?.after["1b"] ?? { x: 0, y: 0, facing: 0 };
      // Counterclockwise has the middle of the set on his left.
      expect(Math.sign(x * Math.sin((facing * Math.PI) / 180) - y * Math.cos((facing * Math.PI) / 180)), `${thar} ${call}`).toBe(way);
    }
    expect(dance(SQUARED_SET, all("shoot-the-star"))).toBeNull();
  });
  it("goes on from a thar wherever its star has got to, if the call says how far that is", () => {
    for (const thar of ["allemande-thar", "wrong-way-thar"] as const) {
      const at = after(all(thar));
      const way = thar === "allemande-thar" ? 1 : -1;
      const angle = (p: { x: number; y: number }) => Math.atan2(p.y, p.x);
      for (const on of [1, 2, 3] as const) for (const call of ["shoot-the-star", "slip-the-clutch"] as const) {
        const [still, turned] = [dance(at, all(call)), dance(at, all(call, { on }))];
        expect(turned?.formation).toBe(still?.formation);
        for (const key of DANCERS) {
          const by = (angle(turned?.after[key] ?? { x: 0, y: 0 }) - angle(still?.after[key] ?? { x: 0, y: 0 })) * way;
          expect(Math.cos(by - (on * Math.PI) / 2)).toBeCloseTo(1);
        }
        expect(startOf(at, all(call, { on }))["1b"]).not.toEqual(at["1b"]);
      }
    }
    // Only a thar has a star to turn, and nobody's offered it.
    expect(dance(box, all("star-thru", { on: 1 }))).toBeNull();
    expect(legalNow(after(all("allemande-thar"))).some(({ call }) => call.on !== undefined)).toBe(false);
  });
  it("Dixie Style: whoever's on the right leads, and it ends in a left-hand wave", () => {
    expect(ends(lines, all("dixie-style"))).toBe("lh-parallel-waves");
    expect(ends(box, all("dixie-style"))).toBe("lh-tidal-wave");
    const heads = dance(SQUARED_SET, { call: "dixie-style", who: "heads" });
    expect(heads?.formation).toBe("lh-quarter-tag");
    // The two girls by the right, and then each boy turns the girl who comes to him by the left, and has the other boy in the middle.
    expect(heads?.steps[0]?.pairs).toEqual([["1g", "3g"]]);
    expect(heads?.steps[1]?.pairs.map((two) => [...two].sort())).toEqual(expect.arrayContaining([["1b", "3g"], ["1g", "3b"]]));
    for (const key of ["1b", "3b"] as const) expect(Math.abs((heads?.after[key].x ?? 0) + (heads?.after[key].y ?? 0))).toBe(1);
    expect(formationOf(heads?.after ?? SQUARED_SET)).toBe("lh-quarter-tag");
  });
  it("Wrong Way Thar is hinted wherever an Allemande Thar starts, to dancers who know it", () => {
    for (const from of [SQUARED_SET, dance(SQUARED_SET, { call: "circle-left", who: "all", count: 4 })?.after ?? SQUARED_SET]) {
      const has = (beyond: "mainstream" | "older" | "plus") => callsNow(from, undefined, beyond).some(({ call }) => call.call === "wrong-way-thar");
      expect([has("mainstream"), has("older"), has("plus")]).toEqual([false, true, true]);
    }
    const thar = dance(SQUARED_SET, { call: "wrong-way-thar", who: "all" });
    expect(thar && callsNow(thar.after, undefined, "older").some(({ call }) => call.call === "wrong-way-thar")).toBe(false);
  });
});
