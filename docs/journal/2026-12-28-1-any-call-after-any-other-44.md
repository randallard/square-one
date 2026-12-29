# 44. Any call after any other: the square of eight

2026-12-28 (1). Branch `set-of-eight`, released as `0.12.0` on Ryan's yes.

Ryan, "Yes", to square-one keeping where all eight are after each call, so that a call starts from there and the consumer knows what
can be called next. Spec: [square.md](../spec/square.md). Code: `src/square.ts`, 14 tests.

- **Places on the definitions' grid, not bodies.** the-lot sizes everything from whoever's dancing, so distances from here would be thrown away. It needs who, which hand, in what order, and where that leaves everybody.
- **Ten formations recognised**, which is what these ten calls get to. A call that would end anywhere else isn't offered.
- **288 positions can be reached from home**; every one has a next call, and home is six calls away at most.
- **Two endings in `STANDARD_APPLICATIONS` were swapped** (ours, not CALLERLAB's): Square Thru from facing lines ends in a Trade By and from an Eight Chain Thru in lines facing out, not the other way round. Left Square Thru from an Eight Chain Thru had the same slip. The voice matcher narrows by this table, so it was narrowing to the wrong calls after one.
- **Standard only:** `callsNow` leaves out what can be danced but isn't in the charts. `dance` still does it.
- The local install was behind the lockfile (fast-check 4 with 5 pinned), which showed as 46 lint errors until `pnpm install --frozen-lockfile`.

**Not done:** waves (Touch a Quarter, Swing Thru, Dosado to a Wave), columns and tags, sashayed squares from Ladies Chain and the like. the-lot re-pins from `v0.11.0` to `v0.12.0` for its page.
