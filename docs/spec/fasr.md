# FASR, and how far it is to an Allemande Left

_Status: 🧪 draft (2026-12-28), exploratory, no ADR. Code: `src/fasr.ts`, and `toAllemande` in `src/square.ts`. This is the FASR part
of [call-model.md](call-model.md)'s Layer 2, read from a set in [square.md](square.md)._

`fasr(set)` says what a caller reads off a square: formation, arrangement, sequence and relationship. It's worked out from where the
eight are and stored nowhere. It's null from a formation we don't name, or a set that isn't the same turned half round.

## Where the definitions come from

CALLERLAB's program documents use arrangement numbers and don't define sequence or relationship. The definitions here follow Rich Reel's
[all8.com](https://all8.com/sd/calling/fasr.htm), who marks what is CALLERLAB's and what is his own.

| | CALLERLAB's, as all8 reports it | all8's | Ours |
|---|---|---|---|
| Arrangement | the numbers, for the formations below that have all six | the rest of his numbers, which we don't use | the names |
| Sequence | in or out, for the boys and the girls | how to go round: an "O", counterclockwise | by angle from the middle |
| Relationship | the four words, and one reference pair in four formations with normal arrangement | the other girl in the same quarter of the set, for other arrangements | one for every boy, in every formation |

## Arrangement

| Formation | 0 | 1/2 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|---|
| Eight Chain Thru, Trade By, Double Pass Thru, Completed Double Pass Thru | normal-couples | half-sashayed-couples | boys-outside | girls-outside | outsides-normal | outsides-half-sashayed |
| Facing lines | normal-couples | half-sashayed-couples | boys-on-left | girls-on-left | girls-on-ends | boys-on-ends |
| Right-hand two-faced lines | normal-couples | half-sashayed-couples | boys-facing-out | girls-facing-out | out-facers-normal | out-facers-half-sashayed |
| Right-hand waves | boys-on-ends | girls-on-ends | girls-facing-out | boys-facing-out | out-facing-ends-girls | out-facing-ends-boys |
| Right-hand 1/4 and 3/4 tags | wave-boys-on-ends-outsides-normal | wave-girls-on-ends-outsides-half-sashayed | boys-outside or girls-outside | the other | wave-girls-on-ends-outsides-normal | wave-boys-on-ends-outsides-half-sashayed |
| Tidal waves | boys-on-ends (of each four) | girls-on-ends | | | | |
| Tidal two-faced lines | normal-couples | half-sashayed-couples | | | | |
| Right-hand columns | girls-lead-alternating | boys-lead-alternating | girls-in-front | boys-in-front | boys-on-ends | girls-on-ends |

- `outsides-normal` means the outside couples are normal and the centers half-sashayed; `out-facers-normal` is the same for the couples facing out.
- `boys-on-left` is the couple on the left of each line. `out-facing-ends-girls` is the end facing out and the dancer beside them.
- **Tags** are read off the charts' own notes: Recycle's 0 and 4 have a BGGB wave, Spin the Top's 1/2 and 3 a GBBG, Trade By's 0 and 3 normal
  couples outside. 1 and 2 are "same gender wave", and the charts don't say which is which, so `number` is null for those. A left-hand 1/4 tag only
  has a 0, with the boys in the center.
- **The 1/4 boxes** have four, none of them numbered: `box-boys-facing-in-outsides-normal`, or `half-sashayed`, and the same for girls. Facing in is into the box.
- **Inverted lines** aren't numbered either. They use the words for lines and columns, by where each is in the line, from the left of somebody in it facing in: `boys-lead-alternating` is boy, girl, boy, girl.
- **Tidal** waves and lines have four more that the charts don't number: `boys-in-center-four`, and `boys-nearer-center`, where he's the nearer the middle in each two; and the same for girls.
- **`number` is null where CALLERLAB has none:** the grand circle (`alternating`), left-hand columns, and anything but 0 and 1/2 in lines
  facing out and left-hand two-faced lines and waves. Their 0 and 1/2 are in its Standard Applications (a left-hand wave's 0 is
  girls on the ends). Squares only have 0 and 1/2; with two boys and two girls together they're `boys-at-heads` or `girls-at-heads`, and with two couples normal and two not `heads-normal` or `heads-half-sashayed`, or
  `out-facers-…` in an inverted square.

## Sequence

**Round the set** is counterclockwise by angle from the middle, whichever way anybody faces. In sequence is 1, 2, 3, 4, whoever comes first.

## Relationship

One for each boy: the girl he's **with**, and who she is to him. His corner is one couple back from his own, his right-hand lady one on.

| Formation | With |
|---|---|
| Lines, two-faced lines, waves | the one beside him in his half of the line; in a wave, his mini-wave |
| Eight Chain Thru | who he faces |
| Trade By, Double Pass Thru, Completed Double Pass Thru, squares | beside him in his couple; in a square with two boys together, the girl next round the corner from him |
| Columns | who he has by the hand, across the column |
| Tags | outside, beside him in his couple; in the wave, the one in his half of it. With all boys or all girls in the wave, the one in his lane that an Extend goes to |
| Grand circle | who he faces |
| Thars | who he has by the arm |
| Promenades | who he'd be beside if they stopped |
| Two circles | who he's passing |

If that's another boy, it's the girl the other way in his quarter of the set. Every girl is with one boy.

**The four aren't always the same.** Often two are one thing and two another, so there's no one word for the set; CALLERLAB's single
letter takes one reference boy.

- Squares, the grand circle, lines, two-faced lines and Eight Chain Thru: they differ when only the boys or only the girls are in sequence.
- Trade By, both Double Pass Thrus and right-hand columns: the other way round. They differ when both are in sequence or both out, and
  match when only one is. A Trade By ready for an Allemande Left has two boys with their corner and two with their right-hand lady.
- Waves go with the lines, or with the columns, depending on the arrangement.

In a **Double Pass Thru**, all8's letter isn't about couples, so it can differ from ours: after Heads Star Thru he has "right-hand", who each
boy faces after Centers Pass Thru, where ours has two opposites and two partners.

## How far to an Allemande Left

`isAllemande(set)`: Allemande Left can be called now, every boy has his own corner, and the Right and Left Grand starts with his own partner. `dance`
does an Allemande with anybody's corner, which gets nobody home. CALLERLAB's applications allow that too, but say experienced dancers expect their
original corner unless the caller tells them otherwise.

`toAllemande(set, most, may)` is the fewest calls until then, without counting the Allemande and the Grand. `[]` is now, and home counts. It
uses `wayHome`'s search, with one more saving: it doesn't matter which couple is called number 1.

## Ready for a Right and Left Grand

`isGrand(set)`: Right and Left Grand can be called now, everybody's first hand is their own partner's, and the couples are in order, so that they can
Promenade Home from the end of it. Partners alone aren't enough: out of sequence, the Grand can be danced and nobody gets home.

It's true at home, and on the circle after a true Allemande, as well as from the setups that need no Allemande. `toAllemande` doesn't
count it, and never goes through a Grand: finishing and starting again from home isn't on the way to an Allemande.

## Towards either

`towardsGrand(set, most, may)`: every call that's one nearer to a true Allemande or a true Grand, whichever's nearer, each with the fewest that follow. `[]` when there's only the finish left.

## What's checked

Over all 16,512 positions the calls reach:

- `fasr` reads every one, and its arrangement and number agree with all8's diagrams, transcribed separately in the test. So do the ones no call reaches yet.
- Every true Allemande, then the Grand and Promenade, is home; and the boys and girls were both in sequence.
- Every true Grand, then the Promenade, is home, from each start the charts have.
- There's always a way to an Allemande, five calls at most. That `toAllemande` finds the shortest is checked on one in 37.

Nineteen of all8's named setups (`B1c`, `L4r`, `W2p`…) read as he names them, and five get-outs he lists end where an Allemande can be called.
