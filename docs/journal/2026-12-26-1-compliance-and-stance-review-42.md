# 42. Compliance and stance review; ADRs 1026–1036 inherited

2026-12-26 (1)

The compliance review ([note](../compliance/2026-12-26.md)) found 3 gaps: the stance review 55 days old (#44),
template ADRs 1026–1035 not taken, and a stale next step plus OSV command. Ryan: *"Let's work through all the
gaps now"*. All three are closed on the `compliance-2026-12-26` branch:

- **ADRs 1026–1035** from the template's GitHub `main` (`d655db7`) and **ADR-1036** from cycle-in's copy,
  with ADR-1034's ladder sentence in `project-conventions` and ADR-1036's question in `stance-review`, as
  cycle-in took them. No Python CI jobs: they skip without a `pyproject.toml`.
- **PROGRESS** records that #52 merged (`db51b20`), and `osv-scanner.toml:22`'s local command is v2.8.1, to
  match CI (Renovate #64).
- **The stance review** ([2026-12-26](../reviews/2026-12-26-stance-review.md)): every ADR condition unchanged,
  because the engine hasn't moved since `v0.11.0`. Two findings: `auditConfig` must move to `audit.ignore`
  before pnpm 13 (template first), and fast-check 5 (#57) fails type-aware lint because its types don't
  resolve, so it needs a look before it merges.

**`auditConfig` → `audit.ignore`** (Ryan: *"Add the key"*). pnpm 12.31 warns that pnpm 13 won't read
`auditConfig`. In a scratch project with a known critical advisory, `audit.ignore` was honored on both pnpm 12.16.1
and 12.31.0, with no warning. The list is still empty here, so nothing changes in behavior; `osv-scanner.toml`'s
comment names the new key. The template's `project-conventions` two-scanner line still says `auditConfig.ignoreGhsas`.
It changes in the template first (from the other machine, which holds unpushed template work), then comes here.
