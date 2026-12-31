/**
 * **Which way each dancer turns in a step, round what, by which hand, and how they're moving as it starts and ends**: what a caller's flow is
 * made of, and what a set's placements don't say, since half round to the left leaves you where half round to the right does.
 *
 * How far is worked out from where the step starts and ends, so it can't disagree with the dance. Which way, and the rest, is a table by
 * figure and by what the dancer is in it, from CALLERLAB's definitions. What those leave to the dancer, or to us, is named in
 * {@link Part.open}, and shouldn't be judged. Spec: `docs/spec/flow-and-variety.md`.
 */
import { DANCERS, goingRound, startOf, type CallPart, type CallStep, type Danced, type Placement, type SquareDancer, type SquareSet } from "./square.js";

/** What somebody turns round: on the spot, who they have by the hand or go by, themselves and whoever's beside them, four of them, or the set. */
export type Round = "self" | "partner" | "couple" | "four" | "set";
/** `by` is degrees, more than nothing to the left. */
export interface Turning { readonly by: number; readonly round: Round }
export interface HandUse {
  readonly hand: "left" | "right";
  /** Who has the other end of it: who they're doing this with, or whoever's beside them in their couple or wave. */
  readonly with: "partner" | "beside";
  /** Let go of at least two beats before the step ends, by when it ends, or still held after it. */
  readonly until: "early" | "end" | "kept";
  /** Just used, and ready again all the same, because of where it's left: CALLERLAB's own case is a Star Thru before a Right and Left Thru. */
  readonly ready?: true;
}
export type Flow = "forward" | "back" | "left" | "right" | "still";
/** One dancer's part in one step. */
export interface Part {
  /** In order; none is straight ahead, or standing. */
  readonly turns: readonly Turning[];
  /** In the order they're used. */
  readonly hands: readonly HandUse[];
  readonly flow: { readonly start: Flow; readonly end: Flow };
  /** What the definitions don't settle for this dancer here. What's given is ours, and shouldn't be judged. */
  readonly open?: readonly ("turns" | "hands" | "flow")[];
}

const HALF = 180;
const FULL = 360;
const GRANDS: ReadonlySet<string> = new Set(["right-and-left-grand", "weave-the-ring", "wrong-way-grand"]);
const wrap = (degrees: number): number => ((degrees % FULL) + FULL) % FULL;
/** From one facing to another going round by `way` (1 is to the left); all the way, if they end as they began and `whole` says they do go round. */
const going = (from: Placement, to: Placement, way: 1 | -1, whole = false): number => {
  const by = wrap((to.facing - from.facing) * way);
  return way * (by === 0 && whole ? FULL : by);
};
/** The short way round. Half round is to the left, so a caller of this mustn't be asked for one. */
const short = (from: Placement, to: Placement): number => { const by = wrap(to.facing - from.facing); return by > 180 ? by - FULL : by; };
const at = (p: Placement, facing: number): Placement => ({ ...p, facing });
const isBoy = (dancer: SquareDancer): boolean => dancer.endsWith("b");
/** How far one place is ahead of another and to its left, for somebody facing as they do. */
function seen(from: Placement, to: { readonly x: number; readonly y: number }): { readonly ahead: number; readonly left: number } {
  const rad = (from.facing * Math.PI) / 180;
  const [x, y] = [to.x - from.x, to.y - from.y];
  return { ahead: x * Math.cos(rad) + y * Math.sin(rad), left: y * Math.cos(rad) - x * Math.sin(rad) };
}
/** The way somebody goes from one place to another without turning. */
function moving(from: Placement, to: Placement): Flow {
  const { ahead, left } = seen(from, to);
  if (Math.abs(ahead) < 0.01 && Math.abs(left) < 0.01) return "still";
  return Math.abs(ahead) >= Math.abs(left) - 0.01 ? (ahead > 0 ? "forward" : "back") : left > 0 ? "left" : "right";
}
const turn = (by: number, round: Round): readonly Turning[] => (by === 0 ? [] : [{ by, round }]);
const FORWARD = { start: "forward", end: "forward" } as const;
const STILL: Part = { turns: [], hands: [], flow: { start: "still", end: "still" } };
const use = (hand: "left" | "right", who: HandUse["with"], until: HandUse["until"]): HandUse => ({ hand, with: who, until });

/** The part of a step this dancer's in, if they're in one. */
const partOf = (step: CallStep, dancer: SquareDancer): CallPart | undefined =>
  [step, ...(step.also ?? [])].find(({ pairs, alone }) => alone?.includes(dancer) === true || pairs.some((pair) => pair.includes(dancer)));

/** Into a promenade, or home from one: a turn to the way it goes unless they're going it, round the set, and in again if they stop. */
function goingOn(from: Placement, to: Placement, round: number, before: SquareSet, after: SquareSet, way: 1 | -1, who: Round): readonly Turning[] {
  const [walks, ends] = [goingRound(before) !== 0, goingRound(after) !== 0];
  const in0 = ends ? 0 : 90 * way;
  const out = walks ? 0 : short(from, at(from, to.facing - in0 - round));
  return [...turn(out, who), ...turn(round, "set"), ...turn(in0, who)];
}

/** What ends walking, though it's round something: along a ring or a star, or out of a hand. Whoever does one isn't turning any more by the end of it, wherever they're then facing. */
const WALKED: ReadonlySet<CallPart["figure"]> = new Set<CallPart["figure"]>(["pull-by", "ring", "circle", "hand-star", "star", "file", "file-inside", "promenade", "promenade-out", "star-promenade", "grand-square", "back-out", "slip", "walk-on", "walk-around", "sashay", "step-in-and-out", "track", "trade-ahead", "load"]);
/** Which way each dancer was still turning as the call ended, `l` or `r` in {@link DANCERS}' order and `-` for whoever was walking straight ahead or standing; null if nobody was. */
export function rollsAfter(set: SquareSet, danced: Danced): string | null {
  const last = danced.steps.length - 1;
  const step = danced.steps[last];
  const ways = DANCERS.map((key) => {
    const part = step && partOf(step, key);
    // The very middle two of a Coordinate walk out from their Trade.
    const out = part?.figure === "coordinate" && part.pairs.some((two) => two.includes(key)) && Math.max(Math.abs(danced.after[key].x), Math.abs(danced.after[key].y)) === 3;
    const by = part === undefined || out || WALKED.has(part.figure) ? 0 : flowOf(set, danced, last, key).turns.at(-1)?.by ?? 0;
    return by > 0 ? "l" : by < 0 ? "r" : "-";
  });
  return ways.every((way) => way === "-") ? null : ways.join("");
}

/** What `dancer` does in step `n` of a call danced from `set`. */
export function flowOf(set: SquareSet, danced: Danced, n: number, dancer: SquareDancer): Part {
  const step = danced.steps[n];
  if (step === undefined) throw new RangeError(`flowOf: step ${String(n)} of ${String(danced.steps.length)}`);
  const before = danced.steps[n - 1]?.after ?? startOf(set, danced.call);
  const [from, to] = [before[dancer], step.after[dancer]];
  const part = partOf(step, dancer);
  if (part === undefined) {
    // Back out to their spots, or stand.
    const flow = moving(from, to);
    return step.figure === "back-out" ? { turns: turn(short(from, to), "self"), hands: [], flow: { start: flow, end: flow } } : STILL;
  }
  const pair = part.pairs.find((two) => two.includes(dancer));
  const other = pair && (pair[0] === dancer ? pair[1] : pair[0]);
  const first = pair?.[0] === dancer;
  const across = other === undefined ? 0 : seen(from, before[other]).left;
  const hand = part.hand === "none" ? null : part.hand;
  /** Round by a hand: the right hand is round to the right. */
  const byHand = part.hand === "left" ? 1 : -1;
  /** Hand in hand with whoever's beside them, all the way. */
  const inside = other === undefined ? [] : [use(across > 0 ? "left" : "right", "beside", "kept")];
  /** Everybody nearer the middle of these is the one who hardly moves: the middle of the set, or in a tidal line of their own four. */
  const tidal = DANCERS.some((key) => Math.max(Math.abs(before[key].x), Math.abs(before[key].y)) === 7);
  const off = ({ x, y }: Placement) => (tidal ? Math.abs(Math.abs(x + y) - 4) : Math.hypot(x, y));
  const inner = other !== undefined && off(from) < off(before[other]);

  switch (part.figure) {
    case "pull-by":
      if (GRANDS.has(danced.call.call) && n === 0 && other !== undefined && short(from, before[other]) === 0) {
        // Side by side, they turn to each other first, the short way, and on round the ring from there.
        const toward = (Math.atan2(before[other].y - from.y, before[other].x - from.x) * 180) / Math.PI;
        return { turns: turn(short(from, at(from, toward)) + short(at(from, toward), to), "set"), hands: hand === null ? [] : [use(hand, "partner", "end")], flow: FORWARD };
      }
      // A quarter in between hands, and in a Grand a little round the ring from one to the next.
      return { turns: turn(short(from, to), GRANDS.has(danced.call.call) ? "set" : "self"), hands: hand === null ? [] : [use(hand, "partner", "end")], flow: FORWARD };
    case "pass":
      return { turns: turn(short(from, to), "self"), hands: [], flow: FORWARD };
    case "star-thru":
      return { turns: turn(short(from, to), "self"), hands: [{ ...use(isBoy(dancer) ? "right" : "left", "partner", "kept"), ...(isBoy(dancer) ? { ready: true as const } : {}) }], flow: FORWARD };
    case "courtesy-turn": {
      // As one, to the left: whoever's on the left of the couple backs up, his right hand at her back. In a chain he's turned some of it before she comes, and how much isn't said.
      const by = going(from, to, 1, true);
      // From face to face each is part way round before they're a couple, and how far they go on from there is only as far as it takes.
      if (Math.abs(across) < 0.1) return first
        ? { turns: turn(by, "couple"), hands: [use("left", "partner", "end"), use("right", "partner", "end")], flow: { start: "forward", end: "back" }, open: ["turns"] }
        : { turns: turn(by, "couple"), hands: [use("left", "partner", "end")], flow: FORWARD, open: ["turns"] };
      // Coming to him in a chain she's facing the other way, so it's him by name.
      const chained = danced.call.call === "ladies-chain" || danced.call.call === "chain-down-the-line";
      return (chained ? first : across < 0)
        ? { turns: turn(by, "couple"), hands: [use("left", "partner", "end"), use("right", "partner", "end")], flow: { start: "back", end: "back" }, ...(chained ? { open: ["turns"] as const } : {}) }
        : { turns: turn(by, "couple"), hands: [use("left", "partner", "end")], flow: FORWARD };
    }
    case "trade": {
      // To each other and past, right shoulders.
      // The hands between them swing back to start a Partner Trade, and are let go of. In a Twirl they're the arch, and then the couple's handhold again.
      const hands = [use(across > 0 ? "left" : "right", "partner", danced.call.call === "california-twirl" ? "kept" : "early")];
      return { turns: turn(going(from, to, across > 0 ? 1 : -1), "partner"), hands, flow: FORWARD };
    }
    case "dosado":
      return { turns: [], hands: [], flow: { start: "forward", end: "back" } };
    case "arm-turn": {
      // An arm turn is half round at the least, so somebody who ends an Alamo Style nearly as they began went all the way.
      const by = going(from, to, byHand, true);
      const all = danced.call.call === "alamo-style" && Math.abs(by) < 45 ? by + byHand * FULL : by;
      // A Flutterwheel goes on round by the same arm.
      // How far round each turn of a Teacup Chain is depends on where she's come from, and nobody's said.
      return { turns: turn(all, "partner"), hands: hand === null ? [] : [use(hand, "partner", danced.steps[n + 1]?.figure === "flutter" ? "kept" : "end")], flow: FORWARD, ...(danced.call.call === "teacup-chain" ? { open: ["turns"] as const } : {}) };
    }
    case "flutter": {
      // Whoever led still has the other leader by the arm, and gives their free hand to whoever they pick up.
      const [arm, free] = part.hand === "left" ? ["left", "right"] as const : ["right", "left"] as const;
      return { turns: turn(going(from, to, byHand, true), "four"), hands: first ? [use(arm, "partner", "end"), use(free, "beside", "kept")] : [use(arm, "beside", "kept")], flow: FORWARD };
    }
    case "promenade": {
      // Four beats is a quarter of the way round. She turns in beside him first, whichever way is comfortable, and they turn in at home.
      const round = [...(isBoy(dancer) ? [] : turn(-180, "self")), ...turn(90 * ((step.to - step.from) / 4), "set"), ...turn(90, "self")];
      return { turns: round, hands: [use("right", "partner", "end"), use("left", "partner", "end")], flow: FORWARD, open: isBoy(dancer) ? ["hands"] : ["turns", "hands"] };
    }
    case "promenade-out": {
      // As a couple, a quarter to the right to go round, or to the left to go the wrong way, and a quarter back at the end to face in. From lines they're facing the way they go.
      const way = part.hand === "left" ? -1 : 1;
      if (danced.call.into === "walking" || goingRound(before) !== 0) return { turns: goingOn(from, to, 90 * way * ((step.to - step.from) / 4), before, step.after, way, "couple"), hands: inside, flow: FORWARD, ...(danced.call.into === "walking" ? { open: ["hands"] as const } : {}) };
      const squared = Math.max(Math.abs(from.x), Math.abs(from.y)) === 3 && Math.min(...DANCERS.map((key) => Math.abs(before[key].x) + Math.abs(before[key].y))) === 4;
      const round = 90 * ((step.to - step.from) / 4);
      if (!squared) return { turns: turn(round + short(at(from, from.facing + round), to), "set"), hands: inside, flow: FORWARD };
      return { turns: [{ by: -90 * way, round: "couple" }, ...turn(90 * way * (danced.call.count ?? 4), "set"), { by: 90 * way, round: "couple" }], hands: inside, flow: FORWARD };
    }
    case "star-promenade":
      // The boys turn to put their left hands in, with a girl beside each, or the girls their right the other way about; and they all turn in at home.
      return { turns: [{ by: -90 * byHand, round: "couple" }, ...turn(90 * byHand * ((step.to - step.from - 4) / 3), "set"), { by: 90 * byHand, round: "couple" }], hands: byHand === 1 ? [use("left", across > 0 ? "beside" : "partner", "end")] : [use("right", across > 0 ? "partner" : "beside", "end")], flow: FORWARD, open: ["hands"] };
    case "trade-over":
      return { turns: turn(going(from, to, across > 0 ? 1 : -1), "partner"), hands: [], flow: FORWARD };
    case "sashay": {
      const flow = danced.call.way === "right" ? "right" : "left";
      return { turns: turn(short(from, to), "set"), hands: [], flow: { start: flow, end: flow } };
    }
    case "step-in-and-out":
      return { turns: [], hands: [], flow: { start: "forward", end: "back" } };
    case "grand-square": {
      // They turn as each side begins, and back in at the very end if they've come home facing their partner.
      const along = n === 7 ? danced.steps[0]?.after[dancer] ?? to : to;
      const flow = moving(from, to);
      return { turns: [...turn(short(from, along), "self"), ...turn(short(along, to), "self")], hands: [], flow: { start: flow, end: flow }, open: ["flow"] };
    }
    case "slip":
      return { turns: turn(short(from, to), "set"), hands: [], flow: FORWARD };
    case "walk-around":
      // Forward all the way round, and back to where they were with their back to each other.
      return { turns: turn(going(from, to, byHand, true), "partner"), hands: [], flow: FORWARD };
    case "swing":
      // Round and round by the right, and how many times isn't said.
      return { turns: turn(going(from, to, -1) - FULL, "partner"), hands: hand === null ? [] : [use(hand, "partner", "end")], flow: FORWARD, open: ["turns"] };
    case "explode":
      return { turns: turn(short(from, to), "self"), hands: [], flow: FORWARD };
    case "chase":
      // Right face, and round behind: whoever leads goes all the way round.
      return { turns: turn(first ? -FULL : -HALF, "four"), hands: [], flow: FORWARD };
    case "trade-ahead":
      return { turns: turn(going(from, to, byHand), "partner"), hands: hand === null ? [] : [use(hand, "partner", "early")], flow: FORWARD };
    case "spread": {
      const flow = moving(from, to);
      return { turns: [], hands: [], flow: { start: flow, end: flow } };
    }
    case "coordinate":
      // Whoever was at the front goes round the end first, and all the way round by the time they've traded.
      return { turns: turn(going(from, to, byHand, true), other === undefined ? "four" : "partner"), hands: hand === null || other === undefined ? [] : [use(hand, "partner", "early")], flow: FORWARD };
    case "round-outside": case "load":
      return { turns: turn(going(from, to, byHand), part.figure === "load" ? "partner" : "set"), hands: [], flow: FORWARD };
    case "cup-star":
      // By the right it's three quarters, and by the left once and a quarter: the same place.
      return { turns: turn(byHand === 1 ? 450 : -270, "four"), hands: hand === null ? [] : [use(hand, "partner", "end")], flow: FORWARD };
    case "cup-walk":
      return { turns: turn(90, "set"), hands: [], flow: FORWARD };
    case "half-circulate":
      return { turns: turn(short(from, to), "set"), hands: [], flow: FORWARD };
    case "gear":
      return { turns: turn(270 * byHand, "four"), hands: hand === null ? [] : [use(hand, "beside", "end")], flow: FORWARD };
    case "exchange": {
      // On round their own star to where the first one left it, the other way round the other one, and in: the first and third turn back to be beside whoever's following.
      const n = part.alone?.indexOf(dancer) ?? 0;
      return { turns: [...turn(90 * n * byHand, "four"), ...turn(-90 * (3 - n) * byHand, "set"), ...turn(-(n % 2 === 0 ? 180 : 90) * byHand, "self")], hands: [], flow: FORWARD };
    }
    case "spin-star":
      // Those outside walk on the other way.
      return { turns: turn(hand === null ? 90 * goingRound(before) : 270 * byHand, hand === null ? "set" : "four"), hands: hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "slide-trade":
      return { turns: turn(going(from, to, byHand), "partner"), hands: hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "loop": case "track": case "peel": case "diamond":
      return { turns: turn(going(from, to, byHand), part.figure === "loop" ? "self" : "four"), hands: [], flow: FORWARD };
    case "cycle":
      // Whoever folds has gone half round by the time they follow, and half as much again to peel.
      return { turns: turn(going(from, to, byHand, true), "four"), hands: [], flow: FORWARD };
    case "walk-on":
      return { turns: turn(45 * goingRound(before), "set"), hands: [], flow: FORWARD };
    case "backtrack": {
      const way = seen(from, { x: 0, y: 0 }).left > 0 ? -1 : 1;
      // If it's half of them, an eighth of the way back too.
      return { turns: [...turn(way * HALF, "self"), ...(step.also === undefined ? [] : turn(45 * way, "set"))], hands: [], flow: FORWARD };
    }
    case "file": {
      const way = part.hand === "left" ? -1 : 1;
      if (danced.call.into === "walking" || goingRound(before) !== 0) return { turns: goingOn(from, to, 90 * way * ((step.to - step.from) / 4), before, step.after, way, "self"), hands: [], flow: FORWARD };
      return { turns: [{ by: -90, round: "self" }, ...turn(90 * ((step.to - step.from) / 4), "set"), ...turn(90 + short(at(from, from.facing + 90 * ((step.to - step.from) / 4)), to), "self")], hands: [], flow: FORWARD };
    }
    case "file-inside":
      return { turns: [{ by: -90, round: "self" }, { by: 360, round: "four" }, { by: 90, round: "self" }], hands: [], flow: FORWARD };
    case "let-by":
      return { turns: [], hands: [], flow: { start: "forward", end: (danced.call.count ?? 4) % 2 === 1 ? "forward" : "back" } };
    case "back-out": case "make-room": {
      const flow = moving(from, to);
      return { turns: turn(short(from, to), "self"), hands: [], flow: { start: flow, end: flow }, open: ["turns", "flow"] };
    }
    case "step-to-wave": case "extend":
      return { turns: [], hands: other === undefined || hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "touch": case "wave-turn":
      return { turns: turn(going(from, to, byHand, part.figure === "wave-turn"), "partner"), hands: hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "run":
      if (!first) { const flow = moving(from, to); return { turns: [], hands: [], flow: { start: flow, end: flow } }; }
      return { turns: turn(going(from, to, across > 0 ? 1 : -1), "partner"), hands: [], flow: FORWARD };
    case "bend":
      return { turns: turn(short(from, to), "couple"), hands: inside, flow: inner ? { start: "back", end: "back" } : FORWARD };
    case "wheel": case "wheel-in": {
      // A step ahead, and round toward the middle of the line, with whoever's nearer that as the pivot. Whether the pivot backs up at all isn't said.
      const near = inner ? -across : across;
      const turns = turn(going(from, to, near > 0 ? 1 : -1), "couple");
      return inner ? { turns, hands: inside, flow: { start: "forward", end: "still" }, open: ["flow"] } : { turns, hands: inside, flow: FORWARD };
    }
    case "dodge": {
      const flow = moving(from, to);
      return { turns: [], hands: [], flow: { start: flow, end: flow } };
    }
    case "circulate": {
      // Straight ahead, or from facing out round to the far side.
      const { left } = seen(from, to);
      return { turns: turn(going(from, to, left > 0 ? 1 : -1), "four"), hands: inside, flow: FORWARD };
    }
    case "zoom":
      // Whoever leads, a whole circle away from the middle of the two couples.
      return first ? { turns: turn(going(from, to, outward(before, dancer), true), "partner"), hands: [], flow: FORWARD } : { turns: [], hands: [], flow: FORWARD };
    case "veer":
      return { turns: [], hands: inside, flow: FORWARD };
    case "lead":
      return { turns: turn(short(from, to), "couple"), hands: inside, flow: FORWARD };
    case "couples-trade":
      return { turns: turn(going(from, to, seen(from, to).left > 0 ? 1 : -1), "four"), hands: inside, flow: FORWARD };
    case "dive": {
      const arch = first ? undefined : beside(before, dancer);
      return { turns: [], hands: arch === undefined ? [] : [use(seen(from, before[arch]).left > 0 ? "left" : "right", "beside", "end")], flow: FORWARD };
    }
    case "box":
      return { turns: turn(going(from, to, isBoy(dancer) ? -1 : 1), "partner"), hands: [use("right", "partner", "kept")], flow: FORWARD };
    case "slide":
      // Whoever's on the right goes across in front, turning all the way round if they're rolled; the other steps back, across and up again. A place over in a circle is an eighth round it, too.
      return first ? { turns: turn(short(from, to), "set"), hands: [], flow: { start: "back", end: "forward" }, open: ["hands"] }
        : { turns: [...(danced.call.call === "rollaway" ? [{ by: FULL, round: "self" } as const] : []), ...turn(short(from, to), "set")], hands: [], flow: { start: "left", end: "left" }, open: ["hands"] };
    case "turn-back": {
      // Toward their partner, or the middle of the set with nobody beside them; or on the way they were going, which only the call before says.
      const way = beside(before, dancer) === undefined ? (seen(from, { x: 0, y: 0 }).left > 0 ? 1 : -1) : outward(before, dancer) === 1 ? -1 : 1;
      // One behind another they face along the ring, which isn't quite half round from one spot to the next.
      return { turns: turn(goingRound(before) === 0 ? going(from, to, way) : way * HALF, "self"), hands: [], flow: { start: "still", end: "still" }, open: ["turns"] };
    }
    case "star":
      // Out of facing in to face along it, half round to the right, and out again.
      return { turns: [{ by: 90, round: "self" }, { by: -180, round: "four" }, { by: 90, round: "self" }], hands: [use("right", "partner", "end")], flow: FORWARD };
    case "wheel-around": {
      const backs = (across < 0) === (part.hand === "left");
      return { turns: turn(going(from, to, part.hand === "left" ? 1 : -1), "couple"), hands: inside, flow: backs ? { start: "back", end: "back" } : FORWARD };
    }
    case "sweep": {
      return { turns: turn(going(from, to, part.hand === "left" ? -1 : 1), "four"), hands: inside, flow: FORWARD };
    }
    case "go":
      return { turns: turn(going(from, to, part.hand === "left" ? 1 : -1), "four"), hands: inside, flow: FORWARD };
    case "circle":
      // Facing in all the way, so half round to the left turns them to the right.
      // All the way round is as far as they can go.
      { const flow = part.hand === "right" ? "right" : "left"; return { turns: turn(going(from, to, flow === "right" ? 1 : -1, true), "four"), hands: [use("left", "beside", "kept"), use("right", "beside", "kept")], flow: { start: flow, end: flow } }; }
    case "open-out":
      return { turns: turn(going(from, to, 1), "self"), hands: [], flow: FORWARD, open: ["turns", "hands", "flow"] };
    case "clover": case "separate":
      // Away from each other and on round the outside. That they turn that way first is all that's said.
      return { turns: turn(going(from, to, outward(before, dancer), true), part.figure === "clover" ? "four" : "set"), hands: [], flow: FORWARD, open: ["turns"] };
    case "hinge": case "cast":
      return { turns: turn(going(from, to, byHand), "partner"), hands: hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "orbit":
      return { turns: turn(going(from, to, byHand), "four"), hands: [], flow: FORWARD };
    case "couples-hinge":
      return { turns: turn(going(from, to, byHand), "four"), hands: inside, flow: FORWARD };
    case "cast-couple":
      return { turns: turn(going(from, to, seen(from, { x: 0, y: 0 }).left > 0 ? -1 : 1), "couple"), hands: inside, flow: inner ? { start: "still", end: "still" } : FORWARD, ...(inner ? { open: ["flow"] as const } : {}) };
    case "scoot":
      return { turns: turn(going(from, to, byHand), "partner"), hands: hand === null ? [] : [use(hand, "partner", "kept")], flow: FORWARD };
    case "flip":
      return { turns: turn(going(from, to, seen(from, to).left > 0 ? 1 : -1), "four"), hands: [], flow: FORWARD };
    case "fold": case "cross-fold":
      return first ? { turns: turn(going(from, to, across > 0 ? 1 : -1), "partner"), hands: [], flow: FORWARD } : STILL;
    case "cross-run":
      if (!first) { const flow = moving(from, to); return { turns: [], hands: [], flow: { start: flow, end: flow } }; }
      return { turns: turn(going(from, to, across > 0 ? 1 : -1), "partner"), hands: [], flow: FORWARD };
    case "recycle":
      // Round by the side the wave's hands are on. The end is halfway round when they get there; that the center's gone all the way is ours.
      return { turns: turn(going(from, to, byHand, true), "four"), hands: other === undefined ? [] : [use(byHand === -1 ? (first ? "right" : "left") : first ? "left" : "right", "beside", "kept")], flow: FORWARD, ...(first ? {} : { open: ["turns"] as const }) };
    case "hand-star": {
      // Out of facing in to face along it, round by that hand, and in again as they were.
      const all = byHand * 90 * (danced.call.count ?? 4);
      return { turns: [{ by: -90 * byHand, round: "self" }, { by: all, round: "four" }, { by: 90 * byHand, round: "self" }], hands: hand === null ? [] : [use(hand, "partner", "end")], flow: FORWARD };
    }
    case "up-and-back":
      // Hands joined, if they are, as they were or with whoever's beside them.
      return { turns: [], hands: [], flow: { start: "forward", end: "back" }, open: ["hands"] };
    case "balance":
      return { turns: [], hands: [], flow: { start: "forward", end: "back" } };
    case "ring": {
      // Round the set facing the middle, clockwise to the left; and a little of it on the spot, coming from a square or lines.
      const all = (danced.call.call === "circle-left" ? -90 : 90) * (danced.call.count ?? 4);
      const flow = danced.call.call === "circle-left" ? "left" : "right";
      return { turns: [...turn(all, "set"), ...turn(short(at(from, from.facing + all), to), "self")], hands: [use("left", "beside", "end"), use("right", "beside", "end")], flow: { start: flow, end: flow } };
    }
    case "single-circle":
      // Circling left they go clockwise, face to face.
      return { turns: turn(-180, "partner"), hands: [use("left", "partner", "end"), use("right", "partner", "end")], flow: FORWARD };
    case "face-in":
      return { turns: turn(short(from, to), "self"), hands: [], flow: { start: "still", end: "forward" } };
    case "step-in":
      return { turns: [], hands: [], flow: FORWARD, open: ["hands"] };
    case "split":
      return { turns: [], hands: [], flow: FORWARD };
  }
}

/** Whoever's next to them, facing as they do: in the middle of a line, the one in their own half of it. */
function beside(set: SquareSet, dancer: SquareDancer): SquareDancer | undefined {
  const at = set[dancer];
  return DANCERS.filter((k) => k !== dancer && wrap(set[k].facing - at.facing) === 0)
    .sort((a, b) => Math.hypot(set[b].x, set[b].y) - Math.hypot(set[a].x, set[a].y)).find((k) => { const { ahead, left } = seen(at, set[k]); return Math.abs(ahead) < 0.01 && Math.abs(Math.abs(left) - 2) < 0.01; });
}
/** The way that's away from whoever's beside them: 1 is to the left. */
function outward(set: SquareSet, dancer: SquareDancer): 1 | -1 {
  const next = beside(set, dancer);
  return next !== undefined && seen(set[dancer], set[next]).left > 0 ? -1 : 1;
}
/** Everything one dancer does in a call, step by step. */
export const partsIn = (set: SquareSet, danced: Danced, dancer: SquareDancer): readonly Part[] => danced.steps.map((_, n) => flowOf(set, danced, n, dancer));
/** How far they've turned over all of it, more than nothing to the left. */
export const turnedBy = (parts: readonly Part[]): number => parts.reduce((sum, { turns }) => sum + turns.reduce((by, one) => by + one.by, 0), 0);
