# Fleet adoption

Deterministic map of [org reusable workflows](https://github.com/osloer-industries/.github/blob/main/docs/consuming-workflows.md)
and template harness features across consuming repositories.

**Verification date:** 2026-01-01 (template org reusables at [`.github/workflows/ci.yml`](../.github/workflows/ci.yml);
`# v0.1.19` at `f35fbfdd…`; org stack including `ci-paths-scope.yml`, `agent-files-guard.yml`, harness-approval
([#103](https://github.com/osloer-industries/typescript-node-template/pull/103)); scheduled `auto-merge.yml`
(`15 6,12,18 * * *` UTC) + `reviewer-environment: osloer-reviewer` on release/auto-merge org callers
([#209](https://github.com/osloer-industries/typescript-node-template/pull/209)) — tag
[`v0.1.19`](https://github.com/osloer-industries/.github/releases/tag/v0.1.19);
`actions/setup-node` **v7.2.0** in `journey-e2e` and
[`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml)).

## Reusable pin snapshot

<!-- fleet-adoption:pin-snapshot:begin -->

*Generated at 2027-01-01. Fleet pins in this block may lag other repositories by up to one week; only the weekly [`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml) workflow updates it from the GitHub API.*

| Repository | Org `.github` pin (comment) |
| --- | --- |
| typescript-node-template | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| lunch-money | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| lunch-money-de-invest-sync | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| vakt | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| homeexchange-mcp | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| coast-fire-visualizer | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| markdown-link-check | `8fc4cbb025b3f92b6da790d2ac5231824b60641f` (`# v0.1.13`) |
| osloer-industries/.github | `4a87f11b8f048f6d0e97bcfeb1106bb238a57bca` (`# v0.1.17`) |
| expat-finance-hub | `f35fbfddfbfb2fd4e8e7ec8ccd915c7f166e237a` (`# v0.1.19`) |
| demo-repository | *not readable by sync token* |
| expat-onboarding-agent | *not readable by sync token* |

<!-- fleet-adoption:pin-snapshot:end -->

### Per-repo notes (hand-maintained)

| Repository | Notes |
| --- | --- |
| typescript-node-template | Template reference; Actions minutes stack ([#170](https://github.com/osloer-industries/typescript-node-template/issues/170)): `ci-paths-scope.yml`, scoped PR CodeQL, org `ci-passed.yml`; `ci.yml` `merge_group`; org `agent-files-guard.yml` in `ci-passed` `needs` ([#94](https://github.com/osloer-industries/typescript-node-template/issues/94)); scheduled [`auto-merge.yml`](../.github/workflows/auto-merge.yml) + `reviewer-environment: osloer-reviewer` on release/auto-merge org callers ([#209](https://github.com/osloer-industries/typescript-node-template/pull/209), [#204](https://github.com/osloer-industries/typescript-node-template/issues/204)); [`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml) uses environment `osloer-reviewer`; org CI stack ([#153](https://github.com/osloer-industries/typescript-node-template/pull/153), [#187](https://github.com/osloer-industries/typescript-node-template/pull/187)); journey install via `ci-npm-workspace.ts` ([#172](https://github.com/osloer-industries/typescript-node-template/pull/172)); weekly pin refresh opens PRs via [`fleet-adoption-publish-pr.ts`](../scripts/fleet-adoption-publish-pr.ts) ([#212](https://github.com/osloer-industries/typescript-node-template/pull/212)); `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (`# v7.2.0`) on in-repo workflow steps |
| lunch-money | Bun repo; `ci-paths-scope` + org stack on `main` |
| lunch-money-de-invest-sync | Consolidated `ci.yml` on `main` |
| vakt | Consolidated `ci.yml` on `main` |
| homeexchange-mcp | Org stack on `main` at `# v0.1.19` ([#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111)) |
| expat-finance-hub | Consolidated `ci.yml` on `main` at `# v0.1.19` |
| coast-fire-visualizer | Next.js app; org `ci.yml` on `main` at `# v0.1.19` |
| markdown-link-check | Legacy Actions; default branch `master`; pins at `# v0.1.13` |
| demo-repository | GitHub demo repo; included in fleet scan list — workflows unreadable until release app token lists repository |
| expat-onboarding-agent | Agent app; fleet scan lists repo — **migrating** org reusables to `# v0.1.20` via [#11](https://github.com/osloer-industries/expat-onboarding-agent/pull/11) (unmerged) |
| osloer-industries/.github | Publisher; consumes org `semantic-pull-request.yml` in `pr-title.yml` at `# v0.1.17` (not the fleet consumer pin `v0.1.19`) |

Cell legend: **adopted** · **partial** · **migrating** · **not adopted** · **n/a**. Each cell is
`state` — caveat — tracking (`not adopted, no tracking issue` only when the repo has issues disabled).
**migrating** means an open PR is the verified adoption path (not yet on `main`).

Fleet rollup issues: template [#145](https://github.com/osloer-industries/typescript-node-template/issues/145);
de-invest-sync [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104);
vakt [#155](https://github.com/osloer-industries/vakt/issues/155);
homeexchange-mcp [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111);
coast-fire-visualizer [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18);
expat-finance-hub [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33);
lunch-money [#24](https://github.com/osloer-industries/lunch-money/issues/24).

## Bun limitations (org reusables)

Org release **`v0.1.7`** (`a6ee91211fd9ba096ec141bacdb67985a82b6767`) includes
[#40](https://github.com/osloer-industries/.github/pull/40) (released in `v0.1.3`): **`package-manager: npm|bun`**
(default `npm`) and **`bun-version-file`** on `node-npm-quality.yml`, `sonarqube-cloud-node.yml`, `mutation-changed.yml`,
and `node-setup-smoke.yml`. Bun repos pass `package-manager: bun` on pins **≥ `v0.1.3`**.

| Org reusable | With `package-manager: bun` | Remaining limitations |
| --- | --- | --- |
| [`node-npm-quality.yml`](https://github.com/osloer-industries/.github/blob/v0.1.7/.github/workflows/node-npm-quality.yml) | `bun install`, `bun audit`, `bun run` for the check script input | Caller must pass the repo's check script name (for example `check`) |
| [`sonarqube-cloud-node.yml`](https://github.com/osloer-industries/.github/blob/v0.1.7/.github/workflows/sonarqube-cloud-node.yml) | `bun install` + `bun run` for the coverage script input | Coverage paths must match `sonar-project.properties` |
| [`mutation-changed.yml`](https://github.com/osloer-industries/.github/blob/v0.1.7/.github/workflows/mutation-changed.yml) | `bun install` + configured mutation scripts | Still invokes **`node_modules/.bin/stryker`** |
| [`node-setup-smoke.yml`](https://github.com/osloer-industries/.github/blob/v0.1.7/.github/workflows/node-setup-smoke.yml) | `bun install` + setup script via `bun run` | Default `scenarios-json` includes **`npm-package`** — trim for Bun |

**lunch-money** (`main`, verified 2026-01-01) — org reusables at **`f35fbfdd…` (`# v0.1.19`)**: `ci-paths-scope.yml`;
`node-npm-quality.yml` with `package-manager: bun`; scoped `workflow-security.yml` / `codeql-javascript-typescript.yml`
(artifact mode, `security-extended`); PR-only `sonarcloud-zero-issues.yml` in `ci-passed` `needs`
(`sonar-zero-issues-job: sonar-zero-open-issues`; Sonar automatic analysis restored locally — no
`sonarqube-cloud-node.yml` in `ci.yml`); `ci-passed.yml`; `dependency-review.yml`, org semantic PR (`pull_request`);
Dependabot `osloer-reusables` + Bun ecosystem.

**vakt** — multiple `node-npm-quality.yml` jobs with `package-manager: bun`, plus `mutation-changed.yml` with Bun.

Other fleet reusables: `workflow-security.yml`, `agent-files-guard.yml` (**`v0.1.15`**+), `codeql-javascript-typescript.yml`,
`ci-passed.yml` (Sonar skip tolerance on **`v0.1.3`**+), `semantic-pull-request.yml`, `dependency-review.yml`,
`release-please.yml`, `auto-merge.yml`, `sonarcloud-zero-issues.yml`.

## Org reusable pin matrix (generated)

Workflow-derived `# vX.Y.Z` tags per org reusable file. Adoption status and caveats stay in the hand-maintained
matrix below.

<!-- fleet-adoption:org-reusable-matrix:begin -->

*Generated at 2027-01-01. Fleet pins in this block may lag other repositories by up to one week; only the weekly [`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml) workflow updates it from the GitHub API.*

| Org reusable | typescript-node-template | lunch-money | lunch-money-de-invest-sync | vakt | homeexchange-mcp | coast-fire-visualizer | markdown-link-check | osloer-industries/.github | expat-finance-hub | demo-repository | expat-onboarding-agent |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| workflow-security.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| agent-files-guard.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | *none* | `# v0.1.19` | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| codeql-javascript-typescript.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| node-npm-quality.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| mutation-changed.yml | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *none* | *none* | *none* | *none* | *none* | *not readable by sync token* | *not readable by sync token* |
| node-setup-smoke.yml | `# v0.1.19` | *none* | *none* | *none* | *none* | *none* | *none* | *none* | *none* | *not readable by sync token* | *not readable by sync token* |
| sonarqube-cloud-node.yml | `# v0.1.19` | *none* | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| sonarcloud-zero-issues.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| ci-passed.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| semantic-pull-request.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | `# v0.1.17` | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| dependency-review.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.13` | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| release-please.yml | `# v0.1.19` | *none* | `# v0.1.19` | *none* | `# v0.1.19` | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |
| auto-merge.yml | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | `# v0.1.19` | *none* | *none* | `# v0.1.19` | *not readable by sync token* | *not readable by sync token* |

<!-- fleet-adoption:org-reusable-matrix:end -->

## Adoption matrix

| Feature | typescript-node-template | lunch-money | lunch-money-de-invest-sync | vakt | homeexchange-mcp | coast-fire-visualizer | markdown-link-check | `.github` | expat-finance-hub |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| workflow-security.yml | adopted — `ci.yml` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | adopted — `ci.yml` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `ci.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `ci.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — `ci.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — `ci.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — `ci.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| agent-files-guard.yml | adopted — org reusable in `ci.yml`; `ci-passed` `needs` — [#94](https://github.com/osloer-industries/typescript-node-template/issues/94) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | adopted — org `ci.yml` ships reusable — [#84](https://github.com/osloer-industries/.github/pull/84) | not adopted — [#60](https://github.com/osloer-industries/typescript-node-template/issues/60) / [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| codeql-javascript-typescript.yml | adopted — `ci.yml` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | adopted — `ci.yml`; artifact mode, `security-extended` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `codeql.yml` artifact mode — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `ci.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — `ci.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — `ci.yml`; artifact mode — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — `ci.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| node-npm-quality.yml | adopted — org reusable `check` in `ci.yml` — [#114](https://github.com/osloer-industries/typescript-node-template/pull/114), [#153](https://github.com/osloer-industries/typescript-node-template/pull/153), [#224](https://github.com/osloer-industries/typescript-node-template/issues/224) | adopted — org `node-npm-quality` `package-manager: bun` in `ci.yml` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `ci.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — multiple Bun quality jobs in `ci.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — org reusable in `ci.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — org reusable in `ci.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — `ci.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| mutation-changed.yml | adopted — org reusable in `ci.yml` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | not adopted — n/a — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — org `mutation-changed` `package-manager: bun` — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a — ships reusable | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| node-setup-smoke.yml | adopted — org reusable in `ci.yml` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | not adopted — n/a (no template setup CLI) — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | not adopted — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| sonarqube-cloud-node.yml | adopted — `sonar-analyze` in `ci.yml`; `push`/`schedule` when `run-full-ci` (org `ci-passed` **v0.1.15**); PR `product-code-changed` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153), [#172](https://github.com/osloer-industries/typescript-node-template/pull/172), [#223](https://github.com/osloer-industries/typescript-node-template/pull/223) | not adopted — automatic analysis + zero-open only (local restore job) — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | partial — inlined scan in `ci.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `sonar-scan` org reusable `package-manager: bun` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — `ci.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — `sonar-analyze` in `ci.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — `ci.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| sonarcloud-zero-issues.yml + ci-passed PR-only contract | adopted — PR-only in org `ci-passed` `needs`; `ce-task-id` — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153), [#103](https://github.com/osloer-industries/typescript-node-template/pull/103) | adopted — in `ci-passed` `needs`; `sonar-zero-issues-job` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | partial — PR-only inlined scan; not in aggregate gate — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | partial — zero-open in `ci-passed` `needs`; local `sonarcloud` aggregator enforces PR contract — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — in `ci-passed` `needs` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — in `ci-passed` `needs` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a — [#39](https://github.com/osloer-industries/.github/pull/39) in `v0.1.3`+ | adopted — in consolidated `ci-passed` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| ci-passed.yml | adopted — org `ci-passed.yml` in `ci.yml`; `guardrail-detect` + `harness-approval` + `agent-files-guard` in `needs` — [#103](https://github.com/osloer-industries/typescript-node-template/pull/103), [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | adopted — org `ci-passed.yml` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — org `ci-passed.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — org `ci-passed.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — org `ci-passed.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | partial — inlined gate in org `ci.yml` | adopted — org `ci-passed.yml` in `ci.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| harness-approval gate (`guardrail-detect` + `harness-approval` environment) | adopted — `ci.yml`; enforced on `pull_request`, waived on `merge_group` (queued PRs already approved); [ADR 0014](adr/0014-blocking-guardrail-change-check.md) — [#103](https://github.com/osloer-industries/typescript-node-template/pull/103) | not adopted — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | not adopted — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | not adopted — template-only until fleet rollout | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| semantic-pull-request.yml | adopted — org reusable in `pr-title.yml` (`pull_request`) — [#56](https://github.com/osloer-industries/typescript-node-template/issues/56), [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | adopted — org reusable in `pr-title.yml` (`pull_request`) — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `pr-title.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — org reusable — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — org reusable in `pr-title.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — org reusable — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — `semantic-pull-request.yml` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| dependency-review.yml | adopted — org reusable — [#153](https://github.com/osloer-industries/typescript-node-template/pull/153) | adopted — `dependency-review.yml` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | n/a — GHAS-free `dependency-diff-audit.mjs` (keep local) — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — org reusable — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — org reusable — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — private repo — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | adopted — org reusable — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| release-please.yml | adopted — `release.yml` — [#145](https://github.com/osloer-industries/typescript-node-template/issues/145) | not adopted — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `release.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | n/a — semantic-release + Homebrew in `release.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — org reusable in `release.yml` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | partial — verify `release.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | partial — npm/Docker on tag; not Release Please — issues disabled; no tracking issue | adopted — in-repo `release-please.yml` | partial — org reusable gated on `RELEASE_TOKEN` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| auto-merge.yml | adopted — scheduled thin caller [`auto-merge.yml`](../.github/workflows/auto-merge.yml) (`15 6,12,18 * * *` UTC) → org reusable; `reviewer-environment: osloer-reviewer` (no `pull_request` trigger) — [#209](https://github.com/osloer-industries/typescript-node-template/pull/209), [#204](https://github.com/osloer-industries/typescript-node-template/issues/204), [#159](https://github.com/osloer-industries/typescript-node-template/pull/159) | not adopted — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | not adopted — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `auto-merge.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | adopted — `auto-merge.yml` | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| Dependabot (`osloer-reusables`) | adopted — `.github/dependabot.yml` — [#145](https://github.com/osloer-industries/typescript-node-template/issues/145) | adopted — `osloer-reusables` + `bun` on `main` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — on `main` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `osloer-reusables` group on `main` — [#155](https://github.com/osloer-industries/vakt/issues/155) | adopted — on `main` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | partial — `.github/dependabot.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | adopted | adopted — `osloer-reusables` on `main` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| lefthook + `npm run prepare` | adopted — `lefthook.yml` pre-commit `npm run precommit` — [#114](https://github.com/osloer-industries/typescript-node-template/pull/114), [#145](https://github.com/osloer-industries/typescript-node-template/issues/145) | adopted — `lefthook.yml` pre-commit `bun run check` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `lefthook.yml` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | not adopted — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| jscpd (`lint:dup`) | adopted — `.jscpd.json` — [#145](https://github.com/osloer-industries/typescript-node-template/issues/145) | adopted — in `bun run check` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | adopted — `.jscpd.json` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | not adopted — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | not adopted — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | not adopted — issues disabled; no tracking issue | n/a | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| e2e / domain CI | adopted — `journey-e2e` in `ci.yml` (`node scripts/ci-npm-workspace.ts --install-eslint-sonarjs`, `npm run test:e2e`) — [#129](https://github.com/osloer-industries/typescript-node-template/pull/129), [#172](https://github.com/osloer-industries/typescript-node-template/pull/172) | not adopted — [#24](https://github.com/osloer-industries/lunch-money/issues/24) | partial — macOS + TZ jobs — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) | adopted — `docker-e2e` + platform bats in `ci.yml` — [#155](https://github.com/osloer-industries/vakt/issues/155) | not adopted — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) | adopted — Playwright `e2e` job in `ci.yml` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) | partial — CLI integration in `ci.yml` — issues disabled; no tracking issue | n/a | not adopted — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |

## Sonar zero-open-issues and ci-passed

The org script `sonarcloud-zero-issues.ts` **exits with error unless `github.event_name` is
`pull_request`** (it needs `pull_request.number` and head SHA).

### Org standard

1. **`sonarcloud-zero-issues.yml` is listed in `ci-passed` `needs`** and runs **only on `pull_request`**
   (scope the job or workflow so it does not run on `push`).
2. **`ci-passed` tolerates `skipped` only for that zero-open job and only on non-`pull_request` events**
   (for example `push` to the default branch). On **`pull_request`**, a skipped, cancelled, or missing
   zero-open job **fails** the gate. Workflow-only PRs may skip `sonar-analyze` and zero-open via
   `skippedAllowedForWorkflowOnlySonarJobs`; harness-only pull requests (for example
   `.github/pull_request_template.md` with `run-full-ci` and no product or workflow paths) **run** Sonar
   so `ci-passed` does not fail closed. That exemption does **not** apply on **`push`**, so template
   `sonar-analyze` runs whenever `run-full-ci == 'true'` on non-`pull_request` / non-`merge_group` events.

Implementation:

- Org `ci-passed.yml` / `ci-passed-gate.ts`: [#39](https://github.com/osloer-industries/.github/pull/39) (**released
  in `v0.1.3`**) — input **`sonar-zero-issues-job`** (default `sonar-zero-open-issues`; callers may **only rename** that
  job id).
- Bun-capable npm-bound reusables: [#40](https://github.com/osloer-industries/.github/pull/40) (**released in
  `v0.1.3`**) — `package-manager`, `bun-version-file`.

Callers on pins **before `v0.1.3`** should keep zero-open **out** of `ci-passed` `needs` until they bump (gate allows
`success` only, no Sonar skip tolerance).

### Fleet adoption doc job (`fleet-adoption-doc`)

The `fleet-adoption-doc` job is listed in org `ci-passed` `needs`. Org `ci-passed-gate.ts` (**`v0.1.17`**+) treats
intentional **`skipped`** like other path-scoped jobs: on **`pull_request`** when `workflows-changed` is `false`; on
**`push`** / **`schedule`** / **`merge_group`** when `run-full-ci` is `false` (docs-only scope still uses
`isDocsOnlyCiScope` for other jobs). On **`pull_request`**, run only when `ci-paths-scope` reports
`workflows-changed`. On other events (for example **`push`**), run when `run-full-ci == 'true'` so merge-queue and
default-branch pushes still verify workflow harness edits; use `github.event.before` (or `merge_group.base_sha`) as
`FLEET_ADOPTION_BASE_REF`. Scheduled runs use a `HEAD^` step when event payloads omit a before SHA.

### Per-repo state and action items

| Repository | Current wiring | Action item |
| --- | --- | --- |
| typescript-node-template | Org stack in `ci.yml` at template pin; `merge_group` on CI; `check` quality; thin caller `auto-merge.yml` ([#159](https://github.com/osloer-industries/typescript-node-template/pull/159)) | Adopted ([#153](https://github.com/osloer-industries/typescript-node-template/pull/153), [#173](https://github.com/osloer-industries/typescript-node-template/pull/173)) |
| lunch-money | Org `ci-passed` at fleet pin; `ci-paths-scope`; zero-open in `needs` + `sonar-zero-issues-job`; no org Sonar scan job | Bump via Dependabot `osloer-reusables` to latest org tag; optional `sonarqube-cloud-node.yml` — [#24](https://github.com/osloer-industries/lunch-money/issues/24) |
| lunch-money-de-invest-sync | Org stack at fleet pin; partial Sonar / zero-open wiring | **Adopt now:** org Sonar + zero-open in `ci-passed`; bump via `osloer-reusables` — [#104](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/104) |
| expat-finance-hub | Consolidated `ci.yml`; zero-open in org `ci-passed` | Bump via Dependabot `osloer-reusables` — [#33](https://github.com/osloer-industries/expat-finance-hub/issues/33) |
| vakt | Org Sonar + zero-open in `ci-passed`; custom `sonarcloud` aggregator | Optional: drop local aggregator; set `sonar-zero-issues-job` on org `ci-passed`; bump via `osloer-reusables` — [#155](https://github.com/osloer-industries/vakt/issues/155) |
| homeexchange-mcp | Org stack on `main` at fleet pin | Bump via Dependabot `osloer-reusables` — [#111](https://github.com/osloer-industries/homeexchange-mcp/issues/111) |
| coast-fire-visualizer | Org `ci.yml` with Sonar + `ci-passed` at fleet pin | Bump via Dependabot `osloer-reusables` — [#18](https://github.com/osloer-industries/coast-fire-visualizer/issues/18) |

## Maintainer rules

When you add or change a template feature or an org reusable in this repository:

1. Update the hand-maintained adoption matrix in this file (state, caveat, links). Pin tags live in the
   generated blocks and in each repo’s workflow files.
2. Open or reference a PR/issue in **each** consuming repository that should adopt the change.
3. Record those links in the table column for that repo.

CI enforces step 1 on pull requests when org reusable pins or composite actions change:
`scripts/check-fleet-adoption-doc.ts` compares the PR diff to the base ref and requires
`docs/fleet-adoption.md` in the same diff only for those harness edits (third-party
`uses:` pin bumps alone do not require a hand-edited table; generated pin blocks refresh weekly).
Weekly [`fleet-adoption-refresh.yml`](../.github/workflows/fleet-adoption-refresh.yml) regenerates the pin
snapshot and org reusable matrix blocks from the GitHub API (never on ordinary PR CI), then commits via
[`fleet-adoption-publish-pr.ts`](../scripts/fleet-adoption-publish-pr.ts) when the doc changed. The scan lists every
repository in `FLEET_REPOSITORIES` (`scripts/refresh-fleet-adoption.ts`); repositories missing from the release app
`create-github-app-token` `repositories:` allow-list show as **not readable by sync token** until
`demo-repository` and `expat-onboarding-agent` are added alongside the existing nine fleet repos. Regenerate locally with
`node scripts/refresh-fleet-adoption.ts` when needed (`FLEET_ADOPTION_GITHUB_TOKEN` or `GITHUB_TOKEN` with matching
read access).
Blank row/column scaffold: `node scripts/print-fleet-adoption-matrix.ts`.
