# 55. Towards the Grand

2026-12-29 (8). On branch `mainstream`. Ryan, calling on the-lot's `#squares`, wants to ask for help when he's lost: the next sets on the way to a Right and Left Grand.

- **`towardsGrand(set, most, may)`** in `src/square.ts`: every call from here that's one nearer, each with the fewest that follow it. The end is whichever's nearer, a true Allemande Left (`isAllemande`) or a Grand straight away (`isGrand`).
- **All the ways in one search.** Asking again from each call took 29 ms in the middle of 307 random positions and 506 at worst. Going out one call at a time, and keeping which first calls got to each set, takes 14 and 236.
- **There's plenty to choose from:** three calls in the middle case, one at the fewest, 17 at the most. The end was four calls off at the furthest in those 307. In 35 of them the Grand was nearer than any Allemande.
- **Checked against exact distances,** worked back from every finish over every position: on one position in 97, the calls it gives are the ones that are nearer, and no others.

**Decided by Ryan the same day:** follow CALLERLAB's 2026 Mainstream first, and leave the older calls that aren't in it for later. The next ten are being built on branch `lines-and-waves` (journal 56). They bring in tidal waves and lines, so the searches need measuring again then.
