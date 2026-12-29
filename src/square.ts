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
export function onLeftOf(set: SquareSet, key: SquareDancer, other: SquareDancer): boolean {
  const way = ahead(set[key]);
  return way !== null && (set[key].x - set[other].x) * -way.y + (set[key].y - set[other].y) * way.x > 0;
}

// ── Formations ───────────────────────────────────────────────────────────────────────────────

/** Each formation as the definitions draw it, as `x y facing`, one way up. */
const row = (y: number, facings: readonly [Degrees, Degrees, Degrees, Degrees]): Placement[] => facings.map((facing, i) => ({ x: 2 * i - 3, y, facing }));
const rows = (facings: readonly [Degrees, Degrees, Degrees, Degrees]): Placement[] => [...row(-1, facings), ...row(1, facings)];
const lines = (low: Degrees, high: Degrees): Placement[] => [...row(-1, [low, low, low, low]), ...row(1, [high, high, high, high])];
const squared = (heads: 0 | 180, sides: 0 | 180): Placement[] => DANCERS.map((key) => turned(SQUARED_SET[key], isHead(key) ? heads : sides));
/** A wave of four across the middle, between two couples facing in (1) or out (-1). */
const tag = (hand: "right" | "left", way: 1 | -1): Placement[] => [
  ...[3, 1, -1, -3].map((y, i) => ({ x: 0, y, facing: (i % 2 === 0) === (hand === "right") ? 0 : 180 })),
  ...[-1, 1].flatMap((y) => [{ x: -3 * way, y, facing: 0 }, { x: 3 * way, y, facing: 180 }]),
];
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
  ["rh-parallel-waves", rows([90, 270, 90, 270])],
  ["lh-parallel-waves", rows([270, 90, 270, 90])],
  ["rh-two-faced-lines", rows([90, 90, 270, 270])],
  ["lh-two-faced-lines", rows([270, 270, 90, 90])],
  ["rh-columns", lines(180, 0)],
  ["lh-columns", lines(0, 180)],
  ["rh-quarter-tag", tag("right", 1)],
  ["lh-quarter-tag", tag("left", 1)],
  ["rh-three-quarter-tag", tag("right", -1)],
  ["lh-three-quarter-tag", tag("left", -1)],
];
/** A placement as one character: on the grid, out to 3 each way, facing one of eight ways. Anything else is a space. */
function mark({ x, y, facing }: Placement): string {
  const eighth = normaliseDeg(facing) / 45;
  const onGrid = Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= 3 && Math.abs(y) <= 3 && Number.isInteger(eighth);
  return onGrid ? String.fromCharCode(48 + ((x + 3) * 7 + y + 3) * 8 + eighth) : " ";
}
const print = (places: readonly Placement[]): string => places.map(mark).sort().join("");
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

const recognised = new WeakMap<SquareSet, FormationId | null>();
/** The formation they're in, whoever is where in it; null when it isn't one we name. Every call asks, so each set is looked at once. */
export function formationOf(set: SquareSet): FormationId | null {
  const known = recognised.get(set);
  if (known !== undefined) return known;
  const formation = KNOWN.get(print(DANCERS.map((key) => set[key]))) ?? (onCircle(set) === null ? null : "rlg-circle");
  recognised.set(set, formation);
  return formation;
}

// ── Calls ────────────────────────────────────────────────────────────────────────────────────

/**
 * Who a call is to. `all` is everyone, `couples` is everyone in twos (Couples Circulate only), and the rest are half the set.
 * In a line or a wave the ends are the `outsides`.
 */
export type Who = "all" | "couples" | "heads" | "sides" | "centers" | "outsides" | "boys" | "girls";
/** The calls danced here, by {@link STANDARD_APPLICATIONS}' ids. */
export type SquareCallId =
  | "pass-thru" | "star-thru" | "square-thru" | "right-and-left-thru" | "california-twirl" | "partner-trade" | "dosado"
  | "allemande-left" | "right-and-left-grand" | "promenade"
  // `ocean-wave` is Step to a Wave, the first of its family.
  | "ocean-wave" | "touch-a-quarter" | "swing-thru" | "run" | "trade" | "bend-the-line" | "wheel-and-deal" | "circulate" | "extend" | "double-pass-thru";
export interface SquareCall {
  readonly call: SquareCallId;
  readonly who: Who;
  /** Square Thru's hands. */
  readonly count?: 1 | 2 | 3 | 4;
}

/** One thing the dancers do together, over some of the call's beats. */
export interface CallStep {
  readonly figure:
    | "pull-by" | "pass" | "star-thru" | "courtesy-turn" | "trade" | "dosado" | "arm-turn" | "promenade" | "back-out"
    /** Up to each other and right hands; that and a quarter by the right; and half round by a hand, in a wave. */
    | "step-to-wave" | "touch" | "wave-turn"
    /** The first of each pair runs round the second, who steps across into their place. */
    | "run"
    /** Couples, each as one: a quarter in to the middle of their line, or half round it. */
    | "bend" | "wheel"
    /** One place on round the set, each by themselves ({@link CallStep.alone}) or as a couple, the one on the left first in the pair. */
    | "circulate"
    /** Ahead to the next wave, those in {@link CallStep.pairs} by the hand they'll have there, and the rest out as couples ({@link CallStep.alone}). */
    | "extend";
  /** The hand both of them give, for a pull by, an arm turn or anything in a wave. */
  readonly hand: Hand;
  /** Who does it with whom. Somebody who isn't in a pair, or {@link alone}, stands still. */
  readonly pairs: readonly (readonly [SquareDancer, SquareDancer])[];
  /** Who moves by themselves, with nobody. Left out when nobody does. */
  readonly alone?: readonly SquareDancer[];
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

/** On one of the lines through the middle: only a tag's center wave is. */
const onMiddle = (p: Placement): boolean => p.x === 0 || p.y === 0;
const TAGS: ReadonlySet<FormationId> = new Set<FormationId>(["rh-quarter-tag", "lh-quarter-tag", "rh-three-quarter-tag", "lh-three-quarter-tag"]);
const inTag = (set: SquareSet): boolean => { const formation = formationOf(set); return formation !== null && TAGS.has(formation); };
const isCenter = (p: Placement): boolean => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
/** Who's called, or null if the words don't name four people here. */
function called(set: SquareSet, who: Who): readonly SquareDancer[] | null {
  if (who === "all" || who === "couples") return DANCERS;
  if (who === "boys" || who === "girls") return DANCERS.filter((key) => isBoy(key) === (who === "boys"));
  // Heads are whoever's standing where couples 1 and 3 do: after an Allemande from the wrong corner a girl can be in another couple.
  if (who === "heads" || who === "sides") return DANCERS.filter((key) => (Math.abs(set[key].y) === 3) === (who === "heads"));
  const tagged = inTag(set);
  const centers = DANCERS.filter((key) => (tagged ? onMiddle(set[key]) : isCenter(set[key])));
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

interface Draft { readonly figure: CallStep["figure"]; readonly hand?: Hand; readonly pairs: Pairs; readonly alone?: readonly SquareDancer[]; readonly beats: number; readonly after: SquareSet }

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

const WAVES: ReadonlySet<FormationId> = new Set<FormationId>(["rh-parallel-waves", "lh-parallel-waves"]);
const TWO_FACED: ReadonlySet<FormationId> = new Set<FormationId>(["rh-two-faced-lines", "lh-two-faced-lines"]);
const COLUMNS: ReadonlySet<FormationId> = new Set<FormationId>(["rh-columns", "lh-columns"]);

/** Everybody beside `key`, whichever way they face: next to them on the line across the way they face. */
const nextTo = (set: SquareSet, key: SquareDancer): readonly SquareDancer[] => {
  const me = set[key];
  const way = ahead(me);
  return way === null ? [] : DANCERS.filter((other) => {
    const [dx, dy] = [set[other].x - me.x, set[other].y - me.y];
    return dx * way.x + dy * way.y === 0 && Math.abs(dx) + Math.abs(dy) === 2;
  });
};
/** Whoever is beside `key` in their own half of a line or wave of four, or the one other in a column's pair. */
const halfWith = (set: SquareSet, key: SquareDancer): SquareDancer | null => {
  const [me, beside] = [set[key], nextTo(set, key)];
  return (beside.length > 1 ? beside.find((other) => set[other].x * me.x + set[other].y * me.y > 0 && !(isCenter(me) && isCenter(set[other]))) : beside[0]) ?? null;
};
const opposite = (set: SquareSet, a: SquareDancer, b: SquareDancer): boolean => normaliseDeg(set[a].facing - set[b].facing) === 180;
/** The hand `key` gives somebody beside them: the one on that side. */
const handTo = (set: SquareSet, key: SquareDancer, other: SquareDancer): Hand => (onLeftOf(set, key, other) ? "right" : "left");
/** Half round by whichever hand each pair has: each ends in the other's place, facing the other way. */
const halfRound = (set: SquareSet, pairs: Pairs): SquareSet => swap(set, pairs, (key) => set[key].facing + 180);

/** Eight Chain Thru to parallel waves: each lane of two makes room for the pair side by side, by that hand. */
function toWaves(set: SquareSet, hand: "right" | "left" = "right"): SquareSet {
  const side = sideFor(hand);
  return each((key) => {
    const p = set[key];
    const way = ahead(p) ?? { x: 0, y: 0 };
    const left = { x: -way.y * side, y: way.x * side };
    return way.x === 0
      ? { ...p, x: 2 * p.x + left.x, y: Math.sign(p.y) }
      : { ...p, x: Math.sign(p.x), y: 2 * p.y + left.y };
  });
}
/** {@link toWaves} undone: everybody steps back from a wave to face the one they had by that hand. */
function fromWaves(set: SquareSet, hand: "right" | "left" = "right"): SquareSet {
  const side = sideFor(hand);
  return each((key) => {
    const p = set[key];
    const way = ahead(p) ?? { x: 0, y: 0 };
    return way.x === 0
      ? { ...p, x: (p.x + side * way.y) / 2, y: 2 * Math.sign(p.y) - way.y }
      : { ...p, x: 2 * Math.sign(p.x) - way.x, y: (p.y - side * way.x) / 2 };
  });
}
/** 1 to the left for a right-hand wave, and to the right for a left-hand one: which side of their lane somebody stands to give that hand. */
const sideFor = (hand: "right" | "left"): 1 | -1 => (hand === "right" ? 1 : -1);
/** The four in the middle, face to face, up to each other in one wave across the set. */
function toCenterWave(set: SquareSet, keys: readonly SquareDancer[], hand: "right" | "left"): SquareSet {
  const side = sideFor(hand);
  return move(set, Object.fromEntries(keys.map((key) => {
    const p = set[key];
    const way = ahead(p) ?? { x: 0, y: 0 };
    return [key, way.x === 0 ? { ...p, x: 2 * p.x - side * way.y, y: 0 } : { ...p, x: 0, y: 2 * p.y + side * way.x }];
  })));
}
/** {@link toCenterWave} undone and danced through: everybody's in their own lane, one step ahead of the middle, past whoever they had by the hand. */
function throughCenterWave(set: SquareSet, keys: readonly SquareDancer[], hand: "right" | "left"): SquareSet {
  const side = sideFor(hand);
  return move(set, Object.fromEntries(keys.map((key) => {
    const p = set[key];
    const way = ahead(p) ?? { x: 0, y: 0 };
    return [key, way.x === 0 ? { ...p, x: (p.x + side * way.y) / 2, y: way.y } : { ...p, x: way.x, y: (p.y - side * way.x) / 2 }];
  })));
}
const straightOn = (set: SquareSet, pairs: Pairs): SquareSet => swap(set, pairs, (key) => set[key].facing);
/** The hand a formation of waves has at its ends. */
const handOf = (formation: FormationId): "right" | "left" => (formation.startsWith("lh-") ? "left" : "right");
/** Extend: everybody ahead to the next wave, or out of the last one. */
function extend(set: SquareSet, formation: FormationId): Draft | null {
  const hand = handOf(formation);
  const middle = DANCERS.filter((key) => (TAGS.has(formation) ? onMiddle(set[key]) : isCenter(set[key])));
  if (formation === "double-pass-thru") {
    const pairs = facingPairs(set, middle);
    return pairs && { figure: "step-to-wave", hand, pairs, beats: 2, after: toCenterWave(set, middle, hand) };
  }
  if (formation === "rh-quarter-tag" || formation === "lh-quarter-tag") {
    const facing = throughCenterWave(set, middle, hand);
    const pairs = facingPairs(facing, DANCERS);
    return pairs && { figure: "step-to-wave", hand, pairs, beats: 2, after: toWaves(facing, hand) };
  }
  if (formation === "rh-three-quarter-tag" || formation === "lh-three-quarter-tag") {
    return { figure: "extend", hand, pairs: [], alone: middle, beats: 2, after: throughCenterWave(set, middle, hand) };
  }
  if (!WAVES.has(formation)) return null;
  // Past whoever they have by the hand, and the four who are facing in then meet in the middle.
  const facing = fromWaves(set, hand);
  const by = facingPairs(facing, DANCERS);
  const past = by && straightOn(facing, by);
  const inside = past && DANCERS.filter((key) => isCenter(past[key]));
  const pairs = inside && facingPairs(past, inside);
  return pairs && { figure: "extend", hand, pairs, alone: DANCERS.filter((key) => !inside.includes(key)), beats: 2, after: toCenterWave(past, inside, hand) };
}

/** Swing Thru, for `keys` in right-hand waves: half by the right, then the centers of each wave half by the left. */
function swingThru(set: SquareSet, keys: readonly SquareDancer[] = DANCERS): readonly Draft[] | null {
  const byRight = pairsBy(keys, (key) => nextTo(set, key).find((other) => handTo(set, key, other) === "right") ?? null);
  if (byRight === null) return null;
  const half = halfRound(set, byRight);
  const byLeft = pairsBy(keys.filter((key) => isCenter(half[key])), (key) => nextTo(half, key).find((other) => handTo(half, key, other) === "left") ?? null);
  /* v8 ignore next -- the centers of a right-hand wave always have left hands */
  if (byLeft === null) return null;
  return [
    { figure: "wave-turn", hand: "right", pairs: byRight, beats: 3, after: half },
    { figure: "wave-turn", hand: "left", pairs: byLeft, beats: 3, after: halfRound(half, byLeft) },
  ];
}
/**
 * Waves with the boys in the center, ready for a call that goes to the circle with whoever each has by `hand`: the pairs that stand the wrong way round for the boys to go on counterclockwise have traded. Null from any other wave.
 * For an Allemande Left he goes away from her, so he's the one further round; for a Grand he goes towards her.
 */
function inHand(set: SquareSet, hand: Hand): SquareSet | null {
  const pairs = pairsBy(DANCERS, (key) => nextTo(set, key).find((other) => handTo(set, key, other) === hand) ?? null);
  // Both charts have the boys in the center: a left-hand wave's "0", and a right-hand wave's "1/2".
  if (pairs === null || !DANCERS.every((key) => isCenter(set[key]) === isBoy(key))) return null;
  return halfRound(set, pairs.filter(([a, b]) => {
    const [boy, girl] = isBoy(a) ? [set[a], set[b]] : [set[b], set[a]];
    return boy.x * girl.y - boy.y * girl.x > 0 === (hand === "left");
  }));
}
/** Lines of four along x (or y): which way they run, and each dancer's place along the line and which line they're in. */
const alongX = (set: SquareSet): boolean => DANCERS.some((key) => Math.abs(set[key].x) === 3);
const place = (inX: boolean, long: number, line: number, facing: Degrees): Placement => at(inX ? { x: long, y: line } : { x: line, y: long }, facing);

/** Bend the Line: each half of each line turns a quarter to face the middle of it. */
function bend(set: SquareSet): SquareSet {
  const inX = alongX(set);
  return each((key) => {
    const p = set[key];
    const [long, line] = inX ? [p.x, p.y] : [p.y, p.x];
    const side = Math.sign(long);
    // Facing the middle of the line, and on the same side of their partner as before.
    const facing = inX ? (side < 0 ? 0 : 180) : side < 0 ? 90 : 270;
    const mate = halfWith(set, key);
    const onLeft = mate !== null && onLeftOf(set, key, mate);
    // Left of the way they face now, along the other axis.
    const left = inX ? -side : side;
    return place(inX, side, 2 * line + (onLeft ? left : -left), facing);
  });
}
/** Wheel and Deal from two-faced lines: each couple half round their center dancer, to face the other couple. */
function wheel(set: SquareSet): SquareSet {
  const inX = alongX(set);
  return each((key) => {
    const p = set[key];
    const [long, line] = inX ? [p.x, p.y] : [p.y, p.x];
    const way = ahead(p) ?? { x: 0, y: 0 };
    return place(inX, Math.abs(long) === 1 ? long : -Math.sign(long), 2 * line + (inX ? way.y : way.x), p.facing + 180);
  });
}

/**
 * One place on along the circulate path: up to the next spot ahead, or, for somebody facing out with none ahead, across to the
 * other end (or the other center, or the other column) and facing back in.
 */
function onward(set: SquareSet, key: SquareDancer): Placement | null {
  const p = set[key];
  const way = ahead(p);
  if (way === null) return null;
  const [x, y] = [p.x + 2 * way.x, p.y + 2 * way.y];
  if (DANCERS.some((other) => set[other].x === x && set[other].y === y)) return { ...p, x, y };
  return at(way.x === 0 ? { x: -p.x, y: p.y } : { x: p.x, y: -p.y }, p.facing + 180);
}
/** Circulate, for whoever's called. Null when somebody would land on a dancer who's standing still. */
function circulate(set: SquareSet, keys: readonly SquareDancer[]): SquareSet | null {
  const moved: Moved = {};
  for (const key of keys) {
    const to = onward(set, key);
    if (to === null || !keys.some((other) => set[other].x === to.x && set[other].y === to.y)) return null;
    moved[key] = to;
  }
  return move(set, moved);
}

/**
 * Everybody's place round the set, for the calls that go to the circle: two in each quarter, boys and girls in turn. `on` moves
 * everybody that many places further round, for a formation whose pairs aren't the two in a quarter.
 */
function round(set: SquareSet, on: 0 | 1 = 0): Slots | null {
  const slots = new Map<SquareDancer, number>();
  const angle = (p: Placement) => (Math.atan2(p.y, p.x) * 180) / Math.PI;
  for (const key of DANCERS) {
    const quarterOf = Math.floor(normaliseDeg(angle(set[key]) - 180) / 90);
    const mates = DANCERS.filter((k) => Math.floor(normaliseDeg(angle(set[k]) - 180) / 90) === quarterOf);
    const past = mates.filter((k) => normaliseDeg(angle(set[k]) - 180) < normaliseDeg(angle(set[key]) - 180)).length;
    const slot = (2 * quarterOf + past + 7 + on) % 8;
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
  if (who === "couples" && call !== "circulate") return null;

  if (call === "allemande-left") {
    // Definition 6, cases 1 and 2: from an Eight Chain Thru they're facing already; from the others they turn to face first.
    if (who !== "all" || !(["squared-set", "eight-chain-thru", "lines-facing-out", "trade-by", "lh-parallel-waves"] as readonly FormationId[]).includes(formation)) return null;
    // From a Trade By the centers turn who they face, and the outsides the one beside them.
    const ready = formation === "lh-parallel-waves" ? inHand(set, "left") : set;
    const slots = ready && round(ready, formation === "trade-by" ? 1 : 0);
    const pairs = slots && pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? -1 : 1)));
    return slots === null || pairs === null ? null : [{ figure: "arm-turn", hand: "left", pairs, beats: 8, after: circled(slots) }];
  }
  if (call === "right-and-left-grand") {
    // From home they face their partner first. From the rest of the chart it's who they face in an Eight Chain Thru, the one beside them
    // in lines facing out, both in a Trade By, and who they have by the right in a wave: always the girl next round from him.
    const wave = formation === "rh-parallel-waves" ? inHand(set, "right") : null;
    const slots = who !== "all" ? null : fromHome || formation === "trade-by" ? round(set)
      : formation === "eight-chain-thru" || formation === "lines-facing-out" ? round(set, 1)
      : wave !== null ? round(wave, 1) : onCircle(set);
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

  const inWaves = WAVES.has(formation);
  const inLines = TWO_FACED.has(formation);
  const middleFour = who === "centers" && (formation === "double-pass-thru" || formation === "trade-by") ? facingPairs(set, keys) : null;
  if (call === "swing-thru") {
    // The Facing Couples Rule: from facing couples they step to a wave first.
    if (who === "centers" && (formation === "rh-quarter-tag" || formation === "rh-three-quarter-tag")) return swingThru(set, keys);
    if (middleFour !== null) {
      const wave = toCenterWave(set, keys, "right");
      const turns = swingThru(wave, keys);
      return turns && [{ figure: "step-to-wave", hand: "right", pairs: middleFour, beats: 2, after: wave }, ...turns];
    }
    if (who !== "all") return null;
    if (inWaves) return formation === "rh-parallel-waves" ? swingThru(set) : null;
    const pairs = formation === "eight-chain-thru" ? facingPairs(set, keys) : null;
    const waves = toWaves(set);
    const rest = pairs === null ? null : swingThru(waves);
    return pairs === null || rest === null ? null : [{ figure: "step-to-wave", hand: "right", pairs, beats: 2, after: waves }, ...rest];
  }
  if (call === "ocean-wave" || call === "touch-a-quarter") {
    if (middleFour !== null && call === "ocean-wave") return [{ figure: "step-to-wave", hand: "right", pairs: middleFour, beats: 2, after: toCenterWave(set, keys, "right") }];
    const lines = formation === "facing-lines" && call === "touch-a-quarter";
    const pairs = who === "all" && (lines || formation === "eight-chain-thru") ? facingPairs(set, keys) : null;
    if (pairs === null) return null;
    return call === "ocean-wave"
      ? [{ figure: "step-to-wave", hand: "right", pairs, beats: 2, after: toWaves(set) }]
      // By the right, a quarter on from side by side: each is where the other was, a quarter to their own right.
      : [{ figure: "touch", hand: "right", pairs, beats: 2, after: swap(set, pairs, (key) => set[key].facing - 90) }];
  }
  if (call === "run") {
    // A runner and a non-runner, boy and girl, in each half of a line or wave, or each pair of a column.
    if ((who !== "boys" && who !== "girls") || !(inWaves || inLines || COLUMNS.has(formation))) return null;
    const pairs = keys.flatMap((key) => { const other = halfWith(set, key); return other === null || keys.includes(other) ? [] : [[key, other] as const]; });
    if (pairs.length !== 4) return null;
    return [{ figure: "run", pairs, beats: 4, after: swap(set, pairs, (key) => set[key].facing + (keys.includes(key) ? 180 : 0)) }];
  }
  if (call === "extend") {
    const draft = who === "all" ? extend(set, formation) : null;
    return draft && [draft];
  }
  if (call === "double-pass-thru") {
    if (who !== "all" || (formation !== "double-pass-thru" && formation !== "rh-quarter-tag")) return null;
    // The centers go by each other, unless they're in a wave, which is that far on already; then everybody, and then the other four.
    const middle = called(set, "centers") ?? [];
    const first = formation === "double-pass-thru" ? facingPairs(set, middle) : null;
    const met = first === null ? throughCenterWave(set, middle, "right") : straightOn(set, first);
    const second = facingPairs(met, DANCERS);
    if (second === null) return null;
    const past = straightOn(met, second);
    const third = facingPairs(past, DANCERS.filter((key) => isCenter(past[key])));
    /* v8 ignore next -- once everybody's passed, the four who came from outside face each other */
    if (third === null) return null;
    return [
      ...(first === null ? [] : [{ figure: "pass", pairs: first, beats: 1, after: met } as const]),
      { figure: "pass", pairs: second, beats: 2, after: past },
      { figure: "pass", pairs: third, beats: 1, after: straightOn(past, third) },
    ];
  }
  if (call === "trade" && TAGS.has(formation)) {
    // The two in the very middle, as in any wave.
    const two = DANCERS.filter((key) => isCenter(set[key]));
    const [a, b] = two;
    if (a === undefined || b === undefined || (who === "boys" || who === "girls" ? two.some((key) => isBoy(key) !== (who === "boys")) : who !== "centers")) return null;
    return [{ figure: "wave-turn", hand: handTo(set, a, b), pairs: [[a, b]], beats: 3, after: halfRound(set, [[a, b]]) }];
  }
  if (call === "trade") {
    // Only two in the middle of the line, next to each other, whose hands are joined: nobody has to go round anybody.
    if (!(inWaves || inLines) || (who !== "boys" && who !== "girls" && who !== "centers") || !keys.every((key) => isCenter(set[key]))) return null;
    const pairs = pairsBy(keys, (key) => nextTo(set, key).find((other) => keys.includes(other)) ?? null);
    const first = pairs?.[0];
    if (pairs === null || first === undefined || pairs.some(([a, b]) => !opposite(set, a, b))) return null;
    return [{ figure: "wave-turn", hand: handTo(set, first[0], first[1]), pairs, beats: 3, after: halfRound(set, pairs) }];
  }
  if (call === "bend-the-line" || call === "wheel-and-deal") {
    const pairs = who === "all" && (inLines || (formation === "lines-facing-out" && call === "bend-the-line")) ? couples(set, keys) : null;
    if (pairs === null) return null;
    // The charts have any couples bend from two-faced lines, and only normal ones otherwise.
    const normal = pairs.every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === isBoy(a));
    if (!normal && !(inLines && call === "bend-the-line")) return null;
    return [call === "bend-the-line" ? { figure: "bend", pairs, beats: 4, after: bend(set) } : { figure: "wheel", pairs, beats: 4, after: wheel(set) }];
  }

  if (call === "circulate") {
    // Couples only from two-faced lines, where everybody has one; a column only all together.
    if (!(inLines || (inWaves && who !== "couples") || (COLUMNS.has(formation) && who === "all"))) return null;
    const after = circulate(set, keys);
    const pairs = who === "couples" ? couples(set, keys) : [];
    if (after === null || pairs === null) return null;
    return [{ figure: "circulate", pairs: pairs.map(([a, b]) => (onLeftOf(set, a, b) ? [a, b] : [b, a])), ...(who === "couples" ? {} : { alone: keys }), beats: 4, after }];
  }

  // Everything else starts with somebody face to face. In a square, that's across the set, and only for the four who were called.
  if (inSquare && who === "all") return null;
  // The Ocean Wave Rule: from a right-hand wave, Right and Left Thru goes as if they'd stepped back to face each other. The only one the charts list.
  const near = inSquare ? comeIn(set, keys) : call === "right-and-left-thru" && who === "all" && formation === "rh-parallel-waves" ? fromWaves(set) : set;
  const acrossY = who === "heads";
  const pairs = facingPairs(near, keys);
  if (pairs === null) return null;
  // The centers between two couples are as good as two couples of a square: the empty spots are theirs, out across the set.
  const between = who === "centers" && (formation === "double-pass-thru" || formation === "trade-by");
  const settle = (list: readonly Draft[] | null): readonly Draft[] | null => {
    const last = list?.at(-1);
    if (!(inSquare || between) || list === null || last === undefined) return list;
    const out = backOut(last.after, keys, between ? DANCERS.some((key) => Math.abs(set[key].x) === 3) : acrossY);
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
  const steps = list.map(({ figure, hand = "none", pairs, alone, beats, after }): CallStep => {
    const from = beat;
    beat += beats;
    return { figure, hand, pairs, ...(alone === undefined ? {} : { alone }), from, to: beat, after };
  });
  const after = steps.at(-1)?.after ?? set;
  const formation = formationOf(after);
  return formation === null ? null : { call, steps, beats: beat, after, formation };
}

const WHO = ["all", "couples", "heads", "sides", "centers", "outsides", "boys", "girls"] as const satisfies readonly Who[];
const CALLS_HERE = [
  "pass-thru", "star-thru", "square-thru", "right-and-left-thru", "dosado", "california-twirl", "partner-trade", "allemande-left", "right-and-left-grand", "promenade",
  "ocean-wave", "touch-a-quarter", "swing-thru", "run", "trade", "bend-the-line", "wheel-and-deal", "circulate", "extend", "double-pass-thru",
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

const standardFrom = new Map<FormationId, readonly SquareCall[]>();
/** Every way of saying each standard call from a formation, whether or not it fits who's where. */
function sayings(formation: FormationId): readonly SquareCall[] {
  const known = standardFrom.get(formation);
  if (known !== undefined) return known;
  const list = WHO.flatMap((who) => CALLS_HERE.filter((call) => isStandard(call, formation) && (who !== "couples" || call === "circulate")).flatMap((call): readonly SquareCall[] =>
    (call === "square-thru" ? COUNTS.map((count) => ({ call, who, count })) : [{ call, who }])));
  standardFrom.set(formation, list);
  return list;
}

/**
 * Whether who's where fits the arrangements the charts give Circulate: Boys or Girls only when all four are ends or all four are
 * centers (`"0"` and `"1/2"`), All Eight from waves only right-handed with the boys on the ends (`"0"`), and a column with no two boys behind two girls, or in front of them (`"1"` and `"2"`). Two-faced lines are all arrangements.
 */
function circulateFits(set: SquareSet, formation: FormationId, who: Who): boolean {
  if (who === "boys" || who === "girls") return new Set(DANCERS.filter(isBoy).map((key) => isCenter(set[key]))).size === 1;
  if (WAVES.has(formation)) return who !== "all" || (formation === "rh-parallel-waves" && DANCERS.every((key) => isCenter(set[key]) !== isBoy(key)));
  if (!COLUMNS.has(formation)) return true;
  // Behind each other in twos, front half and back half: that's GGBB or BBGG if each two are alike and the twos aren't.
  const inX = alongX(set);
  const at = (long: number, short: number) => DANCERS.find((key) => (inX ? set[key].x : set[key].y) === long && (inX ? set[key].y : set[key].x) === short);
  return ![-1, 1].some((short) => {
    const boys = [-3, -1, 1, 3].map((long) => { const key = at(long, short); return key !== undefined && isBoy(key); });
    return boys[0] === boys[1] && boys[2] === boys[3] && boys[1] !== boys[2];
  });
}

/** Whether these couples all have him on the left. */
const normalCouples = (set: SquareSet): boolean => {
  const pairs = couples(set, DANCERS);
  return pairs !== null && pairs.every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === isBoy(a));
};
/**
 * Whether who's where fits the arrangements the charts give Extend: from a Double Pass Thru normal couples, from waves all of one gender in
 * the centers. A right-hand 1/4 tag is all arrangements. The charts have a 3/4 tag only when it leaves normal couples; it's offered from every
 * one here, because from some of the others there'd be nothing else to call that goes anywhere.
 */
function extendFits(set: SquareSet, formation: FormationId): boolean {
  if (formation === "double-pass-thru") return normalCouples(set);
  if (WAVES.has(formation)) return new Set(DANCERS.filter((key) => isCenter(set[key])).map(isBoy)).size === 1;
  return true;
}

/** Every standard call from here, danced. {@link dance} will do some that aren't standard, for whoever asks it by name. */
export function callsNow(set: SquareSet): readonly Danced[] {
  const formation = formationOf(set);
  if (formation === null) return [];
  return sayings(formation).flatMap((call) => {
    if ((call.call === "circulate" && !circulateFits(set, formation, call.who)) || (call.call === "extend" && !extendFits(set, formation))) return [];
    return dance(set, call) ?? [];
  });
}

/** The set turned a quarter, and everybody's number with it: couple 1 stands where couple 2 would have. Home stays home. */
const turnedSet = (set: SquareSet): SquareSet => ({
  "1b": quarter(set["4b"]), "1g": quarter(set["4g"]), "2b": quarter(set["1b"]), "2g": quarter(set["1g"]),
  "3b": quarter(set["2b"]), "3g": quarter(set["2g"]), "4b": quarter(set["3b"]), "4g": quarter(set["3g"]),
});
/** The same for a set and the three it turns into, which are all as far from home. */
function key(set: SquareSet): string {
  let least = "";
  let now = set;
  for (let n = 0; n < 4; n++) {
    const marks = DANCERS.map((k) => mark(now[k])).join("");
    if (n === 0 || marks < least) least = marks;
    now = turnedSet(now);
  }
  return least;
}
/** The same for a set however it's turned, and whichever couple is called number 1: all that matters is who is whose. */
function whoseKey(set: SquareSet): string {
  let least = "";
  let now = set;
  for (let n = 0; n < 4; n++) {
    const marks = DANCERS.map((k) => mark(now[k])).join("");
    // Two characters a couple, so each start is a couple further on.
    for (let from = 0; from < 8; from += 2) {
      const these = marks.slice(from) + marks.slice(0, from);
      if (least === "" || these < least) least = these;
    }
    now = turnedSet(now);
  }
  return least;
}
/**
 * The fewest calls that could get anybody home from a formation, whoever is where; a formation not here could be one. Measured over
 * every position the calls reach, and the tests check it still holds: a new call that's a shorter way home has to lower it.
 */
export const AT_LEAST: Readonly<Partial<Record<FormationId, number>>> = {
  "squared-set": 0, "rlg-circle": 1, "inverted-square": 1, "out-facing-square": 1, "eight-chain-thru": 2, "lines-facing-out": 2,
  "trade-by": 2, "lh-parallel-waves": 2, "rh-parallel-waves": 2, "double-pass-thru": 1, "completed-double-pass-thru": 2, "facing-lines": 3,
  "rh-quarter-tag": 3, "rh-three-quarter-tag": 3, "lh-three-quarter-tag": 3, "rh-two-faced-lines": 3, "lh-two-faced-lines": 3, "rh-columns": 3,
};
/** What a search is after. */
interface Goal {
  readonly reached: (set: SquareSet) => boolean;
  /** The fewest calls it could take from a formation, whoever is where. */
  readonly atLeast: Readonly<Partial<Record<FormationId, number>>>;
  /** The same for sets that are as far from it as each other. */
  readonly key: (set: SquareSet) => string;
}
/** The fewest calls to a goal, or null if none within `most` gets there. The sets that could be nearest it are looked at first (A*). */
function fewestCalls(set: SquareSet, { reached, atLeast, key }: Goal, most: number, may: (danced: Danced) => boolean): readonly Danced[] | null {
  interface Reached { readonly at: SquareSet; readonly key: string; readonly by: readonly Danced[] }
  const start = key(set);
  /** The fewest calls to each set so far. */
  const fewest = new Map([[start, 0]]);
  /** What's been reached, by the fewest calls the whole way could take. */
  const waiting: Reached[][] = Array.from({ length: most + 1 }, () => []);
  waiting[0]?.push({ at: set, key: start, by: [] });
  for (const [total, list] of waiting.entries()) for (let here = list.pop(); here !== undefined; here = list.pop()) {
    if (reached(here.at)) return here.by;
    const calls = here.by.length + 1;
    // Reached again since, in fewer.
    if (fewest.get(here.key) !== calls - 1) continue;
    for (const danced of callsNow(here.at)) {
      const whole = Math.max(total, calls + (atLeast[danced.formation] ?? 0));
      if (whole > most || !may(danced)) continue;
      const k = key(danced.after);
      if ((fewest.get(k) ?? Infinity) <= calls) continue;
      fewest.set(k, calls);
      waiting[whole]?.push({ at: danced.after, key: k, by: [...here.by, danced] });
    }
  }
  return null;
}

/**
 * The fewest calls that get everybody home from here, or null if none within `most` does: a get-out. `may` leaves out calls you
 * don't want; it has to treat heads and sides alike, because only one of each four sets that are turns of each other is looked at.
 */
export function wayHome(set: SquareSet, most = 12, may: (danced: Danced) => boolean = () => true): readonly Danced[] | null {
  return fewestCalls(set, { reached: isHome, atLeast: AT_LEAST, key }, most, may);
}

/**
 * Whether Allemande Left, Right and Left Grand can be called now and is right: every boy has his own corner for the Allemande, and
 * his own partner for the Grand, whom he meets again at the end of it.
 */
export function isAllemande(set: SquareSet): boolean {
  const formation = formationOf(set);
  if (formation === null || !isStandard("allemande-left", formation)) return false;
  const allemande = dance(set, { call: "allemande-left", who: "all" });
  const grand = allemande && dance(allemande.after, { call: "right-and-left-grand", who: "all" });
  /** Every pair is a boy and the girl so many couples on from him. */
  const all = (pairs: Pairs | undefined, on: number) => pairs?.length === 4 && pairs.every(([a, b]) => {
    const [boy, girl] = isBoy(a) ? [a, b] : [b, a];
    return isBoy(boy) && !isBoy(girl) && (coupleOf(boy) + on) % 4 === coupleOf(girl) % 4;
  });
  return all(allemande?.steps[0]?.pairs, 3) && all(grand?.steps[0]?.pairs, 0);
}
/**
 * Whether Right and Left Grand can be called now and is right: everybody gives their first hand to their own partner, and the couples are in
 * order, so that they can Promenade Home from the end of it.
 */
export function isGrand(set: SquareSet): boolean {
  const formation = formationOf(set);
  if (formation === null || !isStandard("right-and-left-grand", formation)) return false;
  const grand = dance(set, { call: "right-and-left-grand", who: "all" });
  if (grand?.steps[0]?.pairs.every(([a, b]) => coupleOf(a) === coupleOf(b)) !== true) return false;
  const home = dance(grand.after, { call: "promenade", who: "all" });
  return home !== null && isHome(home.after);
}
/** {@link AT_LEAST}, for {@link toAllemande}: one from anywhere an Allemande Left can't be called. A formation not here could be there already. */
export const AT_LEAST_TO_ALLEMANDE: Readonly<Partial<Record<FormationId, number>>> = {
  "rlg-circle": 1, "inverted-square": 1, "out-facing-square": 1, "double-pass-thru": 1, "completed-double-pass-thru": 1, "facing-lines": 1,
  "rh-parallel-waves": 1, "rh-two-faced-lines": 1, "lh-two-faced-lines": 1, "rh-columns": 1, "rh-quarter-tag": 2, "rh-three-quarter-tag": 2, "lh-three-quarter-tag": 2,
};
/**
 * The fewest calls until {@link isAllemande}, not counting the Allemande and the Grand: none if it can be called now, null if nothing
 * within `most` gets there. A Right and Left Grand is never one of them: it's a finish, and going home by it to start again isn't on the
 * way to an Allemande. `may` as for {@link wayHome}.
 */
export function toAllemande(set: SquareSet, most = 12, may: (danced: Danced) => boolean = () => true): readonly Danced[] | null {
  return fewestCalls(set, { reached: isAllemande, atLeast: AT_LEAST_TO_ALLEMANDE, key: whoseKey }, most, (danced) => danced.call.call !== "right-and-left-grand" && may(danced));
}
