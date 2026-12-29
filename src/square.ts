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
  | "ocean-wave" | "touch-a-quarter" | "swing-thru" | "run" | "trade" | "bend-the-line" | "wheel-and-deal" | "circulate" | "extend" | "double-pass-thru"
  | "trade-by" | "zoom" | "pass-the-ocean" | "slide-thru" | "pass-to-the-center" | "left-square-thru" | "left-swing-thru" | "ferris-wheel" | "couples-trade"
  | "lead-right" | "lead-left" | "veer-left" | "veer-right" | "dive-thru" | "box-the-gnat" | "half-sashay" | "rollaway" | "u-turn-back"
  | "courtesy-turn" | "ladies-chain" | "chain-down-the-line" | "flutterwheel" | "reverse-flutterwheel" | "sweep-a-quarter" | "wheel-around" | "reverse-wheel-around"
  | "first-couple-go-left" | "circle-to-a-line" | "cloverleaf" | "separate" | "split-two";
export interface SquareCall {
  readonly call: SquareCallId;
  readonly who: Who;
  /** Square Thru's hands, and Left Square Thru's. */
  readonly count?: 1 | 2 | 3 | 4;
  /** The way the first couple goes, in First Couple Go Left (or Right), Next Couple Go the other: left if it isn't said. The way a Sweep a Quarter circles: always there. */
  readonly way?: "left" | "right";
  /** Where a Separate ends, if it isn't in a line. `count` is how many they go around. */
  readonly into?: "middle";
}

/** What some of the dancers do together. */
export interface CallPart {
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
    | "extend"
    /** The first of each pair, in front, goes round to the place behind while the second goes up. */
    | "zoom"
    /** Couples, each as one: ahead and to one side; ahead and a quarter to it; half round the couple they're in line with; and up into the middle and half round there. */
    | "veer" | "lead" | "couples-trade" | "wheel-in"
    /** The first of each pair goes under the arch the second makes with their partner. */
    | "dive"
    /** Past each other by the right, her under it, to face again; past each other side by side; and round on the spot, alone. */
    | "box" | "slide" | "turn-back"
    /** Four in a star, half round; a couple, his or her arm still held from the turn before, swept round to the other's place; a couple round on the spot, `hand` the side that backs up. */
    | "star" | "flutter" | "wheel-around"
    /** Couples facing couples a quarter round their middle, each couple as one. `hand` is the way they circle: left is clockwise. */
    | "sweep"
    /** Couples half round to one side, to face back in line with the couple who were behind or ahead of them. */
    | "go"
    /** Four in a ring, half round to the left, and then opened out into a line. */
    | "circle" | "open-out"
    /** Alone, away from the one beside them and round behind the others; and what those do to let them by. */
    | "clover" | "separate" | "make-room"
    /** The first of each pair goes between the second and whoever's beside them. */
    | "split";
  /** The hand both of them give, for a pull by, an arm turn or anything in a wave. */
  readonly hand: Hand;
  /** Who does it with whom. Somebody who isn't in a pair, or {@link alone}, stands still. */
  readonly pairs: readonly (readonly [SquareDancer, SquareDancer])[];
  /** Who moves by themselves, with nobody. Left out when nobody does. */
  readonly alone?: readonly SquareDancer[];
}
/** One thing the dancers do together, over some of the call's beats, or two or three at once: whoever the call's name is about is in the step itself. */
export interface CallStep extends CallPart {
  /** What the others do meanwhile, over the same beats. Nobody's in two parts of a step. */
  readonly also?: readonly CallPart[];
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
  /** Who could go straight on with a Sweep a Quarter, and which way they're already turning. Left out after a call that nobody can. */
  readonly sweeps?: Pick<SquareCall, "who" | "way">;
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

interface Draft { readonly figure: CallStep["figure"]; readonly hand?: Hand; readonly pairs: Pairs; readonly alone?: readonly SquareDancer[]; readonly also?: readonly CallPart[]; readonly beats: number; readonly after: SquareSet }

/** Everybody a quarter in, to the middle of their own four. */
function turnIn(set: SquareSet, keys: readonly SquareDancer[], middles: ReadonlyMap<SquareDancer, { x: number; y: number } | null>): SquareSet {
  return move(set, Object.fromEntries(keys.map((key) => {
    const p = set[key];
    const m = middles.get(key);
    const left = ahead(turned(p, 90));
    const inLeft = m !== null && m !== undefined && left !== null && (m.x - p.x) * left.x + (m.y - p.y) * left.y > 0;
    return [key, turned(p, inLeft ? 90 : -90)];
  })));
}
/** Square Thru: pull by with whoever's facing, and turn a quarter in, `count` times without the last turn. */
function squareThru(set: SquareSet, keys: readonly SquareDancer[], count: number, first: "right" | "left"): readonly Draft[] | null {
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
    now = n === count - 1 ? passed : turnIn(passed, keys, middles);
    // CALLERLAB's chart: 2, 5, 7 or 8, and 10, from facing couples.
    drafts.push({ figure: "pull-by", hand: (n % 2 === 0) === (first === "right") ? "right" : "left", pairs, beats: n === 1 || n === 2 ? 3 : 2, after: now });
  }
  return drafts;
}

const WAVES: ReadonlySet<FormationId> = new Set<FormationId>(["rh-parallel-waves", "lh-parallel-waves"]);
const TWO_FACED: ReadonlySet<FormationId> = new Set<FormationId>(["rh-two-faced-lines", "lh-two-faced-lines"]);
const COLUMNS: ReadonlySet<FormationId> = new Set<FormationId>(["rh-columns", "lh-columns"]);

/** Each to the other's place, and facing as they did there. */
const halfTurned = (set: SquareSet, pairs: Pairs): SquareSet => swap(set, pairs, (_, other) => set[other].facing);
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
/** Whether they're all facing away from the middle of the set. */
const facingOut = (set: SquareSet, keys: readonly SquareDancer[]): boolean => keys.every((key) => { const way = ahead(set[key]); return way !== null && way.x * set[key].x + way.y * set[key].y > 0; });
/** The four who aren't these. */
const othersThan = (keys: readonly SquareDancer[]): readonly SquareDancer[] => DANCERS.filter((key) => !keys.includes(key));
/** On the side of the set `key` is on, facing in across it: `side` along the way in, and `along` on across that. */
function facingIn(p: Placement, inX: boolean, across: number, along: number): Placement {
  const [s, facing] = inX ? [Math.sign(p.x), p.x < 0 ? 0 : 180] as const : [Math.sign(p.y), p.y < 0 ? 90 : 270] as const;
  return inX ? { x: s * across, y: along, facing } : { x: along, y: s * across, facing };
}
/** Cloverleaf: whoever's leading away goes round to meet somebody from the other end, and anybody behind follows. */
function cloverleaf(set: SquareSet, formation: FormationId, keys: readonly SquareDancer[]): readonly Draft[] | null {
  if (!facingOut(set, keys)) return null;
  const others = othersThan(keys);
  const lead = keys.find((key) => !isCenter(set[key]));
  if (lead === undefined) return null;
  // They end facing in across the way they set off.
  const inX = ahead(set[lead])?.x === 0;
  const to = (across: (p: Placement) => number): Moved => Object.fromEntries(keys.map((key) => [key, facingIn(set[key], inX, across(set[key]), Math.sign(inX ? set[key].y : set[key].x))]));
  if (formation === "completed-double-pass-thru") return others.length > 0 ? null : [{ figure: "clover", pairs: [], alone: keys, beats: 8, after: move(set, to((p) => (isCenter(p) ? 3 : 1))) }];
  if (formation === "inverted-square") {
    // Behind the four who stood still, who come up to make room.
    return [{ figure: "clover", pairs: [], alone: keys, also: [{ figure: "make-room", hand: "none", pairs: [], alone: others }], beats: 6, after: move(comeIn(set, others), to(() => 3)) }];
  }
  if (formation !== "trade-by") return null;
  // Out to the empty sides; the centers, who'd be facing across between them, go back to theirs.
  return [{ figure: "clover", pairs: [], alone: keys, also: [{ figure: "back-out", hand: "none", pairs: [], alone: others }], beats: 6, after: move(backOut(set, others, inX), to(() => 3)) }];
}
/** Separate: a couple facing out go away from each other, round one or two of those standing still, and into a line with them or the middle. */
function separate(set: SquareSet, formation: FormationId, keys: readonly SquareDancer[], count: number, into: "middle" | undefined): readonly Draft[] | null {
  if (!facingOut(set, keys) || (count !== 1 && count !== 2)) return null;
  const others = othersThan(keys);
  const draft = (beats: number, after: SquareSet, room: boolean): readonly Draft[] =>
    [{ figure: "separate", pairs: [], alone: keys, ...(room ? { also: [{ figure: "make-room", hand: "none", pairs: [], alone: others }] } : {}), beats, after }];
  if (formation === "trade-by") {
    // Round the one behind them, and on to that end of the line.
    if (count !== 1 || into !== undefined) return null;
    const inX = ahead(set[keys[0] ?? "1b"])?.y === 0;
    return draft(6, move(set, Object.fromEntries(keys.map((key) => [key, facingIn(set[key], inX, 1, 3 * (inX ? set[key].y : set[key].x))]))), false);
  }
  if (formation !== "inverted-square") return null;
  const inX = ahead(set[keys[0] ?? "1b"])?.x === 0;
  const end = (key: SquareDancer) => Math.sign(inX ? set[key].y : set[key].x);
  if (into === "middle") {
    // Between the couple, or round them both and in where the couple from the other side set off.
    return draft(count === 1 ? 6 : 10, move(set, Object.fromEntries(keys.map((key) => [key, count === 1 ? facingIn(set[key], inX, 1, end(key)) : inX ? { ...set[key], y: -set[key].y } : { ...set[key], x: -set[key].x }]))), true);
  }
  // Round one, they squeeze in between the couple; round both, they hook on at the far end.
  const line = (theirs: number, stood: number): SquareSet => move(set, {
    ...Object.fromEntries(keys.map((key) => [key, facingIn(set[key], inX, 1, theirs * end(key))])),
    ...Object.fromEntries(others.map((key) => [key, facingIn(set[key], inX, 1, stood * end(key))])),
  });
  return count === 1 ? draft(6, line(1, 3), true) : draft(8, line(-3, 1), true);
}
/** First Couple Go one way, Next Couple Go the other: each half round to face back, beside the couple they set off with. */
function goApart(set: SquareSet, pairs: Pairs, way: "left" | "right"): readonly Draft[] {
  const first = pairs.filter(([a]) => !isCenter(set[a]));
  const next = pairs.filter(([a]) => isCenter(set[a]));
  const after = each((key) => {
    const p = set[key];
    const on = ahead(p) ?? { x: 0, y: 0 };
    const left = { x: -on.y, y: on.x };
    const side = isCenter(p) === (way === "left") ? -2 : 2;
    const own = p.x * left.x + p.y * left.y > 0 ? -1 : 1;
    return at({ x: on.x + (side + own) * left.x, y: on.y + (side + own) * left.y }, p.facing + 180);
  });
  return [{ figure: "go", hand: way, pairs: first, also: [{ figure: "go", hand: way === "left" ? "right" : "left", pairs: next }], beats: 6, after }];
}
/** Circle to a Line: half round to the left in fours, then he who's outside on the left lets go and it opens into a line facing in. */
function circleToLine(set: SquareSet): readonly Draft[] {
  const inX = alongX(set);
  const half = each((key) => { const p = set[key]; return at(inX ? { x: 4 * Math.sign(p.x) - p.x, y: -p.y } : { x: -p.x, y: 4 * Math.sign(p.y) - p.y }, p.facing + 180); });
  const line = each((key) => {
    const p = set[key];
    const there = facingIn(p, inX, 1, 0);
    const left = ahead(turned(there, 90)) ?? { x: 0, y: 0 };
    // From the left: the couple who set off facing out, then the others, him before her.
    const from = (isCenter(p) ? 3 : -1) - (isBoy(key) ? 0 : 2);
    return { ...there, x: there.x + from * left.x, y: there.y + from * left.y };
  });
  return [{ figure: "circle", hand: "left", pairs: [], alone: DANCERS, beats: 4, after: half }, { figure: "open-out", pairs: [], alone: DANCERS, beats: 4, after: line }];
}
/** Chain Down the Line: the girls in the middle of each line half round by the right, and each is turned by the boy at the end she gets to, to face the other couple. */
function chainDown(set: SquareSet): readonly Draft[] | null {
  const girls = DANCERS.filter((key) => !isBoy(key));
  if (!girls.every((key) => isCenter(set[key]))) return null;
  const pairs = pairsBy(girls, (key) => nextTo(set, key).find((other) => !isBoy(other) && handTo(set, key, other) === "right") ?? null);
  if (pairs === null) return null;
  const chained = halfRound(set, pairs);
  const inX = alongX(set);
  const turning: (readonly [SquareDancer, SquareDancer])[] = [];
  const moved: Moved = {};
  for (const boy of DANCERS.filter(isBoy)) {
    const girl = nextTo(chained, boy)[0];
    /* v8 ignore next -- the end of a line is next to a center */
    if (girl === undefined) return null;
    const p = set[boy];
    const there = facingIn(p, inX, 1, 2 * (inX ? p.y : p.x));
    const left = ahead(turned(there, 90)) ?? { x: 0, y: 0 };
    moved[boy] = { ...there, x: there.x + left.x, y: there.y + left.y };
    moved[girl] = { ...there, x: there.x - left.x, y: there.y - left.y };
    turning.push([boy, girl]);
  }
  return [{ figure: "wave-turn", hand: "right", pairs, beats: 3, after: chained }, { figure: "courtesy-turn", hand: "left", pairs: turning, beats: 5, after: move(set, moved) }];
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

/** Swing Thru, for `keys` in waves by `hand`: half by that, then the centers of each wave half by the other. */
function swingThru(set: SquareSet, keys: readonly SquareDancer[] = DANCERS, hand: "right" | "left" = "right"): readonly Draft[] | null {
  const byRight = pairsBy(keys, (key) => nextTo(set, key).find((other) => handTo(set, key, other) === hand) ?? null);
  if (byRight === null) return null;
  const half = halfRound(set, byRight);
  const other = hand === "right" ? "left" : "right";
  const byLeft = pairsBy(keys.filter((key) => isCenter(half[key])), (key) => nextTo(half, key).find((k) => handTo(half, key, k) === other) ?? null);
  /* v8 ignore next -- the centers of a wave always have the other hand */
  if (byLeft === null) return null;
  return [
    { figure: "wave-turn", hand, pairs: byRight, beats: 3, after: half },
    { figure: "wave-turn", hand: other, pairs: byLeft, beats: 3, after: halfRound(half, byLeft) },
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

/** Each pair with the one on the left first. */
const leftFirst = (set: SquareSet, pairs: Pairs): Pairs => pairs.map(([a, b]) => (onLeftOf(set, a, b) ? [a, b] : [b, a]));
/** Lead Right or Left: each couple goes to face the couple on that side of them, him still on her left. */
function lead(set: SquareSet, pairs: Pairs, by: 90 | -90): SquareSet {
  return move(set, Object.fromEntries(leftFirst(set, pairs).flatMap(([left, right]) => {
    const way = ahead(set[left]) ?? { x: 0, y: 0 };
    const to = ahead(turned(set[left], by)) ?? { x: 0, y: 0 };
    const side = by === -90 ? 1 : -1;
    const spotOf = (on: 1 | -1) => at({ x: to.x + on * side * way.x, y: to.y + on * side * way.y }, set[left].facing + by);
    return [[left, spotOf(1)], [right, spotOf(-1)]];
  })));
}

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

function drafts(set: SquareSet, { call, who, count = 4, way, into }: SquareCall): readonly Draft[] | null {
  const formation = formationOf(set);
  const keys = called(set, who);
  if (keys === null || formation === null) return null;
  const fromHome = formation === "squared-set";
  if (call === "ladies-chain" && who === "girls") {
    // All four of them, half round in a star.
    const pairs = fromHome ? pairsBy(keys, (key) => keys.find((other) => set[other].x === -set[key].x && set[other].y === -set[key].y) ?? null) : null;
    if (pairs === null) return null;
    const starred = straightOn(set, pairs);
    const turning = DANCERS.filter(isBoy).map((boy) => [boy, besideOf(set, boy)] as const).flatMap(([boy, own]) => pairs.flatMap(([a, b]) => (a === own ? [[boy, b] as const] : b === own ? [[boy, a] as const] : [])));
    return [{ figure: "star", hand: "right", pairs, beats: 4, after: starred }, { figure: "courtesy-turn", hand: "left", pairs: turning, beats: 4, after: halfTurned(set, pairs) }];
  }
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
  if (call === "left-swing-thru") {
    if (who !== "all") return null;
    if (formation === "lh-parallel-waves") return swingThru(set, DANCERS, "left");
    const pairs = formation === "eight-chain-thru" ? facingPairs(set, keys) : null;
    const waves = toWaves(set, "left");
    const rest = pairs && swingThru(waves, DANCERS, "left");
    return pairs && rest && [{ figure: "step-to-wave", hand: "left", pairs, beats: 2, after: waves }, ...rest];
  }
  if (call === "half-sashay" || call === "rollaway") {
    const pairs = couples(set, keys);
    return pairs && [{ figure: "slide", pairs: leftFirst(set, pairs), beats: 4, after: straightOn(set, pairs) }];
  }
  if (call === "u-turn-back") {
    // On the circle they face along it, and turning about there isn't a formation here.
    return formation === "rlg-circle" ? null : [{ figure: "turn-back", pairs: [], alone: keys, beats: 2, after: move(set, Object.fromEntries(keys.map((key) => [key, turned(set[key], 180)]))) }];
  }
  if (call === "lead-right" || call === "lead-left") {
    const pairs = fromHome && who !== "all" ? couples(set, keys) : null;
    return pairs && [{ figure: "lead", pairs: leftFirst(set, pairs), beats: 4, after: lead(set, pairs, call === "lead-right" ? -90 : 90) }];
  }
  if (call === "courtesy-turn" || call === "wheel-around" || call === "reverse-wheel-around") {
    // To face in; or, between two couples, to face the ones behind.
    const pairs = couples(set, keys);
    if (pairs === null || !(facingOut(set, keys) || (call !== "courtesy-turn" && formation === "double-pass-thru" && who === "centers"))) return null;
    return [{ figure: call === "courtesy-turn" ? call : "wheel-around", hand: call === "reverse-wheel-around" ? "right" : "left", pairs: leftFirst(set, pairs), beats: 4, after: halfRound(set, pairs) }];
  }
  if (call === "cloverleaf") return cloverleaf(set, formation, keys);
  if (call === "separate") return who === "boys" || who === "girls" ? null : separate(set, formation, keys, count, into);
  if (call === "first-couple-go-left") {
    const pairs = who === "all" && formation === "completed-double-pass-thru" ? couples(set, keys) : null;
    return pairs && goApart(set, leftFirst(set, pairs), way ?? "left");
  }
  if (call === "circle-to-a-line") return who === "all" && formation === "eight-chain-thru" && areNormal(set, keys) ? circleToLine(set) : null;
  if (call === "chain-down-the-line") return who === "all" && (formation === "rh-two-faced-lines" || formation === "lh-parallel-waves") ? chainDown(set) : null;
  if (call === "split-two") {
    const pairs = who === "centers" && formation === "eight-chain-thru" ? facingPairs(set, DANCERS) : null;
    return pairs && [{ figure: "split", pairs: pairs.map(([a, b]) => (isCenter(set[a]) ? [a, b] : [b, a])), beats: 2, after: straightOn(set, pairs) }];
  }
  if (call === "trade-by") {
    // The four facing go by each other, or on out of their wave, while the couples facing out trade.
    const centers = called(set, "centers") ?? [];
    const outsides = DANCERS.filter((key) => !centers.includes(key));
    const out = couples(set, outsides);
    const waved = formation === "rh-three-quarter-tag";
    const by = waved ? null : facingPairs(set, centers);
    if (who !== "all" || out === null || (!waved && (formation !== "trade-by" || by === null))) return null;
    const past = by === null ? throughCenterWave(set, centers, "right") : straightOn(set, by);
    const also = [{ figure: "trade", hand: "none", pairs: out }] as const;
    const after = swap(past, out, (key) => set[key].facing + 180);
    return [by === null ? { figure: "extend", hand: "right", pairs: [], alone: centers, also, beats: 4, after } : { figure: "pass", pairs: by, also, beats: 4, after }];
  }
  if (call === "zoom") {
    if (who !== "all" || formation !== "double-pass-thru") return null;
    const pairs = DANCERS.filter((key) => isCenter(set[key])).flatMap((key) => {
      const way = ahead(set[key]);
      const behind = way && DANCERS.find((k) => set[k].x === set[key].x - 2 * way.x && set[k].y === set[key].y - 2 * way.y);
      /* v8 ignore next -- there's always somebody behind */
      return behind === null || behind === undefined ? [] : [[key, behind] as const];
    });
    return [{ figure: "zoom", pairs, beats: 4, after: straightOn(set, pairs) }];
  }
  if (call === "pass-to-the-center" || call === "dive-thru") {
    const pairs = who === "all" && formation === "eight-chain-thru" ? facingPairs(set, keys) : null;
    if (pairs === null) return null;
    const past = straightOn(set, pairs);
    const out = couples(past, DANCERS.filter((key) => !isCenter(past[key])));
    if (out === null) return null;
    const dive = call === "dive-thru";
    return [
      dive ? { figure: "dive", pairs: pairs.map(([a, b]) => (isCenter(set[a]) ? [b, a] : [a, b])), beats: 2, after: past } : { figure: "pass", pairs, beats: 2, after: past },
      { figure: "trade", pairs: out, beats: 4, after: swap(past, out, (key) => past[key].facing + 180) },
    ];
  }
  if (call === "couples-trade" || call === "ferris-wheel") {
    const pairs = who === "all" && inLines ? couples(set, keys) : null;
    if (pairs === null) return null;
    const inX = alongX(set);
    if (call === "couples-trade") return [{ figure: "couples-trade", pairs: leftFirst(set, pairs), beats: 6, after: each((key) => ({ ...turned(set[key], 180), ...(inX ? { x: -set[key].x } : { y: -set[key].y }) })) }];
    const outward = (key: SquareDancer) => { const way = ahead(set[key]); return way !== null && way.x * set[key].x + way.y * set[key].y > 0 && (inX ? way.y * set[key].y : way.x * set[key].x) > 0; };
    const both = leftFirst(set, pairs);
    return [{
      figure: "wheel", pairs: both.filter(([a]) => outward(a)), also: [{ figure: "wheel-in", hand: "none", pairs: both.filter(([a]) => !outward(a)) }], beats: 6,
      after: each((key) => {
        const p = set[key];
        const way = ahead(p) ?? { x: 0, y: 0 };
        const long = inX ? p.x : p.y;
        return place(inX, Math.abs(long) === 1 ? long : -Math.sign(long), (inX ? way.y : way.x) * (outward(key) ? 3 : 1), p.facing + 180);
      }),
    }];
  }
  if (call === "veer-left" || call === "veer-right") {
    const pairs = who === "all" ? couples(set, keys) : null;
    const side = call === "veer-left" ? 1 : -1;
    // From couples facing, half past each other; from a two-faced line, the rest of the way, which is only one way from each.
    const onward = formation === (side === 1 ? "lh-two-faced-lines" : "rh-two-faced-lines");
    if (pairs === null || !(onward || formation === "eight-chain-thru")) return null;
    return [{ figure: "veer", hand: side === 1 ? "left" : "right", pairs: leftFirst(set, pairs), beats: 2, after: each((key) => {
      const p = set[key];
      const way = ahead(p) ?? { x: 0, y: 0 };
      const [dx, dy] = [-2 * side * way.y, 2 * side * way.x];
      return way.x === 0
        ? { ...p, x: p.x + dx, y: onward ? 2 * p.y + way.y : Math.sign(p.y) }
        : { ...p, y: p.y + dy, x: onward ? 2 * p.x + way.x : Math.sign(p.x) };
    }) }];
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
    case "square-thru": return settle(squareThru(near, keys, count, "right"));
    case "left-square-thru": return settle(squareThru(near, keys, count, "left"));
    // Past each other, him turning a quarter right and her a quarter left.
    case "slide-thru": return settle([{ figure: "pass", pairs, beats: 4, after: swap(near, pairs, (key) => near[key].facing + (isBoy(key) ? -90 : 90)) }]);
    case "box-the-gnat":
      if (pairs.some(([a, b]) => isBoy(a) === isBoy(b))) return null;
      return settle([{ figure: "box", hand: "right", pairs, beats: 4, after: halfRound(near, pairs) }]);
    case "pass-the-ocean": {
      const middles = new Map(keys.map((key) => [key, middleOfFour(near, key)] as const));
      if ([...middles.values()].includes(null)) return null;
      const turnedIn = turnIn(straightOn(near, pairs), keys, middles);
      const facing = facingPairs(turnedIn, keys);
      /* v8 ignore next -- a couple who turn in face each other */
      if (facing === null) return null;
      return [
        { figure: "pass", pairs, beats: 2, after: turnedIn },
        { figure: "step-to-wave", hand: "right", pairs: facing, beats: 2, after: who === "all" ? toWaves(turnedIn) : toCenterWave(turnedIn, keys, "right") },
      ];
    }
    case "ladies-chain": {
      const girls = keys.filter((key) => !isBoy(key));
      const across = pairsBy(girls, (key) => { const boy = facingOf(near, key); return boy && besideOf(near, boy); });
      if (across === null || !areNormal(near, keys)) return null;
      return settle([
        { figure: "pull-by", hand: "right", pairs: across, beats: 2, after: straightOn(near, across) },
        { figure: "courtesy-turn", hand: "left", pairs: pairs.map(([a, b]) => (isBoy(a) ? [a, b] : [b, a])), beats: 4, after: halfTurned(near, across) },
      ]);
    }
    case "flutterwheel": case "reverse-flutterwheel": {
      // The girls, or for a Reverse the boys, all the way round each other, each picking up who they faced on the way back.
      const leads = keys.filter((key) => isBoy(key) === (call === "reverse-flutterwheel"));
      const others = (list: readonly SquareDancer[]) => pairsBy(list, (key) => { const facing = facingOf(near, key); return facing && besideOf(near, facing); });
      const [arms, brought] = [others(leads), others(keys.filter((key) => !leads.includes(key)))];
      if (arms === null || brought === null || !areNormal(near, keys)) return null;
      const hand = call === "flutterwheel" ? "right" : "left";
      return settle([
        { figure: "arm-turn", hand, pairs: arms, beats: 4, after: halfRound(near, arms) },
        { figure: "flutter", hand, pairs: pairs.map(([a, b]) => (leads.includes(a) ? [a, b] : [b, a])), beats: 4, after: halfTurned(near, brought) },
      ]);
    }
    case "sweep-a-quarter": {
      const sides = couples(near, keys);
      const middles = keys.map((key) => [key, middleOfFour(near, key)] as const);
      if (way === undefined || sides === null || !areNormal(near, keys)) return null;
      const moved: Moved = {};
      for (const [key, m] of middles) {
        if (m === null) return null;
        const [dx, dy] = [near[key].x - m.x, near[key].y - m.y];
        moved[key] = way === "left" ? at({ x: m.x + dy, y: m.y - dx }, near[key].facing - 90) : at({ x: m.x - dy, y: m.y + dx }, near[key].facing + 90);
      }
      return settle([{ figure: "sweep", hand: way, pairs: leftFirst(near, sides), beats: 2, after: move(near, moved) }]);
    }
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
  const steps = list.map(({ figure, hand = "none", pairs, alone, also, beats, after }): CallStep => {
    const from = beat;
    beat += beats;
    return { figure, hand, pairs, ...(alone === undefined ? {} : { alone }), ...(also === undefined ? {} : { also }), from, to: beat, after };
  });
  const after = steps.at(-1)?.after ?? set;
  const formation = formationOf(after);
  if (formation === null) return null;
  const sweeps = sweepAfter(set, call);
  return { call, steps, beats: beat, after, formation, ...(sweeps === null ? {} : { sweeps }) };
}
/** Who's still turning round the middle of a facing four at the end of a call, and which way: by the right hand or shoulder is clockwise, to the left. */
function sweepAfter(set: SquareSet, { call, who, way }: SquareCall): Pick<SquareCall, "who" | "way"> | null {
  const right = formationOf(set) === "rh-two-faced-lines";
  if (call === "flutterwheel") return { who, way: "left" };
  if (call === "reverse-flutterwheel") return { who, way: "right" };
  if (call === "sweep-a-quarter" && way !== undefined) return { who, way };
  if (call === "wheel-and-deal" && right) return { who, way: "left" };
  return call === "ferris-wheel" ? { who: "centers", way: right ? "left" : "right" } : null;
}

const WHO = ["all", "couples", "heads", "sides", "centers", "outsides", "boys", "girls"] as const satisfies readonly Who[];
const CALLS_HERE = [
  "pass-thru", "star-thru", "square-thru", "right-and-left-thru", "dosado", "california-twirl", "partner-trade", "allemande-left", "right-and-left-grand", "promenade",
  "ocean-wave", "touch-a-quarter", "swing-thru", "run", "trade", "bend-the-line", "wheel-and-deal", "circulate", "extend", "double-pass-thru",
  "trade-by", "zoom", "pass-the-ocean", "slide-thru", "pass-to-the-center", "left-square-thru", "left-swing-thru", "ferris-wheel", "couples-trade",
  "lead-right", "lead-left", "veer-left", "veer-right", "dive-thru", "box-the-gnat", "half-sashay", "rollaway", "u-turn-back",
  "courtesy-turn", "ladies-chain", "chain-down-the-line", "flutterwheel", "reverse-flutterwheel", "wheel-around", "reverse-wheel-around",
  "first-couple-go-left", "circle-to-a-line", "cloverleaf", "separate", "split-two",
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
    (call === "square-thru" || call === "left-square-thru" ? COUNTS.map((count) => ({ call, who, count }))
      : call === "separate" ? [{ call, who, count: 1 }, { call, who, count: 2 }, { call, who, count: 1, into: "middle" }, { call, who, count: 2, into: "middle" }]
      : call === "first-couple-go-left" ? [{ call, who, way: "left" }, { call, who, way: "right" }]
      : [{ call, who }])));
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

/**
 * Whether who's where fits the arrangements the charts give Extend: from a Double Pass Thru normal couples, from waves all of one gender in
 * the centers. A right-hand 1/4 tag is all arrangements. The charts have a 3/4 tag only when it leaves normal couples; it's offered from every
 * one here, because from some of the others there'd be nothing else to call that goes anywhere.
 */
function extendFits(set: SquareSet, formation: FormationId): boolean {
  if (formation === "double-pass-thru") return areNormal(set, DANCERS);
  if (WAVES.has(formation)) return new Set(DANCERS.filter((key) => isCenter(set[key])).map(isBoy)).size === 1;
  return true;
}

/** Whether these are all in couples with him on the left. */
const areNormal = (set: SquareSet, keys: readonly SquareDancer[] | null): boolean => {
  const pairs = keys && couples(set, keys);
  return pairs !== null && pairs.every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === isBoy(a));
};
/** Whether a dancer in a line has the middle of it on their right. */
const onLeftOfMiddle = (p: Placement): boolean => { const right = ahead(turned(p, -90)); return right !== null && right.x * p.x + right.y * p.y < 0; };
const NORMAL_ONLY: ReadonlySet<SquareCallId> = new Set(["pass-the-ocean", "lead-right", "lead-left", "veer-left", "veer-right", "half-sashay", "rollaway", "courtesy-turn", "wheel-around", "reverse-wheel-around", "first-couple-go-left"]);
/** Whether who's where is one of the arrangements the charts give a call. The rest of the calls look for themselves. */
function fits(set: SquareSet, formation: FormationId, { call, who, into }: SquareCall): boolean {
  if (call === "circulate") return circulateFits(set, formation, who);
  if (call === "extend") return extendFits(set, formation);
  // "0" or "3": the couples facing out.
  if (call === "trade-by") return areNormal(set, called(set, "outsides"));
  // "0" or "4": the couples in the center.
  if (call === "pass-to-the-center" || call === "dive-thru") return areNormal(set, called(set, "centers"));
  // Into a line it's anybody; into the middle, normal couples.
  if (NORMAL_ONLY.has(call) || (call === "separate" && into === "middle") || (call === "ladies-chain" && who === "girls")) return areNormal(set, who === "girls" ? DANCERS : called(set, who));
  if (call !== "slide-thru" || areNormal(set, called(set, who))) return true;
  const keys = called(set, who) ?? [];
  // From lines "1" too: two boys on the left of each, two girls on the right.
  if (formation === "facing-lines" && who === "all") return keys.every((key) => isBoy(key) === onLeftOfMiddle(set[key]));
  // From home, half-sashayed.
  const mirrored = who === "heads" || who === "sides" ? couples(set, keys) : null;
  return mirrored?.every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === !isBoy(a)) ?? false;
}

/**
 * Every standard call from here, danced. {@link dance} will do some that aren't standard, for whoever asks it by name. Sweep a Quarter goes on
 * from the call before it, so it's only here when `last` is that call and ended in a way that can.
 */
export function callsNow(set: SquareSet, last?: Danced): readonly Danced[] {
  const formation = formationOf(set);
  if (formation === null) return [];
  const now = sayings(formation).flatMap((call) => (fits(set, formation, call) ? dance(set, call) ?? [] : []));
  const sweep = last?.sweeps && dance(set, { call: "sweep-a-quarter", ...last.sweeps });
  return sweep ? [...now, sweep] : now;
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
/** A set by where the boys and the girls are, whoever's who, and however it's turned. */
const patternKey = (set: SquareSet): string => leastTurned(set, (marks) => marks.filter((_, n) => n % 2 === 0).sort().join("") + marks.filter((_, n) => n % 2 === 1).sort().join(""));
/** By where each boy is, and where the girls are, whichever is which. */
const boysKey = (set: SquareSet): string => leastTurned(set, (marks) => marks.filter((_, n) => n % 2 === 0).join("") + marks.filter((_, n) => n % 2 === 1).sort().join(""));
/** The first, in order, of what a set and the three it turns into are written as. {@link DANCERS} has a boy, then a girl. */
function leastTurned(set: SquareSet, write: (marks: readonly string[]) => string): string {
  let least = "";
  let now = set;
  for (let n = 0; n < 4; n++) {
    const written = write(DANCERS.map((k) => mark(now[k])));
    if (n === 0 || written < least) least = written;
    now = turnedSet(now);
  }
  return least;
}
/** How many calls a set is from what's wanted at the very least. */
type Estimate = (set: SquareSet) => number;
/**
 * An {@link Estimate} from sets told apart only by `key`, which leaves out something about who's who: how many calls each of those is from
 * the nearest that `could` be what's wanted. Nobody can be nearer than that, because what can be called, and where everybody goes, depends
 * on boys and girls and never on which boy or which girl. There are few enough to go through all of them, once.
 */
function estimateBy(key: (set: SquareSet) => string, could: (set: SquareSet) => boolean): Estimate {
  const before = new Map<string, string[]>([[key(SQUARED_SET), []]]);
  const far = new Map<string, number>();
  const waiting = [SQUARED_SET];
  for (let set = waiting.pop(); set !== undefined; set = waiting.pop()) {
    const here = key(set);
    if (could(set)) far.set(here, 0);
    for (const { after } of callsNow(set)) {
      const next = key(after);
      const from = before.get(next);
      if (from === undefined) { before.set(next, [here]); waiting.push(after); } else from.push(here);
    }
  }
  // A map is walked in the order things were put in, those put in on the way included.
  for (const [at, calls] of far) for (const from of before.get(at) ?? []) if (!far.has(from)) far.set(from, calls + 1);
  // One it's never seen could be there already.
  return (set) => far.get(key(set)) ?? 0;
}
/** Worked out the first time it's asked for. */
const once = <T>(work: () => T): (() => T) => { let made: { readonly it: T } | null = null; return () => (made ??= { it: work() }).it; };
const estimateHome = once(() => estimateBy(boysKey, (set) => boysKey(set) === boysKey(SQUARED_SET)));
const estimateAllemande = once(() => estimateBy(patternKey, (set) => dance(set, { call: "allemande-left", who: "all" }) !== null && isStandard("allemande-left", formationOf(set) ?? "rlg-circle")));
/** What a search is after. */
interface Goal {
  readonly reached: (set: SquareSet) => boolean;
  readonly atLeast: Estimate;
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
      if (!may(danced)) continue;
      const k = key(danced.after);
      if ((fewest.get(k) ?? Infinity) <= calls) continue;
      const whole = Math.max(total, calls + atLeast(danced.after));
      if (whole > most) continue;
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
  return fewestCalls(set, { reached: isHome, atLeast: estimateHome(), key }, most, may);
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
/**
 * The fewest calls until {@link isAllemande}, not counting the Allemande and the Grand: none if it can be called now, null if nothing
 * within `most` gets there. A Right and Left Grand is never one of them: it's a finish, and going home by it to start again isn't on the
 * way to an Allemande. `may` as for {@link wayHome}.
 */
export function toAllemande(set: SquareSet, most = 12, may: (danced: Danced) => boolean = () => true): readonly Danced[] | null {
  return fewestCalls(set, { reached: isAllemande, atLeast: estimateAllemande(), key: whoseKey }, most, (danced) => danced.call.call !== "right-and-left-grand" && may(danced));
}

/** Right and Left Grand is next and right, straight away or after an Allemande Left. */
const isFinish = (set: SquareSet): boolean => isGrand(set) || isAllemande(set);
const estimateFinish = once(() => estimateBy(patternKey, (set) => (["allemande-left", "right-and-left-grand"] as const).some((call) => isStandard(call, formationOf(set) ?? "rlg-circle") && dance(set, { call, who: "all" }) !== null)));
/** The fewest calls until {@link isGrand} or {@link isAllemande}, whichever's nearer; otherwise as {@link toAllemande}. */
function toFinish(set: SquareSet, most: number, may: (danced: Danced) => boolean): readonly Danced[] | null {
  return fewestCalls(set, { reached: isFinish, atLeast: estimateFinish(), key: whoseKey }, most, (danced) => danced.call.call !== "right-and-left-grand" && may(danced));
}
/**
 * A hint: every call from here that's one nearer to a Right and Left Grand, with its own partners all round and everybody in order, each
 * with the fewest that follow it to the end. `then` stops where the finish can be called ({@link isGrand} or {@link isAllemande}). None
 * when it can be called now, or when nothing within `most` gets there. `may` as for {@link wayHome}.
 */
export function towardsGrand(set: SquareSet, most = 12, may: (danced: Danced) => boolean = () => true): readonly { readonly next: Danced; readonly then: readonly Danced[] }[] {
  const far = toFinish(set, most, may)?.length ?? 0;
  if (far === 0) return [];
  const on = (at: SquareSet) => callsNow(at).filter((danced) => danced.call.call !== "right-and-left-grand" && may(danced));
  const atLeast = estimateFinish();
  const first = on(set);
  /** One call further each time: the sets there's still time to finish from, and which of the first calls got there. */
  let reached = new Map<string, { readonly at: SquareSet; readonly by: Set<number> }>();
  const reach = (into: typeof reached, at: SquareSet, by: Iterable<number>, left: number) => {
    if (atLeast(at) > left) return;
    const k = whoseKey(at);
    const there = into.get(k) ?? { at, by: new Set<number>() };
    for (const n of by) there.by.add(n);
    into.set(k, there);
  };
  first.forEach(({ after }, n) => { reach(reached, after, [n], far - 1); });
  for (let left = far - 2; left >= 0; left--) {
    const next: typeof reached = new Map();
    for (const { at, by } of reached.values()) for (const { after } of on(at)) reach(next, after, by, left);
    reached = next;
  }
  const nearer = new Set([...reached.values()].flatMap(({ at, by }) => (isFinish(at) ? [...by] : [])));
  return first.flatMap((next, n) => {
    const then = nearer.has(n) ? toFinish(next.after, far - 1, may) : null;
    return then === null ? [] : [{ next, then }];
  });
}
