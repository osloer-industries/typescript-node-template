# ADR 0013: Harness gate anchored outside the PR; rulesets as code

## Status

Proposed. Supersedes in part [ADR 0012](https://github.com/osloer-industries/typescript-node-template/pull/103)
(blocking guardrail change check, still in review in #103): the detection and approval move out of
`ci.yml`; the `harness-approval` environment and its per-SHA approval stay.

## Context

ADR 0012 enforces "harness changes need maintainer approval" with two jobs in `ci.yml`
(`guardrail-detect`, `harness-approval`) aggregated by `ci-passed`, and deliberately avoids rulesets
because repository settings are not versioned and differ across the fleet.

Two problems with that:

1. **The gate runs from the code it is judging.** On `pull_request`, CI checks out the PR head and runs
   its `ci.yml`, `scripts/check-guardrail-changes.ts`, `GUARDRAIL_PATH_PREFIXES` and their tests. A PR
   can delete the approval job, make the detector return `false`, or drop a path from the list and
   edit the tests to agree. The required `ci-passed` check only aggregates whatever jobs the PR's own
   workflow still contains. Listing the detector as a protected path does not help, because the
   detector that decides is the PR's copy. (The in-loop agent hook is not affected: it evaluates
   edits with the pre-edit list.)
2. **The gate already depends on a ruleset.** It only blocks merges because the `main` ruleset requires
   `ci-passed`. In a repo without that ruleset, template sync delivers an approval step that blocks
   nothing. "No rulesets" is not achievable; the real question is how rulesets are managed.

Constraints:

- The org is not on GitHub Enterprise Cloud. Ruleset "required workflows" (the native way to run a
  central workflow on every PR) launched for Enterprise Cloud only
  ([changelog, 2023-10-11](https://github.blog/changelog/2023-10-11-requiring-workflows-with-repository-rules-is-generally-available/));
  we found no evidence it has come to other plans, so we don't depend on it.
- "Require review from code owners" does not fit a sole maintainer: Thomas is the only code owner,
  agent PRs (Cursor) are authored as him, he cannot approve his own PRs, and GitHub Apps cannot be
  code owners.

## Decision

1. **Detection runs from the base branch.** A `harness-gate.yml` workflow on `pull_request_target`
   (GitHub always runs this trigger from the base branch's workflow file) lists the PR's changed files
   through the API and runs `main`'s copy of the detector against them. It never checks out, installs,
   builds or runs PR-head code; that is the condition that makes `pull_request_target` safe here, and
   it is reviewed against zizmor (`dangerous-triggers` is the only accepted finding, pointing here).
2. **Approval is unchanged in kind.** When protected paths changed, a job in that workflow waits on the
   `harness-approval` environment (required reviewer Thomas, no admin bypass). Approval is per head
   SHA; a new push needs a new approval.
3. **The result is a check run posted by the osloer-reviewer GitHub App** (`harness-gate`) on the PR
   head SHA. The ruleset requires `harness-gate` **pinned to the app's integration ID**, so a job of
   the same name in a PR's own workflow cannot satisfy it. osloer-reviewer gets `checks: write`, never
   `administration`.
   Because `main` uses a merge queue (since 3 Dec 2026) and `pull_request_target` does not run on
   `merge_group`, the workflow also triggers on `merge_group` and posts `harness-gate` on the
   merge-group commit only when every PR in the group already has a successful app-posted
   `harness-gate` run on its head SHA. Without that, the queue would wait for a check that never
   reports.
4. **Two required checks per repo:** `ci-passed` (GitHub Actions; quality) and `harness-gate`
   (osloer-reviewer; who may change the harness). This replaces the org guidance "require only
   `ci-passed`".
5. **Rulesets are code.** Ruleset JSON lives in `osloer-industries/.github` under `rulesets/`, applied
   by a script through the rulesets API. The apply job runs behind the `harness-approval` environment,
   whose environment secret holds the admin credential (a dedicated app or PAT, not osloer-reviewer).
   A nightly job reports drift between live settings and the files.

## Change procedures

- **Gate logic** (detector, protected-path list): one PR. `main`'s gate checks it and asks for approval;
  the PR's normal CI tests the new logic; it takes effect from the next PR.
- **Shared org tooling** (`.github` reusable workflows): two steps. Release in `.github`, then a pin bump
  per consuming repo (Dependabot or Renovate), each approved because it touches `.github/**`.
- **Rulesets:** PR editing the JSON → approval → merge → apply job → approve the deployment.
- **Adding or renaming a required check:** expand (merge the new check and confirm it reports on a test
  PR), switch (make the ruleset require it), contract (remove the old one). Switching first leaves every
  open PR waiting for a check that never reports. This includes introducing `harness-gate` itself: a
  `pull_request_target` workflow cannot run on the PR that adds it.
- **Break-glass:** ruleset bypass for the Repository admin role in pull-request-only mode, so a broken
  gate on `main` cannot block its own fix. Every bypass is logged.

## Consequences

- A PR can no longer disable the gate that judges it; the remaining trust is in `main` and in the
  person approving.
- Each consuming repo needs the workflow, the `harness-approval` environment, osloer-reviewer installed
  with `checks: write`, and the ruleset entry. Template sync carries the first; the `.github` ruleset
  tooling carries the last.
- `pull_request_target` becomes part of the harness. Any future step that touches PR-head code in that
  workflow reopens the hole and must be rejected in review.
- Interim step before the move: run `ci.yml`'s detector from a worktree of the base commit. That closes
  list and detector edits but not deleting the job.

## Alternatives considered

- **Keep ADR 0012 as is** — rejected: a PR can disable its own gate.
- **Ruleset required workflows** — rejected for now: not available on our plan (see Context). Revisit
  if that changes; it would replace decision 1 and 3.
- **Require code-owner review** — rejected: sole maintainer cannot approve his own (agent-authored)
  PRs, and apps cannot be code owners.
- **Require a deployment to `harness-approval` via ruleset** — rejected: it would require approval on
  every PR, not only harness changes.

## Implementation

[#197](https://github.com/osloer-industries/typescript-node-template/issues/197) (gate),
[#199](https://github.com/osloer-industries/typescript-node-template/issues/199) (rulesets as code),
[#198](https://github.com/osloer-industries/typescript-node-template/issues/198) (environment expression
fix in the interim). Tracker:
[#60](https://github.com/osloer-industries/typescript-node-template/issues/60).
