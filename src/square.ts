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

import { rollsAfter } from "./turning.js";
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
/** Round a diamond clockwise from its left point: which way each place faces, going round that way. */
const ROUND = [90, 0, 270, 180] as const;
const DIAMOND = [[-3, 0], [0, 1], [3, 0], [0, -1]] as const;
/** Two diamonds, one on each side of the middle, with the points where the ends of a line are, everybody going round clockwise (1) or the other way. */
const diamonds = (way: 1 | -1): Placement[] => [-2, 2].flatMap((y) => DIAMOND.map(([x, off], i) => ({ x, y: x === 0 ? y + off : y / 2, facing: normaliseDeg((ROUND[i] ?? 0) + (way === 1 ? 0 : 180)) })));
/** Eight in one line, end to end: two waves or lines of four alike. */
const tidal = (facings: readonly [Degrees, Degrees, Degrees, Degrees]): Placement[] => [-4, 4].flatMap((middle) => facings.map((facing, i) => ({ x: middle + 2 * i - 3, y: 0, facing })));
/** The middle of each side and each corner of the set, counterclockwise from between slots 0 and 1. A thar's arms are along four of them. */
const ARMS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const;
/** On an arm of a thar: in the star, or outside it, with whoever's in it facing that way round. */
function onArm(arm: number, center: boolean, way: 1 | -1): Placement {
  const [x, y] = ARMS[mod8(arm)] ?? [0, 0];
  const far = center ? 1 : 3;
  return { x: far * x, y: far * y, facing: normaliseDeg(45 * mod8(arm) + (center === (way === 1) ? 0 : 180)) };
}
const thar = (first: 0 | 1, way: 1 | -1): Placement[] => [0, 2, 4, 6].flatMap((n) => [onArm(n + first, true, way), onArm(n + first, false, way)]);
/** The way along the circle from a slot: boys go counterclockwise in a grand, girls clockwise. */
const along = (slot: number, way: 1 | -1): Placement => {
  const p = spot(slot);
  // From one spot to the next is a side of the square or a cut corner, so this is one of eight directions, not a quarter turn from the middle.
  const q = spot(slot + way);
  return at(p, Math.round((Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI));
};
/** Couples side by side going round the set, the inside one `1` out and the other `3`, or everybody one behind another. */
const inPairs = (way: 1 | -1): Placement[] => [0, 2, 4, 6].flatMap((arm) => [1, 3].map((far) => walkingAt(arm, far, way)));
const walkingAt = (arm: number, far: number, way: 1 | -1): Placement => { const [x, y] = ARMS[mod8(arm)] ?? [0, 0]; return { x: far * x, y: far * y, facing: normaliseDeg(45 * mod8(arm) + (way === 1 ? 0 : 180)) }; };
/** Two circles. It's how a wrong way thar faces too, so they're further out. */
const opposed = (way: 1 | -1, first: 0 | 1): Placement[] => [0, 2, 4, 6].map((n) => n + first).flatMap((arm) => [walkingAt(arm, 3, way), walkingAt(arm, 5, way === 1 ? -1 : 1)]);
const inFile = (way: 1 | -1): Placement[] => SPOTS.map((_, slot) => along(slot, way));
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
  // Lines with the ends facing one way and the centers the other.
  ["inverted-lines-ends-in", [...row(-1, [90, 270, 270, 90]), ...row(1, [270, 90, 90, 270])]],
  ["inverted-lines-ends-out", [...row(-1, [270, 90, 90, 270]), ...row(1, [90, 270, 270, 90])]],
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
  // A point at each end, and two hand in hand between them, going round the way the points face.
  ["rh-diamonds", diamonds(1)],
  ["lh-diamonds", diamonds(-1)],
  // The four in the middle hand in hand, with whoever's at the end of each two facing a couple.
  ["rh-quarter-box", [...row(-1, [0, 180, 180, 180]), ...row(1, [0, 0, 0, 180])]],
  ["lh-quarter-box", [...row(-1, [0, 0, 0, 180]), ...row(1, [0, 180, 180, 180])]],
  // Right hands in the star has them facing clockwise. Its arms are between the slots where a Grand has two of them meet: by the left that's the corners of the set, and by the right the sides.
  ["thar", thar(1, -1)],
  ["wrong-way-thar", thar(0, 1)],
  ["promenade", inPairs(1)],
  ["wrong-way-promenade", inPairs(-1)],
  ["opposed-circles", opposed(1, 0)],
  ["opposed-circles", opposed(1, 1)],
  ["reverse-opposed-circles", opposed(-1, 0)],
  ["reverse-opposed-circles", opposed(-1, 1)],
  ["single-file-promenade", inFile(1)],
  ["reverse-single-file-promenade", inFile(-1)],
  ["rh-tidal-wave", tidal([90, 270, 90, 270])],
  ["lh-tidal-wave", tidal([270, 90, 270, 90])],
  ["rh-tidal-two-faced-line", tidal([90, 90, 270, 270])],
  ["lh-tidal-two-faced-line", tidal([270, 270, 90, 90])],
];
/** A placement as one character: on the grid, out to 7 each way, facing one of sixteen ways, which a circle needs. Anything else is a space. */
function mark({ x, y, facing }: Placement): string {
  const facingIs = normaliseDeg(facing) / 22.5;
  const onGrid = Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= 7 && Math.abs(y) <= 7 && Number.isInteger(facingIs);
  return onGrid ? String.fromCharCode(48 + ((x + 7) * 15 + y + 7) * 16 + facingIs) : " ";
}
const print = (places: readonly Placement[]): string => places.map(mark).sort().join("");
const quarter = (p: Placement): Placement => ({ x: -p.y, y: p.x, facing: normaliseDeg(p.facing + 90) });
const KNOWN: ReadonlyMap<string, FormationId> = new Map(SHAPES.flatMap(([id, places]) => {
  const up = [places, places.map(quarter)];
  return [...up, ...up.map((p) => p.map(quarter).map(quarter))].map((p) => [print(p), id] as const);
}));

/** Everybody's slot on a Right and Left Grand circle, or null if they aren't on one. Boys face counterclockwise in a Grand, and the other way (`way` -1) after an Allemande Right. */
function onCircle(set: SquareSet, way: 1 | -1 = 1): Slots | null {
  const slots = new Map<SquareDancer, number>();
  for (const key of DANCERS) {
    const slot = SPOTS.findIndex((_, i) => same(set[key], along(i, isBoy(key) === (way === 1) ? 1 : -1)));
    if (slot < 0 || slot % 2 !== (isBoy(key) ? 0 : 1)) return null;
    slots.set(key, slot);
  }
  /* v8 ignore next -- every key was just set, or we returned */
  return each((key) => slots.get(key) ?? 0);
}

/**
 * On a slot of an infacing circle. The eight places are a squared set's, but everybody faces the middle, as near as sixteen ways of facing go, where in a square a couple faces the same way.
 */
const inward = (slot: number): Placement => at(spot(slot), 90 * (Math.floor(mod8(slot) / 2) + 1) + (mod8(slot) % 2 === 0 ? -22.5 : 22.5));
/** Everybody's slot on an infacing circle, or null if they aren't in one. */
function inCircle(set: SquareSet): Slots | null {
  const slots = each((key) => slotOf(set[key]) ?? -1);
  return DANCERS.every((key) => slots[key] >= 0 && same(set[key], inward(slots[key]))) && new Set(Object.values(slots)).size === 8 ? slots : null;
}
interface Ring { readonly slots: Slots; readonly facingIn: Readonly<Record<SquareDancer, boolean>> }
/** An Alamo ring: a circle with every other dancer facing out. */
const inRing = ({ slots, facingIn }: Ring): SquareSet => each((key) => (facingIn[key] ? inward(slots[key]) : turned(inward(slots[key]), 180)));
/** Who's where in an Alamo ring, or null if they aren't in one. */
function ringOf(set: SquareSet): Ring | null {
  const slots = each((key) => slotOf(set[key]) ?? -1);
  if (DANCERS.some((key) => slots[key] < 0) || new Set(Object.values(slots)).size !== 8) return null;
  const facingIn = each((key) => same(set[key], inward(slots[key])));
  const evens = facingIn[DANCERS.find((key) => slots[key] === 0) ?? "1b"];
  const ring = { slots, facingIn };
  return DANCERS.every((key) => facingIn[key] === (slots[key] % 2 === 0 ? evens : !evens) && same(set[key], inRing(ring)[key])) ? ring : null;
}
/** Everybody in it with whoever they have by that hand. Facing in, the right hand is to the next one counterclockwise. */
const ringPairs = ({ slots, facingIn }: Ring, hand: "right" | "left"): Pairs => DANCERS.flatMap((key) => {
  const other = DANCERS.find((k) => slots[k] === mod8(slots[key] + (hand === "right" ? 1 : -1)));
  return facingIn[key] && other !== undefined ? [[key, other] as const] : [];
});
/** Half round by that hand: each where the other was, and facing the other way. */
function ringHalf(ring: Ring, hand: "right" | "left"): Ring {
  const to = new Map(ringPairs(ring, hand).flatMap(([a, b]) => [[a, ring.slots[b]], [b, ring.slots[a]]] as const));
  return { slots: each((key) => to.get(key) ?? 0), facingIn: each((key) => !ring.facingIn[key]) };
}

/** The squared set a circle would be if they stopped where they are: CALLERLAB's Circle Rule has the heads or the sides dance from one as if it were. */
export const squaredFrom = (set: SquareSet): SquareSet => each((key) => { const slot = slotOf(set[key]); return slot === null ? set[key] : at(set[key], 90 * (Math.floor(slot / 2) + 1)); });
const isStar = (call: SquareCallId): boolean => call === "right-hand-star" || call === "left-hand-star";
/** Half of a square, called from a circle. */
const isHalf = (who: Who): boolean => who === "heads" || who === "sides" || who === "boys" || who === "girls";
/** Where a call's danced from: here, or for half of the set in a circle, the square they make of it first, everybody straightening up. */
export const startOf = (set: SquareSet, { call, who, on }: SquareCall): SquareSet => (on !== undefined ? starred(set, on) ?? set : isHalf(who) && call !== "ladies-in-men-sashay" && formationOf(set) === "circle" ? squaredFrom(set) : set);

/** Which way everybody goes round while they wait for the next call: 1 is counterclockwise, and 0 is standing still. In two circles it's the inside one; {@link wayRound} has each of them. */
export function goingRound(set: SquareSet): 1 | -1 | 0 {
  const formation = formationOf(set);
  return formation === "opposed-circles" ? 1 : formation === "reverse-opposed-circles" ? -1 : formation === "thar" || formation === "promenade" || formation === "single-file-promenade" ? 1 : formation === "wrong-way-thar" || formation === "wrong-way-promenade" || formation === "reverse-single-file-promenade" ? -1 : 0;
}
/** Which way `key` does. */
export function wayRound(set: SquareSet, key: SquareDancer): 1 | -1 | 0 {
  const way = goingRound(set);
  return isOpposed(formationOf(set)) && isOutside(set[key]) ? (way === 1 ? -1 : 1) : way;
}
/** Which arm somebody's on, wherever they are along it. */
const armOf = ({ x, y }: Placement): number => ARMS.findIndex(([ax, ay]) => ax === Math.sign(x) && ay === Math.sign(y));
const isOpposed = (formation: FormationId | null): boolean => formation === "opposed-circles" || formation === "reverse-opposed-circles";
/** Of two circles, in the outer one. */
const isOutside = ({ x, y }: Placement): boolean => Math.max(Math.abs(x), Math.abs(y)) === 5;
/** A thar whose star's backed up so many quarters, everybody with it, or a promenade that's gone that much further; null if they're standing still. */
function starred(set: SquareSet, quarters: Gone): SquareSet | null {
  const way = goingRound(set);
  if (way === 0) return null;
  if (isOpposed(formationOf(set))) return each((key) => { const mine = wayRound(set, key) === 1 ? 1 : -1; return walkingAt(armOf(set[key]) + 2 * quarters * mine, isOutside(set[key]) ? 5 : 3, mine); });
  if (!Number.isInteger(quarters)) return null;
  return each((key) => { let at = set[key]; for (let n = way === 1 ? quarters : 4 - quarters; n > 0; n--) at = quarter(at); return at; });
}

const recognised = new WeakMap<SquareSet, FormationId | null>();
/** The formation they're in, whoever is where in it; null when it isn't one we name. Every call asks, so each set is looked at once. */
export function formationOf(set: SquareSet): FormationId | null {
  const known = recognised.get(set);
  if (known !== undefined) return known;
  // Every kind of circle has everybody on its eight spots, and most places that are no formation don't.
  const formation = KNOWN.get(print(DANCERS.map((key) => set[key]))) ?? (DANCERS.some((key) => slotOf(set[key]) === null) ? null : inCircle(set) !== null ? "circle" : ringOf(set) !== null ? "alamo-ring" : onCircle(set) === null && onCircle(set, -1) === null ? null : "rlg-circle");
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
  | "first-couple-go-left" | "circle-to-a-line" | "cloverleaf" | "separate" | "split-two"
  | "single-hinge" | "couples-hinge" | "scoot-back" | "recycle" | "spin-the-top" | "cast-off-three-quarters" | "fold" | "cross-fold" | "cross-run" | "centers-in"
  | "tag-the-line" | "three-quarter-tag" | "half-tag" | "quarter-tag"
  // In the 2026 program, and in none of the charts we have.
  | "allemande-right" | "single-circle-to-a-wave"
  | "circle-left" | "circle-right"
  // `alamo-style` is Allemande Left in the Alamo Style.
  | "alamo-style" | "balance"
  | "right-hand-star" | "left-hand-star" | "forward-and-back"
  // `single-file-promenade` has no chart of its own; `star-promenade` goes on from a star.
  | "wrong-way-promenade" | "star-promenade" | "single-file-promenade"
  // In a Grand Square it's whoever turns to face their partner first who's named.
  | "grand-square" | "weave-the-ring" | "wrong-way-grand" | "swing"
  // For the sashay it's whoever steps in who's named: the girls for Ladies In, Men Sashay.
  | "arm-turn" | "ladies-in-men-sashay" | "dosado-to-a-wave"
  // On the older charts, and out of the 2026 program: {@link OLDER}. In a Walk and Dodge it's whoever walks who's named, or nobody if they're in waves or columns.
  | "walk-and-dodge" | "turn-thru" | "left-turn-thru" | "eight-chain-thru" | "spin-chain-thru" | "dixie-style"
  | "do-paso" | "walk-around-the-corner" | "see-saw"
  // To a thar, by way of an Allemande Left and the next by the right if they aren't on the Grand circle already; and what goes on from one.
  | "allemande-thar" | "wrong-way-thar" | "slip-the-clutch" | "shoot-the-star" | "shoot-the-star-full-around"
  // Only from a promenade that's still going.
  | "backtrack"
  // The Plus program: {@link PLUS}.
  | "acey-deucey" | "explode-the-wave" | "trade-the-wave" | "fan-the-top" | "chase-right" | "and-roll"
  | "grand-swing-thru" | "follow-your-neighbor" | "triple-scoot" | "track-2" | "linear-cycle" | "peel-off" | "peel-the-top" | "explode-and" | "load-the-boat" | "crossfire" | "coordinate" | "dixie-grand" | "and-spread" | "diamond-circulate" | "flip-the-diamond" | "cut-the-diamond"
  | "all-8-spin-the-top" | "ping-pong-circulate" | "relay-the-deucey" | "spin-chain-the-gears" | "spin-chain-and-exchange-the-gears" | "teacup-chain";
/** Quarters of the way round. */
export type Gone = 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5;
export interface SquareCall {
  readonly call: SquareCallId;
  readonly who: Who;
  /** Square Thru's hands, and Left Square Thru's; and how many quarters to circle, to turn a star, for the heads or the sides to promenade, or to turn by the arm; and how many hands of an Eight Chain Thru, all eight if it isn't said. */
  readonly count?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  /** The way the first couple goes, in First Couple Go Left (or Right), Next Couple Go the other: left if it isn't said. The way a Sweep a Quarter circles, and the hand of an Arm Turn: always there. The way a circle's going when some of it sashay: left if it isn't said. `left` is the left-handed one of a Step to a Wave, a Touch a Quarter or a Dosado, which are by the right if it isn't said. */
  readonly way?: "left" | "right";
  /** Where a Separate ends, if it isn't in a line; `count` is how many they go around. And `walking` is a promenade of any kind that they don't turn in from: "keep walking". */
  readonly into?: "middle" | "walking";
  /** Which way everybody turns a quarter at the end of a Tag the Line: in and out are of the set. Nothing if it isn't said. */
  readonly face?: "in" | "out" | "left" | "right";
  /** Who to Swing, or to turn by the arm face to face. Nothing is whoever they're facing on the Grand circle, and their partner anywhere else. */
  readonly with?: "partner" | "corner";
  /** How many quarters a thar's star had gone round before it, while they waited, or they'd gone on round in a promenade: a star the way it backs up, counterclockwise, or clockwise in a wrong way one. Nobody says it, but it's where the call starts from, so it's kept with it. Only two circles going opposite ways have halves: that's as often as everybody's passing somebody. */
  readonly on?: Gone;
  /** Which way each of them rolls, in {@link DANCERS}' order: the way they were turning as the call before ended, or `-` for nobody who wasn't. Always there for an & Roll, which nobody could dance without it. */
  readonly rolls?: string;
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
    | "split"
    /** A quarter by the hand they have; three quarters by it; and those on the ends meanwhile, a quarter round the outside. */
    | "hinge" | "cast" | "orbit"
    /** Couples, each as one: a quarter round the couple they're in line with; and three quarters round, away from the middle of their line. */
    | "couples-hinge" | "cast-couple"
    /** Ahead, half round each other by the hand, and back; and round into the place one of those has left. */
    | "scoot" | "flip"
    /** The first of each pair goes ahead and round to be in front of the second, or behind. In a cross fold, or a cross run, that's somebody further along. */
    | "fold" | "cross-fold" | "cross-run"
    /** Across a wave to face the others as couples: the ends lead, and the centers follow them. */
    | "recycle"
    /** Up between two who've moved apart to let them in. */
    | "step-in"
    /** A quarter, each on the spot: in to the middle of their line, or whichever way they're told. */
    | "face-in"
    /** Two facing, by both hands, half round to the left: each where the other was, and facing still. */
    | "single-circle"
    /** All eight hand in hand round the set. */
    | "ring"
    /** A step ahead and back again, hands joined. */
    | "balance"
    /** Four of them, that hand in the middle, walking round it. Each is with whoever's across it. */
    | "hand-star"
    /** Three steps up to the middle, and three back. */
    | "up-and-back"
    /** Couples side by side round the outside of the set, and in to the middle while they go by. */
    | "promenade-out" | "let-by"
    /** Four couples with the inside hands in a star. */
    | "star-promenade"
    /** One behind another round the set, and four of them round the inside of it. */
    | "file" | "file-inside"
    /** Four steps along a side of their own quarter of the set. */
    | "grand-square"
    /** Round each other by the right, on the spot, and open out side by side. */
    | "swing"
    /** In to the middle and out again while the others go by behind. */
    | "step-in-and-out" | "sashay"
    /** Each round forward to where the other was, over whoever's between them. */
    | "trade-over"
    /** Across to the place beside them, still facing the way they were. */
    | "dodge"
    /** All the way round each other going forward, `hand` the shoulder they keep to each other, with no hands. */
    | "walk-around"
    /** Out of a thar's arms and forward a quarter of the way round: the four in the star one way, with their hands still in it, and the four outside the other. */
    | "slip"
    /** Each by themselves, a small half circle away from the middle of the set, to go the other way; and what the rest do if it's half of them, on round inside. */
    | "backtrack" | "walk-on"
    /** A step ahead out of a wave, and a quarter in to face whoever's done the same beside them; and half round the middle of the four of them, clockwise, the first of each pair going all the way round to face as they were. */
    | "explode" | "chase"
    /** Three quarters round on the spot, a small circle by the side of whoever's beside them, `hand` the way they turn. */
    | "loop"
    /** Ahead and round to come back the other way: one behind another round the outside of those who go the other way, or round the inside; and away from the middle, whoever's in front to the end of a line and whoever's behind to the center. `hand` is the way they turn. */
    | "track" | "peel"
    /** The first of each pair folds in behind the second, and they go by the two who are coming, one behind the other, and round to face back side by side. `hand` is the way they turn. */
    | "cycle"
    /** Load the Boat: round the outside past three others to the far side; and through to the other line, out to the side, half round whoever's beside them there, and through again. `hand` is the way they turn. */
    | "round-outside" | "load"
    /** Half round each other by the hand, and a step ahead out of it. */
    | "trade-ahead"
    /** On round their columns a place and a half; half round by the hand, for the three pairs who have somebody then; and those in the very middle walk out to the ends, where the two who had nobody come round to the others. */
    | "coordinate"
    /** The first of each pair slides out along the line in front of the second, who slides in; facing each other if they face opposite ways. */
    | "spread"
    /** On round a diamond to the next place in it, `hand` the way they turn; and the points of one in to each other, and half round. */
    | "diamond" | "slide-trade"
    /** The four in the star of a thar three quarters round it, walking ahead by that hand, and the four outside a quarter round to meet them. */
    | "spin-star"
    /** Half as far as a Circulate, round the outside of a six-hand wave. */
    | "half-circulate"
    /** Four in a star of their own, three quarters round; and out of it one behind another, whoever's first in {@link CallPart.alone} leading, round the outside of the other star, to a wave there. */
    | "gear" | "exchange"
    /** A Teacup Chain's two ladies round the middle by that hand and out to the next man, and the other two on to theirs round the outside. */
    | "cup-star" | "cup-walk";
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
  /** How many quarters the boys or the girls have gone round in a star they're still in, with any before this one. {@link legalNow} says, as it's what knows. */
  readonly round?: number;
  /** Who each of those in the star picks up in a Star Promenade, as they stood when the star began: left out if it's neither. */
  readonly picksUp?: "partner" | "corner";
}

type Pairs = readonly (readonly [SquareDancer, SquareDancer])[];
type Moved = Partial<Record<SquareDancer, Placement>>;
const move = (set: SquareSet, moved: Moved): SquareSet => ({ ...set, ...moved });

/** On one of the lines through the middle: only a tag's center wave is. */
const onMiddle = (p: Placement): boolean => p.x === 0 || p.y === 0;
const TAGS: ReadonlySet<FormationId> = new Set<FormationId>(["rh-quarter-tag", "lh-quarter-tag", "rh-three-quarter-tag", "lh-three-quarter-tag"]);
const isCenter = (p: Placement): boolean => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1;
/** Who's called, or null if the words don't name four people here. */
function called(set: SquareSet, who: Who): readonly SquareDancer[] | null {
  if (who === "all" || who === "couples") return DANCERS;
  if (who === "boys" || who === "girls") return DANCERS.filter((key) => isBoy(key) === (who === "boys"));
  // Heads are whoever's standing where couples 1 and 3 do: after an Allemande from the wrong corner a girl can be in another couple.
  if (who === "heads" || who === "sides") return DANCERS.filter((key) => (Math.abs(set[key].y) === 3) === (who === "heads"));
  const formation = formationOf(set);
  const tagged = formation !== null && TAGS.has(formation);
  // End to end, they're the centers of each four.
  const tidal = formation !== null && TIDAL.has(formation);
  const centers = DANCERS.filter((key) => (tidal ? Math.abs(inFour(set, key).long) === 1 : tagged ? onMiddle(set[key]) : isCenter(set[key])));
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
  if ([...middles.values()].includes(null)) return null;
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
const BOXES: ReadonlySet<FormationId> = new Set<FormationId>(["rh-quarter-box", "lh-quarter-box"]);
const INVERTED: ReadonlySet<FormationId> = new Set<FormationId>(["inverted-lines-ends-in", "inverted-lines-ends-out"]);
const TIDAL: ReadonlySet<FormationId> = new Set<FormationId>(["rh-tidal-wave", "lh-tidal-wave", "rh-tidal-two-faced-line", "lh-tidal-two-faced-line"]);
const TIDAL_LINES: ReadonlySet<FormationId> = new Set<FormationId>(["rh-tidal-two-faced-line", "lh-tidal-two-faced-line"]);
const TIDAL_WAVES: ReadonlySet<FormationId> = new Set<FormationId>(["rh-tidal-wave", "lh-tidal-wave"]);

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
  // The heads or the sides from home, or a couple who are facing out already.
  if ((formation !== "squared-set" && !facingOut(set, keys)) || (count !== 1 && count !== 2)) return null;
  const others = othersThan(keys);
  const draft = (beats: number, after: SquareSet, room: boolean): readonly Draft[] =>
    [{ figure: "separate", pairs: [], alone: keys, ...(room ? { also: [{ figure: "make-room", hand: "none", pairs: [], alone: others }] } : {}), beats, after }];
  if (formation === "trade-by") {
    // Round the one behind them, and on to that end of the line.
    if (count !== 1 || into !== undefined) return null;
    const inX = ahead(set[keys[0] ?? "1b"])?.y === 0;
    return draft(6, move(set, Object.fromEntries(keys.map((key) => [key, facingIn(set[key], inX, 1, 3 * (inX ? set[key].y : set[key].x))]))), false);
  }
  if ((formation !== "inverted-square" && formation !== "squared-set") || keys.length !== 4) return null;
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

/** What the four in a 1/4 box can do, by the hands they have. The couples outside stand still. */
function fromBox(set: SquareSet, call: SquareCallId, who: Who, way: SquareCall["way"], count: number): readonly Draft[] | null {
  const four = DANCERS.filter((key) => isCenter(set[key]));
  const pairs = pairsBy(four, (key) => four.find((k) => nextTo(set, key).includes(k)) ?? null);
  /* v8 ignore next -- they're always hand in hand */
  if (pairs === null) return null;
  if (call === "run") {
    // The boys or the girls who are in it: their own partners outside have nobody to run round.
    const runs = pairs.map(([a, b]) => (isBoy(a) === (who === "boys") ? [a, b] as const : [b, a] as const));
    return who === "boys" || who === "girls" ? [{ figure: "run", pairs: runs, beats: 4, after: swap(set, runs, (key) => set[key].facing + (runs.some(([a]) => a === key) ? 180 : 0)) }] : null;
  }
  if (who !== "centers") return null;
  const hand = handOf(formationOf(set) ?? "rh-quarter-box");
  const half = halfRound(set, pairs);
  if (call === "trade") return [{ figure: "wave-turn", hand, pairs, beats: 3, after: half }];
  if (call === "arm-turn") return way === hand && (count === 2 || count === 4) ? [{ figure: "wave-turn", hand: way, pairs, beats: 2 * count, after: count === 4 ? set : half }] : null;
  const ins = four.filter((key) => !facingOut(set, [key]));
  if (call === "circulate") return [{ figure: "circulate", pairs: [], alone: four, beats: 4, after: move(set, Object.fromEntries(four.map((key) => {
    // Ahead a place, or from the end of the box across it to come back.
    const p = set[key];
    const on = ahead(p) ?? { x: 0, y: 0 };
    return [key, ins.includes(key) ? at({ x: p.x + 2 * on.x, y: p.y + 2 * on.y }, p.facing) : half[key]];
  }))) }];
  if (call !== "scoot-back") return null;
  const meet = pairsBy(ins, (key) => ins.find((k) => k !== key) ?? null);
  return meet && [{ figure: "scoot", hand, pairs: meet, also: [{ figure: "flip", hand: "none", pairs: [], alone: four.filter((key) => !ins.includes(key)) }], beats: 6, after: half }];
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
/** Swing Thru by the center wave of a tag, whichever hand its ends have: those who can turn half by the `first`, and then those who can by the other. */
function swingInWave(set: SquareSet, keys: readonly SquareDancer[], first: "right" | "left"): readonly Draft[] {
  const turn = (from: SquareSet, hand: "right" | "left"): Draft => {
    const pairs = keys.flatMap((key) => { const other = nextTo(from, key).find((k) => handTo(from, key, k) === hand); return other !== undefined && key < other ? [[key, other] as const] : []; });
    return { figure: "wave-turn", hand, pairs, beats: 3, after: halfRound(from, pairs) };
  };
  const half = turn(set, first);
  return [half, turn(half.after, first === "right" ? "left" : "right")];
}
/** Facing couples up to a wave, or facing lines to a tidal one. */
function stepUp(set: SquareSet, formation: FormationId, keys: readonly SquareDancer[], hand: "right" | "left"): Draft | null {
  const pairs = formation === "eight-chain-thru" || formation === "facing-lines" ? facingPairs(set, keys) : null;
  return pairs && { figure: "step-to-wave", hand, pairs, beats: 2, after: formation === "facing-lines" ? toCenterWave(set, keys, hand) : toWaves(set, hand) };
}
/** Swing Thru in each wave of four: those who can turn half by the `first` hand, and then those who can by the other. In a right-hand wave the ends and centers have right hands, and the centers left. */
function swingInFours(set: SquareSet, wave: "right" | "left", first: "right" | "left"): readonly Draft[] | null {
  const turn = (from: SquareSet, hand: "right" | "left"): Draft | null => {
    const middle = DANCERS.filter((key) => Math.abs(inFour(from, key).long) === 1);
    const pairs = hand === wave ? pairsBy(DANCERS, (key) => halfOf(from, key)) : pairsBy(middle, (key) => middle.find((k) => k !== key && inFour(from, k).four === inFour(from, key).four) ?? null);
    return pairs && { figure: "wave-turn", hand, pairs, beats: 3, after: halfRound(from, pairs) };
  };
  const one = turn(set, first);
  const two = one && turn(one.after, first === "right" ? "left" : "right");
  return one && two && [one, two];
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

/**
 * Somebody's place in their own line or wave of four: `long` along it from its middle (3, 1, -1 or -3), and `four`, which of the two fours, 1
 * or -1. Two fours stand side by side, or end to end in a tidal one, and `inX` is whether the lines run along x.
 */
interface InFour { readonly long: number; readonly four: 1 | -1; readonly inX: boolean; readonly tidal: boolean; readonly facing: Degrees }
function inFour(set: SquareSet, key: SquareDancer): InFour {
  const tidal = DANCERS.some((k) => Math.max(Math.abs(set[k].x), Math.abs(set[k].y)) === 7);
  const inX = tidal ? set[key].y === 0 : alongX(set);
  const { x, y, facing } = set[key];
  const [long, across] = inX ? [x, y] : [y, x];
  const four = (tidal ? long : across) > 0 ? 1 : -1;
  return { long: tidal ? long - 4 * four : long, four, inX, tidal, facing };
}
/** Back on the floor from there. */
function fromFour({ long, four, inX, tidal, facing }: InFour): Placement {
  const [along, across] = tidal ? [long + 4 * four, 0] : [long, four];
  return at(inX ? { x: along, y: across } : { x: across, y: along }, facing);
}
/** Each four turned a quarter about its own middle, by `way` (1 is to the left): side by side comes out end to end, and the other way about. `long` is how far along the line they were by then. */
const fourTurned = (p: InFour, way: 1 | -1): InFour => ({ ...p, inX: !p.inX, tidal: !p.tidal, long: p.inX ? way * p.long : -way * p.long, facing: p.facing + 90 * way });
/** Whoever they're with in their own half of a line, wave or column. */
function halfOf(set: SquareSet, key: SquareDancer): SquareDancer | null {
  const formation = formationOf(set);
  if (formation === null || !TIDAL.has(formation)) return halfWith(set, key);
  const me = inFour(set, key);
  return DANCERS.find((k) => { const o = inFour(set, k); return o.four === me.four && Math.sign(o.long) === Math.sign(me.long) && k !== key; }) ?? null;
}
/** Each two in a half of a wave, or side by side in a column, turned by the hand they have: `quarters` of the way round, to the left if that's more than nothing. */
function pairsTurned(set: SquareSet, pairs: Pairs, quarters: 1 | -1 | 3 | -3): SquareSet {
  const [way, facing] = [quarters === 1 || quarters === -3 ? 1 : -1, 90 * quarters];
  const formation = formationOf(set);
  const columns = formation !== null && COLUMNS.has(formation);
  return move(set, Object.fromEntries(pairs.flat().map((key) => {
    const p = set[key];
    if (columns) {
      // From across the column to along it: each two take twice the room they had, all in one wave.
      const inX = alongX(set);
      const [long, across] = inX ? [p.x, p.y] : [p.y, p.x];
      const along = 2 * long + (inX ? -way : way) * across;
      return [key, at(inX ? { x: along, y: 0 } : { x: 0, y: along }, p.facing + facing)];
    }
    const { long, four, inX, tidal } = inFour(set, key);
    const off = (inX ? way : -way) * (long - 2 * Math.sign(long));
    // Side by side, the fours close up into one column of twos, and end to end each two is a rank of it.
    const [rank, across] = tidal ? [(2 * Math.sign(long) + 4 * four) / 2, off] : [2 * four + off, Math.sign(long)];
    return [key, at(inX === tidal ? { x: rank, y: across } : { x: across, y: rank }, p.facing + facing)];
  })));
}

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

/** Each half of a tidal line's fours bent to face the other: two couples facing, end to end with the other two. */
const bendTidal = (set: SquareSet): SquareSet => each((key) => {
  const me = inFour(set, key);
  const side = Math.sign(me.long);
  const mate = halfOf(set, key);
  const facing = me.inX ? (side < 0 ? 0 : 180) : side < 0 ? 90 : 270;
  const left = (me.inX ? -side : side) * (mate !== null && onLeftOf(set, key, mate) ? 1 : -1);
  return place(me.inX, 2 * me.four + side, left, facing);
});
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
/** Wheel and Deal from lines that face one way: the couple on the right half round in front of the other, who step forward first and come round behind them. */
function wheelInFront(set: SquareSet): SquareSet {
  const inX = alongX(set);
  return each((key) => {
    const p = set[key];
    const [long, line] = inX ? [p.x, p.y] : [p.y, p.x];
    const way = ahead(p) ?? { x: 0, y: 0 };
    const on = inX ? way.y : way.x;
    return place(inX, Math.abs(long) === 1 ? long : -Math.sign(long), 2 * line + (onLeftOfMiddle(p) ? on : -on), p.facing + 180);
  });
}
/** Wheel and Deal in a tidal line, each four by themselves: two couples facing, side by side with the other two. */
const wheelTidal = (set: SquareSet): SquareSet => each((key) => {
  const p = set[key];
  const way = ahead(p) ?? { x: 0, y: 0 };
  const long = p.x + p.y;
  const middle = 4 * Math.sign(long);
  const along = middle / 2 + (Math.abs(long - middle) === 1 ? long - middle : -Math.sign(long - middle));
  return at(p.y === 0 ? { x: along, y: way.y } : { x: way.x, y: along }, p.facing + 180);
});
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
/** How many quarters counterclockwise it is to every boy's own home from here, all the way round if they're there; null if it isn't the same for all of them. */
function toHome(set: SquareSet): number | null {
  const slots = each((key) => slotOf(set[key]) ?? -1);
  const quarters = ((homeSlot("1b") - slots["1b"]) / 2 + 8) % 4;
  return DANCERS.some((key) => slots[key] < 0 || (isBoy(key) && (slots[key] + 2 * quarters) % 8 !== homeSlot(key))) ? null : quarters === 0 ? 4 : quarters;
}
/** The same square so many quarters further round. */
const roundTo = (set: SquareSet, quarters: number): SquareSet => (quarters % 4 === 0 ? set : each((key) => at(spot((slotOf(set[key]) ?? 0) + 2 * quarters), set[key].facing + 90 * quarters)));
/** On the circle, from these slots, ready to go: boys counterclockwise, or with `way` -1 clockwise. */
const circled = (slots: Slots, way: 1 | -1 = 1): SquareSet => each((key) => along(slots[key], isBoy(key) === (way === 1) ? 1 : -1));

function drafts(set: SquareSet, { call, who, count = call === "eight-chain-thru" ? 8 : 4, way, into, face, with: whom, rolls }: SquareCall): readonly Draft[] | null {
  if (call === "and-roll") {
    // Plus Definitions, p. 2: a quarter more on the spot, for whoever was turning.
    const turning = DANCERS.filter((_, i) => rolls?.[i] === "l" || rolls?.[i] === "r");
    return who !== "all" || rolls?.length !== DANCERS.length || turning.length === 0 ? null : [{ figure: "face-in", pairs: [], alone: turning, beats: 2, after: move(set, Object.fromEntries(turning.map((key) => [key, turned(set[key], rolls[DANCERS.indexOf(key)] === "l" ? 90 : -90)]))) }];
  }
  const formation = formationOf(set);
  const keys = called(set, who);
  if (keys === null || formation === null) return null;
  if (into === "walking" && isOpposed(formation)) { const facing = meeting(set); return facing && drafts(facing, { call, who, into }); }
  if (into === "walking") return who === "all" && WALKS.has(call) ? keepWalking(set, formation, call) : null;
  if (isOpposed(formation)) return who === "all" ? fromOpposed(set, { call, who, count, ...(way === undefined ? {} : { way }), ...(whom === undefined ? {} : { with: whom }) }) : null;
  if (WALKING.has(formation)) return who === "all" ? fromWalking(set, call) : call === "backtrack" && (who === "boys" || who === "girls") ? backtrackBy(set, keys) : null;
  if (call === "backtrack") return null;
  if (formation === "thar" || formation === "wrong-way-thar") return who === "all" ? isPlus(call) ? plus(set, formation, call) : fromThar(set, formation, call) : null;
  if (call === "and-spread") return who === "all" ? spread(set, formation) : null;
  if (call === "teacup-chain") return who === "heads" || who === "sides" ? teacup(set, formation, who) : null;
  if (isPlus(call)) return who === "all" ? plus(set, formation, call, way) : null;
  if (isTharred(call)) return who === "all" && (call === "allemande-thar" || call === "wrong-way-thar") ? toThar(set, formation, call) : null;
  if (call === "ladies-in-men-sashay") {
    // Those who don't step in go on the way the circle's going, behind one of those who do. That leaves everybody with somebody new.
    const slots = who === "girls" || who === "boys" ? inCircle(set) : null;
    if (slots === null || DANCERS.some((key) => slots[key] % 2 !== (isBoy(key) ? 0 : 1))) return null;
    const by = way === "right" ? 2 : -2;
    return [{ figure: "sashay", pairs: [], alone: othersThan(keys), also: [{ figure: "step-in-and-out", hand: "none", pairs: [], alone: keys }], beats: 4, after: each((key) => inward(slots[key] + (keys.includes(key) ? 0 : by))) }];
  }
  // All eight in one circle; any other's a Circle Four, below.
  if ((call === "circle-left" || call === "circle-right") && who === "all" && (["squared-set", "circle", "facing-lines"] as readonly FormationId[]).includes(formation)) {
    // Lines bend round to a circle as they go: whoever's in the middle of one steps back to where a square has them.
    const slots = each((key) => { const { x, y } = set[key]; const middle = Math.abs(x) === 1 && Math.abs(y) === 1; return slotOf(at(!middle ? { x, y } : alongX(set) ? { x, y: 3 * y } : { x: 3 * x, y }, 0)) ?? 0; });
    // To the left is clockwise.
    return [{ figure: "ring", pairs: [], alone: DANCERS, beats: 4 * count, after: each((key) => inward(slots[key] + (call === "circle-left" ? -2 : 2) * count)) }];
  }
  if (formation === "circle" && call === "forward-and-back" && who === "all") return [{ figure: "up-and-back", pairs: [], alone: DANCERS, beats: 8, after: set }];
  if (formation === "circle") {
    if (isHalf(who)) return drafts(squaredFrom(set), { call, who, count, ...(way === undefined ? {} : { way }), ...(into === undefined ? {} : { into }) });
    if (call !== "allemande-left" && call !== "alamo-style" && call !== "single-file-promenade" && call !== "swing" && call !== "arm-turn" && call !== "rollaway" && call !== "half-sashay" && !isAround(call)) return null;
    if (call === "rollaway" || call === "half-sashay") {
      // As a square would, and they're still in their circle.
      const square = who === "all" ? drafts(squaredFrom(set), { call, who }) : null;
      return square && square.map((draft) => ({ ...draft, after: each((key) => inward(slotOf(draft.after[key]) ?? 0)) }));
    }
  }
  if (call === "forward-and-back") {
    // Eight beats, as the older timing has it for lines that aren't close together already: three steps each way, and a touch.
    const whole = who === "all" && (formation === "squared-set" || formation === "facing-lines");
    return whole || ((who === "heads" || who === "sides") && formation === "squared-set") ? [{ figure: "up-and-back", pairs: [], alone: keys, beats: 8, after: set }] : null;
  }
  // Up and back, in whatever wave they're in.
  if (call === "balance") return who === "all" && isStandard(call, formation) ? [{ figure: "balance", pairs: [], alone: DANCERS, beats: 4, after: set }] : null;
  if (call === "alamo-style") {
    // An Allemande Left that stops with the boys facing in, and keeps hold: with the left hand for the corner, and the right for the next one.
    const left = formation === "alamo-ring" ? null : drafts(set, { call: "allemande-left", who });
    const slots = left?.[0] && onCircle(left[0].after);
    return left?.[0] && slots ? [{ ...left[0], beats: 4, after: inRing({ slots, facingIn: each(isBoy) }) }] : null;
  }
  const ring = ringOf(set);
  if (ring !== null) {
    if (who !== "all" || (call === "arm-turn" && whom !== undefined)) return null;
    if (call === "swing-thru" || call === "left-swing-thru") {
      const [first, second] = call === "swing-thru" ? ["right", "left"] as const : ["left", "right"] as const;
      const half = ringHalf(ring, first);
      return [
        { figure: "wave-turn", hand: first, pairs: ringPairs(ring, first), beats: 3, after: inRing(half) },
        { figure: "wave-turn", hand: second, pairs: ringPairs(half, second), beats: 3, after: inRing(ringHalf(half, second)) },
      ];
    }
    if (call === "arm-turn" && way !== undefined && (count === 2 || count === 4)) {
      const pairs = ringPairs(ring, way);
      return [{ figure: "wave-turn", hand: way, pairs, beats: 2 * count, after: count === 4 ? set : inRing(ringHalf(ring, way)) }];
    }
    if (call !== "allemande-left" && call !== "allemande-right") return null;
    // Round by the hand they have there, and on to the circle; or half round further, if the boys are where the girls would be on it.
    const hand = call === "allemande-left" ? "left" : "right";
    const { slots } = ring.slots["1b"] % 2 === 0 ? ring : ringHalf(ring, hand);
    return [{ figure: "arm-turn", hand, pairs: ringPairs(ring, hand), beats: 8, after: circled(slots, hand === "left" ? 1 : -1) }];
  }
  const fromHome = formation === "squared-set";
  if (call === "ladies-chain" && who === "girls") {
    // All four of them, half round in a star.
    const pairs = fromHome ? pairsBy(keys, (key) => keys.find((other) => set[other].x === -set[key].x && set[other].y === -set[key].y) ?? null) : null;
    if (pairs === null) return null;
    const starred = straightOn(set, pairs);
    const turning = DANCERS.filter(isBoy).map((boy) => [boy, besideOf(set, boy)] as const).flatMap(([boy, own]) => pairs.flatMap(([a, b]) => (a === own ? [[boy, b] as const] : b === own ? [[boy, a] as const] : [])));
    return [{ figure: "star", hand: "right", pairs, beats: 4, after: starred }, { figure: "courtesy-turn", hand: "left", pairs: turning, beats: 4, after: halfTurned(set, pairs) }];
  }
  if (call === "grand-square") {
    if (!fromHome || (who !== "heads" && who !== "sides")) return null;
    // Each round the sides of their own quarter, four steps to a side and a quarter turn between: those who don't face their partner go straight in first. Then back the way they came.
    const path = (key: SquareDancer): readonly Placement[] => {
      const { x, y } = set[key];
      const [sx, sy] = [Math.sign(x), Math.sign(y)];
      // Facing the middle along each way, a side is walked forward toward it, and backed away along from it.
      const alongSide = (px: number, py: number, inX: boolean) => at({ x: px, y: py }, inX ? (sx < 0 ? 0 : 180) : sy < 0 ? 90 : 270);
      const [middle, corner] = [[sx, sy], [3 * sx, 3 * sy]] as const;
      const across = Math.abs(y) === 3 ? [3 * sx, sy] as const : [sx, 3 * sy] as const;
      const inY = Math.abs(y) === 3;
      return keys.includes(key)
        ? [alongSide(...corner, inY), alongSide(...across, !inY), alongSide(...middle, inY), alongSide(x, y, !inY)]
        : [alongSide(...middle, !inY), alongSide(...across, inY), alongSide(...corner, !inY), alongSide(x, y, inY)];
    };
    const paths = each(path);
    // The second half is the first backwards: the same sides, facing the same way along each. At the end of it everybody faces in.
    const after = (key: SquareDancer, n: number): Placement => {
      const mine = paths[key];
      if (n < 4) return mine[n] ?? set[key];
      return n === 7 ? set[key] : { ...(mine[6 - n] ?? set[key]), facing: (mine[7 - n] ?? set[key]).facing };
    };
    return [0, 1, 2, 3, 4, 5, 6, 7].map((n): Draft => ({ figure: "grand-square", pairs: [], alone: DANCERS, beats: 4, after: each((key) => after(key, n)) }));
  }
  if (call === "star-promenade") {
    // Four boys with their left hands in already, each with the girl beside him; or four girls with their right, each with the boy beside her, and that's the wrong way round. To his own home either way, backing out there.
    const quarters = (who === "boys" || who === "girls") && fromHome && areNormal(set, DANCERS) ? toHome(set) : null;
    const pairs = quarters === null ? null : couples(set, DANCERS);
    if (quarters === null || pairs === null) return null;
    const far = who === "boys" || quarters === 4 ? quarters : 4 - quarters;
    return [{ figure: "star-promenade", hand: who === "boys" ? "left" : "right", pairs: leftFirst(set, pairs), beats: 3 * far + 4, after: roundTo(set, quarters) }];
  }
  if (call === "single-file-promenade") {
    // Everybody home, one behind another; or the boys or the girls once round the inside.
    if ((who === "boys" || who === "girls") && fromHome) {
      const slots = each((key) => slotOf(set[key]) ?? 0);
      const pairs = pairsBy(keys, (key) => bySlot(slots, slots[key] + 4));
      return pairs === null || pairs.flat().some((key) => !keys.includes(key)) ? null : [{ figure: "file-inside", pairs, beats: 8, after: set }];
    }
    const quarters = who === "all" && (fromHome || formation === "circle") ? toHome(set) : null;
    return quarters === null ? null : [{ figure: "file", pairs: [], alone: DANCERS, beats: 4 * quarters, after: roundTo(squaredFrom(set), quarters) }];
  }
  if (isStar(call) && (who === "boys" || who === "girls")) {
    // In from home, and out again to the same place in the square, or that much further round it.
    const slots = fromHome ? each((key) => slotOf(set[key]) ?? 0) : null;
    const pairs = slots && pairsBy(keys, (key) => bySlot(slots, slots[key] + 4));
    if (slots === null || pairs === null || pairs.flat().some((key) => !keys.includes(key))) return null;
    const by = (call === "right-hand-star" ? -1 : 1) * count;
    return [{ figure: "hand-star", hand: call === "right-hand-star" ? "right" : "left", pairs, beats: 2 * count, after: move(set, Object.fromEntries(keys.map((key) => [key, at(spot(slots[key] + 2 * by), set[key].facing + 90 * by)]))) }];
  }
  // Heads and sides are how you call half a square, whichever way they face; centers and outsides, half of the others.
  const inSquare = fromHome || formation === "inverted-square" || formation === "out-facing-square";
  if ((who === "heads" || who === "sides") !== (inSquare && who !== "all")) return null;
  if (who === "couples" && call !== "circulate") return null;

  if (call === "arm-turn" && whom !== undefined) {
    // Face to face how far they turn comes from who they turn to next, and here that's settled: from his partner a boy goes on to his corner, and from his corner to his partner.
    if (who !== "all" || count !== 4) return null;
    // A partner by the left goes on to a star or a chain, so it isn't settled.
    if (whom === "corner" && way === "left") return formation === "lh-parallel-waves" ? null : drafts(set, { call: "allemande-left", who });
    if (way !== "right") return null;
    if (whom === "partner" && formation === "rlg-circle") return drafts(set, { call: "allemande-right", who });
    const slots = formation === "rlg-circle" ? onCircle(set, -1) : formation === "squared-set" || formation === "circle" ? each((key) => slotOf(set[key]) ?? 0) : null;
    if (slots === null || DANCERS.some((key) => slots[key] % 2 !== (isBoy(key) ? 0 : 1))) return null;
    const next = whom === "partner" ? 1 : -1;
    const pairs = pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? next : -next)));
    return pairs && [{ figure: "arm-turn", hand: "right", pairs, beats: 8, after: circled(slots, whom === "partner" ? -1 : 1) }];
  }
  if (call === "allemande-left") {
    // Definition 6, cases 1 and 2: from an Eight Chain Thru they're facing already; from the others they turn to face first.
    if (who !== "all" || !(["squared-set", "eight-chain-thru", "lines-facing-out", "trade-by", "lh-parallel-waves", "rlg-circle", "circle"] as readonly FormationId[]).includes(formation)) return null;
    // From a Trade By the centers turn who they face, and the outsides the one beside them.
    const ready = formation === "lh-parallel-waves" ? inHand(set, "left") : set;
    // On the circle it's whoever they're facing, so only with the boys going clockwise.
    const slots = formation === "rlg-circle" ? onCircle(set, -1) : ready && round(ready, formation === "trade-by" ? 1 : 0);
    const pairs = slots && pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? -1 : 1)));
    return slots === null || pairs === null ? null : [{ figure: "arm-turn", hand: "left", pairs, beats: 8, after: circled(slots) }];
  }
  if (call === "allemande-right") {
    // An Allemande Left in the mirror: whoever a Right and Left Grand would start with, turned by the right, and back to their own spot to face the one behind them.
    const wave = formation === "rh-parallel-waves" ? inHand(set, "right") : null;
    const slots = who !== "all" ? null : formation === "eight-chain-thru" ? round(set, 1) : wave !== null ? round(wave, 1) : onCircle(set);
    const pairs = slots && pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? 1 : -1)));
    return slots === null || pairs === null ? null : [{ figure: "arm-turn", hand: "right", pairs, beats: 8, after: circled(slots, -1) }];
  }
  if (call === "single-circle-to-a-wave") {
    // Half round to the left puts each where the other was, and then it's a Step to a Wave.
    const pairs = facingPairs(set, keys);
    const half = pairs && swap(set, pairs, (key) => set[key].facing + 180);
    const wave = half && drafts(half, { call: "ocean-wave", who });
    return pairs && half && wave && [{ figure: "single-circle", pairs, beats: 2, after: half }, ...wave];
  }
  if (call === "wrong-way-grand") {
    // The Grand with the boys going clockwise. It's still the right hand first.
    const slots = who === "all" ? onCircle(set, -1) : null;
    if (slots === null) return null;
    const step = (n: number) => each((key) => mod8(slots[key] - (isBoy(key) ? n : -n)));
    return [0, 1, 2, 3].map((n): Draft => {
      const now = step(n);
      const pairs = pairsBy(DANCERS, (key) => bySlot(now, now[key] - (isBoy(key) ? 1 : -1))) ?? [];
      return { figure: "pull-by", hand: n % 2 === 0 ? "right" : "left", pairs, beats: n === 0 || n === 3 ? 3 : 2, after: circled(step(n + 1), -1) };
    });
  }
  if (isAround(call)) return who === "all" ? partnersAndCorners(set, formation, call) : null;
  if (call === "weave-the-ring") {
    // A Right and Left Grand with no hands. From a wave they have one, and CALLERLAB advises against that.
    const grand = formation === "rh-parallel-waves" ? null : drafts(set, { call: "right-and-left-grand", who });
    return grand && grand.map((step): Draft => ({ ...step, hand: "none" }));
  }
  if ((call === "swing" || call === "courtesy-turn") && who === "all" && formation === "eight-chain-thru") {
    // Whoever he's facing, who's his corner as an Allemande Left has it; and out as a couple facing the middle of the set, which is lines.
    const pairs = whom === "partner" ? null : facingPairs(set, DANCERS);
    if (pairs === null || pairs.some(([a, b]) => isBoy(a) === isBoy(b))) return null;
    const inX = alongX(set);
    const after = each((key) => {
      const p = set[key];
      const [side, lane] = inX ? [Math.sign(p.x), Math.sign(p.y)] : [Math.sign(p.y), Math.sign(p.x)];
      const facing = inX ? (side > 0 ? 180 : 0) : side > 0 ? 270 : 90;
      const left = ahead(at(p, facing + 90)) ?? { x: 0, y: 0 };
      const long = 2 * lane + (isBoy(key) ? 1 : -1) * (inX ? left.y : left.x);
      return at(inX ? { x: side, y: long } : { x: long, y: side }, facing);
    });
    return call === "swing" ? [{ figure: "swing", hand: "right", pairs, beats: 8, after }] : [{ figure: "courtesy-turn", hand: "left", pairs: pairs.map(([a, b]) => (isBoy(a) ? [a, b] : [b, a])), beats: 4, after }];
  }
  if (call === "swing" || (call === "courtesy-turn" && formation === "rlg-circle")) {
    // Whoever they're facing on the circle, or their partner, or their corner; and out as a couple facing in, her on his right, where he was.
    if (who !== "all" || (formation !== "rlg-circle" && formation !== "squared-set" && formation !== "circle")) return null;
    // His partner's the next one counterclockwise and his corner the next one clockwise, and on the Grand circle he's only facing one of them.
    const wrong = onCircle(set, -1);
    const facing = formation !== "rlg-circle" ? whom ?? "partner" : wrong === null ? "partner" : "corner";
    if (whom !== undefined && whom !== facing) return null;
    const slots = onCircle(set) ?? wrong ?? each((key) => slotOf(set[key]) ?? 0);
    const pairs = DANCERS.some((key) => slots[key] % 2 !== (isBoy(key) ? 0 : 1)) ? null : pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) === (facing === "partner") ? 1 : -1)));
    if (pairs === null) return null;
    const to = new Map(pairs.flatMap(([a, b]) => { const [boy, girl] = isBoy(a) ? [a, b] : [b, a]; return [[boy, slots[boy]], [girl, mod8(slots[boy] + 1)]] as const; }));
    const after = each((key) => { const slot = to.get(key) ?? 0; return at(spot(slot), 90 * (Math.floor(slot / 2) + 1)); });
    return call === "swing" ? [{ figure: "swing", hand: "right", pairs, beats: 8, after }] : [{ figure: "courtesy-turn", hand: "left", pairs: pairs.map(([a, b]) => (isBoy(a) ? [a, b] : [b, a])), beats: 4, after }];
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
  if ((call === "promenade" || call === "wrong-way-promenade") && fromHome) {
    // Counterclockwise round the outside, or the wrong way, as far as they're told, and all the way if nobody says; everybody together only all the way.
    if (who !== "heads" && who !== "sides" && !(who === "all" && count === 4)) return null;
    const pairs = couples(set, keys);
    const others = othersThan(keys);
    const round = call === "promenade" ? count : -count;
    // The others come in out of the way. After a half or the whole of it they step back; with the couples behind them, they stay.
    const stay = count % 2 === 1;
    const moved = { ...(stay ? comeIn(set, others) : set), ...Object.fromEntries(keys.map((key) => [key, at(spot((slotOf(set[key]) ?? 0) + 2 * round), set[key].facing + 90 * round)])) };
    return pairs && [{ figure: "promenade-out", hand: call === "promenade" ? "none" : "left", pairs: leftFirst(set, pairs), ...(others.length === 0 ? {} : { also: [{ figure: "let-by", hand: "none", pairs: [], alone: others }] }), beats: 4 * count, after: count === 4 ? set : moved }];
  }
  if (call === "wrong-way-promenade") return null;
  if (call === "promenade" && formation === "lh-two-faced-lines") {
    // They're all going round counterclockwise already, two couples on each side of the set, and on home from there if they're in order.
    const pairs = who === "all" ? couples(set, keys) : null;
    if (pairs === null || !areNormal(set, keys)) return null;
    const angle = (two: readonly [SquareDancer, SquareDancer]) => normaliseDeg((Math.atan2(set[two[0]].y + set[two[1]].y, set[two[0]].x + set[two[1]].x) * 180) / Math.PI);
    // How far it is for each boy to his own spot, always some way ahead: the same for all of them but for how they're bunched up.
    const far = pairs.map((two) => { const boy = isBoy(two[0]) ? two[0] : two[1]; return normaliseDeg(90 * (coupleOf(boy) + 2) - angle(two)); });
    if (Math.max(...far) - Math.min(...far) > 60) return null;
    const quarters = Math.max(1, Math.round(far.reduce((a, b) => a + b, 0) / 360));
    const homes = each((key) => { const mate = pairs.find((two) => two.includes(key))?.find((k) => k !== key) ?? key; const boy = isBoy(key) ? key : mate; return { ...spot(homeSlot(boy) + (isBoy(key) ? 0 : 1)), facing: 90 * coupleOf(boy) }; });
    return [{ figure: "promenade-out", pairs: leftFirst(set, pairs), beats: 4 * quarters, after: homes }];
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

  if (call === "turn-thru" || call === "left-turn-thru") return turnThru(set, formation, who, keys, call === "turn-thru" ? "right" : "left");
  if (call === "walk-and-dodge") return walkAndDodge(set, formation, who, keys);
  if (call === "eight-chain-thru") {
    // By the Ocean Wave Rule from a right-hand wave too.
    return who !== "all" ? null : formation === "eight-chain-thru" ? eightChain(set, count) : formation === "rh-parallel-waves" ? eightChain(fromWaves(set), count) : null;
  }
  if (call === "spin-chain-thru") return who === "all" ? spinChain(set, formation) : null;
  if (call === "dixie-style") return dixieStyle(set, formation, who, keys);
  if (BOXES.has(formation)) return fromBox(set, call, who, way, count);
  if (call === "single-hinge" && who !== "all" && who !== "couples") return centersHinge(set, formation, keys);
  const inWaves = WAVES.has(formation);
  const inLines = TWO_FACED.has(formation);
  const middleFour = who === "centers" && (formation === "double-pass-thru" || formation === "trade-by") ? facingPairs(set, keys) : null;
  if (call === "arm-turn" && TAGS.has(formation)) {
    // The four in the wave, by the hand its ends have.
    const pairs = way === handOf(formation) && who === "centers" && (count === 2 || count === 4) ? pairsBy(keys, (key) => nextTo(set, key).find((k) => handTo(set, key, k) === way) ?? null) : null;
    return pairs && way ? [{ figure: "wave-turn", hand: way, pairs, beats: 2 * count, after: count === 4 ? set : halfRound(set, pairs) }] : null;
  }
  if (call === "arm-turn") {
    // Whoever has somebody by that hand in a wave: everybody by the hand its ends have, and the centers by the other.
    if (way === undefined || count === 1 || !(inWaves || TIDAL_WAVES.has(formation) || COLUMNS.has(formation))) return null;
    const middle = DANCERS.filter((key) => Math.abs(inFour(set, key).long) === 1);
    const pairs = way === handOf(formation) ? (who === "all" ? pairsBy(DANCERS, (key) => halfOf(set, key)) : null)
      : who === "centers" && inWaves ? pairsBy(middle, (key) => middle.find((k) => k !== key && inFour(set, k).four === inFour(set, key).four) ?? null) : null;
    if (pairs === null) return null;
    // Three quarters is only everybody's: it leaves waves the other way along the set.
    if (count === 3) return who === "all" && inWaves ? [{ figure: "cast", hand: way, pairs, beats: 6, after: pairsTurned(set, pairs, way === "right" ? -3 : 3) }] : null;
    return [{ figure: "wave-turn", hand: way, pairs, beats: 2 * count, after: count === 4 ? set : halfRound(set, pairs) }];
  }
  if (call === "swing-thru" || call === "left-swing-thru") {
    const first = call === "swing-thru" ? "right" : "left";
    if (who === "centers" && TAGS.has(formation)) return swingInWave(set, keys, first);
    if (call === "swing-thru") {
      if (middleFour !== null) {
        const wave = toCenterWave(set, keys, "right");
        const turns = swingThru(wave, keys);
        return turns && [{ figure: "step-to-wave", hand: "right", pairs: middleFour, beats: 2, after: wave }, ...turns];
      }
    }
    if (who !== "all") return null;
    if (inWaves || TIDAL_WAVES.has(formation)) return swingInFours(set, handOf(formation), first);
    // The Facing Couples Rule: from facing couples they step to a wave first.
    const stepped = stepUp(set, formation, keys, first);
    const rest = stepped && swingInFours(stepped.after, first, first);
    return stepped && rest && [stepped, ...rest];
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
    // A man and a woman, whichever side she's on.
    if (call === "courtesy-turn" && pairs?.some(([a, b]) => isBoy(a) === isBoy(b)) === true) return null;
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
    // Whoever's in front goes out and round to behind whoever's following them.
    if (who !== "all" || (formation !== "double-pass-thru" && formation !== "completed-double-pass-thru")) return null;
    const pairs = DANCERS.filter((key) => isCenter(set[key]) === (formation === "double-pass-thru")).flatMap((key) => {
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
  if (call === "touch-a-quarter" && formation === "rlg-circle") {
    // Each where the other was, and a quarter to the right from along the circle is out for the boys and in for the girls, and to the left it's the other way about.
    const slots = who === "all" ? onCircle(set) : null;
    const to = slots && each((key) => mod8(slots[key] + (isBoy(key) ? 1 : -1)));
    return slots && to && [{ figure: "touch", hand: way ?? "right", pairs: pairsBy(DANCERS, (key) => bySlot(slots, to[key])) ?? [], beats: 2, after: inRing({ slots: to, facingIn: each((key) => isBoy(key) === (way === "left")) }) }];
  }
  if (call === "dosado-to-a-wave") {
    // One smooth motion, so it's six beats where the two of them would be eight.
    const around = drafts(set, { call: "dosado", who });
    const back = around?.at(-1);
    const up = back && drafts(back.after, { call: "ocean-wave", who });
    return around && up ? [...around.map((draft) => (draft.figure === "dosado" ? { ...draft, beats: 4 } : draft)), ...up] : null;
  }
  if (call === "ocean-wave" || call === "touch-a-quarter") {
    // By the right unless the left's asked for. A quarter on from side by side is to that side.
    const hand = way ?? "right";
    const quarter = hand === "right" ? -90 : 90;
    if (middleFour !== null && call === "ocean-wave") return [{ figure: "step-to-wave", hand, pairs: middleFour, beats: 2, after: toCenterWave(set, keys, hand) }];
    if (call === "touch-a-quarter" && formation === "squared-set" && (who === "heads" || who === "sides")) {
      // In the middle, a quarter to that side from where the other would have been.
      const met = facingPairs(set, keys);
      if (met === null) return null;
      const swapped = swap(set, met, (key) => set[key].facing + quarter);
      return [{ figure: "touch", hand, pairs: met, beats: 4, after: move(swapped, Object.fromEntries(keys.map((key) => [key, at({ x: Math.sign(swapped[key].x), y: Math.sign(swapped[key].y) }, swapped[key].facing)]))) }];
    }
    const lines = formation === "facing-lines";
    const pairs = who === "all" && (lines || formation === "eight-chain-thru") ? facingPairs(set, keys) : null;
    if (pairs === null) return null;
    return call === "ocean-wave"
      ? [{ figure: "step-to-wave", hand, pairs, beats: 2, after: lines ? toCenterWave(set, keys, hand) : toWaves(set, hand) }]
      // Each is where the other was, a quarter on to that side.
      : [{ figure: "touch", hand, pairs, beats: 2, after: swap(set, pairs, (key) => set[key].facing + quarter) }];
  }
  if (isLineCall(call)) return fromLines(set, formation, call, who, keys, face);
  if (call === "run") {
    // Whoever's called round whoever isn't, in each half of a line or wave, or each pair of a column.
    const beside = inWaves || inLines || COLUMNS.has(formation) || TIDAL.has(formation) || INVERTED.has(formation) || formation === "facing-lines" || formation === "lines-facing-out";
    if (!beside || (who !== "boys" && who !== "girls" && who !== "centers" && who !== "outsides")) return null;
    const pairs = keys.flatMap((key) => { const other = halfOf(set, key); return other === null || keys.includes(other) ? [] : [[key, other] as const]; });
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
    // In the wave: the two in the very middle, or the two boys or two girls there, who may be the ends of it.
    const two = DANCERS.filter((key) => (who === "centers" ? isCenter(set[key]) : onMiddle(set[key]) && keys.includes(key)));
    const [a, b] = two;
    if (a === undefined || b === undefined || two.length !== 2 || (who !== "boys" && who !== "girls" && who !== "centers") || !opposite(set, a, b)) return null;
    const after = halfRound(set, [[a, b]]);
    return nextTo(set, a).includes(b) ? [{ figure: "wave-turn", hand: handTo(set, a, b), pairs: [[a, b]], beats: 3, after }] : [{ figure: "trade-over", pairs: [[a, b]], beats: 4, after }];
  }
  if (call === "trade" && COLUMNS.has(formation)) {
    // Across the column, by the hand they have.
    const pairs = pairsBy(keys, (key) => { const other = halfOf(set, key); return other !== null && keys.includes(other) ? other : null; });
    return pairs && who !== "all" ? [{ figure: "wave-turn", hand: handOf(formation), pairs, beats: 3, after: halfRound(set, pairs) }] : null;
  }
  if (call === "trade") {
    // Any two who are named in each line or wave of four, next to each other or not.
    if (!(inWaves || inLines || TIDAL.has(formation) || INVERTED.has(formation) || formation === "facing-lines" || formation === "lines-facing-out") || (who !== "boys" && who !== "girls" && who !== "centers" && who !== "outsides")) return null;
    const four = (key: SquareDancer) => inFour(set, key);
    if ([1, -1].some((n) => keys.filter((key) => four(key).four === n).length !== 2)) return null;
    const pairs = pairsBy(keys, (key) => keys.find((k) => k !== key && four(k).four === four(key).four) ?? null);
    if (pairs === null) return null;
    // The ends of both lines, all facing in: the four of them would have to go round through each other in the middle.
    if (pairs.every((two) => two.every((key) => Math.abs(four(key).long) === 3 && facingOut(move(set, { [key]: turned(set[key], 180) }), [key])))) return null;
    const after = halfRound(set, pairs);
    // Hand in hand, they turn by it; or else each goes round forward to where the other was, right shoulders if they meet.
    const joined = pairs.every(([a, b]) => opposite(set, a, b) && nextTo(set, a).includes(b));
    const hands = new Set(joined ? pairs.map(([a, b]) => handTo(set, a, b)) : []);
    const [hand] = hands;
    // Side by side, it's what a Partner Trade is.
    if (pairs.every(([a, b]) => set[a].facing === set[b].facing && nextTo(set, a).includes(b))) return [{ figure: "trade", pairs, beats: 4, after }];
    return hands.size === 1 && hand !== undefined ? [{ figure: "wave-turn", hand, pairs, beats: 3, after }] : [{ figure: "trade-over", pairs, beats: 4, after }];
  }
  if (call === "wheel-and-deal") {
    // Any couples: the definition is of couples, and doesn't say who's in them.
    const after = who !== "all" ? null : inLines ? wheel(set) : formation === "lines-facing-out" || formation === "facing-lines" ? wheelInFront(set) : TIDAL_LINES.has(formation) ? wheelTidal(set) : null;
    const pairs = after && couples(set, keys);
    return after && pairs && [{ figure: "wheel", pairs, beats: 4, after }];
  }
  if (call === "bend-the-line") {
    // Any line whose halves are couples, whoever's in them.
    const pairs = who === "all" && (inLines || formation === "lines-facing-out" || formation === "facing-lines" || TIDAL_LINES.has(formation)) ? couples(set, keys) : null;
    return pairs && [{ figure: "bend", pairs, beats: 4, after: TIDAL_LINES.has(formation) ? bendTidal(set) : bend(set) }];
  }

  if (call === "circulate") {
    // Couples only from two-faced lines, where everybody has one; a column only all together.
    if (!(inLines || (inWaves && who !== "couples") || (COLUMNS.has(formation) && who === "all"))) return null;
    const after = circulate(set, keys);
    const pairs = who === "couples" ? couples(set, keys) : [];
    if (after === null || pairs === null) return null;
    return [{ figure: "circulate", pairs: pairs.map(([a, b]) => (onLeftOf(set, a, b) ? [a, b] : [b, a])), ...(who === "couples" ? {} : { alone: keys }), beats: 4, after }];
  }

  if (call === "dosado" && formation === "rlg-circle") {
    // With whoever they're facing on the circle: their partner, or their corner with the boys going clockwise, as an Allemande Right leaves them.
    const corners = who === "all" ? onCircle(set, -1) : null;
    const pairs = corners && pairsBy(DANCERS, (key) => bySlot(corners, corners[key] + (isBoy(key) ? -1 : 1)));
    if (pairs) return [{ figure: "dosado", pairs, beats: 6, after: set }];
  }

  // Everything else starts with somebody face to face. In a square, that's across the set, and only for the four who were called; and nobody's face to face with somebody on the far side of a wave.
  if (TAGS.has(formation)) return null;
  if (inSquare && who === "all") return null;
  const near = inSquare ? comeIn(set, keys) : who !== "all" ? set : steppedBack(set, formation, call, way);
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
      // Whoever's on the right of each couple, or for a Reverse on the left, all the way round each other, each picking up who they faced on the way back.
      const sides = couples(near, keys);
      if (sides === null) return null;
      const leads = leftFirst(near, sides).map(([left, right]) => (call === "reverse-flutterwheel" ? left : right));
      const others = (list: readonly SquareDancer[]) => pairsBy(list, (key) => { const facing = facingOf(near, key); return facing && besideOf(near, facing); });
      const [arms, brought] = [others(leads), others(keys.filter((key) => !leads.includes(key)))];
      if (arms === null || brought === null) return null;
      const hand = call === "flutterwheel" ? "right" : "left";
      return settle([
        { figure: "arm-turn", hand, pairs: arms, beats: 4, after: halfRound(near, arms) },
        { figure: "flutter", hand, pairs: pairs.map(([a, b]) => (leads.includes(a) ? [a, b] : [b, a])), beats: 4, after: halfTurned(near, brought) },
      ]);
    }
    case "circle-left": case "circle-right": case "right-hand-star": case "left-hand-star": {
      // Circling to the left is the way a right-hand star turns.
      const clockwise = call === "right-hand-star" || call === "circle-left";
      // A circle's by halves, three quarters, or all the way: the 2026 definitions have no beats for a quarter.
      if (count === 1 && call.startsWith("circle")) return null;
      // CALLERLAB leaves the way they face at the end to the next call. Here they're the same facing couples, turned as far as the star was.
      const middles = keys.map((key) => [key, middleOfFour(near, key)] as const);
      const across = pairsBy(keys, (key) => { const facing = facingOf(near, key); return facing === null ? null : besideOf(near, facing); });
      if (across === null) return null;
      const moved: Moved = {};
      for (const [key, m] of middles) {
        if (m === null) return null;
        let [dx, dy] = [near[key].x - m.x, near[key].y - m.y];
        for (let n = 0; n < count; n++) [dx, dy] = clockwise ? [dy, -dx] : [-dy, dx];
        moved[key] = at({ x: m.x + dx, y: m.y + dy }, near[key].facing + (clockwise ? -90 : 90) * count);
      }
      const after = move(near, moved);
      if (call === "circle-left" || call === "circle-right") return settle([{ figure: "circle", hand: clockwise ? "left" : "right", pairs: [], alone: keys, beats: 2 * count, after }]);
      return settle([{ figure: "hand-star", hand: call === "right-hand-star" ? "right" : "left", pairs: across, beats: 2 * count, after }]);
    }
    case "sweep-a-quarter": {
      const sides = couples(near, keys);
      const middles = keys.map((key) => [key, middleOfFour(near, key)] as const);
      if (way === undefined || sides === null) return null;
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

/** A tidal wave, stepped back: two facing lines, each facing whoever they had by that hand. */
const fromTidal = (set: SquareSet, hand: "right" | "left" = "right"): SquareSet => each((key) => {
  const p = set[key];
  const way = ahead(p) ?? { x: 0, y: 0 };
  const side = sideFor(hand);
  return way.x === 0 ? { ...p, x: (p.x + side * way.y) / 2, y: -way.y } : { ...p, x: -way.x, y: (p.y - side * way.x) / 2 };
});

/** Couples or one behind another, and which way they're going, for a set that's promenading. */
const WALKING: ReadonlyMap<FormationId, { readonly file: boolean; readonly way: 1 | -1 }> = new Map([
  ["promenade", { file: false, way: 1 }], ["wrong-way-promenade", { file: false, way: -1 }], ["single-file-promenade", { file: true, way: 1 }], ["reverse-single-file-promenade", { file: true, way: -1 }],
]);
/** The square they'd make if they stopped where they are and turned in, or null if they aren't promenading. Counterclockwise the one on the inside is on the left. */
export function squaredUp(set: SquareSet): SquareSet | null {
  const walking = WALKING.get(formationOf(set) ?? "squared-set");
  if (walking === undefined) return null;
  if (walking.file) return squaredFrom(set);
  return each((key) => {
    const arm = armOf(set[key]);
    const slot = arm + (isCenter(set[key]) === (walking.way === 1) ? 0 : 1);
    return at(spot(slot), 90 * (arm / 2 + 1));
  });
}
/** A square promenading, that way round, just as it sets off. */
function setOff(square: SquareSet, { file, way }: { readonly file: boolean; readonly way: 1 | -1 }): SquareSet {
  return each((key) => { const slot = slotOf(square[key]) ?? 0; return file ? along(slot, way) : walkingAt(2 * Math.floor(slot / 2), (slot % 2 === 0) === (way === 1) ? 1 : 3, way); });
}
/** How many quarters it is home for every boy, going that way; null if it isn't the same for all of them, or somebody isn't with a girl. */
function farHome(square: SquareSet, way: 1 | -1): number | null {
  const quarters = DANCERS.filter(isBoy).map((key) => { const place = Math.floor((slotOf(square[key]) ?? 0) / 2); return (way * (coupleOf(key) - 1 - place) + 8) % 4; });
  const pairs = couples(square, DANCERS);
  return new Set(quarters).size !== 1 || pairs === null || pairs.some(([a, b]) => isBoy(a) === isBoy(b)) ? null : quarters[0] === 0 ? 4 : quarters[0] ?? null;
}
/** A promenade that keeps walking: they set off, and by the time they're a quarter of the way round they're only waiting for the next call. Only when they could promenade home from it, so there's always a way on. */
function keepWalking(set: SquareSet, formation: FormationId, call: SquareCallId): readonly Draft[] | null {
  const kind = call === "promenade" ? WALKING.get("promenade") : call === "wrong-way-promenade" ? WALKING.get("wrong-way-promenade") : WALKING.get("single-file-promenade");
  const grand = formation === "rlg-circle" && call === "promenade" ? onCircle(set) : null;
  const square = formation === "squared-set" || formation === "circle" ? squaredFrom(set) : grand && each((key) => at(spot(grand[key]), 90 * (Math.floor(grand[key] / 2) + 1)));
  /* v8 ignore next -- every one of these is a kind of promenade */
  if (square === null || kind === undefined || farHome(square, kind.way) === null || (kind.file && !takeTurns(square))) return null;
  const after = setOff(roundTo(square, kind.way), kind);
  const hand = kind.way === 1 ? "none" : "left";
  return [kind.file ? { figure: "file", hand, pairs: [], alone: DANCERS, beats: 4, after } : { figure: "promenade-out", hand, pairs: leftFirst(square, couples(square, DANCERS) ?? []), beats: 4, after }];
}
/** Boys and girls one after another all the way round. */
const takeTurns = (square: SquareSet): boolean => new Set(DANCERS.map((key) => isBoy(key) === ((slotOf(square[key]) ?? 0) % 2 === 0))).size === 1;
/** What they can do without stopping first: go home, turn round one way or another, and go on. */
function fromWalking(set: SquareSet, call: SquareCallId): readonly Draft[] | null {
  const walking = WALKING.get(formationOf(set) ?? "squared-set");
  const square = squaredUp(set);
  /* v8 ignore next -- it's only asked while they're promenading */
  if (walking === undefined || square === null) return null;
  const { file, way } = walking;
  const pairs = file ? [] : leftFirst(set, couples(set, DANCERS) ?? []);
  if (call === (file ? "single-file-promenade" : way === 1 ? "promenade" : "wrong-way-promenade")) {
    const far = farHome(square, way);
    /* v8 ignore next -- they don't keep walking if they can't get home */
    if (far === null) return null;
    const hand = way === 1 ? "none" : "left";
    const after = roundTo(square, way * far);
    return [file ? { figure: "file", hand, pairs: [], alone: DANCERS, beats: 4 * far, after } : { figure: "promenade-out", hand, pairs, beats: 4 * far, after }];
  }
  // Where they are, everybody facing the other way round: one behind another, that's to whoever was behind them.
  const about = file ? setOff(square, { file, way: way === 1 ? -1 : 1 }) : each((key) => turned(set[key], 180));
  if (call === "u-turn-back") return [{ figure: "turn-back", pairs: [], alone: DANCERS, beats: 2, after: about }];
  if (call === "backtrack") return file ? [{ figure: "backtrack", pairs: [], alone: DANCERS, beats: 2, after: about }] : null;
  // As a couple, whoever was inside is outside.
  return !file && (call === "wheel-around" || call === "reverse-wheel-around") ? [{ figure: "wheel-around", hand: call === "wheel-around" ? "left" : "right", pairs, beats: 4, after: halfRound(set, pairs) }] : null;
}

/** Half of them turn back, and go round outside the other way; and the rest go on, one behind another, inside. In two beats each of them's an eighth of the way on. */
function backtrackBy(set: SquareSet, keys: readonly SquareDancer[]): readonly Draft[] | null {
  const walking = WALKING.get(formationOf(set) ?? "squared-set");
  const square = squaredUp(set);
  if (walking === undefined || square === null || !takeTurns(square)) return null;
  const { way } = walking;
  const after = each((key) => { const arm = 2 * Math.floor((slotOf(square[key]) ?? 0) / 2); const mine = keys.includes(key) ? -way as 1 | -1 : way; return walkingAt(arm + mine, mine === way ? 3 : 5, mine); });
  return [{ figure: "backtrack", pairs: [], alone: keys, also: [{ figure: "walk-on", hand: "none", pairs: [], alone: othersThan(keys) }], beats: 2, after }];
}
/** Two circles as a Grand circle, each boy facing the girl he's passing: `left` if it's to be by the left, so he's gone by and turned back to her. */
export function meeting(set: SquareSet, left = false): SquareSet | null {
  if (!isOpposed(formationOf(set))) return null;
  const way = wayRound(set, "1b") === 1 ? 1 : -1;
  // A boy's always on one of the even spots there: the nearest he can be, and if he isn't near one, the next the way he's going. She's the next one that way from him.
  const odd = armOf(set["1b"]) % 2 === 0 ? 0 : way;
  const on = (boys: number, girls: number, facing: 1 | -1) => circled(each((key) => mod8(armOf(set[key]) + odd + (isBoy(key) ? boys : girls))), facing);
  return way === 1 && left ? on(2, 1, -1) : on(0, way, way);
}
/** Anything there is to do with whoever they're meeting on the Grand circle, done from two circles. */
function fromOpposed(set: SquareSet, call: SquareCall): readonly Draft[] | null {
  const facing = meeting(set, call.call === "allemande-left");
  return facing && drafts(facing, call);
}

/** All of {@link PLUS} but the two that only go on from another call. */
const PLUS_CALLS = ["acey-deucey", "explode-the-wave", "trade-the-wave", "fan-the-top", "chase-right",
  "grand-swing-thru", "follow-your-neighbor", "triple-scoot", "track-2", "linear-cycle", "peel-off", "peel-the-top", "explode-and", "load-the-boat", "crossfire", "coordinate", "dixie-grand", "diamond-circulate", "flip-the-diamond", "cut-the-diamond", "all-8-spin-the-top", "ping-pong-circulate",
  "relay-the-deucey", "spin-chain-the-gears", "spin-chain-and-exchange-the-gears", "teacup-chain"] as const satisfies readonly SquareCallId[];
type PlusCall = (typeof PLUS_CALLS)[number];
const isPlus = (call: SquareCallId): call is PlusCall => PLUS_CALLS.some((c) => c === call);
/** The same, worked out as if the lines ran along x. */
function asAlongX(set: SquareSet, of: (p: Placement, key: SquareDancer) => Placement): SquareSet {
  const turns = alongX(set) ? 0 : 1;
  return each((key) => { const done = of(turns === 0 ? set[key] : quarter(set[key]), key); return turns === 0 ? done : quarter(quarter(quarter(done))); });
}
const DIAMONDS: ReadonlySet<FormationId> = new Set<FormationId>(["rh-diamonds", "lh-diamonds"]);
interface InDiamond { /** Round it clockwise from the left point, so the points are 0 and 2. */ readonly at: 0 | 1 | 2 | 3; readonly half: 1 | -1 }
/** Who's where in each of two diamonds, as if the points were along x. */
function inDiamonds(set: SquareSet): { readonly inX: boolean; readonly places: Readonly<Record<SquareDancer, InDiamond>> } {
  const inX = DANCERS.some((key) => Math.abs(set[key].x) === 3 && set[key].y !== 0);
  return { inX, places: each((key) => {
    const { x, y } = inX ? set[key] : quarter(set[key]);
    const half = y > 0 ? 1 : -1;
    return { half, at: x < 0 ? 0 : x > 0 ? 2 : y > 2 * half ? 1 : 3 };
  }) };
}
/** Each on the floor from where that puts them. */
const outOf = (inX: boolean, place: (key: SquareDancer) => Placement): SquareSet => each((key) => { const p = place(key); return inX ? p : quarter(quarter(quarter(p))); });
/** The four in the middle of two-faced lines a quarter by the hand they have, to diamonds with the ends on the points; and from there a quarter more, to lines again. */
function centersHinge(set: SquareSet, formation: FormationId, keys: readonly SquareDancer[]): readonly Draft[] | null {
  const right = handOf(formation) === "right";
  const hand = right ? "right" : "left";
  if (DIAMONDS.has(formation)) {
    const { inX, places } = inDiamonds(set);
    if (!keys.every((key) => places[key].at % 2 === 1)) return null;
    const pairs = pairsBy(keys, (key) => keys.find((k) => k !== key && places[k].half === places[key].half) ?? null);
    return pairs && [{ figure: "hinge", hand, pairs, beats: 2, after: outOf(inX, (key) => {
      const { at: n, half } = places[key];
      // Up from the top is on toward the right point, going round by the right.
      const to = n % 2 === 0 ? n : (n === 1) === right ? 2 : 0;
      return { x: (n % 2 === 0 ? 3 : 1) * (to - 1), y: half, facing: normaliseDeg((ROUND[to]) + (right ? 0 : 180)) };
    }) }];
  }
  if (!TWO_FACED.has(formation) || !keys.every((key) => isCenter(set[key]))) return null;
  const me = each((key) => inFour(set, key));
  const pairs = pairsBy(keys, (key) => keys.find((k) => k !== key && me[k].four === me[key].four) ?? null);
  const inX = alongX(set);
  return pairs && [{ figure: "hinge", hand, pairs, beats: 2, after: outOf(inX, (key) => {
    const p = inX ? set[key] : quarter(set[key]);
    const half = Math.sign(p.y);
    if (Math.abs(p.x) === 3) return p;
    return { x: 0, y: 2 * half + (right ? -p.x : p.x), facing: normaliseDeg(p.facing + (right ? -90 : 90)) };
  }) }];
}
/** The lines that diamonds would have come from by a Hinge, or null for anything else: who's with whom in a diamond is who was then. */
export function beforeHinge(set: SquareSet): SquareSet | null {
  const formation = formationOf(set);
  if (formation === null || !DIAMONDS.has(formation)) return null;
  // Three more quarters are one back.
  const centers = DANCERS.filter((key) => inDiamonds(set).places[key].at % 2 === 1);
  const lines = centersHinge(set, formation, centers)?.[0]?.after;
  const pairs = lines && pairsBy(centers, (key) => centers.find((k) => k !== key && inFour(lines, k).four === inFour(lines, key).four) ?? null);
  /* v8 ignore next -- there are always two in the middle of each */
  return lines && pairs ? halfRound(lines, pairs) : null;
}
/** Teacup Chain, by whichever two ladies go to the center first (Plus Definitions, p. 11): each on a man at a time, by a star or round the outside, and turned by each till she's back with the one she left. */
function teacup(set: SquareSet, formation: FormationId, who: "heads" | "sides"): readonly Draft[] | null {
  const slots = each((key) => slotOf(set[key]) ?? -1);
  if (formation !== "squared-set" || DANCERS.some((key) => slots[key] % 2 !== (isBoy(key) ? 0 : 1))) return null;
  const ladies = DANCERS.filter((key) => !isBoy(key));
  const isFirst = (key: SquareDancer) => (Math.floor(slots[key] / 2) % 2 === 0) === (who === "heads");
  const [first, second] = [ladies.filter(isFirst), ladies.filter((key) => !isFirst(key))];
  const on = (n: number): SquareSet => each((key) => (isBoy(key) ? set[key] : at(spot(slots[key] + 2 * n), set[key].facing + 90 * n)));
  const withMen = (keys: readonly SquareDancer[], n: number): Pairs => keys.flatMap((key) => { const man = bySlot(slots, slots[key] + 2 * n - 1); return man === null ? [] : [[man, key] as const]; });
  // Which two are in the middle, by which hand, and the hand each two are turned by after it: the first two's, and the others'.
  const rounds = [[first, "right", "left", "right"], [second, "left", "right", "right"], [first, "left", "right", "left"], [second, "right", "left", "left"]] as const;
  return rounds.flatMap(([middle, hand, theirs, others], i): readonly Draft[] => {
    const [n, last] = [i + 1, i === 3];
    const [a, b] = middle;
    const walk = middle === first ? second : first;
    const turnIn = last ? "courtesy-turn" as const : "arm-turn" as const;
    return [{ figure: "cup-star", hand, pairs: a && b ? [[a, b]] : [], also: [{ figure: "cup-walk", hand: "none", pairs: [], alone: walk }], beats: 5, after: on(n) },
      theirs === others ? { figure: turnIn, hand: theirs, pairs: withMen(ladies, n), beats: 3, after: on(n) }
        : { figure: turnIn, hand: theirs, pairs: withMen(first, n), also: [{ figure: turnIn, hand: others, pairs: withMen(second, n) }], beats: 3, after: on(n) }];
  });
}
/** Somewhere in two waves with room between them for a wave down the middle: along the waves, and across them, where they are 2 from the middle. */
interface Spun { readonly x: number; readonly y: number; readonly facing: Degrees }
type Spinning = Readonly<Record<SquareDancer, Spun>>;
/** Round the outside of a six-hand wave by halves of a Circulate, with the ends of the waves at 0, 2, 4 and 6. */
const OUTSIDE = [[-3, -2, 90], [-3, 0, 90], [-3, 2, 90], [0, 5, 0], [3, 2, 270], [3, 0, 270], [3, -2, 270], [0, -5, 180]] as const;
/** Plus Definitions, pp. 9 to 11: from waves, in turns down the middle while the others go on round the outside, or into two stars. As if the waves were right-handed, and in the mirror if they aren't. */
function spinning(set: SquareSet, formation: FormationId, call: "relay-the-deucey" | "spin-chain-the-gears" | "spin-chain-and-exchange-the-gears"): readonly Draft[] | null {
  if (formation === "eight-chain-thru") {
    const stepped = stepUp(set, formation, DANCERS, "right");
    const rest = stepped && spinning(stepped.after, formationOf(stepped.after) ?? formation, call);
    return stepped && rest && [stepped, ...rest];
  }
  if (!WAVES.has(formation)) return null;
  const [inX, right] = [alongX(set), handOf(formation) === "right"];
  const mirror = (p: Spun): Spun => (right ? p : { x: -p.x, y: p.y, facing: normaliseDeg(180 - p.facing) });
  const list: Draft[] = [];
  let now: Spinning = each((key) => { const p = inX ? set[key] : quarter(set[key]); return mirror({ ...p, y: 2 * p.y }); });
  const out = (last: boolean): SquareSet => each((key) => { const p = mirror(now[key]); const q = { x: p.x, y: last ? p.y / 2 : p.y, facing: normaliseDeg(p.facing) }; return inX ? q : quarter(quarter(quarter(q))); });
  const by = (hand: "right" | "left"): "right" | "left" => (right ? hand : hand === "right" ? "left" : "right");
  const at = (x: number, y: number) => DANCERS.find((key) => now[key].x === x && now[key].y === y);
  const two = (a: readonly [number, number], b: readonly [number, number]): Pairs => { const [k, l] = [at(...a), at(...b)]; return k && l ? [[k, l]] : []; };
  const step = (parts: readonly Omit<CallPart, "hand">[] , hands: readonly Hand[], beats: number, moved: Partial<Spinning>, last = false) => {
    now = { ...now, ...moved };
    const all = parts.map((part, i): CallPart => ({ ...part, hand: hands[i] ?? "none" })).filter(({ pairs, alone }) => pairs.length > 0 || (alone?.length ?? 0) > 0);
    const [first, ...also] = all;
    if (first !== undefined) list.push({ ...first, ...(also.length === 0 ? {} : { also }), beats, after: out(last) });
  };
  /** Each two round their own middle, so many quarters: more than nothing is to the left. */
  const round = (pairs: Pairs, quarters: number): Partial<Spinning> => Object.fromEntries(pairs.flatMap(([a, b]) => [[a, b], [b, a]] as const).map(([key, other]) => {
    const [p, q] = [now[key], now[other]];
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    let [dx, dy] = [p.x - m.x, p.y - m.y];
    for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) [dx, dy] = [-dy, dx];
    return [key, { x: m.x + dx, y: m.y + dy, facing: p.facing + 90 * quarters }];
  }));
  const others = (pairs: Pairs) => { const busy = pairs.flat(); return DANCERS.filter((key) => !busy.includes(key)); };
  const onRound = (keys: readonly SquareDancer[]): Partial<Spinning> => Object.fromEntries(keys.map((key) => {
    const i = OUTSIDE.findIndex(([x, y]) => now[key].x === x && now[key].y === y);
    const [x, y, facing] = OUTSIDE[mod8(i + 1)] ?? OUTSIDE[0];
    return [key, { x, y, facing }];
  }));
  // Everybody with the one they have by the right.
  const halves = ([-2, 2] as const).flatMap((y) => [...two([-3, y], [-1, y]), ...two([1, y], [3, y])]);
  step([{ figure: "wave-turn", pairs: halves }], [by("right")], 3, round(halves, -2));
  // The middle two of each three quarters by the left, to a wave down the middle.
  const inside = ([-2, 2] as const).flatMap((y) => two([-1, y], [1, y]));
  const turning = (pairs: Pairs, quarters: 2 | 3, hand: "right" | "left", beats: number, last = false) => {
    const rest = others(pairs);
    step([{ figure: quarters === 3 ? "cast" : "wave-turn", pairs }, { figure: "half-circulate", pairs: [], alone: rest }], [by(hand)], beats, { ...round(pairs, hand === "left" ? quarters : -quarters), ...onRound(rest) }, last);
  };
  if (call === "relay-the-deucey") {
    turning(inside, 3, "left", 4);
    const three = () => [...two([0, 5], [0, 3]), ...two([0, 1], [0, -1]), ...two([0, -3], [0, -5])];
    const four = () => [...two([0, 3], [0, 1]), ...two([0, -1], [0, -3])];
    turning(three(), 2, "right", 3);
    turning(four(), 2, "left", 3);
    turning(three(), 2, "right", 3);
    turning(four(), 3, "left", 4, true);
    return list;
  }
  // Those outside turn in beside them, and that's two stars by the left.
  const flip = (keys: readonly SquareDancer[], from: 1 | 3): Partial<Spinning> => Object.fromEntries(keys.map((key) => [key, { ...now[key], x: Math.sign(now[key].x) * (4 - from), facing: now[key].facing + 180 }]));
  const ends = others(inside);
  step([{ figure: "cast", pairs: inside }, { figure: "flip", pairs: [], alone: ends }], [by("left")], 4, { ...round(inside, 3), ...flip(ends, 3) });
  const very = () => two([0, 1], [0, -1]);
  step([{ figure: "wave-turn", pairs: very() }], [by("right")], 3, round(very(), -2));
  /** The four of a star, from whoever's nearest the other one, and then each one behind the last. */
  const star = (y: 2 | -2) => { const s = Math.sign(y); return ([[0, y - s], [-s, y], [0, y + s], [s, y]] as const).flatMap(([x, z]) => at(x, z) ?? []); };
  const stars = [star(2), star(-2)];
  // Three quarters to the left is a place on for each, the other way.
  const spun: Partial<Spinning> = Object.fromEntries(stars.flatMap((four) => four.map((key, i) => [key, now[four[(i + 1) % 4] ?? key]] as const)));
  step(stars.map((four) => ({ figure: "gear" as const, pairs: [], alone: four })), stars.map(() => by("left")), call === "spin-chain-the-gears" ? 7 : 6, spun);
  if (call === "spin-chain-the-gears") {
    step([{ figure: "wave-turn", pairs: very() }], [by("right")], 3, round(very(), -2));
    const middle = [...two([0, 3], [0, 1]), ...two([0, -1], [0, -3])];
    const rest = others(middle);
    step([{ figure: "cast", pairs: middle }, { figure: "flip", pairs: [], alone: rest }], [by("left")], 4, { ...round(middle, 3), ...flip(rest, 1) }, true);
    return list;
  }
  // Each star goes round the other's place: the first and third come in to be the centers, and the other two are the ends.
  const lines = [star(2), star(-2)];
  const to = ([2, -2] as const).map((y) => { const s = Math.sign(y); return ([[-s, 270], [-3 * s, 90], [s, 90], [3 * s, 270]] as const).map(([x, facing]) => ({ x, y: -y, facing: normaliseDeg(facing + (y > 0 ? 0 : 180)) })); });
  step(lines.map((four) => ({ figure: "exchange" as const, pairs: [], alone: four })), lines.map(() => by("left")), 10, Object.fromEntries(lines.flatMap((four, i) => four.flatMap((key, n) => { const p = to[i]?.[n]; return p === undefined ? [] : [[key, p] as const]; }))), true);
  return list;
}
/** What an & Spread is from: anybody's lines and waves, side by side or end to end, and four in front of four others. */
const SPREADS: ReadonlySet<FormationId> = new Set<FormationId>(["facing-lines", "lines-facing-out", "inverted-lines-ends-in", "inverted-lines-ends-out", "rh-parallel-waves", "lh-parallel-waves", "rh-two-faced-lines", "lh-two-faced-lines",
  "rh-tidal-wave", "lh-tidal-wave", "rh-tidal-two-faced-line", "lh-tidal-two-faced-line"]);
/** Plus Definitions, p. 3: the centers slide apart, and each end goes into the place that leaves nearest them. */
function spread(set: SquareSet, formation: FormationId): readonly Draft[] | null {
  if (SPREADS.has(formation)) {
    const pairs = pairsBy(DANCERS, (key) => halfOf(set, key));
    return pairs && [{ figure: "spread", pairs: pairs.map(([a, b]) => (Math.abs(inFour(set, a).long) === 1 ? [a, b] : [b, a])), beats: 2, after: straightOn(set, pairs) }];
  }
  if (formation !== "double-pass-thru" && formation !== "eight-chain-thru") return null;
  const middle = DANCERS.filter((key) => isCenter(set[key]));
  return [{ figure: "step-in", pairs: [], alone: othersThan(middle), also: [{ figure: "make-room", hand: "none", pairs: [], alone: middle }], beats: 2,
    after: asAlongX(set, (p, key) => ({ ...p, x: Math.sign(p.x), y: p.y * (middle.includes(key) ? 3 : 1) })) }];
}
/** The Plus calls that are for everybody, from lines and waves. Page numbers are of the Plus Definitions, 2025-08-20. */
function plus(set: SquareSet, formation: FormationId, call: PlusCall, way?: SquareCall["way"]): readonly Draft[] | null {
  const waves = WAVES.has(formation) || TIDAL_WAVES.has(formation);
  const me = each((key) => inFour(set, key));
  const inMine = (key: SquareDancer, of: (long: number) => number) => DANCERS.find((k) => me[k].four === me[key].four && me[k].long === of(me[key].long)) ?? null;
  switch (call) {
    case "acey-deucey": {
      // p. 2: the centers of each four trade while the ends circulate.
      const [traded, circled] = [drafts(set, { call: "trade", who: "centers" }), drafts(set, { call: "circulate", who: "outsides" })];
      const [trade, circulating] = [traded?.[0], circled?.[0]];
      if (trade === undefined || circulating === undefined) return null;
      const ends = called(set, "outsides") ?? [];
      return [{ figure: "circulate", pairs: [], alone: ends, also: [{ figure: trade.figure, hand: trade.hand ?? "none", pairs: trade.pairs }], beats: 4, after: move(trade.after, Object.fromEntries(ends.map((key) => [key, circulating.after[key]]))) }];
    }
    case "explode-the-wave": case "explode-and": {
      // p. 6: ahead a step, in to face whoever's next to them on that side, and by them with a right pull by, to end back to back.
      if (!waves) return null;
      const after = each((key) => {
        const { long, four, inX, tidal, facing } = me[key];
        const way = ahead(at({ x: 0, y: 0 }, facing)) ?? { x: 0, y: 0 };
        const side = inX ? way.y : way.x;
        // The two who went that way were an end and the far center, and close up to the middle of their own four.
        const near = Math.sign(long);
        const [along, across] = tidal ? [2 * four + near, side] : [near, 2 * four + side];
        const inward: Degrees = inX ? (near > 0 ? 180 : 0) : near > 0 ? 270 : 90;
        return at(inX ? { x: along, y: across } : { x: across, y: along }, inward);
      });
      const pairs = facingPairs(after, DANCERS);
      // And whatever's called next, they do from there.
      if (call === "explode-and") return [{ figure: "explode", pairs: [], alone: DANCERS, beats: 2, after }];
      return pairs && [{ figure: "explode", pairs: [], alone: DANCERS, beats: 3, after }, { figure: "pull-by", hand: "right", pairs, beats: 3, after: straightOn(after, pairs) }];
    }
    case "trade-the-wave": {
      // p. 12: with the other one facing the same way, over whoever's between.
      const pairs = waves ? pairsBy(DANCERS, (key) => inMine(key, (long) => (Math.abs(long) === 3 ? -Math.sign(long) : -3 * Math.sign(long)))) : null;
      return pairs && [{ figure: "trade-over", pairs, beats: 6, after: halfRound(set, pairs) }];
    }
    case "fan-the-top": {
      // p. 6: what a Spin the Top ends with. The centers go three quarters by the hand they have, and the ends a quarter round the outside, forward.
      if (!waves && !(TWO_FACED.has(formation) || (TIDAL.has(formation)))) {
        const stepped = stepUp(set, formation, DANCERS, "right");
        const rest = stepped && plus(stepped.after, formationOf(stepped.after) ?? formation, call);
        return stepped && rest && [stepped, ...rest];
      }
      const middle = DANCERS.filter((key) => Math.abs(me[key].long) === 1);
      const pairs = pairsBy(middle, (key) => inMine(key, (long) => -long));
      const [a, b] = pairs?.[0] ?? [];
      if (pairs === null || a === undefined || b === undefined) return null;
      const right = handOf(formation) === "right";
      // In a wave the centers have the other hand from the ends, and in a two-faced line the one it's called by.
      const hand = right === waves ? "left" : "right";
      return [{ figure: "cast", hand, pairs, also: [{ figure: "orbit", hand: right ? "right" : "left", pairs: [], alone: othersThan(middle) }], beats: 4,
        after: each((key) => fromFour(fourTurned(me[key], middle.includes(key) ? (hand === "right" ? 1 : -1) : right ? -1 : 1))) }];
    }
    case "grand-swing-thru": {
      // p. 7: all along a tidal wave, those who can by the right, or the left if it's said, and then those who can by the other.
      if (formation === "facing-lines") {
        const stepped = stepUp(set, formation, DANCERS, way ?? "right");
        const rest = stepped && plus(stepped.after, formationOf(stepped.after) ?? formation, call, way);
        /* v8 ignore next -- facing lines always make a tidal wave */
        return stepped && rest && [stepped, ...rest];
      }
      return TIDAL_WAVES.has(formation) ? swingInWave(set, DANCERS, way ?? "right") : null;
    }
    case "follow-your-neighbor": {
      // p. 6: whoever's facing in goes up to the other one who is, and three quarters round by that arm, and whoever's facing out goes three quarters round toward them to be on the end.
      if (!WAVES.has(formation)) return null;
      const hand = handOf(formation);
      const by = hand === "right" ? 1 : -1;
      const outs = DANCERS.filter((key) => facingOut(set, [key]));
      const ins = othersThan(outs);
      const pairs = pairsBy(ins, (key) => ins.find((k) => k !== key && me[k].four !== me[key].four && Math.sign(me[k].long) === Math.sign(me[key].long)) ?? null);
      return pairs && [{ figure: "cast", hand, pairs, also: [{ figure: "loop", hand, pairs: [], alone: outs }], beats: 6,
        after: each((key) => { const { long, four, inX, facing } = me[key]; return place(!inX, four * (outs.includes(key) ? 3 : 1), Math.sign(long), facing + 90 * by); }) }];
    }
    case "triple-scoot": {
      // p. 12: three on a diagonal go up and half round by the arm into the place across the column, and whoever's in front runs round into the one beside them.
      const across = COLUMNS.has(formation) ? pairsBy(DANCERS, (key) => nextTo(set, key)[0] ?? null) : null;
      if (across === null) return null;
      const to = halfRound(set, across);
      const fronts = DANCERS.filter((key) => { const w = ahead(set[key]); return w !== null && !DANCERS.some((k) => set[k].x === set[key].x + 2 * w.x && set[k].y === set[key].y + 2 * w.y); });
      const pairs = pairsBy(othersThan(fronts), (key) => { const w = ahead(set[key]) ?? { x: 0, y: 0 }; return DANCERS.find((k) => k !== key && to[k].x === set[key].x + 2 * w.x && to[k].y === set[key].y + 2 * w.y) ?? null; });
      return pairs && [{ figure: "scoot", hand: handOf(formation), pairs, also: [{ figure: "flip", hand: "none", pairs: [], alone: fronts }], beats: 6, after: to }];
    }
    case "track-2": {
      // p. 12: whoever's on the left of each couple turns right, round the outside, and whoever's on the right turns left inside them, one behind the other.
      const pairs = formation === "completed-double-pass-thru" ? couples(set, DANCERS) : null;
      if (pairs === null) return null;
      const lefts = leftFirst(set, pairs);
      const [outer, inner] = [lefts.map(([key]) => key), lefts.map(([, key]) => key)];
      return [{ figure: "track", hand: "left", pairs: [], alone: inner, also: [{ figure: "track", hand: "right", pairs: [], alone: outer }], beats: 8,
        after: asAlongX(set, (p, key) => { const out = Math.sign(p.x); return at({ x: Math.abs(p.x) === 3 ? -out : out, y: out * (outer.includes(key) ? -3 : 1) }, p.facing + 180); }) }];
    }
    case "linear-cycle": {
      // p. 7: a Hinge; whoever's facing out folds in behind the other, and they pass the two who are coming; and each two peel off the way they were turning.
      const hinge = waves ? drafts(set, { call: "single-hinge", who: "all" })?.[0] : undefined;
      if (hinge === undefined) return null;
      const pairs = pairsBy(DANCERS, (key) => halfOf(set, key));
      /* v8 ignore next -- every half of a wave is two */
      if (pairs === null) return null;
      const after = each((key) => {
        const { long, four, inX, tidal, facing } = me[key];
        const w = ahead(at({ x: 0, y: 0 }, facing)) ?? { x: 0, y: 0 };
        // The end leads, and is the further round.
        const [along, side] = [-Math.sign(long), -(inX ? w.y : w.x)];
        const inward: Degrees = inX ? (along > 0 ? 180 : 0) : along > 0 ? 270 : 90;
        const [l, a] = tidal ? [2 * four + along, side] : [along, 2 * four + side];
        return at(inX ? { x: l, y: a } : { x: a, y: l }, inward);
      });
      return [{ ...hinge, figure: "hinge" }, { figure: "cycle", hand: handOf(formation), pairs: pairs.map(([a, b]) => (Math.abs(me[a].long) === 1 ? [a, b] : [b, a])), beats: 7, after }];
    }
    case "peel-off": case "peel-the-top": {
      // p. 8: whoever's in front goes round away from the middle of the four of them to the end of a line, and whoever's behind up to the center of it, turning away too, or for Peel the Top straight ahead, to Fan it.
      const boxes = WAVES.has(formation);
      if (!boxes && (call === "peel-the-top" || (formation !== "double-pass-thru" && formation !== "completed-double-pass-thru"))) return null;
      const top = call === "peel-the-top";
      const fronts = new Set(boxes ? DANCERS.filter((key) => facingOut(set, [key])) : DANCERS.filter((key) => (Math.abs(alongX(set) ? set[key].x : set[key].y) === 3) === (formation === "completed-double-pass-thru")));
      const after = boxes
        ? each((key) => { const { long, inX, facing } = me[key]; const half = Math.sign(long); const off = Math.sign(long - 2 * half); return place(inX, 4 * half + off * (fronts.has(key) ? 3 : 1), 0, facing + (top && !fronts.has(key) ? 0 : 180)); })
        : asAlongX(set, (p, key) => at({ x: Math.sign(p.x), y: p.y * (fronts.has(key) ? 3 : 1) }, p.facing + 180));
      const leftward = (key: SquareDancer): boolean => {
        // Away from whoever's beside them, or from the middle of the box.
        const [p, q] = boxes ? [me[key].long - 2 * Math.sign(me[key].long), null] : [0, set[key]];
        const w = ahead(set[key]) ?? { x: 0, y: 0 };
        const left = { x: -w.y, y: w.x };
        return q === null ? (me[key].inX ? left.x : left.y) * p > 0 : left.x * q.x + left.y * q.y > 0;
      };
      const parts = (keys: readonly SquareDancer[]) => (["left", "right"] as const).map((hand) => ({ figure: "peel" as const, hand, pairs: [], alone: keys.filter((key) => leftward(key) === (hand === "left")) })).filter(({ alone }) => alone.length > 0);
      if (!top) { const [one, ...also] = parts(DANCERS); return one === undefined ? null : [{ ...one, also, beats: 4, after }]; }
      const [one, ...also] = parts([...fronts]);
      const rest = plus(after, formationOf(after) ?? formation, "fan-the-top");
      /* v8 ignore next -- a box always peels to a wave */
      return one === undefined || rest === null ? null : [{ ...one, also: [...also, { figure: "extend", hand: "none", pairs: [], alone: othersThan([...fronts]) }], beats: 2, after }, ...rest];
    }
    case "load-the-boat": {
      // p. 7: the ends go round the outside and the centers through the middle, and everybody comes out straight across from where they were, down the line.
      if (formation !== "facing-lines") return null;
      const inX = alongX(set);
      const ends = DANCERS.filter((key) => Math.abs(me[key].long) === 3);
      const after = each((key) => { const { long, four } = me[key]; const out = long < 0 ? 0 : 180; return place(inX, -long, four, (ends.includes(key) ? 0 : 180) + (inX ? 180 + out : 270 + out)); });
      // The ends turn in, over the line, and the centers out.
      const leftward = (key: SquareDancer): boolean => { const w = ahead(set[key]) ?? { x: 0, y: 0 }; const { long } = me[key]; return ((inX ? -w.y : w.x) * long < 0) === ends.includes(key); };
      const parts = [ends, othersThan(ends)].flatMap((keys, i) => (["left", "right"] as const).map((hand) => ({ figure: i === 0 ? "round-outside" as const : "load" as const, hand, pairs: [], alone: keys.filter((key) => leftward(key) === (hand === "left")) })));
      const [one, ...also] = parts;
      return one === undefined ? null : [{ ...one, also, beats: 12, after }];
    }
    case "crossfire": {
      // p. 5: the centers trade and step ahead, while the ends cross fold to be beside them.
      if (!TWO_FACED.has(formation)) return null;
      const middle = DANCERS.filter((key) => Math.abs(me[key].long) === 1);
      const pairs = pairsBy(middle, (key) => inMine(key, (long) => -long));
      const ends = othersThan(middle);
      const far = pairsBy(DANCERS, (key) => inMine(key, (long) => (Math.abs(long) === 3 ? Math.sign(long) : 3 * Math.sign(long))));
      /* v8 ignore next -- a two-faced line has them all */
      if (pairs === null || far === null) return null;
      return [{ figure: "trade-ahead", hand: handOf(formation), pairs, also: [{ figure: "flip", hand: "none", pairs: [], alone: ends }], beats: 6,
        after: folded(halfRound(set, pairs), far.map(([a, b]) => { const [end, center] = ends.includes(a) ? [a, b] : [b, a]; return [end, center] as const; })) }];
    }
    case "coordinate": {
      // p. 4: one and a half Circulates, the three pairs that makes Trade, and the very middle two go out ahead while the two with nobody go a quarter round, to be the ends of the lines.
      if (!COLUMNS.has(formation)) return null;
      const by = handOf(formation) === "right" ? 1 : -1;
      // Everybody's place in their own file, as it goes, and where that comes out: how far ahead of the middle, and to their left (or their right, by the left hand).
      const [turnedX, ends] = [alongX(set), { [-3]: [-1, -3], [-1]: [1, -1], 1: [1, -3], 3: [1, 1] } as const];
      const along = each((key) => ({ ...(turnedX ? set[key] : quarter(quarter(quarter(set[key])))) }));
      const place3 = (key: SquareDancer) => along[key].x * (along[key].facing === 0 ? 1 : -1);
      const after = each((key) => {
        const way = along[key].facing === 0 ? 1 : -1;
        const long = place3(key);
        const [f, l] = ends[long === -3 || long === -1 || long === 1 ? long : 3];
        const done = at({ x: way * f, y: way * by * l }, along[key].facing + (long === 3 ? 0 : 180));
        return turnedX ? done : quarter(done);
      });
      const alone = DANCERS.filter((key) => place3(key) === 1);
      // The two at the back of the files meet in the very middle, and whoever's next in each has the one who's come round from the front of it.
      const pairs = pairsBy(othersThan(alone), (key) => DANCERS.find((k) => k !== key && (along[k].facing !== along[key].facing) === (place3(key) === -3) && place3(k) === { [-3]: -3, [-1]: 3, 3: -1 }[place3(key)]) ?? null);
      return pairs && [{ figure: "coordinate", hand: handOf(formation), pairs, also: [{ figure: "coordinate", hand: handOf(formation), pairs: [], alone }], beats: 8, after }];
    }
    case "dixie-grand": {
      // p. 5: right to whoever's facing, left to the next and right to the next, going round a circle by the end of it.
      if (formation !== "double-pass-thru") return null;
      const middle = DANCERS.filter((key) => isCenter(set[key]));
      const first = facingPairs(set, middle);
      const one = first && straightOn(set, first);
      const second = one && facingPairs(one, DANCERS);
      const two = second && straightOn(one, second);
      // Facing couples have whoever's on the left going round clockwise: it only makes a circle to go on from if that's all the boys, or all the girls.
      const clockwise = DANCERS.filter((key) => { const way = ahead(set[key]) ?? { x: 0, y: 0 }; return way.x * set[key].y - way.y * set[key].x > 0; });
      if (first === null || one === null || second === null || two === null || new Set(clockwise.map(isBoy)).size !== 1) return null;
      const boys = clockwise.includes("1b");
      const slots = each((key) => {
        // Where they'd be from the start, going round clockwise from the couple on one side; and two places on, or three for those who began it.
        const p = alongX(set) ? set[key] : quarter(set[key]);
        const from = p.y > 0 ? (p.x + 3) / 2 : 4 + (3 - p.x) / 2;
        const on = (middle.includes(key) ? 3 : 2) * (clockwise.includes(key) ? 1 : -1);
        return mod8((boys ? 6 : 7) - from - on + (alongX(set) ? 0 : -2));
      });
      const after = circled(slots, boys ? -1 : 1);
      const third = pairsBy(DANCERS, (key) => { const on = clockwise.includes(key) ? 1 : -1; return bySlot(slots, slots[key] + on); });
      return third && [{ figure: "pull-by", hand: "right", pairs: first, beats: 2, after: one }, { figure: "pull-by", hand: "left", pairs: second, beats: 2, after: two }, { figure: "pull-by", hand: "right", pairs: third, beats: 2, after }];
    }
    case "diamond-circulate": case "flip-the-diamond": case "cut-the-diamond": {
      // pp. 5 and 6: on a place round the diamond. In the other two only the centers go, to be the ends of a line, and the points come in between them: running in, or sliding in and trading.
      if (!DIAMONDS.has(formation)) return null;
      const hand = handOf(formation);
      const { inX, places } = inDiamonds(set);
      const facing = (n: number) => normaliseDeg((ROUND[n] ?? 0) + (hand === "right" ? 0 : 180));
      const next = (n: number) => (n + (hand === "right" ? 1 : 3)) % 4;
      const points = DANCERS.filter((key) => places[key].at % 2 === 0);
      if (call === "diamond-circulate") return [{ figure: "diamond", hand, pairs: [], alone: DANCERS, beats: 3, after: outOf(inX, (key) => {
        const { at: n, half } = places[key];
        const [x, off] = DIAMOND[next(n)] ?? DIAMOND[0];
        return { x, y: x === 0 ? 2 * half + off : half, facing: facing(next(n)) };
      }) }];
      const cuts = call === "cut-the-diamond";
      const after = outOf(inX, (key) => {
        const { at: n, half } = places[key];
        if (n % 2 === 1) return { x: 3 * (next(n) - 1), y: half, facing: facing(next(n)) };
        return { x: (cuts ? 1 - n : n - 1), y: half, facing: normaliseDeg(facing(n) + 180) };
      });
      const across = pairsBy(points, (key) => points.find((k) => k !== key && places[k].half === places[key].half) ?? null);
      return across && [{ figure: "diamond", hand, pairs: [], alone: othersThan(points), also: [cuts ? { figure: "slide-trade", hand, pairs: across } : { figure: "flip", hand: "none", pairs: [], alone: points }], beats: cuts ? 6 : 3, after }];
    }
    case "all-8-spin-the-top": {
      // p. 2: half round by the arm they have, so that whoever was outside is in the star; and that goes on three quarters while the four outside go a quarter the other way, to the same one again.
      if (formation !== "thar" && formation !== "wrong-way-thar") return null;
      const way = formation === "thar" ? -1 : 1;
      const arm = each((key) => armOf(set[key]));
      const pairs = pairsBy(DANCERS, (key) => DANCERS.find((k) => k !== key && arm[k] === arm[key]) ?? null);
      const half = each((key) => onArm(arm[key], !isCenter(set[key]), way));
      // Three quarters one way and one the other come out at the same place.
      const after = each((key) => onArm(arm[key] - 2 * way, isCenter(half[key]), way));
      const across = pairsBy(DANCERS.filter((key) => isCenter(half[key])), (key) => DANCERS.find((k) => isCenter(half[k]) && mod8(arm[k] - arm[key]) === 4) ?? null);
      return pairs && across && [{ figure: "arm-turn", hand: way === -1 ? "left" : "right", pairs, beats: 3, after: half },
        { figure: "spin-star", hand: way === -1 ? "right" : "left", pairs: across, also: [{ figure: "spin-star", hand: "none", pairs: [], alone: DANCERS.filter((key) => !isCenter(half[key])) }], beats: 7, after }];
    }
    case "ping-pong-circulate": {
      // p. 8: the couples outside go in to the wave, by the four in it who are coming out, and those trade to face in.
      if (formation !== "rh-quarter-tag" && formation !== "lh-quarter-tag") return null;
      const by = handOf(formation) === "right" ? 1 : -1;
      const alongY = DANCERS.some((key) => set[key].x === 0 && set[key].y === 3);
      const frame = (of: (p: Placement, key: SquareDancer) => Placement): SquareSet => each((key) => { const p = of(alongY ? set[key] : quarter(set[key]), key); return alongY ? p : quarter(quarter(quarter(p))); });
      const outs = DANCERS.filter((key) => onMiddle(set[key]));
      const facing = ({ facing: f }: Placement) => (normaliseDeg(f) === 0 ? 1 : -1);
      // The lane between two of the wave is the way to one of a couple.
      const met = frame((p, key) => { const s = facing(p); return outs.includes(key) ? { x: 3 * s, y: (p.y - s * by) / 2, facing: p.facing } : { x: 0, y: 2 * p.y + s * by, facing: p.facing }; });
      const wave = pairsBy(othersThan(outs), (key) => nextTo(met, key).find((k) => handTo(met, key, k) === handOf(formation)) ?? null);
      const couple = pairsBy(outs, (key) => besideOf(met, key));
      return wave && couple && [{ figure: "extend", hand: handOf(formation), pairs: wave, alone: outs, beats: 3, after: met }, { figure: "trade", pairs: couple, beats: 3, after: swap(met, couple, (key) => met[key].facing + 180) }];
    }
    case "relay-the-deucey": case "spin-chain-the-gears": case "spin-chain-and-exchange-the-gears": return spinning(set, formation, call);
    /* v8 ignore next -- it's by the heads or the sides, before it gets here */
    case "teacup-chain": return null;
    case "chase-right": {
      // p. 4: two places on round their own box, whoever's on the right of each couple turning back to lead, and the other after them.
      const pairs = formation === "lines-facing-out" ? couples(set, DANCERS) : null;
      if (pairs === null) return null;
      const right = new Set(leftFirst(set, pairs).map(([, key]) => key));
      const inX = alongX(set);
      const after = each((key) => {
        const { x, y, facing } = set[key];
        // Across the middle of the four, which is the two couples who are back to back.
        const [long, across] = inX ? [x, y] : [y, x];
        const over = 4 * Math.sign(long) - long;
        return at(inX ? { x: over, y: -across } : { x: -across, y: over }, facing + (right.has(key) ? 0 : 180));
      });
      return [{ figure: "chase", hand: "right", pairs: leftFirst(set, pairs).map(([l, k]) => [k, l]), beats: 6, after }];
    }
  }
}

type Tharred = "allemande-thar" | "wrong-way-thar" | "slip-the-clutch" | "shoot-the-star" | "shoot-the-star-full-around";
const isTharred = (call: SquareCallId): call is Tharred => call === "allemande-thar" || call === "wrong-way-thar" || call === "slip-the-clutch" || call === "shoot-the-star" || call === "shoot-the-star-full-around";
/** To a thar with the boys in the star, and out of one. */
function toThar(set: SquareSet, formation: FormationId, call: "allemande-thar" | "wrong-way-thar"): readonly Draft[] | null {
  // On the Grand circle facing their partners there's no need of an Allemande.
  const grand = formation === "rlg-circle" ? onCircle(set) : null;
  const allemande = grand === null ? drafts(set, { call: "allemande-left", who: "all" }) : [];
  const slots = grand ?? onCircle(allemande?.at(-1)?.after ?? set);
  if (allemande === null || slots === null) return null;
  const before = allemande.map((draft) => ({ ...draft, beats: Math.min(draft.beats, 6) }));
  const partners = pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? 1 : -1))) ?? [];
  // Round by the right till he's in the middle, facing the way he was going.
  if (call === "wrong-way-thar") return [...before, { figure: "arm-turn", hand: "right", pairs: partners, beats: 6, after: each((key) => onArm(slots[key] - (isBoy(key) ? 0 : 1), isBoy(key), 1)) }];
  // By their partners, and half round the next by the left.
  const next = each((key) => mod8(slots[key] + (isBoy(key) ? 1 : -1)));
  return [...before,
    { figure: "pull-by", hand: "right", pairs: partners, beats: 3, after: circled(next) },
    { figure: "arm-turn", hand: "left", pairs: pairsBy(DANCERS, (key) => bySlot(next, next[key] + (isBoy(key) ? 1 : -1))) ?? [], beats: 3, after: each((key) => onArm(next[key] - (isBoy(key) ? 0 : 1), isBoy(key), -1)) },
  ];
}
function fromThar(set: SquareSet, formation: "thar" | "wrong-way-thar", call: SquareCallId): readonly Draft[] | null {
  const arm = each((key) => armOf(set[key]));
  // Which way those in the star are facing round it, and the hand each has with the one outside.
  const [way, hand] = formation === "thar" ? [-1, "left"] as const : [1, "right"] as const;
  const inside = each((key) => isCenter(set[key]));
  // It's the boys who go in, and the girls only by an All 8 Spin the Top. Then everybody's an eighth of the way back from where they would be, for the boys to be on their own places of the ring.
  const girls = inside["1g"];
  if (DANCERS.some((key) => (isBoy(key) === girls) === inside[key])) return null;
  const pairs = pairsBy(DANCERS, (key) => DANCERS.find((k) => k !== key && arm[k] === arm[key]) ?? null) ?? [];
  const on = (star: number, outside: number, facing: 1 | -1) => circled(each((key) => mod8(arm[key] + (inside[key] ? star : outside) - (girls ? 1 : 0))), girls ? (facing === 1 ? -1 : 1) : facing);
  // Half round, and he's outside, going the other way from the one he's turned.
  const half = formation === "thar" ? on(1, 0, 1) : on(0, 1, -1);
  if (call === "shoot-the-star") return [{ figure: "arm-turn", hand, pairs, beats: 4, after: half }];
  // All the way, and on the way he was facing.
  if (call === "shoot-the-star-full-around") return [{ figure: "arm-turn", hand, pairs, beats: 6, after: formation === "thar" ? on(-1, 0, -1) : on(2, 1, 1) }];
  // An Allemande turns the one they have till they face the next.
  if (call === (formation === "thar" ? "allemande-left" : "allemande-right")) return [{ figure: "arm-turn", hand, pairs, beats: 6, after: half }];
  // Each goes a quarter, which is by one of them and on to the next.
  if (call === "slip-the-clutch") return [{ figure: "slip", pairs: [], alone: DANCERS, beats: 2, after: each((key) => onArm(arm[key] + 2 * (inside[key] ? way : -way), inside[key], way)) }];
  return call === "allemande-thar" && formation === "thar" && !girls ? toThar(set, formation, call) : null;
}

/** What everybody does with their partner and their corner, round the edge of the set. */
type Around = "do-paso" | "walk-around-the-corner" | "see-saw";
const isAround = (call: SquareCallId): call is Around => call === "do-paso" || call === "walk-around-the-corner" || call === "see-saw";
/** Do Paso, Walk Around the Corner and See Saw: from a square or a circle, or the Grand circle with the boys facing the one they start with. */
function partnersAndCorners(set: SquareSet, formation: FormationId, call: Around): readonly Draft[] | null {
  // A See Saw's only ever from the Grand circle, going on from a Walk Around; and there a Walk Around is with the boys going clockwise, who are facing their corners.
  const corner = call === "walk-around-the-corner";
  const slots = formation === "rlg-circle" ? onCircle(set, corner ? -1 : 1) : call !== "see-saw" && (formation === "squared-set" || formation === "circle") ? each((key) => slotOf(set[key]) ?? 0) : null;
  if (slots === null || DANCERS.some((key) => slots[key] % 2 !== (isBoy(key) ? 0 : 1))) return null;
  const pairs = (next: 1 | -1) => pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? next : -next))) ?? [];
  if (call !== "do-paso") return [{ figure: "walk-around", hand: corner ? "right" : "left", pairs: pairs(corner ? -1 : 1), beats: 8, after: circled(slots, corner ? 1 : -1) }];
  // Partners by the left until they face their corners, corners by the right until they face their partners, and a Courtesy Turn to face in.
  return [
    { figure: "arm-turn", hand: "left", pairs: pairs(1), beats: 4, after: circled(slots, -1) },
    { figure: "arm-turn", hand: "right", pairs: pairs(-1), beats: 4, after: circled(slots, 1) },
    { figure: "courtesy-turn", hand: "left", pairs: pairs(1).map(([a, b]) => (isBoy(a) ? [a, b] : [b, a])), beats: 4, after: each((key) => at(spot(slots[key]), 90 * (Math.floor(slots[key] / 2) + 1))) },
  ];
}

/** Turn Thru, or a Left one: up to each other, half round by that hand, and on, so that each ends in their own place facing away. */
function turnThru(set: SquareSet, formation: FormationId, who: Who, keys: readonly SquareDancer[], hand: "right" | "left"): readonly Draft[] | null {
  if (formation === "rlg-circle") {
    // Whoever they're facing on the circle, whichever way round it the boys are going.
    const way = onCircle(set) === null ? -1 : 1;
    const slots = who === "all" ? onCircle(set, way) : null;
    const pairs = slots && pairsBy(DANCERS, (key) => bySlot(slots, slots[key] + (isBoy(key) ? way : -way)));
    return slots && pairs && [{ figure: "arm-turn", hand, pairs, beats: 4, after: circled(slots, way === 1 ? -1 : 1) }];
  }
  const home = who === "heads" || who === "sides";
  // Hand in hand already, in a wave of that hand: everybody's, or the one in the middle of a tag.
  const waved = handOf(formation) === hand && (who === "all" ? WAVES.has(formation) || TIDAL_WAVES.has(formation) : who === "centers" && TAGS.has(formation));
  if (!waved && !(home || (who === "all" && (formation === "eight-chain-thru" || formation === "facing-lines")) || (who === "centers" && (formation === "double-pass-thru" || formation === "trade-by")))) return null;
  const near = home ? comeIn(set, keys) : set;
  const facing = !waved ? near : who === "centers" ? null : TIDAL_WAVES.has(formation) ? fromTidal(set, hand) : fromWaves(set, hand);
  const pairs = facing === null ? pairsBy(keys, (key) => nextTo(set, key).find((k) => handTo(set, key, k) === hand) ?? null) : facingPairs(facing, keys);
  if (pairs === null) return null;
  const wave = waved ? set : formation === "eight-chain-thru" ? toWaves(near, hand) : toCenterWave(near, keys, hand);
  const half = halfRound(wave, pairs);
  const out = facing === null ? throughCenterWave(half, keys, hand) : move(facing, Object.fromEntries(keys.map((key) => [key, turned(facing[key], 180)])));
  const back = home || who === "centers" ? backOut(out, keys, home ? who === "heads" : DANCERS.some((key) => Math.abs(set[key].x) === 3 && !keys.includes(key))) : out;
  return [
    ...(waved ? [] : [{ figure: "step-to-wave", hand, pairs, beats: 1, after: wave } as const]),
    { figure: "wave-turn", hand, pairs, beats: 2, after: half },
    { figure: "extend", pairs: [], alone: keys, beats: 1, after: out },
    ...(back === out ? [] : [{ figure: "back-out", pairs: [], beats: 2, after: back } as const]),
  ];
}

/** Walk and Dodge: those facing in, or whoever's named, straight ahead a place, and each of the others across to the place the one beside them has left. */
function walkAndDodge(set: SquareSet, formation: FormationId, who: Who, keys: readonly SquareDancer[]): readonly Draft[] | null {
  const box = who === "centers" && BOXES.has(formation);
  const named = (who === "boys" || who === "girls") && (formation === "facing-lines" || formation === "eight-chain-thru");
  if (!box && !named && !(who === "all" && (WAVES.has(formation) || COLUMNS.has(formation)))) return null;
  const active = named ? DANCERS : keys;
  const front = (key: SquareDancer) => { const way = ahead(set[key]); return way && DANCERS.find((k) => set[k].x === set[key].x + 2 * way.x && set[k].y === set[key].y + 2 * way.y); };
  const beside = (key: SquareDancer) => (named ? besideOf(set, key) : box ? nextTo(set, key).find((k) => active.includes(k)) ?? null : halfWith(set, key));
  // Into a box is with somebody a place ahead in it, who's facing the same way.
  const inBox = (key: SquareDancer) => { const on = front(key); return on !== null && on !== undefined && active.includes(on) && normaliseDeg(set[on].facing - set[key].facing) === 0 && !(COLUMNS.has(formation) && isCenter(set[key]) && isCenter(set[on])); };
  const walkers = active.filter((key) => (named ? keys.includes(key) : inBox(key)));
  const pairs = walkers.flatMap((key) => { const mate = beside(key); return mate === null || walkers.includes(mate) ? [] : [[key, mate] as const]; });
  // Nobody can walk to where somebody else is staying.
  if (walkers.length * 2 !== active.length || pairs.length !== walkers.length || walkers.some((key) => { const on = front(key); return on === null || on === undefined || walkers.includes(on); })) return null;
  const after = move(set, Object.fromEntries(pairs.flatMap(([walker, dodger]) => { const on = front(walker); return [[walker, at(set[on ?? walker], set[walker].facing)], [dodger, at(set[walker], set[dodger].facing)]] as const; })));
  return [{ figure: "circulate", pairs: [], alone: walkers, also: [{ figure: "dodge", hand: "none", pairs: [], alone: pairs.map(([, dodger]) => dodger) }], beats: 4, after }];
}

/** Eight Chain Thru, by `count` hands: everybody by the right, and then the centers by the left while the couples facing out Courtesy Turn, and so on. */
function eightChain(set: SquareSet, count: number): readonly Draft[] | null {
  const list: Draft[] = [];
  let now = set;
  for (let n = 0; n < count; n++) {
    const here = now;
    const middle = DANCERS.filter((key) => isCenter(here[key]));
    const by = facingPairs(here, n % 2 === 0 ? DANCERS : middle);
    const out = n % 2 === 0 ? [] : couples(here, othersThan(middle));
    /* v8 ignore next -- they're face to face after every hand, and in couples outside */
    if (by === null || out === null) return null;
    // A Courtesy Turn is a man turning a woman on his right.
    if (n % 2 === 1 && !areNormal(here, othersThan(middle))) return null;
    now = halfRound(straightOn(here, by), out);
    list.push(n % 2 === 0 ? { figure: "pull-by", hand: "right", pairs: by, beats: 2, after: now }
      : { figure: "pull-by", hand: "left", pairs: by, also: [{ figure: "courtesy-turn", hand: "left", pairs: out.map(([a, b]) => (isBoy(a) ? [a, b] as const : [b, a] as const)) }], beats: 3, after: now });
  }
  return list;
}

/**
 * Spin Chain Thru: half by the hand the ends have, and those then in the center three quarters by the other, into one wave across the set; the two in the
 * very middle of that trade, and each two of it go three quarters more, back to the ends who've been waiting.
 */
function spinChain(set: SquareSet, formation: FormationId): readonly Draft[] | null {
  if (!WAVES.has(formation)) {
    const stepped = formation === "eight-chain-thru" ? stepUp(set, formation, DANCERS, "right") : null;
    const rest = stepped && spinChain(stepped.after, "rh-parallel-waves");
    return stepped && rest && [stepped, ...rest];
  }
  const hand = handOf(formation);
  const other = hand === "right" ? "left" : "right";
  const first = pairsBy(DANCERS, (key) => halfOf(set, key));
  const half = first && halfRound(set, first);
  const middle = half && DANCERS.filter((key) => isCenter(half[key]));
  const twos = half && middle && pairsBy(middle, (key) => nextTo(half, key).find((k) => middle.includes(k)) ?? null);
  /* v8 ignore next -- a wave always has two halves, and two centers hand in hand */
  if (first === null || half === null || middle === null || twos === null) return null;
  const inX = alongX(half);
  // Three quarters one way is a quarter the other, and that's in line across the set.
  const way = other === "left" ? -1 : 1;
  // Along the new wave it's their side of the set twice over, and a step either way.
  const waved = move(half, Object.fromEntries(middle.map((key) => {
    const { x, y, facing } = half[key];
    return [key, at(inX ? { x: 0, y: 2 * y + way * x } : { x: 2 * x - way * y, y: 0 }, facing + 90 * way)];
  })));
  const very = middle.filter((key) => isCenter(waved[key]));
  const [a, b] = very;
  /* v8 ignore next -- two of them are */
  if (a === undefined || b === undefined) return null;
  const traded = halfRound(waved, [[a, b]]);
  const last = pairsBy(middle, (key) => nextTo(traded, key).find((k) => handTo(traded, key, k) === other) ?? null);
  /* v8 ignore next -- they have the one they turned with, or whoever's taken their place, by that hand */
  if (last === null) return null;
  const after = move(traded, Object.fromEntries(middle.map((key) => {
    const { x, y, facing } = traded[key];
    const long = inX ? y : x;
    const [side, off] = [Math.sign(long), long - 2 * Math.sign(long)];
    // Back the same way about, three quarters on.
    return [key, inX ? at({ x: -way * off, y: side }, facing + 90 * way) : at({ x: side, y: way * off }, facing + 90 * way)];
  })));
  return [
    { figure: "wave-turn", hand, pairs: first, beats: 3, after: half },
    { figure: "cast", hand: other, pairs: twos, beats: 5, after: waved },
    { figure: "wave-turn", hand, pairs: [[a, b]], beats: 3, after: traded },
    { figure: "cast", hand: other, pairs: last, beats: 5, after },
  ];
}

/** Dixie Style to a Wave: whoever's on the right of each couple leads in, or whoever's in front, and pulls by the right; and each turns the next one a quarter by the left. */
function dixieStyle(set: SquareSet, formation: FormationId, who: Who, keys: readonly SquareDancer[]): readonly Draft[] | null {
  const home = who === "heads" || who === "sides";
  const files = formation === "double-pass-thru";
  if (!home && !(who === "all" && (files || formation === "eight-chain-thru" || formation === "facing-lines"))) return null;
  const near = home ? comeIn(set, keys) : set;
  const pairs = files ? null : couples(near, keys);
  if (!files && pairs === null) return null;
  const leads = files ? keys.filter((key) => isCenter(set[key])) : leftFirst(near, pairs ?? []).map(([, right]) => right);
  const facing = files ? facingPairs(set, leads) : pairsBy(leads, (key) => { const across = facingOf(near, key); return across && besideOf(near, across); });
  if (facing === null) return null;
  // One behind the other, each couple in the lane down the middle of its four: 3 out for whoever follows, and the leads past each other to 1 on the far side.
  const lane = (key: SquareDancer, out: number): Placement => {
    const p = near[key];
    const way = ahead(p) ?? { x: 0, y: 0 };
    const along = (v: number) => (formation === "eight-chain-thru" ? 4 * Math.sign(v) : 0);
    const across = (v: number) => (formation === "eight-chain-thru" || home ? 0 : Math.sign(v));
    return way.y === 0 ? { ...p, x: along(p.x) + out * way.x, y: across(p.y) } : { ...p, x: across(p.x), y: along(p.y) + out * way.y };
  };
  const past = move(near, Object.fromEntries(keys.map((key) => [key, lane(key, leads.includes(key) ? 1 : -3)])));
  const met = pairsBy(keys, (key) => { const way = ahead(past[key]) ?? { x: 0, y: 0 }; return keys.find((k) => past[k].x === past[key].x + 2 * way.x && past[k].y === past[key].y + 2 * way.y) ?? null; });
  /* v8 ignore next -- each lead comes to the one following the other */
  if (met === null) return null;
  const followers = keys.filter((key) => !leads.includes(key));
  return [
    { figure: "pull-by", hand: "right", pairs: facing, ...(files ? {} : { also: [{ figure: "make-room", hand: "none", pairs: [], alone: followers } as const] }), beats: 3, after: past },
    { figure: "touch", hand: "left", pairs: met, beats: 3, after: swap(past, met, (key) => past[key].facing + 90) },
  ];
}

/** By the Ocean Wave Rule these go from a right-hand wave as if everybody had stepped back to face each other, and a Left Square Thru from a left-hand one. */
const FROM_WAVES: ReadonlySet<SquareCallId> = new Set<SquareCallId>(["right-and-left-thru", "pass-thru", "square-thru", "slide-thru", "box-the-gnat", "dosado"]);
function steppedBack(set: SquareSet, formation: FormationId, call: SquareCallId, way: SquareCall["way"]): SquareSet {
  // A left-handed one is from a left-hand wave.
  if (call === "dosado" && way === "left") return formation === "lh-parallel-waves" ? fromWaves(set, "left") : set;
  if (call === "left-square-thru" && formation === "lh-parallel-waves") return fromWaves(set, "left");
  if (!FROM_WAVES.has(call)) return set;
  return formation === "rh-parallel-waves" ? fromWaves(set) : formation === "rh-tidal-wave" ? fromTidal(set) : set;
}

/** What starts from waves, lines and columns and goes round somebody there. */
const LINE_CALLS = ["single-hinge", "couples-hinge", "scoot-back", "recycle", "spin-the-top", "cast-off-three-quarters", "fold", "cross-fold", "cross-run", "centers-in",
  "tag-the-line", "three-quarter-tag", "half-tag", "quarter-tag"] as const satisfies readonly SquareCallId[];
type LineCall = (typeof LINE_CALLS)[number];
const isLineCall = (call: SquareCallId): call is LineCall => LINE_CALLS.some((c) => c === call);
function fromLines(set: SquareSet, formation: FormationId, call: LineCall, who: Who, keys: readonly SquareDancer[], face?: SquareCall["face"]): readonly Draft[] | null {
  const hand = handOf(formation);
  const right = hand === "right";
  const waves = WAVES.has(formation);
  const lines = TWO_FACED.has(formation) || formation === "lines-facing-out";
  switch (call) {
    case "single-hinge": case "cast-off-three-quarters": {
      if (who !== "all") return null;
      const cast = call !== "single-hinge";
      if (formation === "lines-facing-out" || formation === "facing-lines") return cast ? castCouples(set) : null;
      if (INVERTED.has(formation)) return cast ? castInverted(set) : null;
      if (!(waves || COLUMNS.has(formation) || (TIDAL_WAVES.has(formation) && !cast))) return null;
      const pairs = pairsBy(DANCERS, (key) => halfOf(set, key));
      return pairs && [{ figure: cast ? "cast" : "hinge", hand, pairs, beats: cast ? 6 : 2, after: pairsTurned(set, pairs, cast ? (right ? -3 : 3) : right ? -1 : 1) }];
    }
    case "couples-hinge": {
      const pairs = who === "all" && (TWO_FACED.has(formation) || TIDAL.has(formation)) && !TIDAL_WAVES.has(formation) ? couplesIn(set) : null;
      return pairs && [{ figure: "couples-hinge", hand, pairs: leftFirst(set, pairs), beats: 3, after: each((key) => fromFour(fourTurned(inFour(set, key), right ? -1 : 1))) }];
    }
    case "scoot-back": {
      // Everybody from right-hand waves, by the right; or the four in the center, who have the other hand to a wave's ends and the same to a two-faced line's.
      const box = who === "centers" && (formation === "lh-parallel-waves" || formation === "rh-two-faced-lines");
      if (who === "all" && TAGS.has(formation)) {
        // Up to waves, half round by that hand, and on: whoever was in the wave is back in it, and the couples are where they were, facing out.
        if (formation !== "rh-quarter-tag" && formation !== "lh-quarter-tag") return null;
        const up = extend(set, formation);
        const met = up && pairsBy(DANCERS, (key) => halfOf(up.after, key));
        const turned = up && met && halfRound(up.after, met);
        const back = turned && extend(turned, formationOf(turned) ?? formation);
        return up && met && turned && back && [up, { figure: "wave-turn", hand, pairs: met, beats: 2, after: turned }, back];
      }
      if (!box && !(who === "all" && (waves || COLUMNS.has(formation)))) return null;
      const by = box ? "right" : hand;
      const beside = (key: SquareDancer) => (box ? nextTo(set, key).find((k) => keys.includes(k)) ?? null : halfWith(set, key));
      const swaps = pairsBy(keys, beside);
      // In a column it's into the four at that end of it: whoever has somebody ahead of them there.
      const inX = alongX(set);
      const ins = keys.filter((key) => { const way = ahead(set[key]); const long = way && (inX ? way.x * set[key].x : way.y * set[key].y); return COLUMNS.has(formation) ? long === 1 || long === -3 : !facingOut(set, [key]); });
      const pairs = pairsBy(ins, (key) => ins.find((k) => opposite(set, k, key) && beside(key) !== k && acrossFrom(set, key, k, by)) ?? null);
      return swaps && pairs && [{ figure: "scoot", hand: by, pairs, also: [{ figure: "flip", hand: "none", pairs: [], alone: keys.filter((key) => !ins.includes(key)) }], beats: 6, after: halfRound(set, swaps) }];
    }
    case "spin-the-top": {
      if (who !== "all") return null;
      if (!waves && !TIDAL_WAVES.has(formation)) {
        const stepped = stepUp(set, formation, keys, "right");
        const rest = stepped && fromLines(stepped.after, formationOf(stepped.after) ?? formation, call, who, keys);
        return stepped && rest && [stepped, ...rest];
      }
      const first = pairsBy(DANCERS, (key) => halfOf(set, key));
      if (first === null) return null;
      const half = halfRound(set, first);
      const middle = DANCERS.filter((key) => Math.abs(inFour(half, key).long) === 1);
      const pairs = pairsBy(middle, (key) => middle.find((k) => k !== key && inFour(half, k).four === inFour(half, key).four) ?? null);
      return pairs && [
        { figure: "wave-turn", hand, pairs: first, beats: 3, after: half },
        {
          // The centers three quarters by the other hand are where a quarter by the first would have them; and the ends go a quarter that way.
          figure: "cast", hand: right ? "left" : "right", pairs, also: [{ figure: "orbit", hand, pairs: [], alone: othersThan(middle) }], beats: 5,
          after: each((key) => fromFour(fourTurned(inFour(half, key), right ? -1 : 1))),
        },
      ];
    }
    case "fold": case "cross-fold": case "cross-run": {
      if (who === "all" || who === "heads" || who === "sides" || who === "couples" || !(waves || lines)) return null;
      const me = (key: SquareDancer) => inFour(set, key);
      const cross = call !== "fold";
      // Across, it's whoever's beside the one doing the same from the other half.
      const pairs = keys.flatMap((key) => {
        const mate = halfWith(set, key);
        const to = cross ? DANCERS.find((k) => me(k).four === me(key).four && Math.sign(me(k).long) !== Math.sign(me(key).long) && Math.abs(me(k).long) !== Math.abs(me(key).long)) : mate;
        return mate === null || to === undefined || to === null || keys.includes(mate) ? [] : [[key, to] as const];
      });
      if (pairs.length !== 4 || (cross && new Set(keys.map((key) => isCenter(set[key]))).size !== 1)) return null;
      if (call === "cross-run") {
        // Into the far end or center, and whoever was there moves over into the near one.
        const after = move(set, Object.fromEntries(pairs.flatMap(([key, to]) => [[key, at(set[to], set[key].facing + 180)], [to, { ...set[to], ...spotOf(set[halfWith(set, to) ?? to]) }]])));
        return [{ figure: "cross-run", pairs, beats: 6, after }];
      }
      return [{ figure: call, pairs, beats: cross ? 4 : 2, after: folded(set, pairs) }];
    }
    case "recycle": {
      if (who === "centers" && TAGS.has(formation)) {
        // The wave in the middle: to two couples face to face, along the way the couples outside are.
        const pairs = pairsBy(keys, (key) => nextTo(set, key).find((k) => isCenter(set[k]) !== isCenter(set[key])) ?? null);
        return pairs && [{ figure: "recycle", hand, pairs: pairs.map(([a, b]) => (isCenter(set[a]) ? [b, a] : [a, b])), beats: 4, after: move(set, Object.fromEntries(keys.map((key) => {
          const p = set[key];
          const end = !isCenter(p);
          const facing = p.facing + (end ? 180 : 0);
          const way = ahead(at(p, facing)) ?? { x: 0, y: 0 };
          const long = end ? -Math.sign(p.x + p.y) : p.x + p.y;
          return [key, at(p.x === 0 ? { x: -way.x, y: long } : { x: long, y: -way.y }, facing)];
        }))) }];
      }
      if (who !== "all" || !(waves || formation === "rh-tidal-wave")) return null;
      const pairs = pairsBy(DANCERS, (key) => halfOf(set, key));
      // The end goes across to be beside where the other center was, and the center goes all the way round behind them, to a step back from their own place.
      return pairs && [{ figure: "recycle", hand, pairs: pairs.map(([a, b]) => (Math.abs(inFour(set, a).long) === 3 ? [a, b] : [b, a])), beats: 4, after: each((key) => {
        const p = inFour(set, key);
        const end = Math.abs(p.long) === 3;
        const facing = p.facing + (end ? 180 : 0);
        const way = ahead(at({ x: 0, y: 0 }, facing)) ?? { x: 0, y: 0 };
        const back = -(p.inX ? way.y : way.x);
        const long = end ? -Math.sign(p.long) : p.long;
        // Side by side, one four's couples are behind the other's; end to end, they're beside them.
        const [along, across] = p.tidal ? [2 * p.four + long, back] : [long, 2 * p.four + back];
        return at(p.inX ? { x: along, y: across } : { x: across, y: along }, facing);
      }) }];
    }
    case "tag-the-line": case "three-quarter-tag": case "half-tag": case "quarter-tag": {
      // Everybody faces the middle of their own line, which is a Double Pass Thru, and goes on as far as the call says.
      if (who !== "all" || !(waves || lines || formation === "facing-lines")) return null;
      const faced = each((key) => { const p = inFour(set, key); return { ...set[key], facing: p.inX ? (p.long > 0 ? 180 : 0) : p.long > 0 ? 270 : 90 }; });
      const list: Draft[] = [{ figure: "face-in", pairs: [], alone: DANCERS, beats: 2, after: faced }];
      if (call === "tag-the-line") {
        const through = drafts(faced, { call: "double-pass-thru", who }) ?? [];
        const last = through.at(-1);
        if (face === undefined || last === undefined) return [...list, ...through];
        // The turn is as they finish, and has no beats of its own.
        const after = each((key) => {
          const p = last.after[key];
          if (face === "left" || face === "right") return turned(p, face === "left" ? 90 : -90);
          const toward = ahead(turned(p, 90)) ?? { x: 0, y: 0 };
          return turned(p, (p.x * toward.x + p.y * toward.y < 0) === (face === "in") ? 90 : -90);
        });
        const passing = last.pairs.flat();
        return [...list, ...through.slice(0, -1), { ...last, also: [{ figure: "face-in", hand: "none", pairs: [], alone: othersThan(passing) }], after }];
      }
      // A wave further on for each quarter.
      for (let n = { "quarter-tag": 1, "half-tag": 2, "three-quarter-tag": 3 }[call]; n > 0; n--) {
        const at = list.at(-1)?.after ?? faced;
        const next = extend(at, formationOf(at) ?? formation);
        /* v8 ignore next -- each of the three before the last can be extended from */
        if (next === null) return null;
        list.push({ ...next, beats: 1 });
      }
      return list;
    }
    case "centers-in": {
      // From facing couples too, where the centers keep facing out between the two who were facing them.
      if (who !== "all" || (formation !== "completed-double-pass-thru" && formation !== "eight-chain-thru")) return null;
      const inside = DANCERS.filter((key) => isCenter(set[key]));
      const inX = alongX(set);
      return [{ figure: "step-in", pairs: [], alone: inside, also: [{ figure: "make-room", hand: "none", pairs: [], alone: othersThan(inside) }], beats: 2, after: each((key) => {
        const p = set[key];
        const wide = inside.includes(key) ? 1 : 3;
        return inX ? { ...p, x: Math.sign(p.x), y: wide * p.y } : { ...p, x: wide * p.x, y: Math.sign(p.y) };
      }) }];
    }
  }
}
const spotOf = ({ x, y }: Placement): { x: number; y: number } => ({ x, y });
/** Whether `other` is one `key` would meet by the right, both going ahead: in the same half, from the other four. */
const acrossFrom = (set: SquareSet, key: SquareDancer, other: SquareDancer, by: Hand): boolean => {
  const [me, way] = [set[key], ahead(set[key]) ?? { x: 0, y: 0 }];
  const [dx, dy] = [set[other].x - me.x, set[other].y - me.y];
  // Just to that side of straight ahead, and near enough to meet.
  const on = dx * way.x + dy * way.y;
  return on > 0 && on <= 2 && dx * way.y - dy * way.x === (by === "left" ? -2 : 2);
};
/** Couples in a line of four, end to end lines too. */
const couplesIn = (set: SquareSet): Pairs | null => pairsBy(DANCERS, (key) => { const mate = halfOf(set, key); return mate !== null && normaliseDeg(set[mate].facing - set[key].facing) === 0 ? mate : null; });
/** After each first of these goes ahead and round the second: the two of them one behind the other, or face to face, the way the first set off along. */
function folded(set: SquareSet, pairs: Pairs): SquareSet {
  const inX = alongX(set);
  return move(set, Object.fromEntries(pairs.flatMap(([key, to]) => {
    const [way, there] = [ahead(set[key]) ?? { x: 0, y: 0 }, set[to]];
    const off = inX ? way.y : way.x;
    const place = (by: number, facing: Degrees) => { const across = Math.sign(inX ? there.x : there.y); const along = 2 * Math.sign(inX ? there.y : there.x) + by; return at(inX ? { x: across, y: along } : { x: along, y: across }, facing); };
    return [[key, place(off, set[key].facing + 180)], [to, place(-off, there.facing)]] as const;
  })));
}
/** Cast Off 3/4 from inverted lines: an end and the center beside them have each other by a hand, one two of each line by the right and the other by the left. */
function castInverted(set: SquareSet): readonly Draft[] | null {
  const pairs = pairsBy(DANCERS, (key) => halfOf(set, key));
  /* v8 ignore next -- everybody in a line has somebody in their half of it */
  if (pairs === null) return null;
  const by = (hand: Hand) => pairs.filter(([a, b]) => handTo(set, a, b) === hand);
  const inX = alongX(set);
  return [{ figure: "cast", hand: "right", pairs: by("right"), also: [{ figure: "cast", hand: "left", pairs: by("left") }], beats: 6, after: each((key) => {
    const p = set[key];
    const way = by("right").some((two) => two.includes(key)) ? -1 : 1;
    // From where they were beside the middle of the two of them, three quarters round it, which is a quarter back.
    const off = (inX ? p.x : p.y) - 2 * Math.sign(inX ? p.x : p.y);
    return at(inX ? { x: Math.sign(p.x), y: 2 * Math.sign(p.y) - way * off } : { x: 2 * Math.sign(p.x) + way * off, y: Math.sign(p.y) }, p.facing + 270 * way);
  }) }];
}
/** Cast Off 3/4 from lines facing out, or in: each couple round the end of their line, whoever's in the center of it going forward, three quarters round, to lines facing in across the other way. */
function castCouples(set: SquareSet): readonly Draft[] | null {
  const pairs = couples(set, DANCERS);
  if (pairs === null) return null;
  const inX = alongX(set);
  return [{ figure: "cast-couple", pairs: leftFirst(set, pairs), beats: 6, after: each((key) => {
    const p = set[key];
    const mate = besideOf(set, key);
    const half = Math.sign(inX ? p.x : p.y);
    // Facing back in across the middle of the line they were in.
    const facing = inX ? (half > 0 ? 180 : 0) : half > 0 ? 270 : 90;
    const left = ahead(at(p, facing + 90)) ?? { x: 0, y: 0 };
    const side = mate !== null && onLeftOf(set, key, mate) ? 1 : -1;
    return at(inX ? { x: half, y: 2 * Math.sign(p.y) + side * left.y } : { x: 2 * Math.sign(p.x) + side * left.x, y: half }, facing);
  }) }];
}

/** Where each dance began, by its steps, which stay the same whatever else is said of it. */
const begun = new WeakMap<readonly CallStep[], SquareSet>();
/** Dance `call` from here. Null when it can't be called: the wrong formation, the wrong people facing, or an ending we can't name. */
export function dance(set: SquareSet, call: SquareCall): Danced | null {
  const from = call.on === undefined ? set : starred(set, call.on);
  const list = from && drafts(from, call);
  if (from === null || list === null) return null;
  let beat = 0;
  const steps = list.map(({ figure, hand = "none", pairs, alone, also, beats, after }): CallStep => {
    const from = beat;
    beat += beats;
    return { figure, hand, pairs, ...(alone === undefined ? {} : { alone }), ...(also === undefined ? {} : { also }), from, to: beat, after };
  });
  const after = steps.at(-1)?.after ?? from;
  const formation = formationOf(after);
  if (formation === null || (BOXES.has(formation) && isStuck(after))) return null;
  const sweeps = sweepAfter(set, call);
  begun.set(steps, set);
  return { call, steps, beats: beat, after, formation, ...(sweeps === null ? {} : { sweeps }) };
}
/** Four boys or four girls in a 1/4 box: none of them has anybody to run round, so there'd be no way on. */
const isStuck = (box: SquareSet): boolean => new Set(DANCERS.filter((key) => isCenter(box[key])).map(isBoy)).size === 1;
/** Who's still turning round the middle of a facing four at the end of a call, and which way: by the right hand or shoulder is clockwise, to the left. */
function sweepAfter(set: SquareSet, { call, who, way }: SquareCall): Pick<SquareCall, "who" | "way"> | null {
  const from = formationOf(set);
  const right = from === "rh-two-faced-lines" || from === "rh-tidal-two-faced-line";
  if (call === "flutterwheel") return { who, way: "left" };
  if (call === "reverse-flutterwheel") return { who, way: "right" };
  if (call === "sweep-a-quarter" && way !== undefined) return { who, way };
  // From lines that face one way nobody ends facing anybody they've turned with.
  if (call === "wheel-and-deal") return right || from === "lh-two-faced-lines" || from === "lh-tidal-two-faced-line" ? { who, way: right ? "left" : "right" } : null;
  return call === "ferris-wheel" ? { who: "centers", way: right ? "left" : "right" } : null;
}

/** Worked out the first time it's asked for. */
const once = <T>(work: () => T): (() => T) => { let made: { readonly it: T } | null = null; return () => (made ??= { it: work() }).it; };
const WHO = ["all", "couples", "heads", "sides", "centers", "outsides", "boys", "girls"] as const satisfies readonly Who[];
const CALLS_HERE = [
  "pass-thru", "star-thru", "square-thru", "right-and-left-thru", "dosado", "california-twirl", "partner-trade", "allemande-left", "right-and-left-grand", "promenade",
  "ocean-wave", "touch-a-quarter", "swing-thru", "run", "trade", "bend-the-line", "wheel-and-deal", "circulate", "extend", "double-pass-thru",
  "trade-by", "zoom", "pass-the-ocean", "slide-thru", "pass-to-the-center", "left-square-thru", "left-swing-thru", "ferris-wheel", "couples-trade",
  "lead-right", "lead-left", "veer-left", "veer-right", "dive-thru", "box-the-gnat", "half-sashay", "rollaway", "u-turn-back",
  "courtesy-turn", "ladies-chain", "chain-down-the-line", "flutterwheel", "reverse-flutterwheel", "wheel-around", "reverse-wheel-around",
  "first-couple-go-left", "circle-to-a-line", "cloverleaf", "separate", "split-two",
  "single-hinge", "couples-hinge", "scoot-back", "recycle", "spin-the-top", "cast-off-three-quarters", "fold", "cross-fold", "cross-run", "centers-in",
  "tag-the-line", "three-quarter-tag", "half-tag", "quarter-tag",
  "allemande-right", "single-circle-to-a-wave", "circle-left", "circle-right", "alamo-style", "balance", "right-hand-star", "left-hand-star", "forward-and-back", "wrong-way-promenade", "single-file-promenade", "grand-square", "weave-the-ring", "wrong-way-grand", "swing", "arm-turn", "ladies-in-men-sashay", "dosado-to-a-wave",
  "walk-and-dodge", "turn-thru", "left-turn-thru", "eight-chain-thru", "spin-chain-thru", "dixie-style",
  "do-paso", "walk-around-the-corner", "see-saw", "slip-the-clutch", "allemande-thar", "wrong-way-thar", "shoot-the-star", "shoot-the-star-full-around", "backtrack",
  ...PLUS_CALLS,
] as const satisfies readonly SquareCallId[];
/** How far past the 2026 Mainstream a hint can go: not at all, to the older calls for dancers who've been taught them, or to those and the Plus ones. */
export type Beyond = "mainstream" | "older" | "plus";
/** Of CALLERLAB's Plus program, by its definitions of 2025-08-20: danced for whoever asks, and hinted only to dancers who know it. */
export const PLUS: ReadonlySet<SquareCallId> = new Set<SquareCallId>([...PLUS_CALLS, "and-roll", "and-spread"]);
/** Where each starts, as its definition has it. */
const PLUS_FROM: Readonly<Record<PlusCall, readonly FormationId[]>> = {
  "acey-deucey": ["rh-parallel-waves", "lh-parallel-waves", "rh-two-faced-lines", "lh-two-faced-lines"],
  "explode-the-wave": ["rh-parallel-waves", "lh-parallel-waves", "rh-tidal-wave", "lh-tidal-wave"], "trade-the-wave": ["rh-parallel-waves", "lh-parallel-waves", "rh-tidal-wave", "lh-tidal-wave"],
  "fan-the-top": ["rh-parallel-waves", "lh-parallel-waves", "rh-two-faced-lines", "lh-two-faced-lines", "rh-tidal-wave", "lh-tidal-wave"], "chase-right": ["lines-facing-out"],
  "grand-swing-thru": ["rh-tidal-wave", "lh-tidal-wave"], "follow-your-neighbor": ["rh-parallel-waves", "lh-parallel-waves"], "triple-scoot": ["rh-columns", "lh-columns"], "track-2": ["completed-double-pass-thru"],
  "linear-cycle": ["rh-parallel-waves", "lh-parallel-waves", "rh-tidal-wave", "lh-tidal-wave"], "peel-off": ["completed-double-pass-thru", "double-pass-thru", "rh-parallel-waves", "lh-parallel-waves"], "peel-the-top": ["rh-parallel-waves", "lh-parallel-waves"],
  "explode-and": ["rh-parallel-waves", "lh-parallel-waves", "rh-tidal-wave", "lh-tidal-wave"], "load-the-boat": ["facing-lines"], "crossfire": ["rh-two-faced-lines", "lh-two-faced-lines"], "coordinate": ["rh-columns", "lh-columns"], "dixie-grand": ["double-pass-thru"],
  "diamond-circulate": ["rh-diamonds", "lh-diamonds"], "flip-the-diamond": ["rh-diamonds", "lh-diamonds"], "cut-the-diamond": ["rh-diamonds", "lh-diamonds"],
  "all-8-spin-the-top": ["thar", "wrong-way-thar"], "ping-pong-circulate": ["rh-quarter-tag", "lh-quarter-tag"],
  "relay-the-deucey": ["rh-parallel-waves", "lh-parallel-waves"], "spin-chain-the-gears": ["rh-parallel-waves", "lh-parallel-waves"], "spin-chain-and-exchange-the-gears": ["rh-parallel-waves", "lh-parallel-waves"],
  // It's from home to home, so it's no way on to anywhere.
  "teacup-chain": [],
};
/** On the older charts, and not in CALLERLAB's 2026 program. They're danced for whoever asks, but they aren't among the hints. */
export const OLDER: ReadonlySet<SquareCallId> = new Set<SquareCallId>(["walk-and-dodge", "turn-thru", "left-turn-thru", "eight-chain-thru", "spin-chain-thru", "dixie-style", "do-paso", "walk-around-the-corner", "see-saw",
  "allemande-thar", "wrong-way-thar", "slip-the-clutch", "shoot-the-star", "shoot-the-star-full-around"]);
const COUNTS = [1, 2, 3, 4] as const;
const CHAIN_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/** The 2026 definitions time a star from half way round. */
const STAR_COUNTS = [2, 3, 4] as const;
/** What there is a "keep walking" of. */
const WALKS: ReadonlySet<SquareCallId> = new Set<SquareCallId>(["promenade", "wrong-way-promenade", "single-file-promenade"]);

/**
 * Whether CALLERLAB's charts have this call from this formation, with two the charts leave to the caller: "face your partner,
 * Right and Left Grand" from home; and the couples facing in on an inverted square, who can do what they could from a squared set.
 * `beyond` lets in the {@link OLDER} ones, from where the older charts had them, or the {@link PLUS} ones too, which no chart has: those are from where their definitions start.
 */
export function isStandard(call: SquareCallId, formation: FormationId, beyond: Beyond = "mainstream"): boolean {
  // It goes on from a call, and not from a formation.
  if (call === "and-roll" || call === "and-spread") return false;
  // Its own chart has only where it ends. The way in is an Allemande Thar's, by the other hand.
  if (call === "wrong-way-thar") return formation !== "thar" && formation !== "wrong-way-thar" && isStandard("allemande-thar", formation, beyond);
  // No chart has anything from diamonds, but going on with the Hinge is how anybody gets out of them.
  if (DIAMONDS.has(formation) && call === "single-hinge") return true;
  // The one into them is on the chart from right-hand lines, but nothing Mainstream goes on from there.
  if (TWO_FACED.has(formation) && call === "single-hinge") return beyond === "plus";
  if (isPlus(call)) return beyond === "plus" && PLUS_FROM[call].includes(formation);
  // No chart has a promenade going on from one, and nothing there is hinted at: the way on is only ever the way home.
  if ((OLDER.has(call) && beyond === "mainstream") || call === "backtrack" || WALKING.has(formation) || isOpposed(formation)) return false;
  if (call === "right-and-left-grand" && formation === "squared-set") return true;
  // No chart has these two. These are where the 2026 definition starts an Allemande Right, but for a ring; a Single Circle to a Wave is for any who are facing, so it goes wherever a Step to a Wave does.
  // The 2026 definitions have these from the ring; and Alamo Style from wherever an Allemande Left goes. Of what the older charts put under Alamo Style, the ring's own line is a Balance.
  if (formation === "alamo-ring") return call === "allemande-left" || call === "allemande-right" || call === "balance" || call === "swing-thru" || call === "left-swing-thru";
  // Part of a Promenade on the charts, and only in a few places there.
  if (call === "single-file-promenade") return false;
  if (call === "alamo-style") return isStandard("allemande-left", formation);
  // No chart has a Run from a 1/4 box, but it's how anybody gets out of one.
  if (BOXES.has(formation)) return call === "run" || call === "circulate";
  // By the definition any facing couples, which is more than the older charts have.
  if (isStar(call)) return (["squared-set", "circle", "eight-chain-thru", "facing-lines", "double-pass-thru", "trade-by"] as readonly FormationId[]).includes(formation);
  if (call === "balance") return formation === "rh-parallel-waves" || formation === "lh-parallel-waves" || formation === "rh-tidal-wave" || formation === "lh-tidal-wave";
  if (call === "allemande-right") return formation === "rlg-circle" || formation === "eight-chain-thru" || formation === "rh-parallel-waves";
  if (call === "single-circle-to-a-wave") return isStandard("ocean-wave", formation);
  // An entry of its own in the 2026 definitions, and on no chart.
  if (call === "dosado-to-a-wave") return false;
  return callsFrom(formation).includes(call) || (formation === "inverted-square" && callsFrom("squared-set").includes(call));
}

/** Every way of saying every call, whoever it's to. */
const EVERY_WAY = once(() => WHO.flatMap((who) => CALLS_HERE.filter((call) => who !== "couples" || call === "circulate").flatMap((call): readonly SquareCall[] =>
  (call === "square-thru" || call === "left-square-thru" || call === "circle-left" || call === "circle-right" ? COUNTS.map((count) => ({ call, who, count }))
    : call === "eight-chain-thru" ? CHAIN_COUNTS.map((count) => ({ call, who, count }))
    : isStar(call) ? STAR_COUNTS.map((count) => ({ call, who, count }))
    : (call === "promenade" || call === "wrong-way-promenade") && (who === "heads" || who === "sides") ? COUNTS.map((count) => ({ call, who, count }))
    : WALKS.has(call) && who === "all" ? [{ call, who }, { call, who, into: "walking" }]
    : call === "separate" ? [{ call, who, count: 1 }, { call, who, count: 2 }, { call, who, count: 1, into: "middle" }, { call, who, count: 2, into: "middle" }]
    : call === "tag-the-line" ? [{ call, who }, { call, who, face: "in" }, { call, who, face: "out" }, { call, who, face: "left" }, { call, who, face: "right" }]
    : call === "first-couple-go-left" ? [{ call, who, way: "left" }, { call, who, way: "right" }]
    : call === "swing" ? [{ call, who }, { call, who, with: "corner" }]
    : call === "ocean-wave" || call === "touch-a-quarter" || call === "dosado" || call === "grand-swing-thru" ? [{ call, who }, { call, who, way: "left" }]
    : call === "arm-turn" ? who !== "all" && who !== "centers" ? [] : (["right", "left"] as const).flatMap((way) => STAR_COUNTS.map((count): SquareCall => ({ call, who, way, count }))).concat(who === "all" ? [{ call, who, way: "right", with: "partner" }, { call, who, way: "left", with: "corner" }, { call, who, way: "right", with: "corner" }] : [])
    : [{ call, who }]))));
const standardFrom = new Map<string, readonly SquareCall[]>();
/** Every way of saying each standard call from a formation, whether or not it fits who's where. */
function sayings(formation: FormationId, beyond: Beyond): readonly SquareCall[] {
  const name = `${formation} ${beyond}`;
  const known = standardFrom.get(name);
  if (known !== undefined) return known;
  const list = EVERY_WAY().filter(({ call }) => isStandard(call, formation, beyond));
  // By the Circle Rule, whatever the heads or the sides can do from a square.
  const all = formation === "circle" ? [...list.filter(({ who }) => who === "all"), ...sayings("squared-set", beyond).filter(({ call, who }) => who === "heads" || who === "sides" || (isStar(call) && isHalf(who)))] : list;
  standardFrom.set(name, all);
  return all;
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
const NORMAL_ONLY: ReadonlySet<SquareCallId> = new Set(["pass-the-ocean", "lead-right", "lead-left", "veer-left", "veer-right", "half-sashay", "rollaway", "courtesy-turn", "wheel-around", "reverse-wheel-around", "first-couple-go-left", "wheel-and-deal", "flutterwheel", "reverse-flutterwheel", "square-thru", "left-square-thru"]);
/** {@link fits}, for the calls in {@link fromLines}. */
function lineFits(set: SquareSet, formation: FormationId, call: LineCall, who: Who): boolean {
  const end = (key: SquareDancer) => Math.abs(inFour(set, key).long) === 3;
  /** Whether the boys are all the ones who `are`, and the girls the ones who aren't. */
  const boysAre = (are: (key: SquareDancer) => boolean) => DANCERS.every((key) => isBoy(key) === are(key));
  const alike = (keys: readonly SquareDancer[]) => new Set(keys.map(isBoy)).size === 1;
  const out = () => DANCERS.filter((key) => facingOut(set, [key]));
  switch (call) {
    case "couples-hinge": return areNormalIn(couplesIn(set), set);
    // Everybody, if those facing out are all boys or all girls; the centers of the others, whoever they are.
    case "scoot-back": return who === "centers" || (formation === "rh-parallel-waves" && alike(out()));
    // Boys on the ends of a right-hand wave.
    case "recycle": return TAGS.has(formation) ? handOf(formation) === "right" && DANCERS.every((key) => !onMiddle(set[key]) || isBoy(key) !== isCenter(set[key])) : boysAre((key) => end(key) === (handOf(formation) === "right"));
    case "spin-the-top": return boysAre((key) => !end(key));
    // Not two boys and then two girls: from there it's nobody's own partner either side.
    case "cast-off-three-quarters":
      return formation === "lines-facing-out" || (COLUMNS.has(formation) ? alternates(set) : boysAre(end) || boysAre((key) => !end(key)) || alike(out()));
    case "fold": return who === "centers" || who === "outsides" || boysAre((key) => end(key) === (who === "boys")) || (formation === "rh-parallel-waves" && boysAre((key) => facingOut(set, [key]) === (who === "boys")));
    case "cross-fold":
      if (WAVES.has(formation)) return (who === "centers" && alike(DANCERS.filter((key) => !end(key)))) || (who === "outsides" && formation === "rh-parallel-waves" && boysAre(end));
      return who === "outsides" && formation === "lines-facing-out" && DANCERS.every((key) => isBoy(key) === onLeftOfMiddle(set[key]));
    case "cross-run": return who === "centers" && (boysAre(end) || (formation === "lh-parallel-waves" && boysAre((key) => !end(key))));
    case "single-hinge": case "centers-in": case "tag-the-line": return true;
    // Two boys and two girls together, if the line faces out. Any quarter of the way needs the boys on their left.
    case "half-tag": return TWO_FACED.has(formation) || areAlike(set);
    case "quarter-tag": case "three-quarter-tag":
      if (WAVES.has(formation)) return boysAre(end) || boysAre((key) => !end(key));
      if (formation === "lines-facing-out") return DANCERS.every((key) => isBoy(key) === onLeftOfMiddle(set[key]));
      return [true, false].some((normal) => (couplesIn(set) ?? []).every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === (isBoy(a) === normal)));
  }
}
/** Whether boys and girls are one after another all the way down both sides of a column. */
const alternates = (set: SquareSet): boolean => {
  const inX = alongX(set);
  return DANCERS.every((key) => { const { x, y } = set[key]; const behind = DANCERS.find((k) => (inX ? set[k].x === x - 2 && set[k].y === y : set[k].y === y - 2 && set[k].x === x)); return behind === undefined || isBoy(behind) !== isBoy(key); });
};
/** Whether every couple is two boys or two girls. */
const areAlike = (set: SquareSet): boolean => (couplesIn(set) ?? []).every(([a, b]) => isBoy(a) === isBoy(b));
const areNormalIn = (pairs: Pairs | null, set: SquareSet): boolean => pairs !== null && pairs.every(([a, b]) => isBoy(a) !== isBoy(b) && onLeftOf(set, a, b) === isBoy(a));

/** Whether who's where is one of the arrangements the charts give a call. The rest of the calls look for themselves. */
function fits(set: SquareSet, formation: FormationId, { call, who, into, way, with: whom }: SquareCall): boolean {
  if ((call === "arm-turn" && whom !== undefined) || into === "walking") return false;
  // Its chart is for couples facing out.
  if (call === "courtesy-turn" && (formation === "eight-chain-thru" || formation === "rlg-circle") && who === "all") return false;
  // A Circle Four is for asking by name.
  if ((call === "circle-left" || call === "circle-right") && (who !== "all" || formation === "eight-chain-thru")) return false;
  // The charts have these by the right.
  if (way === "left" && (call === "ocean-wave" || call === "touch-a-quarter" || call === "dosado")) return false;
  if (formation === "circle" && isHalf(who)) return fits(squaredFrom(set), "squared-set", { call, who, ...(into === undefined ? {} : { into }) });
  // No chart names the centers or the ends of each four in a tidal line.
  if (TIDAL.has(formation) && (who === "centers" || who === "outsides")) return false;
  if (call === "circulate") return circulateFits(set, formation, who);
  if (call === "extend") return extendFits(set, formation);
  if (call === "bend-the-line" && formation === "lines-facing-out") return areNormal(set, DANCERS);
  // The heads' and sides' is on the charts, but nothing they have goes on from it: it's for asking by name.
  if (call === "touch-a-quarter") return formation !== "squared-set" && formation !== "inverted-square";
  // Two in the middle, hand in hand.
  if (call === "trade") return TAGS.has(formation) || ((WAVES.has(formation) || TWO_FACED.has(formation) || COLUMNS.has(formation)) && (called(set, who) ?? []).every((key) => isCenter(set[key])));
  // "0" or "3": the couples facing out.
  if (call === "trade-by") return areNormal(set, called(set, "outsides"));
  // "0" or "4": the couples in the center.
  if (call === "pass-to-the-center" || call === "dive-thru") return areNormal(set, called(set, "centers"));
  if (isLineCall(call)) return lineFits(set, formation, call, who);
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
 * from the call before it, so it's only here when `last` is that call and ended in a way that can. `older` has the
 * {@link OLDER} ones as well, for dancers who've been taught them.
 */
export function callsNow(set: SquareSet, last?: Danced, beyond: Beyond = "mainstream"): readonly Danced[] {
  const formation = formationOf(set);
  if (formation === null) return [];
  // Nothing on the charts ends in inverted lines, whatever they say it starts from.
  const now = sayings(formation, beyond).flatMap((call) => (fits(set, formation, call) ? dance(set, call) ?? [] : [])).filter((danced) => !INVERTED.has(danced.formation));
  const sweep = last?.sweeps && dance(set, { call: "sweep-a-quarter", ...last.sweeps });
  return sweep ? [...now, sweep] : now;
}

/** Who's in a star that a Star Promenade can go on from. */
const starOf = ({ call, who }: SquareCall): "boys" | "girls" | null => (call === "left-hand-star" && who === "boys" ? "boys" : call === "right-hand-star" && who === "girls" ? "girls" : null);

/** What there is to add to the call before, `last`, which left them here: & Roll, for whoever was still turning as it ended, and & Spread. Neither goes on from the other, or from itself. */
export function goingOn(set: SquareSet, last: Danced | undefined): readonly Danced[] {
  if (last === undefined || last.call.call === "and-roll" || last.call.call === "and-spread") return [];
  const from = begun.get(last.steps);
  const rolls = from === undefined ? null : rollsAfter(from, last);
  return [rolls === null ? null : dance(set, { call: "and-roll", who: "all", rolls }), dance(set, { call: "and-spread", who: "all" })].filter((d) => d !== null);
}
/**
 * Every call that's proper from here by CALLERLAB's 2026 definitions, danced: {@link callsNow} first, and then what the charts leave out.
 * The charts have the arrangements dancers are used to. The definitions say where a call starts, and only a few (a Star Thru, a California
 * Twirl, a Courtesy Turn) say who has to be where. {@link dance} sees to those, but for a Ladies Chain, which it will do for sashayed couples.
 */
export function legalNow(set: SquareSet, last?: Danced): readonly Danced[] {
  const now = [...callsNow(set, last)];
  if (formationOf(set) === null) return now;
  now.push(...goingOn(set, last));
  // They sashay the way the circle was going.
  if (last?.call.call === "circle-right") for (const who of ["girls", "boys"] as const) { const right = dance(set, { call: "ladies-in-men-sashay", who, way: "right" }); if (right !== null) now.push(right); }
  const rightward = last?.call.call === "circle-right";
  // A Star Promenade is for a star that's still turning: four boys by the left, or four girls by the right, so that whoever they pick up is outside on the right side of them.
  const whose = last === undefined ? null : starOf(last.call);
  const round = whose === null ? null : last?.round ?? last?.call.count ?? 4;
  const starred = whose === null ? null : dance(set, { call: "star-promenade", who: whose });
  // By the left each quarter is on to the girl of the next couple round, so three is to the one before his own: his corner. The girls go the other way, and it comes to the same.
  if (starred !== null && round !== null) now.push(round % 4 === 0 ? { ...starred, picksUp: "partner" } : round % 4 === 3 ? { ...starred, picksUp: "corner" } : starred);
  const saying = ({ call, who, count, way, into, face, with: whom }: SquareCall) => [call, who, count, way, into, face, whom].join(" ");
  const have = new Set(now.map((d) => saying(d.call)));
  const all = [...now, ...EVERY_WAY().flatMap((call) => (have.has(saying(call)) || (rightward && call.call === "ladies-in-men-sashay") || (call.call === "ladies-chain" && !fits(set, "squared-set", call)) ? [] : dance(set, call) ?? []))];
  return round === null ? all : all.map((d) => (starOf(d.call) === whose ? { ...d, round: round + (d.call.count ?? 4) } : d));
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
const marksOf = (set: SquareSet): string => DANCERS.map((k) => mark(set[k])).join("");
/** The same for a set, from everybody's marks, however it's turned, and whichever couple is called number 1: all that matters is who is whose. */
function whoseOf(all: string): string {
  let least = "";
  let marks = all;
  for (let n = 0; n < 4; n++) {
    // Two characters a couple, so each start is a couple further on.
    for (let from = 0; from < 8; from += 2) {
      const these = marks.slice(from) + marks.slice(0, from);
      if (least === "" || these < least) least = these;
    }
    marks = Array.from(marks, markTurned).join("");
  }
  return least;
}
const turnedMarks = new Map<string, string>();
/** A {@link mark} for somebody a quarter further round the set. */
function markTurned(of: string): string {
  const known = turnedMarks.get(of);
  if (known !== undefined) return known;
  const turnedTo = of === " " ? of : mark(quarter(placeOf(of)));
  turnedMarks.set(of, turnedTo);
  return turnedTo;
}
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
function estimateBy(key: (set: SquareSet) => string, could: (set: SquareSet) => boolean, beyond: Beyond): Estimate {
  const before = new Map<string, string[]>([[key(SQUARED_SET), []]]);
  const far = new Map<string, number>();
  const waiting = [SQUARED_SET];
  for (let set = waiting.pop(); set !== undefined; set = waiting.pop()) {
    const here = key(set);
    if (could(set)) far.set(here, 0);
    for (const { after: marks } of goesTo(marksOf(set), beyond)) {
      const after = setFrom(marks);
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
const homeBy = (beyond: Beyond) => once(() => estimateBy(boysKey, (set) => boysKey(set) === boysKey(SQUARED_SET), beyond));
const estimateHome: Readonly<Record<Beyond, () => Estimate>> = { mainstream: homeBy("mainstream"), older: homeBy("older"), plus: homeBy("plus") };
/** What a search is after. */
interface Goal {
  readonly reached: (set: SquareSet) => boolean;
  readonly atLeast: Estimate;
  /** The same for sets that are as far from it as each other. */
  readonly key: (set: SquareSet) => string;
}
/** The fewest calls to a goal, or null if none within `most` gets there. The sets that could be nearest it are looked at first (A*). */
function fewestCalls(set: SquareSet, { reached, atLeast, key }: Goal, most: number, may: May, beyond: Beyond): readonly Danced[] | null {
  if (most < 0) return null;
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
    for (const danced of callsNow(here.at, undefined, beyond)) {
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

/** Which calls a search can use. */
type May = (danced: Danced) => boolean;
const ANY: May = () => true;
/** A finish isn't on the way to one. */
const onTheWay = (may: May): May => (danced) => danced.call.call !== "right-and-left-grand" && may(danced);

/** A call as {@link dance} would give it, danced only if somebody looks at more than what was called. */
function whenAsked(set: SquareSet, call: SquareCall): Danced {
  let made: Danced | null = null;
  const it = (): Danced => {
    made ??= dance(set, call);
    /* v8 ignore next -- it was danced from here when the map was made */
    if (made === null) throw new Error(`${call.call} can't be danced from here`);
    return made;
  };
  return { call, get steps() { return it().steps; }, get beats() { return it().beats; }, get after() { return it().after; }, get formation() { return it().formation; } };
}
/**
 * **The map**: every set as far as who's whose goes ({@link whoseOf}), about a thousand of them, and which of them each call goes to. It's gone through once, whichever calls can be used,
 * and after that how far any set is from a finish is looked up. A search from each set by itself took up to two seconds.
 */
interface Chart {
  readonly ids: Map<string, number>; readonly sets: SquareSet[]; readonly to: (readonly { readonly id: number; readonly call: SquareCall }[])[];
  /** What can be called from one set with each pattern of boys and girls, and everybody's mark after it. */
  readonly patterns: Map<string, { readonly marks: string; readonly calls: readonly { readonly call: SquareCall; readonly after: string }[] }>;
  /** How far each is from what's wanted by the calls that may be used, for as long as whoever chose those keeps them; -1 if there's no way. */
  readonly fars: WeakMap<May, Map<Wanted, readonly number[]>>;
}
const blank = (): Chart => ({ ids: new Map(), sets: [], to: [], patterns: new Map(), fars: new WeakMap() });
/** One without the {@link OLDER} calls, and one with them that's only filled in for somebody who's been taught any. */
const charts: Readonly<Record<Beyond, Chart>> = { mainstream: blank(), older: blank(), plus: blank() };
const chartOf = (beyond: Beyond): Chart => charts[beyond];
/** A set back from its {@link mark}s, one for each of {@link DANCERS}. */
function setFrom(marks: string): SquareSet {
  const at = DANCERS.map((_, i) => placeOf(marks.charAt(i)));
  return each((key) => at[DANCERS.indexOf(key)] ?? SQUARED_SET[key]);
}
const placeOf = (of: string): Placement => { const code = of.charCodeAt(0) - 48; const place = Math.floor(code / 16); return { x: Math.floor(place / 15) - 7, y: (place % 15) - 7, facing: (code % 16) * 22.5 }; };
const turnedOnce = (marks: string): string => Array.from(marks, markTurned).join("");
/** Where boys and girls are, turned the way that comes first of the four; how many quarters that is; and everybody's mark that way round. */
function patternOf(marks: string): { readonly key: string; readonly marks: string; readonly turns: number } {
  let least = { key: "", marks, turns: 0 };
  let now = marks;
  for (let turns = 0; turns < 4; turns++) {
    const all = Array.from(now);
    const key = [0, 1].map((sex) => all.filter((_, i) => i % 2 === sex).sort().join("")).join("");
    if (turns === 0 || key < least.key) least = { key, marks: now, turns };
    now = turnedOnce(now);
  }
  return least;
}
/**
 * Everywhere {@link callsNow} goes from here, as marks. What can be called, and where everybody goes, depends on where boys and girls are and never on which of them it is, so it's worked out
 * once for each pattern, about 130 of them, and the names put in. Only a Promenade home looks at whose home is where, and that's from the Grand circle and left-hand two-faced lines.
 */
function goesTo(marks: string, beyond: Beyond): readonly { readonly call: SquareCall; readonly after: string }[] {
  const workedOut = (from: string) => callsNow(setFrom(from), undefined, beyond).map(({ call, after }) => ({ call, after: marksOf(after) }));
  const formation = formationOf(setFrom(marks));
  if (formation === "rlg-circle" || formation === "lh-two-faced-lines") return workedOut(marks);
  const { patterns } = chartOf(beyond);
  const here = patternOf(marks);
  const known = patterns.get(here.key) ?? { marks: here.marks, calls: workedOut(here.marks) };
  patterns.set(here.key, known);
  // Whoever of the same sex is where each of them is there.
  const who = Array.from(here.marks, (of, i) => [0, 2, 4, 6].map((n) => n + (i % 2)).find((n) => known.marks.charAt(n) === of) ?? i);
  // And turned back again, which makes the heads the sides if it's a quarter.
  const swapped = here.turns % 2 === 1;
  return known.calls.map(({ call, after }) => {
    let there = who.map((n) => after.charAt(n)).join("");
    for (let n = here.turns; n > 0 && n < 4; n++) there = turnedOnce(there);
    return { call: swapped && (call.who === "heads" || call.who === "sides") ? { ...call, who: call.who === "heads" ? "sides" : "heads" } : call, after: there };
  });
}
/** Which set on the map this is, with everywhere that can be reached from it there too. */
function onChart(set: SquareSet, beyond: Beyond): number {
  const { ids, sets, to } = chartOf(beyond);
  const waiting: string[] = [];
  const idOf = (marks: string): number => {
    const k = whoseOf(marks);
    const known = ids.get(k);
    if (known !== undefined) return known;
    ids.set(k, sets.length);
    waiting.push(marks);
    return sets.push(setFrom(marks)) - 1;
  };
  const id = idOf(marksOf(set));
  // The list grows as it's gone through.
  for (const marks of waiting) to.push(goesTo(marks, beyond).map(({ call, after }) => ({ id: idOf(after), call })));
  return id;
}
type Wanted = (set: SquareSet) => boolean;
/** How many calls this is from the nearest set that's `wanted`, or null if there's no way. */
function howFar(set: SquareSet, wanted: Wanted, may: May, beyond: Beyond): number | null {
  const id = onChart(set, beyond);
  const { sets, to, fars } = chartOf(beyond);
  const mine = fars.get(may) ?? new Map<Wanted, readonly number[]>();
  fars.set(may, mine);
  const known = mine.get(wanted);
  // A map that's grown since has somewhere new on it, so it's gone over again.
  if (known?.length === sets.length) return known[id] === -1 ? null : known[id] ?? null;
  const mayGo = onTheWay(may);
  const from: number[][] = sets.map(() => []);
  to.forEach((all, n) => { const at = sets[n] ?? set; for (const { id: k, call } of all) if (mayGo(whenAsked(at, call))) from[k]?.push(n); });
  const calls: number[] = sets.map((at) => (wanted(at) ? 0 : -1));
  // The list grows as it's gone through, nearest first.
  const next = [...calls.keys()].filter((n) => calls[n] === 0);
  for (const n of next) for (const k of from[n] ?? []) if (calls[k] === -1) { calls[k] = (calls[n] ?? 0) + 1; next.push(k); }
  mine.set(wanted, calls);
  return calls[id] === -1 ? null : calls[id] ?? null;
}
/** The fewest calls to a set that's `wanted`, or null if none within `most` gets there: one nearer each time. */
function shortest(set: SquareSet, wanted: Wanted, most: number, may: May, beyond: Beyond): readonly Danced[] | null {
  const far = howFar(set, wanted, may, beyond);
  if (far === null || far > most) return null;
  const by: Danced[] = [];
  const mayGo = onTheWay(may);
  for (let left = far - 1; left >= 0; left--) {
    const next = callsNow(by.at(-1)?.after ?? set, undefined, beyond).find((danced) => mayGo(danced) && howFar(danced.after, wanted, may, beyond) === left);
    /* v8 ignore next -- the map says there is one */
    if (next === undefined) return null;
    by.push(next);
  }
  return by;
}

/**
 * What `find` finds from here, or if that's nothing, the shortest it finds after one call of {@link legalNow}: from a few sets nobody gets to
 * by the charts (couples in lines of eight, not normal ones), no standard call gets anywhere.
 */
function orAfterOne(set: SquareSet, most: number, may: May, find: (set: SquareSet, most: number) => readonly Danced[] | null): readonly Danced[] | null {
  const now = find(set, most);
  if (now !== null || most === 0) return now;
  return legalNow(set).reduce<readonly Danced[] | null>((best, danced) => {
    const then = may(danced) ? find(danced.after, (best?.length ?? most + 1) - 2) : null;
    return then === null ? best : [danced, ...then];
  }, null);
}

/**
 * The fewest calls that get everybody home from here, or null if none within `most` does: a get-out. `may` leaves out calls you
 * don't want; it has to treat heads and sides alike, because only one of each four sets that are turns of each other is looked at.
 * `older` is for dancers who've been taught {@link OLDER} calls, here and in the other searches: `may` still says which. Without it none is used from the charts.
 */
export function wayHome(set: SquareSet, most = 12, may: May = ANY, beyond: Beyond = "mainstream"): readonly Danced[] | null {
  return orAfterOne(set, most, may, (from, within) => fewestCalls(from, { reached: isHome, atLeast: estimateHome[beyond](), key }, within, may, beyond));
}

/**
 * Whether Allemande Left, Right and Left Grand can be called now and is right: every boy has his own corner for the Allemande, and
 * his own partner for the Grand, whom he meets again at the end of it.
 */
export function isAllemande(set: SquareSet): boolean {
  const formation = formationOf(set);
  // From a thar it's how a Slip the Clutch goes on, and from two circles it's with whoever they're passing, though no chart here says so.
  if (formation === null || !(formation === "thar" || isOpposed(formation) || isStandard("allemande-left", formation))) return false;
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
  if (formation === null || !(isOpposed(formation) || isStandard("right-and-left-grand", formation))) return false;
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
export function toAllemande(set: SquareSet, most = 12, may: May = ANY, beyond: Beyond = "mainstream"): readonly Danced[] | null {
  return orAfterOne(set, most, onTheWay(may), (from, within) => shortest(from, isAllemande, within, may, beyond));
}

/** Right and Left Grand is next and right, straight away or after an Allemande Left. */
const isFinish = (set: SquareSet): boolean => isGrand(set) || isAllemande(set);
/** The fewest calls until {@link isGrand} or {@link isAllemande}, whichever's nearer; otherwise as {@link toAllemande}. */
const toFinish = (set: SquareSet, most: number, may: May, beyond: Beyond): readonly Danced[] | null => shortest(set, isFinish, most, may, beyond);
/**
 * A hint: every call from here that's one nearer to a Right and Left Grand, with its own partners all round and everybody in order, each
 * with the fewest that follow it to the end. `then` stops where the finish can be called ({@link isGrand} or {@link isAllemande}). None
 * when it can be called now, or when nothing within `most` gets there. `may` as for {@link wayHome}.
 */
export function towardsGrand(set: SquareSet, most = 12, may: May = ANY, beyond: Beyond = "mainstream"): readonly { readonly next: Danced; readonly then: readonly Danced[] }[] {
  const straight = toFinish(set, most, may, beyond);
  if (straight === null) {
    // As `orAfterOne`, but every one of the shortest.
    const ways = legalNow(set).flatMap((next) => { const then = next.call.call !== "right-and-left-grand" && may(next) ? toFinish(next.after, most - 1, may, beyond) : null; return then === null ? [] : [{ next, then }]; });
    const least = Math.min(...ways.map(({ then }) => then.length));
    return ways.filter(({ then }) => then.length === least);
  }
  const far = straight.length;
  if (far === 0) return [];
  return callsNow(set, undefined, beyond).filter(onTheWay(may)).flatMap((next) => {
    const then = howFar(next.after, isFinish, may, beyond) === far - 1 ? toFinish(next.after, far - 1, may, beyond) : null;
    return then === null ? [] : [{ next, then }];
  });
}
