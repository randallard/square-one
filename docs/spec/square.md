# The square of eight: any call after any other

_Status: 🧪 draft (2026-12-28), exploratory, no ADR. Code: `src/square.ts`. This is the first of [call-model.md](call-model.md)'s
Layer 2: a set is where its eight dancers are, and the formation is recognised from that._

## Places

`SquareSet` gives each dancer (`"1b"`, `"1g"` … `"4g"`) a place on the grid the definitions draw, two units between neighbours, and a
facing in degrees. Couple 1 is at the bottom facing `+y`. Nothing here is a body or a metre: a consumer with bodies puts its own
distances on the grid. The eight spots of a squared set are also the eight places on a Right and Left Grand circle, in order.

## Formations

`formationOf(set)` recognises sixteen: squared set, inverted square, out-facing square, Eight Chain Thru, Trade By, Double Pass Thru,
Completed Double Pass Thru, facing lines, lines facing out, parallel waves, two-faced lines and columns (each right- or left-handed), and the Right and Left Grand circle, whichever way round they are and
whoever is where. Anything else is `null`, and a call that would end there isn't danced. Tags, tidal waves and boxes come next.

## Calls

`dance(set, call)` gives the steps of a call from wherever everybody is: who gives which hand to whom, over which beats, and where
that leaves all eight. `callsNow(set)` is every standard call from here (CALLERLAB's charts, by `callsFrom`). `wayHome(set)` is the
fewest calls that get everybody home.

| Call | From | Notes |
|---|---|---|
| Pass Thru, Dosado | anyone face to face | heads, sides, centers, outsides or everyone |
| Star Thru | a boy facing a girl | |
| Square Thru 1–4 | normal couples facing | each four turns in to its own middle |
| Right and Left Thru | normal couples facing | |
| Partner Trade, California Twirl | couples | the twirl needs him on the left |
| Allemande Left | squared set, Eight Chain Thru, lines facing out | boys and girls alternating round the set |
| Right and Left Grand | the circle, or home | from home they face their partner first |
| Step to a Wave | Eight Chain Thru | right hands; each lane makes room for two side by side |
| Touch a Quarter | Eight Chain Thru, facing lines | to parallel waves, and to columns |
| Swing Thru | right-hand waves, Eight Chain Thru | from facing couples they step to a wave first (Facing Couples Rule) |
| Run (boys or girls) | waves, two-faced lines, columns | round the one beside them in their own half |
| Trade (boys, girls or centers) | waves, two-faced lines | only two next to each other in the middle, by the hand they have |
| Bend the Line | two-faced lines, lines facing out | normal couples only from lines facing out |
| Wheel and Deal | right-hand two-faced lines | normal couples |
| Promenade (home) | the circle | to the boy's home; all the way round if he's there |

- **Squared Set Convention:** heads or sides who don't finish facing the couples who stood still go back to the squared set spots.
- **Heads are whoever stands where couples 1 and 3 do**, not a dancer's number: after a corner progression a girl is in another couple.
- **Two the charts don't list** are offered as standard: a Grand from home ("face your partner"), and the couples facing in on an
  inverted square doing what they could from a squared set.
- `dance` also does calls that can be danced but aren't standard, such as Centers Partner Trade from an Eight Chain Thru, for whoever asks by name.

## What's checked

From home these calls reach 1,872 different positions. Every one has something to call next, and none is more than eleven calls from
home (leaving out Right and Left Thru and California Twirl). Random walks check that nobody shares a spot, that each step carries on from the last, and that a call for everybody ends where
[standard-applications.md](standard-applications.md) says. That check found some of our endings wrong. Touch a Quarter from an Eight Chain Thru ends in parallel waves, not columns.
A half-sashayed Star Thru turns the other way out. Two were swapped: a Square Thru 4 from facing
lines ends in a Trade By, and from an Eight Chain Thru in lines facing out.
