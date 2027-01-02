# Contributing

1. Install Node.js 24.22.0.
2. Run `npm ci` (or `npm ci --ignore-scripts` to match CI; then run `npm run prepare` locally to install Git hooks).
   Pre-commit runs **`npm run precommit`** (Oxlint, SonarJS, jscpd on source/docs, typecheck, and unit tests — same
   as CI **Quality**).
3. Create a focused branch and add tests with the change.
4. Run `npm run check` (Oxlint, SonarJS ESLint, jscpd on source/tests/docs/workflows, knip, markdownlint,
   markdown link checks, TypeScript,
   tests, and build)
   and `npm audit --omit=dev`.
5. Open a pull request using the provided template and a Conventional Commit title.

Coverage must remain at least 80% for branches, functions, lines, and statements. Keep dependencies exact
and commit lockfile changes. Never commit secrets or generated output.

The template pins `@osloer-industries/markdown-link-check` from
[osloer-industries/markdown-link-check](https://github.com/osloer-industries/markdown-link-check) using a
`github:owner/repo#tag` or `#commit` specifier (not npm). Dependabot will not open pull requests for that pin;
after a new annotated tag on the fork (or to pick up commits before a tag exists), set the ref in root
`package.json`, run `npm install`, and commit `package-lock.json`.

Use Conventional Commit prefixes such as `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, and `chore:`.
Release Please treats `feat:` as a minor release and `fix:` as a patch release. Use a `BREAKING CHANGE:`
footer or `!` marker for a major release.

While the version stays below `1.0.0`, `release-please-config.json` sets `bump-minor-pre-major`, so breaking
changes bump the **minor** version instead of jumping to `1.0.0`; features still bump minor and fixes bump patch.
`initial-version` is `0.1.0` so a new repo with manifest `0.0.0` and no existing tag still ships `0.1.0` as its
first release instead of defaulting to `1.0.0`. Repos remain on `0.x` until the owner deliberately cuts `1.0.0`
with a squash-merge commit footer `Release-As: 1.0.0` (see
[Release Please](https://github.com/googleapis/release-please#how-do-i-change-the-version-number)).
When you create a new repository from this template, reset `.release-please-manifest.json` to `"0.0.0"` for the
root package (and align `package.json` `version` if you publish) so Release Please can apply `initial-version`.

Harness files listed in `CODEOWNERS` (lint config, workflows, `AGENTS.md`, and related scripts)
require maintainer review before merge. On pull requests, CI **`guardrail-detect`** runs
`scripts/check-guardrail-changes.ts`, which sets **`guardrail_changed=true`** when those paths change.

When harness paths change, the **`harness-approval`** job waits on the GitHub Environment of the same
name until `@tn819` approves the deployment (**Review deployments** on the PR checks, then **Approve** —
also available in GitHub mobile). The aggregate **`ci-passed`** check fails until that job succeeds; a new
push needs a fresh approval. Once `ci-passed` is green, add the PR to the merge queue; it does not need
updating or re-approving first, and the queue run does not ask for approval again. See
[ADR 0014](docs/adr/0014-blocking-guardrail-change-check.md).

**Dependabot** pull requests that update GitHub Actions under `.github/` should receive maintainer
**approval** (you are not the author).

Workflow or org-reusable changes must update [docs/fleet-adoption.md](docs/fleet-adoption.md) in the
same pull request and link follow-up PRs or issues in consuming repositories (see [AGENTS.md](AGENTS.md)).

Pull request titles are validated automatically. Squash merging uses the validated title as the commit
subject on `main`, giving Release Please one reliable Conventional Commit per pull request. Dependabot
uses `chore(deps):` for npm updates and `ci(deps):` for GitHub Actions updates.

Dependabot version updates use explicit `cooldown` settings in `.github/dependabot.yml` so newly
published versions stabilize before pull requests are opened (security updates are not delayed).
**npm** entries use `default-days`, `semver-major-days`, `semver-minor-days`, and `semver-patch-days`.
**github-actions** supports only `cooldown.default-days` (Dependabot rejects semver cooldown keys on that
ecosystem); patch/minor grouping for Actions stays in the `github-actions` group's `update-types`.

## Merge order

When several pull requests are open at once, merge in this order to keep `main` and downstream branches
consistent:

1. Feature and baseline pull requests (human or agent work on `main`).
2. The Release Please release pull request (version bump and changelog).
3. Grouped GitHub Actions Dependabot updates for minor and patch releases (`ci(deps)`).
4. Grouped npm development-dependency Dependabot updates for minor and patch releases (`chore(deps)`).
5. Grouped npm updates for named dependency sets that include major bumps (`vitest` / `@vitest/*`,
   `markdownlint-cli2` and its pinned transitives).
6. Individual Dependabot pull requests for other major version updates (GitHub Actions or npm dev dependencies).
7. Single transitive lockfile bumps that Dependabot opens on their own.

After each merge, merge the latest `main` into any later pull requests in the queue so they stay current
before you merge them (do not rebase or force-push).
