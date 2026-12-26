# 43. fast-check 5: no default import, and `fc.assert` is async

2026-12-26 (2)

Renovate's #57 (fast-check 4.11.1 → 5.0.1, a major) was red on type-aware lint. The stance review
([2026-12-26](../reviews/2026-12-26-stance-review.md), finding 3) held it for a look. Two of 5.0.0's
breaking changes hit us (release notes: PR#7307 "Drop ability to default import from fast-check"; and
`assert` is now declared `Promise<void>`, `lib/fast-check.d.ts:822`):

- `import fc from "fast-check"` no longer resolves, so every `fc.*` call was `error`-typed. Now
  `import * as fc from "fast-check"` in the three test files.
- **`fc.assert` always returns a Promise.** Un-awaited, a test passes before its property runs. With
  only the import fixed, all 272 tests "passed" and `no-floating-promises` (ADR-1011) flagged 20 calls.
  The 20 property tests are now `async` and `await fc.assert(...)`.

Checked by breaking one property on purpose (arm-turn's `toHaveLength(1)` → `2`): awaited, it fails with
a counterexample (`{"hand":"right","fraction":0.25,"exit":"step-out"}`); with `void fc.assert`, Vitest
reports 26/26 passing and only a separate unhandled rejection. tsc, lint (0 warnings), 272 tests and the
build pass. The other breaking changes don't reach us: no CommonJS (`"type": "module"`), TypeScript 6.0.3
(needs ≥5.7), Node 26 (needs ≥22.12), and no `defaultReportMessage`, `sample` or before/after-each hooks.

Ryan: *"Yes"*, to fixing it on Renovate's branch. the-lot needs the same change (3 files, 16 calls).
