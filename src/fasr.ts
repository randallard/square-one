/**
 * 🧪 **FASR** (2026-12-28): formation, arrangement, sequence and relationship, the four things a caller reads off a set to know how
 * to get everybody back to their partner. Exploratory, no ADR. Spec: `docs/spec/fasr.md`.
 *
 * It's worked out from where the eight are ({@link fasr}) and kept nowhere. How far off an Allemande Left they are is
 * {@link toAllemande}, beside `wayHome`.
 */

import type { FormationId } from "./formations.js";
import { beforeHinge, DANCERS, besideOf, dancerId, formationOf, squaredFrom, squaredUp, onLeftOf, type SquareDancer, type SquareSet } from "./square.js";

/** Who's where in the formation, boys and girls. Which of these there are depends on the formation: see the spec. */
export type ArrangementId =
  | "normal-couples" | "half-sashayed-couples"
  // Two by two, one couple behind another.
  | "boys-outside" | "girls-outside" | "outsides-normal" | "outsides-half-sashayed"
  // Lines: the couple on the left of each line, and who's on the ends (columns and waves too).
  | "boys-on-points" | "girls-on-points"
  | "boys-on-left" | "girls-on-left" | "boys-on-ends" | "girls-on-ends"
  // Two-faced lines and waves.
  | "boys-facing-out" | "girls-facing-out" | "out-facers-normal" | "out-facers-half-sashayed" | "out-facing-ends-boys" | "out-facing-ends-girls"
  // Columns, from the front.
  | "girls-lead-alternating" | "boys-lead-alternating" | "girls-in-front" | "boys-in-front"
  // Squares with two couples normal and two not.
  | "heads-normal" | "heads-half-sashayed"
  // And with two boys together, two girls next to them.
  | "boys-at-heads" | "girls-at-heads"
  // Tags with boys and girls in the wave: who's on its ends, and how the couples outside stand.
  | "wave-boys-on-ends-outsides-normal" | "wave-boys-on-ends-outsides-half-sashayed" | "wave-girls-on-ends-outsides-normal" | "wave-girls-on-ends-outsides-half-sashayed"
  | "box-boys-facing-in-outsides-normal" | "box-boys-facing-in-outsides-half-sashayed" | "box-girls-facing-in-outsides-normal" | "box-girls-facing-in-outsides-half-sashayed"
  // Tidal waves and lines, where the inside four and the outside four aren't alike, or each two aren't the same way round.
  | "boys-in-center-four" | "girls-in-center-four" | "boys-nearer-center" | "girls-nearer-center"
  | "alternating";
/** CALLERLAB's number for the arrangement. */
export type ArrangementNumber = "0" | "1/2" | "1" | "2" | "3" | "4";
/** Who a girl is to a boy: his corner is on his left at home, and his right-hand lady one on from his partner. */
export type RelationshipId = "partner" | "right-hand" | "opposite" | "corner";
export interface Relationship {
  readonly boy: SquareDancer;
  /** The girl he's with here. */
  readonly girl: SquareDancer;
  readonly is: RelationshipId;
}
export interface Fasr {
  readonly formation: FormationId;
  readonly arrangement: ArrangementId;
  /** Null where CALLERLAB hasn't given it one. */
  readonly number: ArrangementNumber | null;
  /** Whether they're in the order they started in, counterclockwise round the set. */
  readonly sequence: { readonly boys: boolean; readonly girls: boolean };
  /** One for each boy, in couple order. */
  readonly relationship: readonly Relationship[];
}

type Numbers = Readonly<Partial<Record<ArrangementId, ArrangementNumber>>>;
const COUPLES: Numbers = { "normal-couples": "0", "half-sashayed-couples": "1/2" };
const TWO_BY_TWO: Numbers = { ...COUPLES, "boys-outside": "1", "girls-outside": "2", "outsides-normal": "3", "outsides-half-sashayed": "4" };
/** From what the charts say about each: Recycle's "0" or "4" have a BGGB wave, Spin the Top's "1/2" and "3" a GBBG, and a Trade By's "0" and "3" normal couples outside. */
const TAG: Numbers = {
  "wave-boys-on-ends-outsides-normal": "0", "wave-girls-on-ends-outsides-half-sashayed": "1/2", "wave-girls-on-ends-outsides-normal": "3", "wave-boys-on-ends-outsides-half-sashayed": "4",
};
/** The formations a FASR can be read in, and the numbers CALLERLAB gives their arrangements. */
const NUMBERED = {
  "squared-set": COUPLES, "inverted-square": COUPLES, "out-facing-square": COUPLES,
  "eight-chain-thru": TWO_BY_TWO, "trade-by": TWO_BY_TWO, "double-pass-thru": TWO_BY_TWO, "completed-double-pass-thru": TWO_BY_TWO,
  "facing-lines": { ...COUPLES, "boys-on-left": "1", "girls-on-left": "2", "girls-on-ends": "3", "boys-on-ends": "4" },
  "lines-facing-out": COUPLES,
  "rh-two-faced-lines": { ...COUPLES, "boys-facing-out": "1", "girls-facing-out": "2", "out-facers-normal": "3", "out-facers-half-sashayed": "4" },
  "lh-two-faced-lines": COUPLES,
  "rh-parallel-waves": { "boys-on-ends": "0", "girls-on-ends": "1/2", "girls-facing-out": "1", "boys-facing-out": "2", "out-facing-ends-girls": "3", "out-facing-ends-boys": "4" },
  "lh-parallel-waves": { "girls-on-ends": "0", "boys-on-ends": "1/2" },
  "rh-columns": { "girls-lead-alternating": "0", "boys-lead-alternating": "1/2", "girls-in-front": "1", "boys-in-front": "2", "boys-on-ends": "3", "girls-on-ends": "4" },
  "lh-columns": {},
  "rh-quarter-tag": TAG, "rh-three-quarter-tag": TAG,
  // The chart's "0" for a left-hand one has the boys in the center of the wave.
  "lh-quarter-tag": { "wave-girls-on-ends-outsides-normal": "0" }, "lh-three-quarter-tag": {},
  // Of a tidal wave the charts say "0" and "1/2", each wave of it as a wave of its own; and of a line, the couples.
  "rh-tidal-wave": { "boys-on-ends": "0", "girls-on-ends": "1/2" }, "lh-tidal-wave": {},
  "rh-tidal-two-faced-line": COUPLES, "lh-tidal-two-faced-line": COUPLES,
  "rh-quarter-box": {}, "lh-quarter-box": {}, "inverted-lines-ends-in": {}, "inverted-lines-ends-out": {}, "rh-diamonds": {}, "lh-diamonds": {},
  "rlg-circle": {}, thar: {}, "wrong-way-thar": {}, "opposed-circles": {}, "reverse-opposed-circles": {},
} as const satisfies Partial<Record<FormationId, Numbers>>;
type Readable = keyof typeof NUMBERED;
const isReadable = (formation: FormationId): formation is Readable => formation in NUMBERED;

const isBoy = (key: SquareDancer): boolean => dancerId(key).role === "boy";
const isCenter = (set: SquareSet, key: SquareDancer): boolean => Math.abs(set[key].x) <= 1 && Math.abs(set[key].y) <= 1;
/** How far ahead of the middle of the set they are, the way they face: below nothing for somebody facing in. */
const ahead = (set: SquareSet, key: SquareDancer): number => {
  const { x, y, facing } = set[key];
  const rad = (facing * Math.PI) / 180;
  return Math.round(x * Math.cos(rad) + y * Math.sin(rad));
};
/** Whether everybody who `is` one thing is a boy, or a girl, and nobody else is; null when it's neither. */
function boysAre(is: (key: SquareDancer) => boolean): boolean | null {
  const boys = DANCERS.filter((key) => isBoy(key) === is(key)).length;
  return boys === DANCERS.length ? true : boys === 0 ? false : null;
}
/** The first of these that's so for the boys, or for the girls. */
function whose(...choices: readonly (readonly [(key: SquareDancer) => boolean, ArrangementId, ArrangementId])[]): ArrangementId | null {
  for (const [is, boys, girls] of choices) {
    const found = boysAre(is);
    if (found !== null) return found ? boys : girls;
  }
  return null;
}

function arrangementOf(set: SquareSet, formation: Readable): ArrangementId | null {
  const center = (key: SquareDancer) => isCenter(set, key);
  const end = (key: SquareDancer) => !center(key);
  const out = (key: SquareDancer) => ahead(set, key) > 0;
  /** On the left of their couple. */
  const left = (key: SquareDancer) => { const other = besideOf(set, key); return other !== null && onLeftOf(set, key, other); };
  const couples = [left, "normal-couples", "half-sashayed-couples"] as const;
  switch (formation) {
    case "squared-set": case "out-facing-square":
      return whose(couples, [(key) => left(key) === (Math.abs(set[key].y) === 3), "heads-normal", "heads-half-sashayed"], [(key) => Math.abs(set[key].y) === 3, "boys-at-heads", "girls-at-heads"]);
    case "inverted-square":
      return whose(couples, [(key) => left(key) === out(key), "out-facers-normal", "out-facers-half-sashayed"], [out, "boys-facing-out", "girls-facing-out"]);
    case "eight-chain-thru": case "trade-by": case "double-pass-thru": case "completed-double-pass-thru":
      return whose(couples, [end, "boys-outside", "girls-outside"], [(key) => left(key) === end(key), "outsides-normal", "outsides-half-sashayed"]);
    case "facing-lines": case "lines-facing-out":
      // The end of a line who's on the left of their couple is on the left of the line, and the center beside them is too.
      return whose(couples, [end, "boys-on-ends", "girls-on-ends"], [(key) => left(key) === end(key), "boys-on-left", "girls-on-left"]);
    case "inverted-lines-ends-in": case "inverted-lines-ends-out": {
      // From the left of each line, as somebody in it facing in would have it.
      const { x, y } = set[DANCERS.find(end) ?? "1b"];
      const inX = Math.abs(x) > Math.abs(y);
      const long = (key: SquareDancer) => (inX ? -set[key].x * Math.sign(set[key].y) : set[key].y * Math.sign(set[key].x));
      return whose([end, "boys-on-ends", "girls-on-ends"], [(key) => long(key) < 0, "boys-on-left", "girls-on-left"], [(key) => long(key) === -3 || long(key) === 1, "boys-lead-alternating", "girls-lead-alternating"]);
    }
    case "rh-two-faced-lines": case "lh-two-faced-lines":
      return whose(couples, [out, "boys-facing-out", "girls-facing-out"], [(key) => left(key) === out(key), "out-facers-normal", "out-facers-half-sashayed"]);
    case "rh-parallel-waves": case "lh-parallel-waves":
      return whose([end, "boys-on-ends", "girls-on-ends"], [out, "boys-facing-out", "girls-facing-out"], [(key) => out(key) === end(key), "out-facing-ends-boys", "out-facing-ends-girls"]);
    case "rh-columns": case "lh-columns":
      // First and third from the front are 3 ahead of the middle and 1 behind it.
      return whose([end, "boys-on-ends", "girls-on-ends"], [out, "boys-in-front", "girls-in-front"], [(key) => out(key) === end(key), "boys-lead-alternating", "girls-lead-alternating"]);
    case "rh-quarter-tag": case "lh-quarter-tag": case "rh-three-quarter-tag": case "lh-three-quarter-tag": {
      const wave = (key: SquareDancer) => inWave(set, key);
      return whose([(key) => !wave(key), "boys-outside", "girls-outside"],
        [(key) => (wave(key) ? end(key) : left(key)), "wave-boys-on-ends-outsides-normal", "wave-girls-on-ends-outsides-half-sashayed"],
        [(key) => (wave(key) ? center(key) : left(key)), "wave-girls-on-ends-outsides-normal", "wave-boys-on-ends-outsides-half-sashayed"]);
    }
    case "rh-quarter-box": case "lh-quarter-box":
      return whose([(key) => (center(key) ? !out(key) : left(key)), "box-boys-facing-in-outsides-normal", "box-girls-facing-in-outsides-half-sashayed"],
        [(key) => (center(key) ? out(key) : left(key)), "box-girls-facing-in-outsides-normal", "box-boys-facing-in-outsides-half-sashayed"]);
    case "rh-tidal-wave": case "lh-tidal-wave": case "rh-tidal-two-faced-line": case "lh-tidal-two-faced-line": {
      const far = (key: SquareDancer) => Math.abs(set[key].x + set[key].y);
      const waves = formation.endsWith("wave");
      return whose(waves ? [(key) => far(key) === 1 || far(key) === 7, "boys-on-ends", "girls-on-ends"] : couples, [(key) => far(key) < 4, "boys-in-center-four", "girls-in-center-four"], [(key) => far(key) % 4 === 1, "boys-nearer-center", "girls-nearer-center"]);
    }
    case "rh-diamonds": case "lh-diamonds":
      return whose([(key) => !inWave(set, key), "boys-on-points", "girls-on-points"]);
    case "opposed-circles": case "reverse-opposed-circles":
      return whose([(key) => Math.max(Math.abs(set[key].x), Math.abs(set[key].y)) === 5, "boys-outside", "girls-outside"]);
    case "thar": case "wrong-way-thar":
      return whose([end, "boys-outside", "girls-outside"]);
    case "rlg-circle":
      return "alternating";
  }
}

/** In a tag's wave: only that is on a line through the middle. */
const inWave = (set: SquareSet, key: SquareDancer): boolean => set[key].x === 0 || set[key].y === 0;
/** The couple outside that a dancer in a tag's wave goes to with an Extend, or has come from: the one in their own lane, the way they face. */
function outsideFrom(set: SquareSet, key: SquareDancer, side: 1 | -1): SquareDancer | null {
  const { x, y, facing } = set[key];
  const rad = (facing * Math.PI) / 180;
  const [wx, wy] = [Math.round(Math.cos(rad)), Math.round(Math.sin(rad))];
  const [ax, ay] = wx === 0 ? [(x + side * wy) / 2, 3 * wy] : [3 * wx, (y - side * wx) / 2];
  return DANCERS.find((k) => set[k].x === ax && set[k].y === ay) ?? null;
}

const near = (v: number): number => Math.sign(v) * (4 - Math.abs(v));
/** The girl a boy's with: who the formation puts him with, or, if that's a boy, the one the other way in his quarter of the set. */
function girlWith(set: SquareSet, boy: SquareDancer, formation: Readable): SquareDancer | null {
  if (formation === "rlg-circle") {
    // He faces along the circle, so the next one round: counterclockwise, or after an Allemande Right the other way.
    const { x, y, facing } = set[boy];
    const way = x * Math.sin((facing * Math.PI) / 180) - y * Math.cos((facing * Math.PI) / 180) > 0 ? 1 : -1;
    const angle = (key: SquareDancer) => (Math.atan2(set[key].y, set[key].x) - Math.atan2(set[boy].y, set[boy].x) + 4 * Math.PI) % (2 * Math.PI);
    return DANCERS.filter((key) => !isBoy(key)).sort((a, b) => way * (angle(a) - angle(b)))[0] ?? null;
  }
  if (formation === "thar" || formation === "wrong-way-thar" || formation === "opposed-circles" || formation === "reverse-opposed-circles") {
    // The one he has by the arm, or who he's passing.
    const { x, y } = set[boy];
    return DANCERS.find((key) => key !== boy && Math.sign(set[key].x) === Math.sign(x) && Math.sign(set[key].y) === Math.sign(y)) ?? null;
  }
  if (formation === "squared-set" || formation === "inverted-square" || formation === "out-facing-square") {
    const beside = besideOf(set, boy);
    if (beside === null || !isBoy(beside)) return beside;
    const { x, y } = set[boy];
    return DANCERS.find((key) => set[key].x === Math.sign(x) * Math.abs(y) && set[key].y === Math.sign(y) * Math.abs(x)) ?? null;
  }
  if (formation.endsWith("quarter-tag")) {
    const side = formation.startsWith("lh-") ? -1 : 1;
    // Beside him in a couple, or the one he has in his half of the wave; or, if everybody in the wave's the same, between the wave and the couple in its lane.
    const mate = inWave(set, boy) ? DANCERS.find((key) => inWave(set, key) && set[key].x + set[key].y === near(set[boy].x + set[boy].y)) ?? null : besideOf(set, boy);
    if (mate === null || !isBoy(mate)) return mate;
    return inWave(set, boy) ? outsideFrom(set, boy, side) : DANCERS.find((key) => inWave(set, key) && outsideFrom(set, key, side) === boy) ?? null;
  }
  if (formation.includes("tidal")) {
    // Beside him in his half of his own four, or if that's a boy, the same place in the other half.
    const t = set[boy].x + set[boy].y;
    const four = 4 * Math.sign(t);
    const place = (long: number) => DANCERS.find((key) => set[key].x + set[key].y === four + long) ?? null;
    const long = t - four;
    return [place(near(long)), place(-long)].find((key) => key !== null && !isBoy(key)) ?? null;
  }
  const { x, y } = set[boy];
  const inX = DANCERS.some((key) => Math.abs(set[key].x) === 3);
  const at = (ax: number, ay: number) => DANCERS.find((key) => set[key].x === ax && set[key].y === ay) ?? null;
  // Along the set: beside him in his half of a line or a wave, or who he faces. Across it: his couple when they're one behind another, or his hand in a column.
  const along = inX ? at(near(x), y) : at(x, near(y));
  const across = inX ? at(x, -y) : at(-x, y);
  const acrossFirst = formation === "trade-by" || formation === "double-pass-thru" || formation === "completed-double-pass-thru" || formation === "rh-columns" || formation === "lh-columns" || formation === "rh-quarter-box" || formation === "lh-quarter-box";
  return (acrossFirst ? [across, along] : [along, across]).find((key) => key !== null && !isBoy(key)) ?? null;
}

const RELATIONS = ["partner", "right-hand", "opposite", "corner"] as const satisfies readonly RelationshipId[];
/** Who `girl` is to `boy`, wherever they are. */
export function relationOf(boy: SquareDancer, girl: SquareDancer): RelationshipId {
  return RELATIONS[(dancerId(girl).couple - dancerId(boy).couple + 4) % 4] ?? "partner";
}

/** Whether these four are in order, 1 to 4, counterclockwise round the middle of the set, whoever comes first. */
function inOrder(set: SquareSet, four: readonly SquareDancer[]): boolean {
  const angle = (key: SquareDancer) => Math.atan2(set[key].y, set[key].x);
  const numbers = [...four].sort((a, b) => angle(a) - angle(b)).map((key) => dancerId(key).couple);
  return numbers.every((n, i) => numbers[(i + 1) % 4] === (n % 4) + 1);
}

/** The FASR, or null from a formation we don't name, or a set that isn't the same turned half round. */
export function fasr(set: SquareSet): Fasr | null {
  const formation = formationOf(set);
  // Who's where in a circle, or a promenade, is what it'd be if they stopped and squared up.
  const stopped = formation === "circle" || formation === "alamo-ring" ? squaredFrom(set) : squaredUp(set);
  const square = stopped && fasr(stopped);
  if (square !== null && formation !== null) return { ...square, formation };
  if (formation === null || !isReadable(formation)) return null;
  // Who's with whom in diamonds is as it was in the lines they came from.
  const lines = beforeHinge(set);
  if (lines !== null) {
    const [was, arrangement] = [fasr(lines), arrangementOf(set, formation)];
    return was && arrangement && { ...was, formation, arrangement, number: null };
  }
  const arrangement = arrangementOf(set, formation);
  const boys = DANCERS.filter(isBoy);
  const relationship = boys.flatMap((boy): readonly Relationship[] => {
    const girl = girlWith(set, boy, formation);
    return girl === null || isBoy(girl) ? [] : [{ boy, girl, is: relationOf(boy, girl) }];
  });
  if (arrangement === null || relationship.length !== 4) return null;
  const numbers: Numbers = NUMBERED[formation];
  return {
    formation, arrangement, number: numbers[arrangement] ?? null, relationship,
    sequence: { boys: inOrder(set, boys), girls: inOrder(set, DANCERS.filter((key) => !isBoy(key))) },
  };
}
