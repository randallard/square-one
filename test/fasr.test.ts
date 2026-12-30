import { describe, expect, it } from "vitest";
import { fasr, relationOf, type ArrangementId } from "../src/fasr.js";
import type { FormationId } from "../src/formations.js";
import {
  DANCERS, SQUARED_SET, callsNow, dance, formationOf, isAllemande, isGrand, isHome, toAllemande, towardsGrand, type Danced, type Placement, type SquareCall, type SquareDancer, type SquareSet,
} from "../src/square.js";
import { REACHED, callsTo, keyOf } from "./reached.js";

const TO_ALLEMANDE = callsTo(isAllemande, (danced) => danced.call.call !== "right-and-left-grand");
const WAY = { ">": 0, "^": 90, "<": 180, v: 270 } as const;
const isWay = (c: string): c is keyof typeof WAY => c in WAY;
const wayOf = (c: string): number => { if (!isWay(c)) throw new Error(`which way is ${c}?`); return WAY[c]; };
function placed(places: ReadonlyMap<string, Placement>): SquareSet {
  const at = (key: SquareDancer): Placement => { const p = places.get(key); if (p === undefined) throw new Error(`where's ${key}?`); return p; };
  return { "1b": at("1b"), "1g": at("1g"), "2b": at("2b"), "2g": at("2g"), "3b": at("3b"), "3g": at("3g"), "4b": at("4b"), "4g": at("4g") };
}
/** A set two wide and four deep, drawn from the top: `"3g v"` is girl 3 facing down. */
function drawn(...rows: readonly (readonly [string, string])[]): SquareSet {
  return placed(new Map(rows.flatMap((row, i) => row.map((who, j): [string, Placement] => [who.slice(0, 2), { x: 2 * j - 1, y: 3 - 2 * i, facing: wayOf(who.slice(3)) }]))));
}
/** Rich Reel's diagrams of named setups (all8.com/sd/calling/getoutd.htm), numbers and facings his, boys and girls by the arrangement in the name. */
const SETUPS = {
  B1c: drawn(["3g v", "3b v"], ["4b ^", "2g ^"], ["4g v", "2b v"], ["1b ^", "1g ^"]),
  B2r: drawn(["3g v", "3b v"], ["2b ^", "4g ^"], ["2g v", "4b v"], ["1b ^", "1g ^"]),
  B4c: drawn(["3g v", "3b v"], ["2b ^", "2g ^"], ["4g v", "4b v"], ["1b ^", "1g ^"]),
  B3r: drawn(["3g v", "3b v"], ["4b ^", "4g ^"], ["2g v", "2b v"], ["1b ^", "1g ^"]),
  B1p: drawn(["2g v", "1b v"], ["2b ^", "1g ^"], ["3g v", "4b v"], ["3b ^", "4g ^"]),
  B2p: drawn(["1g v", "2b v"], ["1b ^", "2g ^"], ["4g v", "3b v"], ["4b ^", "3g ^"]),
  L1p: drawn(["3b >", "2g <"], ["3g >", "2b <"], ["4b >", "1g <"], ["4g >", "1b <"]),
  L2p: drawn(["4b >", "1g <"], ["4g >", "1b <"], ["3b >", "2g <"], ["3g >", "2b <"]),
  L4r: drawn(["1b >", "1g <"], ["2g >", "2b <"], ["4b >", "4g <"], ["3g >", "3b <"]),
  L3c: drawn(["2b >", "2g <"], ["1g >", "1b <"], ["3b >", "3g <"], ["4g >", "4b <"]),
  "5L1p": drawn(["3g >", "2b <"], ["3b >", "2g <"], ["4g >", "1b <"], ["4b >", "1g <"]),
  "5L2p": drawn(["4g >", "1b <"], ["4b >", "1g <"], ["3g >", "2b <"], ["3b >", "2g <"]),
  W1p: drawn(["3b >", "2b >"], ["3g <", "2g <"], ["4g >", "1g >"], ["4b <", "1b <"]),
  W2p: drawn(["4b >", "1b >"], ["4g <", "1g <"], ["3g >", "2g >"], ["3b <", "2b <"]),
  "5W1p": drawn(["3g >", "2g >"], ["3b <", "2b <"], ["4b >", "1b >"], ["4g <", "1g <"]),
  "5W2p": drawn(["4g >", "1g >"], ["4b <", "1b <"], ["3b >", "2b >"], ["3g <", "2g <"]),
  F1p: drawn(["3b >", "2b >"], ["3g >", "2g >"], ["4g <", "1g <"], ["4b <", "1b <"]),
  P1c: drawn(["3g v", "3b v"], ["4g v", "2b v"], ["4b ^", "2g ^"], ["1b ^", "1g ^"]),
  P2r: drawn(["3g v", "3b v"], ["2g v", "4b v"], ["2b ^", "4g ^"], ["1b ^", "1g ^"]),
} as const;
const FORMATION = { B: "eight-chain-thru", L: "facing-lines", W: "rh-parallel-waves", F: "rh-two-faced-lines", P: "double-pass-thru" } as const satisfies Record<string, FormationId>;
const LETTER = { p: "partner", r: "right-hand", o: "opposite", c: "corner" } as const;
const isCenter = (set: SquareSet, key: SquareDancer) => Math.abs(set[key].x) <= 1 && Math.abs(set[key].y) <= 1;
const facesOut = (set: SquareSet, key: SquareDancer) => {
  const rad = (set[key].facing * Math.PI) / 180;
  return Math.round(set[key].x * Math.cos(rad) + set[key].y * Math.sin(rad)) > 0;
};

/** Every arrangement of each formation as all8.com/sd/calling/arrngdia.htm draws it: a row at a time from the top, its facings, then 0, 1/2, 1, 2, 3 and 4. */
const ARRANGEMENTS: Readonly<Partial<Record<FormationId, readonly string[]>>> = {
  "eight-chain-thru": ["vv gB Bg BB gg gB Bg", "^^ Bg gB gg BB gB Bg", "vv gB Bg gg BB Bg gB", "^^ Bg gB BB gg Bg gB"],
  "rh-columns": ["^v gB Bg gB Bg BB gg", "^v Bg gB gB Bg gg BB", "^v gB Bg Bg gB gg BB", "^v Bg gB Bg gB BB gg"],
  "completed-double-pass-thru": ["^^ Bg gB BB gg Bg gB", "^^ Bg gB gg BB gB Bg", "vv gB Bg gg BB Bg gB", "vv gB Bg BB gg gB Bg"],
  "double-pass-thru": ["vv gB Bg BB gg gB Bg", "vv gB Bg gg BB Bg gB", "^^ Bg gB gg BB gB Bg", "^^ Bg gB BB gg Bg gB"],
  "trade-by": ["^^ Bg gB BB gg Bg gB", "vv gB Bg gg BB Bg gB", "^^ Bg gB gg BB gB Bg", "vv gB Bg BB gg gB Bg"],
  "facing-lines": ["vvvv gBgB BgBg ggBB BBgg gBBg BggB", "^^^^ BgBg gBgB BBgg ggBB gBBg BggB"],
  "lines-facing-out": ["^^^^ BgBg gBgB BBgg ggBB gBBg BggB", "vvvv gBgB BgBg ggBB BBgg gBBg BggB"],
  "rh-two-faced-lines": ["^^vv BggB gBBg BBgg ggBB BgBg gBgB", "^^vv BggB gBBg ggBB BBgg gBgB BgBg"],
  "lh-two-faced-lines": ["vv^^ gBBg BggB ggBB BBgg BgBg gBgB", "vv^^ gBBg BggB BBgg ggBB gBgB BgBg"],
  "rh-parallel-waves": ["^v^v BggB gBBg gBgB BgBg ggBB BBgg", "^v^v BggB gBBg BgBg gBgB BBgg ggBB"],
  "lh-parallel-waves": ["v^v^ gBBg BggB BgBg gBgB ggBB BBgg", "v^v^ gBBg BggB gBgB BgBg BBgg ggBB"],
};
const NUMBERS = ["0", "1/2", "1", "2", "3", "4"] as const;
/** Which of the six a set is in, by his diagram, whichever way up it is. */
function drawnAs(set: SquareSet, rows: readonly string[]): number {
  const wide = rows.length === 2 ? 4 : 2;
  for (const turn of [0, 90, 180, 270]) {
    const [c, s] = [Math.round(Math.cos((turn * Math.PI) / 180)), Math.round(Math.sin((turn * Math.PI) / 180))];
    const at = new Map(DANCERS.map((key) => {
      const { x, y, facing } = set[key];
      return [`${String(c * x - s * y + 0)} ${String(s * x + c * y + 0)}`, { sex: key.endsWith("b") ? "B" : "g", facing: (facing + turn) % 360 }] as const;
    }));
    const spots = rows.map((_, i) => Array.from({ length: wide }, (_, j) => at.get(`${String(2 * j - wide + 1)} ${String(rows.length - 1 - 2 * i)}`)));
    if (!rows.every((row, i) => spots[i]?.every((spot, j) => spot?.facing === wayOf(row.charAt(j))))) continue;
    return NUMBERS.findIndex((_, n) => rows.every((row, i) => row.split(" ")[n + 1] === spots[i]?.map((spot) => spot?.sex).join("")));
  }
  return -1;
}

const go = (set: SquareSet, ...calls: readonly SquareCall[]): SquareSet => calls.reduce((at, call) => {
  const danced = dance(at, call);
  if (danced === null) throw new Error(`${call.who} ${call.call} can't be called from ${String(formationOf(at))}`);
  return danced.after;
}, set);
const all = (call: SquareCall["call"]): SquareCall => ({ call, who: "all" });

describe("🧪 FASR, and how far it is to an Allemande Left (2026-12-28)", () => {
  it("reads the setups Rich Reel draws as he names them", () => {
    for (const [name, set] of Object.entries(SETUPS)) {
      const read = fasr(set);
      const [, sashayed, letter, order, who] = /^(5?)([BLWFP])([1-4])([prco])$/.exec(name) ?? [];
      const of = Object.entries(FORMATION).find(([l]) => l === letter)?.[1];
      expect(read?.formation, name).toBe(of);
      expect(read?.number, name).toBe(sashayed === "5" ? "1/2" : "0");
      expect(read?.sequence, name).toEqual({ boys: order === "1" || order === "3", girls: order === "1" || order === "4" });
      // The reference pair is CALLERLAB's: the outside boy in a box, the couple on the left of a line, whoever's facing in from an end of a wave, the couple facing in from a two-faced line.
      // For a Double Pass Thru it's his own, not the couple, so it isn't checked here.
      if (letter === "P") continue;
      const is = Object.entries(LETTER).find(([l]) => l === who)?.[1];
      const reference = read?.relationship.filter(({ boy }) => (letter === "B" ? !isCenter(set, boy) : letter === "L" ? isCenter(set, boy) === (sashayed === "5") : !facesOut(set, boy))) ?? [];
      expect(reference.length, name).toBe(2);
      for (const pair of reference) expect(pair.is, name).toBe(is);
    }
  });

  it("everybody's at home at home", () => {
    expect(fasr(SQUARED_SET)).toEqual({
      formation: "squared-set", arrangement: "normal-couples", number: "0", sequence: { boys: true, girls: true },
      relationship: ([["1b", "1g"], ["2b", "2g"], ["3b", "3g"], ["4b", "4g"]] as const).map(([boy, girl]) => ({ boy, girl, is: "partner" })),
    });
    expect([relationOf("1b", "1g"), relationOf("1b", "2g"), relationOf("1b", "3g"), relationOf("1b", "4g"), relationOf("4b", "1g")]).toEqual(["partner", "right-hand", "opposite", "corner", "right-hand"]);
  });

  it("reads every position there is, with the arrangement all8's diagrams have, and every girl with one boy", () => {
    const named = new Map<string, number>();
    for (const { set } of REACHED.values()) {
      const read = fasr(set);
      if (read === null) { expect.fail(`nothing for ${keyOf(set)}`); }
      if (new Set(read.relationship.map((r) => r.girl)).size !== 4 || read.relationship.map((r) => r.boy).join() !== "1b,2b,3b,4b") expect.fail(`who's with whom in ${keyOf(set)}`);
      const rows = ARRANGEMENTS[read.formation];
      if (rows === undefined) continue;
      const n = drawnAs(set, rows);
      const id = `${read.formation} ${read.arrangement}`;
      if (n < 0 || (named.get(id) ?? n) !== n) expect.fail(`${id} is ${String(n)} and ${String(named.get(id))}`);
      named.set(id, n);
      if (read.number !== null && read.number !== NUMBERS[n]) expect.fail(`${id} is ${String(NUMBERS[n])}, not ${read.number}`);
    }
  });

  it("reads the arrangements the calls don't get to yet, from the diagrams", () => {
    const seen = new Map<string, ArrangementId>();
    for (const [formation, rows] of Object.entries(ARRANGEMENTS)) for (const [n, number] of NUMBERS.entries()) {
      const wide = rows.length === 2 ? 4 : 2;
      const count = { B: 0, g: 0 };
      const places = new Map<string, Placement>();
      for (const [i, row] of rows.entries()) for (let j = 0; j < wide; j++) {
        const sex = row.split(" ")[n + 1]?.charAt(j) === "B" ? "B" : "g";
        places.set(`${String(++count[sex])}${sex === "B" ? "b" : "g"}`, { x: 2 * j - wide + 1, y: rows.length - 1 - 2 * i, facing: wayOf(row.charAt(j)) });
      }
      const set = placed(places);
      const read = fasr(set);
      expect(read?.formation, `${formation} ${number}`).toBe(formation);
      expect([null, number], `${formation} ${number}`).toContain(read?.number);
      expect(read?.relationship, `${formation} ${number}`).toHaveLength(4);
      if (read !== null) seen.set(`${formation} ${read.arrangement}`, read.arrangement);
    }
    // Six different ones for each.
    expect(seen.size).toBe(6 * Object.keys(ARRANGEMENTS).length);
  });

  it("reads a tag by its wave and the couples outside, numbered as the charts have them", () => {
    const seen = new Map<string, Set<string>>();
    for (const { set } of REACHED.values()) {
      const read = fasr(set);
      if (read === null || !read.formation.endsWith("quarter-tag")) continue;
      const wave = DANCERS.filter((k) => set[k].x === 0 || set[k].y === 0).sort((a, b) => set[a].x + set[a].y - set[b].x - set[b].y);
      const letters = wave.map((k) => (k.endsWith("b") ? "B" : "G")).join("");
      const key = `${read.formation} ${read.number ?? "-"}`;
      seen.set(key, (seen.get(key) ?? new Set()).add(letters));
    }
    for (const tag of ["rh-quarter-tag", "rh-three-quarter-tag"]) {
      expect([...(seen.get(`${tag} 0`) ?? [])], tag).toEqual(["BGGB"]);
      expect([...(seen.get(`${tag} 1/2`) ?? [])], tag).toEqual(["GBBG"]);
      expect([...(seen.get(`${tag} 3`) ?? [])], tag).toEqual(["GBBG"]);
      expect([...(seen.get(`${tag} 4`) ?? [])], tag).toEqual(["BGGB"]);
    }
    // No call here gets all the boys into the wave yet, so they're put there: each is with the girl his lane goes to.
    const start = go(SQUARED_SET, { call: "star-thru", who: "heads" }, { call: "ocean-wave", who: "centers" });
    const wave = DANCERS.filter((k) => start[k].x === 0 || start[k].y === 0);
    const spots = [...wave, ...DANCERS.filter((k) => !wave.includes(k))].map((k) => start[k]);
    for (const [first, id] of [["b", "girls-outside"], ["g", "boys-outside"]] as const) {
      const keys = [...DANCERS.filter((k) => k.endsWith(first)), ...DANCERS.filter((k) => !k.endsWith(first))];
      const read = fasr(placed(new Map(keys.map((k, i): [string, Placement] => [k, spots[i] ?? start[k]]))));
      expect([read?.arrangement, read?.number, new Set(read?.relationship.map((r) => r.girl)).size]).toEqual([id, null, 4]);
    }
  });

  it("reads a square with two couples normal and two half-sashayed, or two boys and two girls together", () => {
    const found = new Set([...REACHED.values()].flatMap(({ set }) => { const read = fasr(set); return read !== null && read.number === null && /square/.test(read.formation) ? [`${read.formation} ${read.arrangement}`] : []; }));
    expect([...found].sort()).toEqual([
      "inverted-square boys-facing-out", "inverted-square girls-facing-out", "inverted-square out-facers-half-sashayed", "inverted-square out-facers-normal", "out-facing-square boys-at-heads", "out-facing-square girls-at-heads", "out-facing-square heads-half-sashayed", "out-facing-square heads-normal",
      "squared-set boys-at-heads", "squared-set girls-at-heads", "squared-set heads-half-sashayed", "squared-set heads-normal",
    ]);
  });

  it("is null when it isn't a formation, or isn't the same turned half round", () => {
    expect(fasr({ ...SQUARED_SET, "1b": { x: 0, y: 0, facing: 0 } })).toBeNull();
    expect(fasr({ ...SQUARED_SET, "1b": SQUARED_SET["1g"], "1g": SQUARED_SET["1b"] })).toBeNull();
  });

  it("Allemande Left is there after the get-outs all8 lists for these setups", () => {
    expect(isAllemande(SETUPS.B1c)).toBe(true);
    expect(isAllemande(go(SETUPS.B1p, all("pass-thru")))).toBe(true);
    expect(isAllemande(go(SETUPS.B2p, { call: "square-thru", who: "all", count: 3 }))).toBe(true);
    expect(isAllemande(go(SETUPS.L1p, all("touch-a-quarter"), { call: "run", who: "boys" }))).toBe(true);
    expect(isAllemande(go(SETUPS["5L2p"], all("star-thru")))).toBe(true);
    expect(isAllemande(go(SETUPS.P1c, { call: "pass-thru", who: "centers" }))).toBe(true);
    // The wrong corners, which can be danced and doesn't get anybody home.
    expect(dance(SETUPS.B2r, all("allemande-left"))).not.toBeNull();
    expect(isAllemande(SETUPS.B2r)).toBe(false);
  });

  it("a true Allemande, Grand and Promenade is home, from everywhere it can be called, and everybody was in order", () => {
    const from = new Set<string>();
    for (const { set } of REACHED.values()) {
      if (!isAllemande(set)) continue;
      const read = fasr(set);
      from.add(read?.formation ?? "");
      const grand = go(set, all("allemande-left"), all("right-and-left-grand"));
      if (!isHome(go(grand, all("promenade"))) || read?.sequence.boys !== true || !read.sequence.girls) expect.fail(keyOf(set));
      // Across the set from where they began it, with their own partner again.
      if (fasr(grand)?.relationship.some((r) => r.is !== "partner") !== false) expect.fail(keyOf(set));
    }
    expect([...from].sort()).toEqual(["alamo-ring", "circle", "eight-chain-thru", "lh-parallel-waves", "lines-facing-out", "rlg-circle", "squared-set", "trade-by"]);
  });

  it("Right and Left Grand is there straight away where all8 has it: sashayed waves in order, and Girls Run from a Touch a Quarter", () => {
    expect(isGrand(SETUPS["5W1p"])).toBe(true);
    expect(isGrand(go(SETUPS.L1p, all("touch-a-quarter"), { call: "run", who: "girls" }))).toBe(true);
    // Partners, but the couples are out of order: it can be danced, and there's no promenading home from it.
    expect(dance(SETUPS["5W2p"], all("right-and-left-grand"))).not.toBeNull();
    expect(isGrand(SETUPS["5W2p"])).toBe(false);
    // Somebody else's partner; and no Grand at all from a wave with the boys on the ends.
    expect(isGrand(SETUPS.B1c)).toBe(false);
    expect(dance(SETUPS.W1p, all("right-and-left-grand"))).toBeNull();
    const ready = go(SQUARED_SET, { call: "square-thru", who: "heads" }, all("swing-thru"), { call: "trade", who: "centers" }, { call: "circulate", who: "centers" });
    expect(isGrand(ready)).toBe(true);
    // An Allemande Right with your partner, and there's your corner.
    expect(toAllemande(ready)?.map((d) => d.call.call)).toEqual(["allemande-right"]);
  });

  it("a true Grand and Promenade is home, from every start the charts have, by the right hand they have or the partner they face or stand beside", () => {
    const from = new Map<string, number>();
    for (const { set, now } of REACHED.values()) {
      const formation = formationOf(set) ?? "";
      const grand = now.find((d: Danced) => d.call.call === "right-and-left-grand");
      if (isGrand(set)) {
        from.set(formation, (from.get(formation) ?? 0) + 1);
        const read = fasr(set);
        if (!isHome(go(set, all("right-and-left-grand"), all("promenade"))) || read?.sequence.boys !== true || !read.sequence.girls) expect.fail(keyOf(set));
      }
      if (grand === undefined || formation === "squared-set" || formation === "rlg-circle") continue;
      if (grand.beats !== 10 || grand.steps.map((s) => s.hand).join() !== "right,left,right,left") expect.fail(keyOf(set));
      for (const [a, b] of grand.steps[0]?.pairs ?? []) {
        const near = Math.abs(set[a].x - set[b].x) + Math.abs(set[a].y - set[b].y) === 2;
        const turned = Math.abs(set[a].facing - set[b].facing) % 360 === 180;
        const facing = formation === "eight-chain-thru" || formation === "rh-parallel-waves" || (formation === "trade-by" && isCenter(set, a));
        if (!near || turned !== facing) expect.fail(`${a} and ${b} in ${keyOf(set)}`);
      }
    }
    expect(Object.fromEntries([...from].sort())).toEqual({ "eight-chain-thru": 8, "lines-facing-out": 8, "rh-parallel-waves": 8, "rlg-circle": 4, "squared-set": 4, "trade-by": 8 });
  });

  it("from a Trade By the centers turn who they face and the outsides the one beside them; in a left-hand wave, the hand they have", () => {
    for (const { set, now } of REACHED.values()) {
      const pairs = now.find((d: Danced) => d.call.call === "allemande-left")?.steps[0]?.pairs;
      const formation = formationOf(set);
      if (pairs === undefined || (formation !== "trade-by" && formation !== "lh-parallel-waves")) continue;
      for (const [a, b] of pairs) {
        const near = Math.abs(set[a].x - set[b].x) + Math.abs(set[a].y - set[b].y) === 2;
        const turned = Math.abs(set[a].facing - set[b].facing) % 360 === 180;
        if (!near || turned !== (formation === "lh-parallel-waves" || isCenter(set, a))) expect.fail(`${a} and ${b} in ${keyOf(set)}`);
      }
    }
  });

  it("there's a way to an Allemande from every position, five calls at most, and it's the shortest", () => {
    expect(TO_ALLEMANDE.size).toBe(REACHED.size);
    expect(Math.max(...TO_ALLEMANDE.values())).toBe(5);
    for (const [n, [at, { set }]] of [...REACHED].entries()) if (n % 37 === 0) {
      const way = toAllemande(set);
      expect(way?.length).toBe(TO_ALLEMANDE.get(at));
      expect(isAllemande(go(set, ...(way ?? []).map((d) => d.call)))).toBe(true);
    }
  }, 30_000);

  it("is none when it can be called now, home included, and leaves out what it's told to", () => {
    expect(toAllemande(SQUARED_SET)).toEqual([]);
    expect(toAllemande(SETUPS.B1c)).toEqual([]);
    expect(toAllemande(SETUPS.B1p)?.map((d) => d.call.call)).toEqual(["pass-thru"]);
    const without = toAllemande(SETUPS.B1p, 12, (d) => d.call.call !== "pass-thru");
    expect(without?.length).toBeGreaterThan(0);
    expect(without?.map((d) => d.call.call)).not.toContain("pass-thru");
    expect(toAllemande(SETUPS.B2r, 0)).toBeNull();
    expect(callsNow(SETUPS.B1c).map((d) => d.call.call)).toContain("allemande-left");
  });
});

describe("a hint towards the Grand", () => {
  const finished = (set: SquareSet) => isGrand(set) || isAllemande(set);
  const FAR = callsTo(finished, (danced) => danced.call.call !== "right-and-left-grand");
  const away = (set: SquareSet) => FAR.get(keyOf(set)) ?? NaN;
  it("is every call that's one nearer, and no other, each with a way on to the end of it", () => {
    let [asked, straight] = [0, 0];
    for (const [n, { set, now }] of [...REACHED.values()].entries()) if (n % 197 === 0) {
      const far = away(set);
      const hints = towardsGrand(set);
      const nearer = now.filter((d) => d.call.call !== "right-and-left-grand" && away(d.after) === far - 1);
      expect(hints.map((h) => h.next.call)).toEqual(nearer.map((d) => d.call));
      for (const { next, then } of hints) expect([next, ...then].map((d) => away(d.after))).toEqual(Array.from({ length: far }, (_, k) => far - 1 - k));
      if (far > 0) asked++;
      if (far < (TO_ALLEMANDE.get(keyOf(set)) ?? NaN)) straight++;
    }
    expect(asked).toBeGreaterThan(50);
    expect(straight).toBeGreaterThan(2);
  }, 60_000);
  it("is none when there's nothing left but to finish, and leaves out what it's told to", () => {
    expect(towardsGrand(SQUARED_SET)).toEqual([]);
    expect(towardsGrand(SETUPS.B1c)).toEqual([]);
    expect(towardsGrand(SETUPS.B1p).map((h) => h.next.call.call)).toContain("pass-thru");
    expect(towardsGrand(SETUPS.B1p, 12, (d) => d.call.call !== "pass-thru").map((h) => h.next.call.call)).not.toContain("pass-thru");
    expect(towardsGrand(SETUPS.B2r, 0)).toEqual([]);
  });
});
