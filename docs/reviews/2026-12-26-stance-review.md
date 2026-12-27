# Stance review — 2026-12-26
- Reviewer: Claude, for Ryan
- Previous: [2026-11-01](2026-11-01-stance-review.md)

Run alongside the-lot's
([the-lot 2026-12-26](https://github.com/randallard/the-lot/blob/main/docs/reviews/2026-12-26-stance-review.md))
and after today's compliance review ([compliance 2026-12-26](../compliance/2026-12-26.md)), which
found it 55 days old (issue #44). What's new since 11-01: ADRs 0027–0028, ADRs 1018–1025 from the
template, eslint 10, pnpm 12 (now 12.31.0), and Renovate, which has merged everything routine.
Template ADRs 1026–1036 are being adopted on the same branch as this record.

## Checked

1. **Promotion conditions in every ADR (0001–0028).** `git log --since=2026-11-01 -- src` is
   empty: the engine hasn't changed since `v0.11.0`, so none of the geometry and call conditions
   (0001, 0007–0009, 0012–0026) can have fired. The engine still waits on the-lot's dance work.
   - ADR-0010 (an advisory on a runtime dependency): `pnpm audit` finds none. **Unchanged.**
   - ADR-0011 (1440 minutes, unless a needed security patch is blocked by it): ADR-1025 now
     records that a fix waits the day unless we're exposed and it's urgent; nothing was blocked.
     **Unchanged.**
   - ADR-0027 (every cast registered; a CI grep if one is found unregistered): none found.
     **Unchanged.**
   - ADR-0028 (no a11y lint; revisit only if square-one ships UI): it doesn't. **Unchanged.**
2. **Claims against current sources.** ADR-1010: `typescript-eslint` peers
   `typescript >=4.8.4 <6.1.0`, and `typescript@latest` is 7.1.2. **Still blocked.**
3. **Config against the tool's baseline.** `pnpm-workspace.yaml` (1440, `no-downgrade`,
   `blockExoticSubdeps: true`, `allowBuilds: {}`) unchanged. **New:** pnpm 12.31.0 prints
   "The following settings in pnpm-workspace.yaml are deprecated and pnpm 13 will not read them:
   "auditConfig" (move its "ignoreGhsas" to "audit.ignore")". `pnpm-workspace.yaml:88` has
   `auditConfig`. See finding 2.
4. **Advisories.** `pnpm audit`: "No known vulnerabilities found". No ignores in either scanner.
   tar is handled by ADR-1025's bounded override (journal 41).
5. **Rigor tier.** provable-lite (ADR-0001). No core change, so nothing to promote.
6. **Template drift.** ADRs 1000–1025 match the template. **1026–1035** and **1036** are adopted on
   this branch, with ADR-1034's ladder sentence in `project-conventions` and ADR-1036's question in
   `stance-review`, the way cycle-in took them. The Python CI jobs aren't copied: they skip without
   `pyproject.toml`. **ADR-1036's question:** no compromise reached a version range in use here.
7. **Last review's deferrals.** All landed: ADR-1018, pnpm 12, eslint 10 with the minimatch ignore
   retired, ADR-1019 (no API, so its job skips).
8. **Package-manager majors.** pnpm 13 is at `13.0.0-alpha.0` (2026-12-11), not released. Nothing
   to evaluate; finding 2 is the prep.
9. **HTTP API standard.** No `.spectral/api-standards.lock`: n/a.

Renovate: routine updates are current. Open: **#57, fast-check 5** (a major, manual under ADR-1023),
red on `ts fast gates`: type-aware lint reports `no-unsafe-assignment`, `no-unsafe-call` and
`no-unsafe-member-access` on "a type that could not be resolved" for every `fc.*` call (run
51933226916). fast-check 5.0.1 is `"type": "module"` with `exports` `"." → ./lib/fast-check.js` and
no `types` condition; square-one resolves with `NodeNext`. So the types aren't reaching the lint.

## Findings

1. Every ADR condition: **checked, unchanged**, because the engine hasn't moved.
2. **`auditConfig` must move to `audit.ignore` before pnpm 13.** Empty today, so nothing is lost
   yet, but pnpm 13 would silently drop a future ignore and break the two-scanner rule. A template
   question first (the template's `pnpm-workspace.yaml` has the same key), then here and the-lot.
3. **fast-check 5 needs a look before it merges**: why its types don't resolve under `NodeNext`
   (the package's own typings layout, or a needed `types` export). Until then, #57 stays open.

## Actions

None applied. These are proposals for Ryan.

- **Template first, then here:** `auditConfig.ignoreGhsas` → `audit.ignore`. Raise it in
  template-propagation.
- **fast-check 5:** check out #57's branch, find what TypeScript resolves for `fast-check`
  (`tsc --traceResolution`), and fix or close it. The-lot follows square-one.
- **Deferred:** TypeScript 7, until typescript-eslint accepts it or the template's trial says otherwise.
- Next review: 30 days (2027-01-25), or sooner if pnpm 13 is released or typescript-eslint accepts
  TypeScript 7.
