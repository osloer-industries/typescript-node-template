# ADR 0013: Harness gate anchored outside the PR; rulesets as code

## Status

Proposed. Supersedes in part the in-PR harness gate in
[#103](https://github.com/osloer-industries/typescript-node-template/pull/103) (blocking guardrail change
check, still open): the **verdict** moves out of the PR's own
workflow into a dedicated GitHub App service; the `harness-approval` environment and its per-SHA
approval stay as the approval UI.

## Context

[#103](https://github.com/osloer-industries/typescript-node-template/pull/103) enforces "harness changes need
maintainer approval" with two jobs in `ci.yml`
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
- **No privileged workflow triggers.** The org's workflow-security job runs zizmor, whose
  `dangerous-triggers` audit flags `pull_request_target`, `workflow_run` and `issue_comment`
  ([zizmor audits](https://docs.zizmor.sh/audits/)), and `AGENTS.md` forbids ignore or suppress
  comments. So the gate cannot be a `pull_request_target` workflow with a documented exception (the
  first draft of this ADR); it has to run outside GitHub Actions.
- **osloer-reviewer cannot be the gate's identity.** Its `RELEASE_APP_PRIVATE_KEY` is already passed to
  `auto-merge.yml` on `pull_request`, so a same-repo PR can mint a token as osloer-reviewer (Greptile P1
  on #200, resolved by Thomas).

## Decision

1. **A dedicated GitHub App, `osloer-harness-gate`, owns the verdict.** It is a small TypeScript webhook
   service (its own repo, `osloer-industries/harness-gate`), not a workflow in the repos it judges. Its
   private key and webhook secret live only in the service's host secret store; they are **never** in
   any GitHub repository, organization or environment secret, so no workflow, PR-controlled or not, can
   act as this app. Permissions are the minimum:

   | Permission | Access | Why |
   | --- | --- | --- |
   | Checks | write | Create and update the `harness-gate` check run |
   | Pull requests | read | List changed files, read head SHA and base ref |
   | Contents | read | Read the protected-path list at the base commit |
   | Actions | read | Read workflow runs and their environment approvals |
   | Merge queues | read | Receive `merge_group` events |
   | Metadata | read | Required by GitHub |

   No `administration`, `contents: write`, `pull_requests: write` or other scope. osloer-reviewer gets
   no `checks: write`.
2. **Detection uses `main`'s list, never the PR's code.** The protected-path list becomes data,
   `quality/guardrail-paths.json` (entries ending in `/` are prefixes, others exact paths), read by both
   the in-repo detector and the app. On every `pull_request` event (`opened`, `synchronize`, `reopened`,
   `ready_for_review`) the app reads that file **at the PR's base SHA** and the PR's changed files from
   the API (`GET /pulls/{n}/files`; fail closed at the 3000-file API limit), and matches them. It never
   checks out, installs or runs anything from the PR.
3. **Approval keeps [#103](https://github.com/osloer-industries/typescript-node-template/pull/103)'s UI.**
   `ci.yml` still runs `harness-approval`, which waits on the
   `harness-approval` environment (required reviewer Thomas, no admin bypass), so approving stays one
   tap in GitHub, including mobile. The app does not trust that job's result. It looks up the PR head
   SHA's `pull_request` workflow runs and their review history
   (`GET /actions/runs/{run_id}/approvals`), and counts an approval only when it is `approved`, covers
   the `harness-approval` environment, comes from an allowed approver (config: `tn819`, later the
   `platform` team), and belongs to a run whose `head_sha` equals the PR head. Approval is per head SHA;
   a new push needs a new approval.
4. **Verdict:** no protected change → `success` immediately. Protected change with a valid approval →
   `success`. Otherwise the check stays `in_progress` with a summary listing the protected paths and
   "waiting for harness-approval"; a rejected review → `failure`. If the PR's own workflow no longer
   requests the approval (job deleted, detector neutered), no approval record can exist, so the check
   never passes: the gate fails closed. The app re-evaluates on `pull_request`, `workflow_run`
   (completed) and `check_run` (`rerequested`) events.
5. **Merge queue.** The app subscribes to `merge_group` (`checks_requested`) and posts `harness-gate` on
   the merge-group head SHA with `success` only when every PR in the group already has a successful
   `harness-gate` check run **from this app** on its head SHA. PR numbers come from the merge-group head
   ref (`gh-readonly-queue/main/pr-<n>-<sha>`). This needs no workflow and no second approval.
6. **The ruleset requires the check from that app only.** Each repo's `main` ruleset lists
   `harness-gate` as a required status check **pinned to `osloer-harness-gate`'s app ID** (recorded in
   the ruleset JSON from #199). A check of the same name from GitHub Actions or any other app cannot
   satisfy it.
7. **Two required checks per repo:** `ci-passed` (GitHub Actions; quality) and `harness-gate`
   (`osloer-harness-gate`; who may change the harness). This replaces the org guidance "require only
   `ci-passed`".
8. **Missed webhooks are reconciled.** GitHub does not redeliver failed webhook deliveries on its own.
   The service also runs a reconcile pass every 10 minutes over open PRs and queued merge groups in
   installed repos and re-evaluates any head SHA without a final `harness-gate` result.
9. **Rulesets are code.** Ruleset JSON lives in `osloer-industries/.github` under `rulesets/`, applied
   by a script through the rulesets API. The apply job runs on `workflow_dispatch` behind the
   `harness-approval` environment, whose environment secret holds the ruleset-admin credential
   (separate from both osloer-reviewer and `osloer-harness-gate`). A nightly scheduled job reports drift
   between live settings and the files. Neither uses a dangerous trigger.
10. **No privileged app key is ever readable by a `pull_request` run.** GitHub withholds secrets only
    from fork PRs; a same-repo branch's `pull_request` run can read every repository and organization
    secret. So app keys live either outside GitHub (`osloer-harness-gate`) or in an environment whose
    deployment branches are `main` only (osloer-reviewer, ruleset admin). Branch rules match the run's
    `GITHUB_REF`, and `pull_request` runs use `refs/pull/<n>/merge`, so they cannot enter it. Today
    osloer-reviewer's key is a repository secret used by `auto-merge.yml` on `pull_request`, and its
    approval satisfies the review rule, so a same-repo PR can approve itself; #204 moves the key to a
    `main`-only environment and auto-merge to a scheduled run.
11. **Who may satisfy the review rule depends on risk.** `main` requires one approval. For
    low- and medium-risk PRs, an approval from an AI reviewer is enough: `greptile-apps[bot]` (a
    hosted third-party app, so its key is not in our secrets) or osloer-reviewer (once #204 takes its
    key off PR runs). High risk means touching a protected harness path; those PRs also need Thomas's
    `harness-approval`, enforced by `harness-gate`, which no AI approval can satisfy. Because approvals
    then carry more weight, the ruleset dismisses stale approvals on push
    (`dismiss_stale_reviews_on_push: true`), so an approval always covers the latest commit.

## Org setup (Thomas; before fleet rollout)

Manual steps the org owner performs once (or per rotation); implementation in #197/#199 assumes this
is done or tracked.

- [ ] **Choose the host** for the service: a serverless platform with a secret store and cron (for
      example Cloudflare Workers), or the home server. It must serve HTTPS for the webhook URL.
- [ ] **Create the GitHub App** `osloer-harness-gate` with the permissions above, webhook **active**,
      subscribed to `pull_request`, `merge_group`, `workflow_run` and `check_run`; set a webhook secret.
      Note the **App ID** for the ruleset JSON.
- [ ] **Generate a private key**; store it and the webhook secret only in the host's secret store and a
      password manager. Never add either to GitHub secrets.
- [ ] **Install the app** on `osloer-industries` (all repositories, or the fleet subset using the gate).
- [ ] **Confirm osloer-reviewer** still has no `checks: write`.
- [ ] **Update ruleset JSON** (#199): require `harness-gate` with `integration_id` set to the app ID;
      roll out with expand → switch → contract (Change procedures).

### Key rotation

Generate a new key on the app, update the host secret, verify a test PR receives a successful
`harness-gate` from the app, then revoke the old key on the app settings page. Rotate the webhook secret
the same way.

### Compromise

If the app key or the host is compromised, revoke the key, audit `harness-gate` check runs posted during
the exposure window, and treat merges that relied on them as needing manual review.

## Change procedures

- **Protected-path list** (`quality/guardrail-paths.json`): one PR. The app reads the list at the base
  SHA, so the PR is judged by the old list (the file is itself protected) and needs approval; the new
  list applies from the next PR.
- **Gate service** (`osloer-industries/harness-gate`): PR in that repo → approval → merge → deploy job
  behind its own `harness-approval` environment. The service never deploys from an unmerged branch.
- **Shared org tooling** (`.github` reusable workflows): two steps. Release in `.github`, then a pin bump
  per consuming repo (Dependabot or Renovate), each approved because it touches `.github/**`.
- **Rulesets:** PR editing the JSON → approval → merge → apply job → approve the deployment.
- **Adding or renaming a required check:** expand (install the app and confirm `harness-gate` reports on
  a test PR), switch (make the ruleset require it), contract (remove the old one). Switching first leaves
  every open PR waiting for a check that never reports.
- **Break-glass:** ruleset bypass for the Repository admin role in pull-request-only mode, so a broken
  or unreachable gate cannot block its own fix. Every bypass is logged.

## Consequences

- A PR can no longer disable the gate that judges it or forge its check: that needs the
  `osloer-harness-gate` key, which no workflow can read.
- No privileged workflow triggers: zizmor stays clean without ignore comments.
- **New trust root and dependency:** the `harness-gate` repo, its deploy job and its host. If the
  service is down, `harness-gate` never reports and harness PRs wait (fail closed); the reconcile pass
  catches up after recovery, and break-glass covers longer outages.
- Each consuming repo needs `quality/guardrail-paths.json`, the `harness-approval` job and environment,
  the app installed, and the ruleset entry pinned to the app. Template sync carries the first two; the
  `.github` ruleset tooling carries the last.
- Interim step before the app ships: run `ci.yml`'s detector from a worktree of the base commit. That
  closes list and detector edits but not deleting the job.

## Alternatives considered

- **Keep the [#103](https://github.com/osloer-industries/typescript-node-template/pull/103) in-PR gate as is** —
  rejected: a PR can disable its own gate.
- **`pull_request_target` workflow posting the check** (this ADR's first draft) — rejected: zizmor's
  `dangerous-triggers` audit flags the trigger regardless of use, and `AGENTS.md` forbids the ignore
  comment it would need. Its safety would rest on review discipline alone.
- **Scheduled reconciler only** (a cron workflow in `.github` that scans PRs and posts checks, no hosted
  service) — kept as the fallback if hosting is rejected: no new infrastructure and no dangerous
  trigger, but 5 to 15 minutes of latency per PR and per merge group, and GitHub may delay scheduled
  runs.
- **Post `harness-gate` via osloer-reviewer** — rejected: its key is reachable from `pull_request`
  workflows (see Context), so a same-repo PR can mint a token as that app. Pinning the check to the app
  does not help when PR-controlled jobs can authenticate as it.
- **App-native approval** (an "Approve harness change" button on the check run, handled through
  `check_run.requested_action`) — deferred: it would remove the dependency on the PR's own workflow, but
  the environment approval already works on mobile. Revisit if PRs keep breaking the approval job.
- **Ruleset required workflows** — rejected for now: not available on our plan (see Context). Revisit
  if that changes.
- **Require code-owner review** — rejected: sole maintainer cannot approve his own (agent-authored)
  PRs, and apps cannot be code owners.
- **Require a deployment to `harness-approval` via ruleset** — rejected: it would require approval on
  every PR, not only harness changes.

## Implementation

[#197](https://github.com/osloer-industries/typescript-node-template/issues/197) (gate app),
[#199](https://github.com/osloer-industries/typescript-node-template/issues/199) (rulesets as code),
[#198](https://github.com/osloer-industries/typescript-node-template/issues/198) (environment expression
fix, landed in #103),
[#204](https://github.com/osloer-industries/typescript-node-template/issues/204) (osloer-reviewer key off
`pull_request` runs). Tracker:
[#60](https://github.com/osloer-industries/typescript-node-template/issues/60).
