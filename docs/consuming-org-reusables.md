# Consuming org reusable workflows

Shared GitHub Actions behavior lives in [osloer-industries/.github](https://github.com/osloer-industries/.github).
This template keeps **thin caller workflows** under `.github/workflows/` and pins each `uses:` ref to a full
commit SHA with a `# vX.Y.Z` comment (for example
`osloer-industries/.github/.github/workflows/ci-passed.yml@<full-sha> # vX.Y.Z`).
The org contract, input defaults, and copy-paste YAML live in
[consuming-workflows.md](https://github.com/osloer-industries/.github/blob/main/docs/consuming-workflows.md)
on that repository. See [org reusable releases](https://github.com/osloer-industries/.github/releases) for tagged
commits to pin.

## Adoption checklist for a new repository

1. Copy the caller workflows you need from this template (or from the org doc examples).
2. Copy the org reusable pin lines from [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) so every
   `osloer-industries/.github/.github/workflows/…` line uses the same `@<full-sha> # vX.Y.Z` comment.
3. Keep **repo-shaped** config here: Release Please manifests, `sonar-project.properties`, setup smoke matrix
   inputs, guardrail scripts, and any domain-specific jobs (see [ADR 0005](adr/0005-placement-template-vs-org-github.md)).
4. Enable Dependabot `github-actions` updates on `/` so `ci(deps)` pull requests bump Action SHAs **and** org
   reusable workflow SHAs together.
5. In SonarCloud, **disable Automatic Analysis** for the project and rely on the CI `sonarqube-cloud-node.yml`
   job instead ([docs/sonar-quality-gate.md](sonar-quality-gate.md)). Enable organization secret **`SONAR_TOKEN`**.
   Private repos using CodeQL artifact mode: job-level `actions: read` on the `analyze` caller (see
   [Private repository CodeQL](#private-repository-codeql) below).
6. After the first green runs, require a **single** branch protection check: **`ci-passed`** with GitHub check
   context **`ci-passed / ci-passed`** (job `name:` on the org reusable called from
   [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)). Do not list individual scanner jobs as required—the
   aggregate job already fails when any upstream job fails or is cancelled.
7. Enable **Allow auto-merge** on the repository (**Settings > General > Pull Requests**) and restrict
   merge methods to **squash** only so Dependabot and Release Please squash commits match Conventional Commit
   prefixes (`chore(deps):`, `ci(deps):`) enforced by the PR title workflow.
8. Configure org **auto-merge** credentials: GitHub Environment **`osloer-reviewer`** (deployment branches **`main`**
   only) with secret **`RELEASE_APP_PRIVATE_KEY`** (PEM for the osloer-reviewer GitHub App), plus repository variable
   **`OSLOER_RELEASE_APP_ID`** = **`5745328`**. Do **not** store the PEM in repository, organization, or Dependabot
   secrets (ADR 0013 / [#204](https://github.com/osloer-industries/typescript-node-template/issues/204)). Copy
   [`.github/workflows/auto-merge.yml`](../.github/workflows/auto-merge.yml) from this template
   (`cron: "15 6,12,18 * * *"` — 06:15, 12:15, 18:15 UTC, three times daily; pin matches
   [`.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

### Auto-merge behavior (org reusable)

The org [`auto-merge.yml`](https://github.com/osloer-industries/.github/blob/main/.github/workflows/auto-merge.yml)
approves and enables **`gh pr merge --auto`** (merge completes only after required checks pass) on a **`schedule`**
of **`15 6,12,18 * * *`** (06:15, 12:15, 18:15 UTC; three sweeps per day; plus **`workflow_dispatch`**).
It does **not** run on `pull_request`, does **not** use `pull_request_target`, and does not check out pull request code.

| Source | Auto-merges when | Never auto-merges |
| --- | --- | --- |
| **Dependabot** | `version-update:semver-patch` or `version-update:semver-minor` (including grouped `osloer-reusables` patch/minor bumps) | **semver-major** dependency updates |
| **Release Please** (`release-please--*` branches, osloer-reviewer) | Manifest diff is patch/minor only, allowlisted files, no `BREAKING CHANGE` / `⚠ BREAKING CHANGES` in PR body or changelog | Major manifest bumps, breaking markers, or unparseable manifest (fail closed). Pre-1.0 breaking changes bump **minor** and stay manual |

Auto-merge waits for branch protection required checks. Register only **`ci-passed / ci-passed`** as required—not
individual scanner jobs—so Dependabot and release PRs merge once the aggregate pipeline is green.

Pin every org reusable to the same `.github` release tag commit SHA (`@<full-sha> # vX.Y.Z` on each `uses:` line);
use the tag in the `#` comment, not `main`, so zizmor ref-version-mismatch stays green when org `main` advances.
Read the current pin from [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Bump via Dependabot
(`osloer-reusables` group) or a focused CI PR when a new
[`.github` release](https://github.com/osloer-industries/.github/releases) ships. Callers do not pass `reusables-ref`;
reusable workflows resolve their scripts from `job.workflow_sha` (the pinned `uses:` ref).

Grant **job-level** `actions: read` on the workflow-security calling job (not at workflow level; Sonar rule
`githubactions:S8264`).

## Callers in this template

| Caller file | Org reusable | Notes |
| --- | --- | --- |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`ci-paths-scope` job) | `ci-paths-scope.yml` | Docs-only skip + `workflows-changed`, `product-code-changed`, `run-codeql` outputs; gates heavy jobs ([#170](https://github.com/osloer-industries/typescript-node-template/issues/170)). |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`workflow-security` job) | `workflow-security.yml` | actionlint + zizmor when `workflows-changed` is true; **job**-level `actions: read` on the calling job (zizmor online audits); default empty `min-severity` / `min-confidence` (strictest). |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`codeql` job) | `codeql-javascript-typescript.yml` | On PRs when `run-codeql` is `true` (source/scripts/JS-TS/workflows); always on `push` / `schedule` / `merge_group` when full CI runs. Public repo: default Code Scanning upload. Private repos without GHAS: set `code-scanning-upload: false` and keep `fail-on-sarif-level: error` (see org doc). |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`sonar-analyze` job) | `sonarqube-cloud-node.yml` | Skipped on `merge_group`. On `pull_request`, runs when `product-code-changed` is true **or** `workflows-changed` is false (guardrail doc refreshes such as `docs/fleet-adoption.md` still run Sonar until org `ci-passed-gate` ships the `product-code-changed == false` skip tolerance on all non-product PRs). `npm run coverage:sonar` via `run-sonar-coverage.ts`; requires `SONAR_TOKEN`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`quality` job) | `node-npm-quality.yml` | `precommit` via org package-manager ([#114](https://github.com/osloer-industries/typescript-node-template/pull/114)); `fetch-depth: 0`; `pr-pre-check-script: scripts/check-guardrail-changes.ts`; `npm-prefixes-json` for `packages/eslint-sonarjs`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`mutation` job) | `mutation-changed.yml` | Thin caller; script runs from org pin at `job.workflow_sha`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`setup-smoke` job) | `node-setup-smoke.yml` | Default four-scenario matrix. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`journey-e2e` job) | *(in-repo)* | Black-box `npm run test:e2e` for the template setup journey ([#129](https://github.com/osloer-industries/typescript-node-template/pull/129)); replace in generated repos. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`sonar-zero-open-issues` job) | `sonarcloud-zero-issues.yml` | Pull requests only (`if: github.event_name == 'pull_request'`); `ce-task-id` from `sonar-analyze`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`agent-files-guard` job) | `agent-files-guard.yml` | Rejects agent session artifacts under tracked paths ([#94](https://github.com/osloer-industries/typescript-node-template/issues/94)); always in `ci-passed` `needs`. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`guardrail-detect` / `harness-approval` jobs) | *(in-repo)* | Harness path detection and `harness-approval` environment gate ([ADR 0014](adr/0014-blocking-guardrail-change-check.md)). Enforced on `pull_request`; on `merge_group`, `push` and `schedule` both jobs succeed without an environment, because a PR can only enter the merge queue after its own `ci-passed` (including approval) is green. |
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (`ci-passed` job) | `ci-passed.yml` | Org aggregate gate; `needs:` every upstream job including `ci-paths-scope`, `agent-files-guard`, `journey-e2e`, `guardrail-detect`, and `harness-approval`. Tolerates selective skips (docs-only scope, workflow-security when workflows unchanged, CodeQL when `run-codeql` is false on PRs, Sonar when `product-code-changed` is false). Sonar zero-open **skipped** tolerated only off `pull_request`; `sonar-analyze` **skipped** tolerated on `merge_group` only. Caller lists `merge_group` (`checks_requested`) for merge-queue readiness. `guardrail-detect` and `harness-approval` never skip (a no-environment waiver step succeeds when nothing protected changed). |
| [`dependency-review.yml`](../.github/workflows/dependency-review.yml) | `dependency-review.yml` | Job-level `contents` / `actions` / `pull-requests` read and `security-events: write` (nested OSV reusable). |
| [`pr-title.yml`](../.github/workflows/pr-title.yml) | `semantic-pull-request.yml` | `pull_request` types `opened` / `reopened` / `edited` only (not `synchronize`); `concurrency` on caller; job-level `pull-requests: read`. |
| [`release.yml`](../.github/workflows/release.yml) | `release-please.yml` | Pin matches `ci.yml`; `reviewer-environment: osloer-reviewer`; Release GitHub App secrets (see org doc); [#209](https://github.com/osloer-industries/typescript-node-template/pull/209), [`.github` #99](https://github.com/osloer-industries/.github/pull/99). |
| [`.github/workflows/auto-merge.yml`](../.github/workflows/auto-merge.yml) | `auto-merge.yml` | Pin matches `ci.yml`; workflow-level `checks: read` (required for org `auto-merge.yml` **v0.1.15**+); **v0.1.17**+ skips self-approval on Release Please PRs authored by the release app; `reviewer-environment: osloer-reviewer`; `RELEASE_APP_PRIVATE_KEY`, `vars.OSLOER_RELEASE_APP_ID` (`5745328` in this org); squash merge; `allow-dependabot` + `allow-release-prs`; `allow-human-prs: false`; `schedule` `cron: "15 6,12,18 * * *"` / `workflow_dispatch` only (no `pull_request`); [#209](https://github.com/osloer-industries/typescript-node-template/pull/209), [`.github` #99](https://github.com/osloer-industries/.github/pull/99). |

Domain-only jobs remain in-repo (for example `fleet-adoption-doc`, `guardrail-detect`, `harness-approval`) per
[ADR 0005](adr/0005-placement-template-vs-org-github.md).

## Private repository CodeQL

Do not enable paid GitHub Advanced Security for CodeQL alone. Use artifact mode from the org
[consuming-workflows.md](https://github.com/osloer-industries/.github/blob/main/docs/consuming-workflows.md)
private-repo CodeQL section (same contract on `main`).

Under `workflow_call` in a private repository, set workflow-level `permissions: contents: read` only, and grant the
**calling job** `contents: read` plus `actions: read`. Without job-level `actions: read`, `github/codeql-action`
fails during SARIF post-processing with **Resource not accessible by integration** when it calls the workflow
run API — proven in
[lunch-money-de-invest-sync#10](https://github.com/osloer-industries/lunch-money-de-invest-sync/pull/10).
Do **not** grant `actions: read` at workflow level (Sonar rule `githubactions:S8264`).

```yaml
name: CodeQL

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: codeql-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  analyze:
    permissions:
      contents: read
      actions: read
    uses: osloer-industries/.github/.github/workflows/codeql-javascript-typescript.yml@REUSABLES_SHA
    with:
      code-scanning-upload: false
      fail-on-sarif-level: error
```

Download the `codeql-sarif-*` artifact when triaging findings.
