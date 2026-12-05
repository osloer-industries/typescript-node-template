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
  central workflow on `pull_request`) launched for Enterprise Cloud only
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
3. **The result is a check run posted only by a dedicated GitHub App** (working name
   `osloer-harness-gate`, exact slug chosen at creation time) on the PR head SHA. That app exists
   solely to create and update the `harness-gate` check; it has the minimum permissions:
   **`checks: write`** and read-only metadata (repository contents/metadata read as required by the
   Checks API). It does **not** get `administration`, `contents: write`, or any other scope.
   **osloer-reviewer does not get `checks: write`.** It keeps its existing release and review duties
   with the permissions it already has; it must never mint the required gate check.
4. **The gate app's private key is reachable only from the protected environment.** Store the PEM as
   an environment secret on `harness-approval` (or an equivalently isolated environment used only by
   the gate workflow). Do **not** copy it to repository secrets, organization secrets, or any secret
   visible to `pull_request` workflows. Only the job in `harness-gate.yml` that runs on
   `pull_request_target` (therefore always `main`'s workflow definition and `main`'s pinned action
   SHAs), after the environment has approved the head SHA, reads that secret and posts the check. PR
   code cannot reach the key because: (a) `pull_request` workflows never receive environment secrets
   from `harness-approval`; (b) a PR cannot change the gate workflow on its own run—the
   `pull_request_target` definition comes from the base branch; (c) org/repo secret pools that
   `auto-merge.yml` and other PR jobs use must not contain this key. Forging `harness-gate` therefore
   requires the dedicated app's identity, not osloer-reviewer's `RELEASE_APP_PRIVATE_KEY`.
5. **The ruleset requires the check from that app only.** Each repo's `main` ruleset lists
   `harness-gate` as a required status check **pinned to the dedicated app's GitHub App ID** (numeric
   integration ID recorded in ruleset JSON in #199). A check run with the same name posted by GitHub
   Actions, another app, or a token derived from a PR-visible secret cannot satisfy the rule.
   Because `main` uses a merge queue (since 3 Dec 2026) and `pull_request_target` does not run on
   `merge_group`, the workflow also triggers on `merge_group` and posts `harness-gate` on the
   merge-group commit only when every PR in the group already has a successful app-posted
   `harness-gate` run on its head SHA. Without that, the queue would wait for a check that never
   reports.
6. **Two required checks per repo:** `ci-passed` (GitHub Actions; quality) and `harness-gate`
   (dedicated app; who may change the harness). This replaces the org guidance "require only
   `ci-passed`".
7. **Rulesets are code.** Ruleset JSON lives in `osloer-industries/.github` under `rulesets/`, applied
   by a script through the rulesets API. The apply job runs behind the `harness-approval` environment,
   whose environment secrets hold privileged credentials (ruleset admin app or PAT, separate from both
   osloer-reviewer and osloer-harness-gate). A nightly job reports drift between live settings and the
   files.

## Org setup (Thomas; before fleet rollout)

Manual steps the org owner performs once (or per rotation); implementation PRs in #197/#199 assume
this is done or tracked.

- [ ] **Create the GitHub App** (`osloer-harness-gate` or final name): only `checks: write` plus the
      minimum read permissions the Checks API needs; webhook inactive unless later required; note the
      **App ID** and **Client ID** for ruleset JSON.
- [ ] **Generate and download a private key**; store the PEM only in 1Password (or equivalent); never
      commit it.
- [ ] **Install the app** on `osloer-industries` (all repositories or the fleet subset that will use
      the gate).
- [ ] **Add the PEM to the `harness-approval` environment** on each repo (or org-level environment
      shared only by gate and ruleset-apply jobs) as e.g. `HARNESS_GATE_APP_PRIVATE_KEY`; confirm it
      is **not** exposed to `pull_request` workflows in the environment protection settings.
- [ ] **Confirm osloer-reviewer** still has no `checks: write` and that `RELEASE_APP_PRIVATE_KEY`
      remains available only where PR workflows already need it (e.g. auto-merge)—not for gate checks.
- [ ] **Update ruleset JSON** (#199): require `harness-gate` with `integration_id` set to the new app's
      ID; expand → switch → contract per Change procedures when rolling out.
- [ ] **Record the App ID** in fleet docs / ruleset templates so drift checks and new repos pin the
      same integration.

### Key rotation

Generate a new key on the app, update the `harness-approval` environment secret on all repos (or the
shared environment), verify a test PR receives a successful `harness-gate` from the app, then revoke
the old key on the app settings page.

### Break-glass

Ruleset bypass for the Repository admin role in pull-request-only mode (already in Change procedures)
still applies if the gate app or workflow is misconfigured on `main`. If the app key is compromised,
rotate immediately, audit check runs posted during the exposure window, and treat merges that relied
on forged checks as needing manual review.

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

- A PR can no longer disable the gate that judges it or forge its approval check without compromising
  the dedicated app key stored only behind `harness-approval`.
- Each consuming repo needs the workflow, the `harness-approval` environment with the gate app secret,
  the dedicated app installed on the org, and the ruleset entry pinned to that app. Template sync
  carries the first; the `.github` ruleset tooling carries the last.
- `pull_request_target` becomes part of the harness. Any future step that touches PR-head code in that
  workflow reopens the hole and must be rejected in review.
- Interim step before the move: run `ci.yml`'s detector from a worktree of the base commit. That closes
  list and detector edits but not deleting the job.

## Alternatives considered

- **Keep ADR 0012 as is** — rejected: a PR can disable its own gate.
- **Post `harness-gate` via osloer-reviewer** (same app as release/auto-merge, ruleset pinned to that
  app's ID, grant `checks: write`) — rejected: `RELEASE_APP_PRIVATE_KEY` is already passed to
  `auto-merge.yml` on `pull_request`. A same-repo PR can alter that workflow and mint an app token that
  marks `harness-gate` successful without environment approval. Pinning the check name to the app does
  not help when PR-controlled jobs can already authenticate as that app.
- **Keep osloer-reviewer's key only in trusted workflows** (no `pull_request` exposure) — rejected for
  the gate use case: auto-merge and similar flows already need the key on `pull_request`; moving those
  behind `pull_request_target` is a larger change and still would not justify giving one app both
  auto-merge and tamper-proof gate duties. A separate app with an environment-only key is smaller and
  clearer.
- **Ruleset required workflows** — rejected for now: not available on our plan (see Context). Revisit
  if that changes; it would replace decision 1 and the dedicated check app in decision 3–5.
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
