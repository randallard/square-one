/**
 * 🧪 **The square of eight** (2026-12-28): where all eight dancers are and which way they face, and what a call does to them, so
 * that any call can follow any other. Exploratory, no ADR.
 *
 * Spec: `docs/spec/square.md`. This is call-model.md's Layer 2: a set is **placements**, the formation is recognised from them
 * ({@link formationOf}), and a call is danced from wherever the last one left everybody ({@link dance}). Nothing here is a body
 * or a metre: places are on the grid the definitions draw, two units between neighbours. A consumer with bodies puts its own
 * distances on it, and gets the call as {@link CallStep}s: who gives which hand to whom, over which beats, and where that leaves them.
 *
 * Couple 1 is at the bottom facing `+y`, and 2, 3 and 4 follow counterclockwise. Facing is in degrees, counterclockwise from `+x`,
 * as everywhere in this package.
 */

import type { FormationId } from "./formations.js";
import { normaliseDeg, type Degrees } from "./geometry.js";
import { callsFrom } from "./standard-applications.js";
import type { DancerId, Hand } from "./types.js";

export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly facing: Degrees;
}
/** `"1b"` is couple 1's boy, `"1g"` their girl. */
export type SquareDancer = `${1 | 2 | 3 | 4}${"b" | "g"}`;
/** Everybody, by key. */
export type SquareSet = Readonly<Record<SquareDancer, Placement>>;

export const DANCERS = ["1b", "1g", "2b", "2g", "3b", "3g", "4b", "4g"] as const satisfies readonly SquareDancer[];
const NUMBERS = { "1": 1, "2": 2, "3": 3, "4": 4 } as const;
const coupleOf = (key: SquareDancer): 1 | 2 | 3 | 4 => NUMBERS[key.startsWith("1") ? "1" : key.startsWith("2") ? "2" : key.startsWith("3") ? "3" : "4"];
export const dancerId = (key: SquareDancer): DancerId => ({ couple: coupleOf(key), role: isBoy(key) ? "boy" : "girl" });
const isBoy = (key: SquareDancer): boolean => key.endsWith("b");
const isHead = (key: SquareDancer): boolean => coupleOf(key) % 2 === 1;

/**
 * The eight spots of a squared set, counterclockwise from couple 1's boy: he's 0, she's 1, couple 2's boy is 2. They're also the
 * eight places on a Right and Left Grand circle.
 */
const SPOTS = [[-1, -3], [1, -3], [3, -1], [3, 1], [1, 3], [-1, 3], [-3, 1], [-3, -1]] as const;
const mod8 = (slot: number): number => ((slot % 8) + 8) % 8;
const spot = (slot: number): { x: number; y: number } => {
  const [x, y] = SPOTS.at(mod8(slot)) ?? SPOTS[0];
  return { x, y };
};
/** Which of the eight spots round the square somebody's on, or null if they're somewhere else. */
export function slotOf({ x, y }: Placement): number | null {
  const slot = SPOTS.findIndex(([a, b]) => a === x && b === y);
  return slot < 0 ? null : slot;
}
const homeSlot = (key: SquareDancer): number => 2 * (coupleOf(key) - 1) + (isBoy(key) ? 0 : 1);

/** Something for each dancer. */
const each = <T>(of: (key: SquareDancer) => T): Readonly<Record<SquareDancer, T>> => ({
  "1b": of("1b"), "1g": of("1g"), "2b": of("2b"), "2g": of("2g"), "3b": of("3b"), "3g": of("3g"), "4b": of("4b"), "4g": of("4g"),
});
/** Everybody's slot round the circle. */
type Slots = Readonly<Record<SquareDancer, number>>;

/** Everybody at home. */
export const SQUARED_SET: SquareSet = each((key) => ({ ...spot(homeSlot(key)), facing: 90 * coupleOf(key) }));

const same = (a: Placement, b: Placement): boolean => a.x === b.x && a.y === b.y && normaliseDeg(a.facing - b.facing) === 0;
export const isHome = (set: SquareSet): boolean => DANCERS.every((key) => same(set[key], SQUARED_SET[key]));

// ── Who is where, relative to somebody ───────────────────────────────────────────────────────

const COS = { 0: 1, 90: 0, 180: -1, 270: 0 } as const;
/** The way a dancer faces, as a step; null for somebody on the circle, who faces along it. */
function ahead({ facing }: Placement): { x: number; y: number } | null {
  const f = normaliseDeg(facing);
  if (f !== 0 && f !== 90 && f !== 180 && f !== 270) return null;
  return { x: COS[f], y: f === 90 ? 1 : f === 270 ? -1 : 0 };
}
const turned = (p: Placement, by: Degrees): Placement => ({ ...p, facing: normaliseDeg(p.facing + by) });
const at = (p: { readonly x: number; readonly y: number }, facing: Degrees): Placement => ({ x: p.x, y: p.y, facing: normaliseDeg(facing) });

/** The dancer `key` is face to face with: the nearest ahead of them, if they're facing back. */
export function facingOf(set: SquareSet, key: SquareDancer): SquareDancer | null {
  const me = set[key];
  const way = ahead(me);
  if (way === null) return null;
  let best: { key: SquareDancer; far: number } | null = null;
  for (const other of DANCERS) {
    const [dx, dy] = [set[other].x - me.x, set[other].y - me.y];
    const far = dx * way.x + dy * way.y;
    if (other !== key && far > 0 && dx * way.y === dy * way.x && (best === null || far < best.far)) best = { key: other, far };
  }
  return best !== null && normaliseDeg(set[best.key].facing - me.facing) === 180 ? best.key : null;
}

/** The dancer beside `key` in the same couple, facing the same way. In a line of four that's the one on their own side of the middle. */
export function besideOf(set: SquareSet, key: SquareDancer): SquareDancer | null {
  const me = set[key];
  const way = ahead(me);
  if (way === null) return null;
  const beside = DANCERS.filter((other) => {
    const [dx, dy] = [set[other].x - me.x, set[other].y - me.y];
    return other !== key && dx * way.x + dy * way.y === 0 && Math.abs(dx) + Math.abs(dy) === 2 && normaliseDeg(set[other].facing - me.facing) === 0;
  });
  const across = (p: Placement) => p.x * way.y + p.y * way.x;
  return (beside.length > 1 ? beside.find((other) => across(set[other]) * across(me) > 0) : beside[0]) ?? null;
}
/** Is `key` on the left of `other`, their neighbour? The beau's place (ADR-0012). */
function onLeftOf(set: SquareSet, key: SquareDancer, other: SquareDancer): boolean {
  const way = ahead(set[key]);
  return way !== null && (set[key].x - set[other].x) * -way.y + (set[key].y - set[other].y) * way.x > 0;
}

// ── Formations ───────────────────────────────────────────────────────────────────────────────

/** Each formation as the definitions draw it, as `x y facing`, one way up. */
const row = (y: number, facings: readonly [Degrees, Degrees, Degrees, Degrees]): Placement[] => facings.map((facing, i) => ({ x: 2 * i - 3, y, facing }));
const rows = (facings: readonly [Degrees, Degrees, Degrees, Degrees]): Placement[] => [...row(-1, facings), ...row(1, facings)];
const lines = (low: Degrees, high: Degrees): Placement[] => [...row(-1, [low, low, low, low]), ...row(1, [high, high, high, high])];
const squared = (heads: 0 | 180, sides: 0 | 180): Placement[] => DANCERS.map((key) => turned(SQUARED_SET[key], isHead(key) ? heads : sides));
const SHAPES: readonly (readonly [FormationId, readonly Placement[]])[] = [
  ["squared-set", squared(0, 0)],
  ["inverted-square", squared(180, 0)],
  ["out-facing-square", squared(180, 180)],
  ["eight-chain-thru", rows([0, 180, 0, 180])],
  ["trade-by", rows([180, 0, 180, 0])],
  ["double-pass-thru", rows([0, 0, 180, 180])],
  ["completed-double-pass-thru", rows([180, 180, 0, 0])],
  ["facing-lines", lines(90, 270)],
  ["lines-facing-out", lines(270, 90)],
];
const print = (places: readonly Placement[]): string => places.map((p) => `${String(p.x)} ${String(p.y)} ${String(normaliseDeg(p.facing))}`).sort().join("|");
const quarter = (p: Placement): Placement => ({ x: -p.y, y: p.x, facing: normaliseDeg(p.facing + 90) });
const KNOWN: ReadonlyMap<string, FormationId> = new Map(SHAPES.flatMap(([id, places]) => {
  const up = [places, places.map(quarter)];
  return [...up, ...up.map((p) => p.map(quarter).map(quarter))].map((p) => [print(p), id] as const);
}));

/** The way along the circle from a slot: boys go counterclockwise in a grand, girls clockwise. */
const along = (slot: number, way: 1 | -1): Placement => {
  const p = spot(slot);
  // From one spot to the next is a side of the square or a cut corner, so this is one of eight directions, not a quarter turn from the middle.
  const q = spot(slot + way);
  return at(p, Math.round((Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI));
};
/** Everybody's slot on a Right and Left Grand circle, or null if they aren't on one. */
function onCircle(set: SquareSet): Slots | null {
  const slots = new Map<SquareDancer, number>();
  for (const key of DANCERS) {
    const slot = SPOTS.findIndex((_, i) => same(set[key], along(i, isBoy(key) ? 1 : -1)));
    if (slot < 0 || slot % 2 !== (isBoy(key) ? 0 : 1)) return null;
    slots.set(key, slot);
  }
  /* v8 ignore next -- every key was just set, or we returned */
  return each((key) => slots.get(key) ?? 0);
}

/** The formation they're in, whoever is where in it; null when it isn't one we name. */
export function formationOf(set: SquareSet): FormationId | null {
  return KNOWN.get(print(DANCERS.map((key) => set[key]))) ?? (onCircle(set) === null ? null : "rlg-circle");
}

// ── Calls ────────────────────────────────────────────────────────────────────────────────────

/** Who a call is to. `all` is everyone, and the rest are half the set. */
export type Who = "all" | "heads" | "sides" | "centers" | "outsides";
/** The calls danced here, by {@link STANDARD_APPLICATIONS}' ids. */
export type SquareCallId =
  | "pass-thru" | "star-thru" | "square-thru" | "right-and-left-thru" | "california-twirl" | "partner-trade" | "dosado"
  | "allemande-left" | "right-and-left-grand" | "promenade";
export interface SquareCall {
  readonly call: SquareCallId;
  readonly who: Who;
  /** Square Thru's hands. */
  readonly count?: 1 | 2 | 3 | 4;
}

/** One thing the dancers do together, over some of the call's beats. */
export interface CallStep {
  readonly figure: "pull-by" | "pass" | "star-thru" | "courtesy-turn" | "trade" | "dosado" | "arm-turn" | "promenade" | "back-out";
  /** The hand both of them give, for a pull by or an arm turn. */
  readonly hand: Hand;
  /** Who does it with whom. Somebody who isn't in a pair stands still. */
  readonly pairs: readonly (readonly [SquareDancer, SquareDancer])[];
  readonly from: number;
  readonly to: number;
  /** Where that leaves everybody. */
  readonly after: SquareSet;
}
export interface Danced {
  readonly call: SquareCall;
  readonly steps: readonly CallStep[];
  readonly beats: number;
  readonly after: SquareSet;
  readonly formation: FormationId;
}

type Pairs = readonly (readonly [SquareDancer, SquareDancer])[];
type Moved = Partial<Record<SquareDancer, Placement>>;
const move = (set: SquareSet, moved: Moved): SquareSet => ({ ...set, ...moved });

const isCenter = (p: Placement): boolean => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
/** Who's called, or null if the words don't name four people here. */
function called(set: SquareSet, who: Who): readonly SquareDancer[] | null {
  if (who === "all") return DANCERS;
  // Heads are whoever's standing where couples 1 and 3 do: after an Allemande from the wrong corner a girl can be in another couple.
  if (who === "heads" || who === "sides") return DANCERS.filter((key) => (Math.abs(set[key].y) === 3) === (who === "heads"));
  const centers = DANCERS.filter((key) => isCenter(set[key]));
  if (centers.length !== 4) return null;
  return who === "centers" ? centers : DANCERS.filter((key) => !centers.includes(key));
}

/** Everybody in `keys`, in twos by `of`; null if anyone's left over or their other half isn't called. */
function pairsBy(keys: readonly SquareDancer[], of: (key: SquareDancer) => SquareDancer | null): Pairs | null {
  const pairs: [SquareDancer, SquareDancer][] = [];
  const done = new Set<SquareDancer>();
  for (const key of keys) {
    if (done.has(key)) continue;
    const other = of(key);
    if (other === null || !keys.includes(other) || done.has(other) || of(other) !== key) return null;
    done.add(key).add(other);
    pairs.push([key, other]);
  }
  return pairs;
}
const facingPairs = (set: SquareSet, keys: readonly SquareDancer[]) => pairsBy(keys, (key) => facingOf(set, key));
const couples = (set: SquareSet, keys: readonly SquareDancer[]) => pairsBy(keys, (key) => besideOf(set, key));

/** Each takes the other's place. */
const swap = (set: SquareSet, pairs: Pairs, facing: (key: SquareDancer, other: SquareDancer) => Degrees): SquareSet =>
  move(set, Object.fromEntries(pairs.flatMap(([a, b]) => [[a, at(set[b], facing(a, b))], [b, at(set[a], facing(b, a))]])));

/** The four they dance with, for couples facing couples: whoever they're facing, and beside. */
function middleOfFour(set: SquareSet, key: SquareDancer): { x: number; y: number } | null {
  const across = facingOf(set, key);
  const beside = besideOf(set, key);
  const corner = across === null ? null : besideOf(set, across);
  if (across === null || beside === null || corner === null || facingOf(set, beside) !== corner) return null;
  const four = [key, across, beside, corner].map((k) => set[k]);
  return { x: four.reduce((s, p) => s + p.x, 0) / 4, y: four.reduce((s, p) => s + p.y, 0) / 4 };
}

/** From a squared set, the two couples called come together in the middle first; everyone else is already as near as they need to be. */
const inwards = (v: number): number => (Math.abs(v) === 3 ? Math.sign(v) : v);
const comeIn = (set: SquareSet, keys: readonly SquareDancer[]): SquareSet =>
  move(set, Object.fromEntries(keys.map((key) => [key, { ...set[key], x: inwards(set[key].x), y: inwards(set[key].y) }])));
/**
 * CALLERLAB's Squared Set Convention: if they don't finish facing the couples who stood still, they go back to the squared set
 * spots, on the side of the set they ended on.
 */
function backOut(set: SquareSet, keys: readonly SquareDancer[], acrossY: boolean): SquareSet {
  const out = keys.every((key) => { const way = ahead(set[key]); return way !== null && (way.x === 0) === acrossY; });
  return out ? move(set, Object.fromEntries(keys.map((key) => [key, { ...set[key], ...(acrossY ? { y: 3 * set[key].y } : { x: 3 * set[key].x }) }]))) : set;
}

interface Draft { readonly figure: CallStep["figure"]; readonly hand?: Hand; readonly pairs: Pairs; readonly beats: number; readonly after: SquareSet }

/** Square Thru: pull by with whoever's facing, and turn a quarter in, `count` times without the last turn. */
function squareThru(set: SquareSet, keys: readonly SquareDancer[], count: number): readonly Draft[] | null {
  // Couples facing couples only (CALLERLAB: "Facing Couples"), and each four keeps its own middle to turn in to.
  const middles = new Map(keys.map((key) => [key, middleOfFour(set, key)] as const));
  if ([...middles.values()].includes(null) || keys.some((key) => { const b = besideOf(set, key); return b === null || onLeftOf(set, key, b) !== isBoy(key); })) return null;
  const drafts: Draft[] = [];
  let now = set;
  for (let n = 0; n < count; n++) {
    const pairs = facingPairs(now, keys);
    /* v8 ignore next -- four who turn in are facing each other again */
    if (pairs === null) return null;
    const passed = swap(now, pairs, (key) => now[key].facing);
    now = n === count - 1 ? passed : move(passed, Object.fromEntries(keys.map((key) => {
      const p = passed[key];
      const m = middles.get(key);
      const left = ahead(turned(p, 90));
      const inLeft = m !== null && m !== undefined && left !== null && (m.x - p.x) * left.x + (m.y - p.y) * left.y > 0;
      return [key, turned(p, inLeft ? 90 : -90)];
    })));
    // CALLERLAB's chart: 2, 5, 7 or 8, and 10, from facing couples.
    drafts.push({ figure: "pull-by", hand: n % 2 === 0 ? "right" : "left", pairs, beats: n === 1 || n === 2 ? 3 : 2, after: now });
  }
  return drafts;
}

/** Everybody's place round the set, for the calls that go to the circle: two in each quarter, boys and girls in turn. */
function round(set: SquareSet): Slots | null {
  const slots = new Map<SquareDancer, number>();
  const angle = (p: Placement) => (Math.atan2(p.y, p.x) * 180) / Math.PI;
  for (const key of DANCERS) {
    const quarterOf = Math.floor(normaliseDeg(angle(set[key]) - 180) / 90);
    const mates = DANCERS.filter((k) => Math.floor(normaliseDeg(angle(set[k]) - 180) / 90) === quarterOf);
    const past = mates.filter((k) => normaliseDeg(angle(set[k]) - 180) < normaliseDeg(angle(set[key]) - 180)).length;
    const slot = (2 * quarterOf + past + 7) % 8;
    if (mates.length !== 2 || slot % 2 !== (isBoy(key) ? 0 : 1)) return null;
    slots.set(key, slot);
  }
  /* v8 ignore next -- every key was just set, or we returned */
  return each((key) => slots.get(key) ?? 0);
}
const bySlot = (slots: Slots, slot: number): SquareDancer | null => DANCERS.find((key) => slots[key] === mod8(slot)) ?? null;
/** On the circle, from these slots, ready to go: boys counterclockwise. */
const circled = (slots: Slots): SquareSet => each((key) => along(slots[key], isBoy(key) ? 1 : -1));

function drafts(set: SquareSet, { call, who, count = 4 }: SquareCall): readonly Draft[] | null {
  const formation = formationOf(set);
  const keys = called(set, who);
  if (keys === null || formation === null) return null;
  const fromHome = formation === "squared-set";
  // Heads and sides are how you call half a square, whichever way they face; centers and outsides, half of the others.
  const inSquare = fromHome || formation === "inverted-square" || formation === "out-facing-square";
  if ((who === "heads" || who === "sides") !== (inSquare && who !== "all")) return null;

  if (call === "allemande-left") {
    // Definition 6, cases 1 and 2: from an Eight Chain Thru they're facing already; from the others they turn to face first.
    if (who !== "all" || !(["squared-set", "eight-chain-thru", "lines-facing-out"] as readonly FormationId[]).includes(formation)) return null;
    const slots = round(set);
    const pairs = slots && pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? -1 : 1)));
    return slots === null || pairs === null ? null : [{ figure: "arm-turn", hand: "left", pairs, beats: 8, after: circled(slots) }];
  }
  if (call === "right-and-left-grand") {
    // From home they face their partner first.
    const slots = who !== "all" ? null : fromHome ? round(set) : onCircle(set);
    if (slots === null) return null;
    const step = (n: number) => each((key) => mod8(slots[key] + (isBoy(key) ? n : -n)));
    return [0, 1, 2, 3].map((n): Draft => {
      const now = step(n);
      const pairs = pairsBy(DANCERS, (key) => bySlot(now, now[key] + (isBoy(key) ? 1 : -1))) ?? [];
      // Odd hands land boys on the girls' spots, facing on round the circle.
      return { figure: "pull-by", hand: n % 2 === 0 ? "right" : "left", pairs, beats: n === 0 || n === 3 ? 3 : 2, after: circled(step(n + 1)) };
    });
  }
  if (call === "promenade") {
    // Home, for the boys: it's their spot the couple goes to. Only from the circle, facing somebody to promenade with.
    const slots = who === "all" ? onCircle(set) : null;
    if (slots === null) return null;
    const quarters = ((homeSlot("1b") - slots["1b"]) / 2 + 8) % 4;
    if (DANCERS.some((key) => isBoy(key) && (slots[key] + 2 * quarters) % 8 !== homeSlot(key))) return null;
    const pairs = pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? 1 : -1))) ?? [];
    const after = each((key) => { const slot = (slots[key] + 2 * quarters) % 8; return { ...spot(slot), facing: 90 * (Math.floor(slot / 2) + 1) }; });
    // Already home is once round.
    return [{ figure: "promenade", pairs, beats: 4 * (quarters === 0 ? 4 : quarters), after }];
  }

  if (call === "california-twirl" || call === "partner-trade") {
    const pairs = couples(set, keys);
    if (pairs === null || (call === "california-twirl" && pairs.some(([a, b]) => isBoy(a) === isBoy(b) || onLeftOf(set, a, b) !== isBoy(a)))) return null;
    return [{ figure: "trade", pairs, beats: 4, after: swap(set, pairs, (key) => set[key].facing + 180) }];
  }

  // Everything else starts with somebody face to face. In a square, that's across the set, and only for the four who were called.
  if (inSquare && who === "all") return null;
  const near = inSquare ? comeIn(set, keys) : set;
  const acrossY = who === "heads";
  const pairs = facingPairs(near, keys);
  if (pairs === null) return null;
  const settle = (list: readonly Draft[] | null): readonly Draft[] | null => {
    const last = list?.at(-1);
    if (!inSquare || list === null || last === undefined) return list;
    const out = backOut(last.after, keys, acrossY);
    // The chart gives a squared set two more beats when they go back to their spots.
    return out === last.after ? list : [...list, { figure: "back-out", pairs: [], beats: 2, after: out }];
  };
  switch (call) {
    case "pass-thru": return settle([{ figure: "pass", pairs, beats: 2, after: swap(near, pairs, (key) => near[key].facing) }]);
    case "dosado": return settle([{ figure: "dosado", pairs, beats: 6, after: near }]);
    case "star-thru":
      // Boy's right hand and girl's left: he turns a quarter right and she turns a quarter left, under it.
      if (pairs.some(([a, b]) => isBoy(a) === isBoy(b))) return null;
      return settle([{ figure: "star-thru", pairs, beats: 4, after: swap(near, pairs, (key) => near[key].facing + (isBoy(key) ? -90 : 90)) }]);
    case "square-thru": return settle(squareThru(near, keys, count));
    case "right-and-left-thru": {
      const sides = couples(near, keys);
      if (sides === null || sides.some(([a, b]) => isBoy(a) === isBoy(b) || onLeftOf(near, a, b) !== isBoy(a)) || keys.some((key) => middleOfFour(near, key) === null)) return null;
      const passed = swap(near, pairs, (key) => near[key].facing);
      return settle([
        { figure: "pull-by", hand: "right", pairs, beats: 2, after: passed },
        { figure: "courtesy-turn", hand: "left", pairs: sides, beats: 4, after: swap(passed, sides, (key) => passed[key].facing + 180) },
      ]);
    }
  }
}

/** Dance `call` from here. Null when it can't be called: the wrong formation, the wrong people facing, or an ending we can't name. */
export function dance(set: SquareSet, call: SquareCall): Danced | null {
  const list = drafts(set, call);
  if (list === null) return null;
  let beat = 0;
  const steps = list.map(({ figure, hand = "none", pairs, beats, after }): CallStep => { const from = beat; beat += beats; return { figure, hand, pairs, from, to: beat, after }; });
  const after = steps.at(-1)?.after ?? set;
  const formation = formationOf(after);
  return formation === null ? null : { call, steps, beats: beat, after, formation };
}

const WHO = ["all", "heads", "sides", "centers", "outsides"] as const satisfies readonly Who[];
const CALLS_HERE = [
  "pass-thru", "star-thru", "square-thru", "right-and-left-thru", "dosado", "california-twirl", "partner-trade", "allemande-left", "right-and-left-grand", "promenade",
] as const satisfies readonly SquareCallId[];
const COUNTS = [1, 2, 3, 4] as const;

/**
 * Whether CALLERLAB's charts have this call from this formation, with two the charts leave to the caller: "face your partner,
 * Right and Left Grand" from home; and the couples facing in on an inverted square, who can do what they could from a squared set.
 */
export function isStandard(call: SquareCallId, formation: FormationId): boolean {
  if (call === "right-and-left-grand" && formation === "squared-set") return true;
  return callsFrom(formation).includes(call) || (formation === "inverted-square" && callsFrom("squared-set").includes(call));
}

/** Every standard call from here, danced. {@link dance} will do some that aren't standard, for whoever asks it by name. */
export function callsNow(set: SquareSet): readonly Danced[] {
  const formation = formationOf(set);
  if (formation === null) return [];
  return WHO.flatMap((who) => CALLS_HERE.filter((call) => isStandard(call, formation)).flatMap((call) =>
    (call === "square-thru" ? COUNTS.map((count): SquareCall => ({ call, who, count })) : [{ call, who }]).flatMap((c) => dance(set, c) ?? [])));
}

const key = (set: SquareSet): string => DANCERS.map((k) => `${String(set[k].x)} ${String(set[k].y)} ${String(set[k].facing)}`).join("|");
/** The fewest calls that get everybody home from here, or null if none within `most` does: a get-out. `may` leaves out calls you don't want. */
export function wayHome(set: SquareSet, most = 8, may: (danced: Danced) => boolean = () => true): readonly Danced[] | null {
  if (isHome(set)) return [];
  const seen = new Set([key(set)]);
  let edge: { readonly at: SquareSet; readonly by: readonly Danced[] }[] = [{ at: set, by: [] }];
  for (let n = 0; n < most; n++) {
    const next: typeof edge = [];
    for (const { at: here, by } of edge) for (const danced of callsNow(here).filter(may)) {
      if (isHome(danced.after)) return [...by, danced];
      const k = key(danced.after);
      if (seen.has(k)) continue;
      seen.add(k);
      next.push({ at: danced.after, by: [...by, danced] });
    }
    edge = next;
  }
  return null;
}
