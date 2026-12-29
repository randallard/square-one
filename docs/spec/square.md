# The square of eight: any call after any other

_Status: 🧪 draft (2026-12-28), exploratory, no ADR. Code: `src/square.ts`. This is the first of [call-model.md](call-model.md)'s
Layer 2: a set is where its eight dancers are, and the formation is recognised from that._

## Places

`SquareSet` gives each dancer (`"1b"`, `"1g"` … `"4g"`) a place on the grid the definitions draw, two units between neighbours, and a
facing in degrees. Couple 1 is at the bottom facing `+y`. Nothing here is a body or a metre: a consumer with bodies puts its own
distances on the grid. The eight spots of a squared set are also the eight places on a Right and Left Grand circle, in order.

## Formations

`formationOf(set)` recognises twenty: squared set, inverted square, out-facing square, Eight Chain Thru, Trade By, Double Pass Thru,
Completed Double Pass Thru, facing lines, lines facing out, parallel waves, two-faced lines and columns (each right- or left-handed), 1/4 and 3/4 tags (each by either hand), and the Right and Left Grand circle, whichever way round they are and
whoever is where. Anything else is `null`, and a call that would end there isn't danced. Tidal waves and boxes come next.

## Calls

`dance(set, call)` gives the steps of a call from wherever everybody is: who gives which hand to whom, over which beats, and where
that leaves all eight. `callsNow(set)` is every standard call from here (CALLERLAB's charts, by `callsFrom`). `wayHome(set)` is the
fewest calls that get everybody home.

| Call | From | Notes |
|---|---|---|
| Pass Thru, Dosado | anyone face to face | heads, sides, centers, outsides or everyone |
| Star Thru | a boy facing a girl | |
| Square Thru 1–4 | normal couples facing | each four turns in to its own middle |
| Right and Left Thru | normal couples facing; right-hand waves, boys on the ends | from a wave, as if they had stepped back to face (Ocean Wave Rule) |
| Partner Trade, California Twirl | couples | the twirl needs him on the left |
| Allemande Left | squared set, Eight Chain Thru, Trade By, lines facing out, left-hand waves with the girls on the ends | normal couples. From a Trade By the centers turn who they face and the outsides the one beside them; from a wave, who they have by the left hand |
| Right and Left Grand | the circle, or home; half-sashayed couples in an Eight Chain Thru, Trade By or lines facing out; right-hand waves with the boys in the center | with who they face, or the one beside them if they face nobody, or who they have by the right. From home they face their partner first |
| Step to a Wave | Eight Chain Thru; the centers of a Double Pass Thru or Trade By | right hands; each lane makes room for two side by side. The centers make one wave across the set, a 1/4 or 3/4 tag |
| Touch a Quarter | Eight Chain Thru, facing lines | to parallel waves, and to columns |
| Swing Thru | right-hand waves, Eight Chain Thru; the centers of a right-hand tag, Double Pass Thru or Trade By | from facing couples they step to a wave first (Facing Couples Rule) |
| Run (boys or girls) | waves, two-faced lines, columns | round the one beside them in their own half |
| Trade (boys, girls or centers) | waves, two-faced lines, tags | only two next to each other in the middle, by the hand they have |
| Extend | Double Pass Thru, 1/4 tags, waves, 3/4 tags | on to the next of these, and out of the last to a Completed Double Pass Thru |
| Double Pass Thru | Double Pass Thru, right-hand 1/4 tag | three passes: the centers, everybody, the other four |
| Bend the Line | two-faced lines, lines facing out | normal couples only from lines facing out |
| Wheel and Deal | right-hand two-faced lines | normal couples |
| Circulate: Boys, Girls | waves, two-faced lines | all four on the ends or all four in the centers (`"0"`, `"1/2"`) |
| Circulate: Ends (`outsides`), Centers | waves, two-faced lines | |
| Circulate: All Eight | two-faced lines; right-hand waves, boys on the ends; columns, not GGBB or BBGG | from columns it's Column Circulate |
| Couples Circulate (`couples`) | two-faced lines | ends where All Eight does |
| Promenade (home) | the circle | to the boy's home; all the way round if he's there |

- **Circulate** is one place on: straight ahead, or for somebody facing out with no place ahead, half round to the other side, facing
  back in. Ends stay ends and centers stay centers, except in a column. It's refused if anyone would land on somebody standing still.
  Its step has no pairs: `alone` says who moves by themselves. Couples Circulate has its couples in `pairs`, the one on the left first.
- **The Ocean Wave Rule** is only used for Right and Left Thru, the only call the charts list by it from parallel waves. Pass Thru and
  Square Thru from a wave aren't standard, and aren't danced.
- **Squared Set Convention:** heads or sides who don't finish facing the couples who stood still go back to the squared set spots. So do the
  centers of a Double Pass Thru or a Trade By who finish facing across the set, as after a Square Thru 4 or a Star Thru: the empty spots are theirs.
  CALLERLAB's call leaves them in the middle; backing out is ours.
- **Heads are whoever stands where couples 1 and 3 do**, not a dancer's number: after a corner progression a girl is in another couple.
- **Three the charts don't list** are offered as standard: Extend from any 3/4 tag, not only when it leaves normal couples, because some of the others lead nowhere else; a Grand from home ("face your partner"), and the couples facing in on an
  inverted square doing what they could from a squared set.
- `dance` also does calls that can be danced but aren't standard, such as Centers Partner Trade from an Eight Chain Thru, for whoever asks by name.

## What's checked

From home these calls reach 6,464 different positions. The tests go through every one: each has something to call next, none is more
than eight calls from home, a call for everybody ends where [standard-applications.md](standard-applications.md) says, and every
Circulate keeps the formation. Random walks check that nobody shares a spot and that each step carries on from the last.

How to read a set's formation, arrangement, sequence and relationship, and how far it is to an Allemande Left, is in [fasr.md](fasr.md).

`wayHome` looks first at the positions that could be nearest home, by the fewest calls anybody could need from that formation
(`AT_LEAST`), and at one of each four that are turns of each other. The tests check that bound over every position, and that the way found is the
shortest, on one in 37. **A new call that's a shorter way home has to lower it**, and the test fails until it does.

That check found some of our endings wrong. Touch a Quarter from an Eight Chain Thru ends in parallel waves, not columns.
A half-sashayed Star Thru turns the other way out. Two were swapped: a Square Thru 4 from facing
lines ends in a Trade By, and from an Eight Chain Thru in lines facing out.
