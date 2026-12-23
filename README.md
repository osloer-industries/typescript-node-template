# TypeScript Node Template

A minimal Node.js 24 and TypeScript starter with secure defaults, exact dependencies, fast linting,
coverage enforcement, and GitHub security automation.

## Included

- Node.js 24.22.0, npm, ECMAScript modules, and strict TypeScript 7
- Exact versions, `.npmrc` with `save-exact=true` and `engine-strict=true`, and committed `package-lock.json`
- Oxlint with type-aware TypeScript rules, typechecking, build, Vitest unit tests, and V8 coverage
- 80% minimum coverage for branches, functions, lines, and statements in `src/` and testable `scripts/`
  helpers (CLI entry `scripts/setup.ts` is exercised by CI smoke jobs)
- Pull request and `main` CI with `npm run check`, `npm audit --omit=dev`, and a four-scenario setup smoke matrix
- Org-pinned workflow security (actionlint + zizmor), CodeQL, SonarCloud CI scan with coverage upload, and
  zero-open-issues gate; aggregate **`ci-passed`** required check; Dependabot and pull request dependency review
- Release Please for Conventional Commit-based release pull requests, changelogs, tags, and GitHub releases
- Org **auto-merge** for eligible Dependabot patch/minor and non-major Release Please pull requests (squash
  after **`ci-passed`** is green; majors and breaking releases stay manual)
- Conventional pull request title validation and matching Dependabot commit prefixes (`chore(deps):`,
  `ci(deps):`)
- Full commit SHA pins, minimal permissions, timeouts, and concurrency cancellation
- Secret-safe ignores, issue forms, and pull request guidance
- Provider-neutral [AGENTS.md](AGENTS.md) and [docs/architecture.md](docs/architecture.md) for contributors and coding agents
- Shared [Agent Skills](https://agentskills.io) under [`.agents/skills/`](.agents/skills/) (see
  [docs/agent-skills.md](docs/agent-skills.md); regenerate the `AGENTS.md` table with
  `npm run agents:index`)
- Local SonarJS rules (`npm run lint:sonarjs`), jscpd duplication checks (`src/`, `scripts/`, `packages/`, docs,
  workflows; **0%** on TypeScript, JavaScript, Markdown, workflow YAML, and shell), `agents:check`, knip unused-code
  detection, and Lefthook
  pre-commit hooks (`npm run precommit` on every commit, including jscpd); SonarCloud still runs on pull requests
  for org gates

## Start a project

```sh
npm ci
npm run setup
npm run check
```

The setup CLI supports these scenarios:

| Scenario | Result |
| --- | --- |
| `plugin` | Provider-neutral plugin interface and activation example |
| `mcp` | Stdio MCP server using the official TypeScript SDK and `npm run test:mcp` stdio smoke test |
| `npm-package` | Publishable npm library with exports |
| `cli` | Publishable command-line package with a `bin` entry |

For unattended setup:

```sh
npm run setup -- --scenario cli --name @your-scope/your-cli --description "A useful CLI" --yes
```

With `--yes`, setup runs `npm run check` automatically and dry-runs `npm pack` for publishable scenarios.
Pass `--no-verify` to skip that gate, or add `--verify` after an interactive run.

Review `SETUP.md`, update repository URLs in `package.json`, then remove `SETUP.md`.

Further patterns (provider-neutral):

- [Eval tasks](docs/evals.md) — oracle-graded `evals/` scaffold and opt-in Langfuse model lane
- [MCP stdio smoke test](docs/mcp-stdio-smoke-test.md) — credential-free handshake after build
- [MCP account data and agents](docs/mcp-account-data-agents.md) — approval-gated writes and redaction
- [Playwright vs CI installs](docs/playwright-ci-dependencies.md) — keep `--ignore-scripts` in CI
- [npm overrides for audits](docs/npm-overrides.md) — transitive production fixes

## Commands

| Command | Purpose |
| --- | --- |
| `npm run lint` | Lint with the explicit `.oxlintrc.json` policy, including type-aware rules |
| `npm run lint:sonarjs` | SonarJS ESLint `recommended` rules (see `packages/eslint-sonarjs/`) |
| `npm run lint:dup` | Detect duplicated TypeScript, JavaScript, Markdown, workflow YAML, and shell (`jscpd`, 0% threshold) |
| `npm run lint:knip` | Detect unused files, exports, and dependencies (knip) |
| `npm run typecheck` | Check types without emitting files |
| `npm test` | Run unit tests |
| `npm run test:coverage` | Test and enforce coverage thresholds |
| `npm run test:evals` | Oracle-graded eval tasks under `evals/` |
| `npm run test:mutation` | Stryker mutation testing on `src/` (80% break threshold; separate from `check`) |
| `npm run build` | Compile to `dist/` |
| `npm run agents:check` | Validate agent guidance paths, npm scripts, and shared skills |
| `npm run agents:index` | Regenerate the Skills table in `AGENTS.md` |
| `npm run check` | Run all local quality gates |
| `npm audit --omit=dev` | Audit production dependencies |

## SonarQube Cloud setup

Contributors and agents should follow [docs/sonar-quality-gate.md](docs/sonar-quality-gate.md) to avoid
**SonarCloud Code Analysis** failures (PATH-safe npm via `scripts/run-npm.ts`, `--ignore-scripts` on CI
installs, and local `eslint-plugin-sonarjs` via `npm run lint:sonarjs`).

1. Import the repository into SonarQube Cloud and **disable Automatic Analysis** (CI runs
   `sonarqube-scan-action` via org `sonarqube-cloud-node.yml`; both modes cannot share one project).
2. Set `sonar.organization` and `sonar.projectKey` in `sonar-project.properties` (this template uses
   `osloer-industries` / `osloer-industries_typescript-node-template`).
3. Ensure organization Actions secret **`SONAR_TOKEN`** is available to the repository (or add a repository
   secret with the same name).
4. Open a pull request and confirm **CI / Analyze**, **CI / SonarCloud zero open issues**, and **`ci-passed`**
   run on the PR head commit.

Never commit the token.

## Release Please setup

Release Please opens and maintains a release pull request from Conventional Commits. Merging that pull
request updates `CHANGELOG.md` and package versions, creates a `vX.Y.Z` tag, and publishes a GitHub release.

1. Configure the **osloer-reviewer** GitHub App for this repository: GitHub Environment **`osloer-reviewer`**
   (deployment branches **`main`** only) with secret **`RELEASE_APP_PRIVATE_KEY`** (PEM) and repository variable
   **`OSLOER_RELEASE_APP_ID`** = **`5745328`** (see
   [docs/consuming-org-reusables.md](docs/consuming-org-reusables.md)). Do **not** store the PEM in repository,
   organization, or Dependabot secrets. Release Please and scheduled auto-merge share this app identity.
2. Grant the osloer-reviewer app access to this repository. Auto-merge sweeps open pull requests on a schedule
   (`cron: "15 6,12,18 * * *"` — 06:15, 12:15, 18:15 UTC) from the default branch via the GitHub API (no
   Dependabot-specific secret).
3. Confirm GitHub Actions may create pull requests under **Settings > Actions > General**. Organization
   policy may manage this setting.
4. Use Conventional Commit prefixes such as `feat:`, `fix:`, and `chore:`. Merge the Release Please pull
   request when the proposed version and changelog are ready.

While the version is below `1.0.0`, breaking changes bump the minor version (`0.x`) rather than advancing to
`1.0.0`; cut `1.0.0` deliberately with a `Release-As: 1.0.0` commit footer. `initial-version` in
`release-please-config.json` is `0.1.0`, so after creating a repo from this template, set
`.release-please-manifest.json` to `"0.0.0"` and the first Release Please release is `0.1.0`. See
[CONTRIBUTING.md](CONTRIBUTING.md) for details.

The organization-level token is intentional. Pull requests created with the built-in `GITHUB_TOKEN` do not
trigger other GitHub Actions workflows, which prevents required CI checks from running on a protected
release pull request. Prefer a short-lived GitHub App token over a long-lived personal access token when
practical.

Pull request titles are validated against the Conventional Commits format. Configure squash merges to use
the pull request title as the commit title so Release Please receives a predictable Conventional Commit on
`main`. Dependabot prefixes npm updates with `chore(deps):` and GitHub Actions updates with `ci(deps):`.

## Recommended branch protection

Branch protection is intentionally not automated. After the first successful runs, protect `main` with:

- Pull requests required with at least one approval
- Stale approval dismissal and conversation resolution
- Required check: **`ci-passed`** (aggregates quality, setup smoke, workflow security, CodeQL, and Sonar gates).
  Optionally require `Dependency review / Review dependency changes` and `Pull request title / Semantic pull
  request` separately if your org policy wants those outside the aggregate
- Up-to-date branches when parallel development makes it useful
- Force pushes and branch deletion blocked
- Rules applied to administrators unless an emergency process exists
- Signed commits when the contributor workflow supports them (avoid requiring linear history that implies
  rebasing shared branches; merge `main` into pull request branches instead — see [AGENTS.md](AGENTS.md))
- Squash merging only, with the pull request title used as the squash commit title
- **Allow auto-merge** enabled (**Settings > General > Pull Requests**)

Do not require Sonar until SonarCloud and `SONAR_TOKEN` are configured.

Allow the maintainer identity behind `RELEASE_TOKEN` to open pull requests, but do not bypass required
reviews or checks for Release Please pull requests.

## Quality policy

Oxlint rejects import cycles, focused tests, floating or misused promises,
nesting deeper than four levels, and cyclomatic complexity above 15. It warns
when a production function exceeds five parameters or 80 nonblank,
non-comment lines. Tests are exempt from the two size warnings, but not from
correctness, promise-safety, or focused-test rules.

Type-aware Oxlint rules are an additional fast feedback layer. `npm run
typecheck` remains required because experimental Oxlint compiler diagnostics
are intentionally not enabled.

## Low-cost security and automation

This template includes immutable Action and org reusable workflow pins (see
[docs/consuming-org-reusables.md](docs/consuming-org-reusables.md)) with Dependabot `ci(deps)` updates,
high-severity dependency review, scheduled CodeQL, production audits, grouped development updates, CI
cancellation, timeouts, and standardized contribution forms. Public repositories also receive GitHub
dependency graph and secret scanning. Enable repository push protection in **Settings > Code security and
analysis** when available.

Consider these additions only when the generated project needs them:

- npm Trusted Publishing with OIDC and provenance for published packages, instead of a long-lived token
- SBOM generation and GitHub artifact attestations for released binaries or containers
- OpenSSF Scorecard, a real `CODEOWNERS` file, and organization-wide Action SHA-pinning rules
- Generated-code drift checks, integration tests, container scanning, deployment environments, and observability

Automated publishing, broad write permissions beyond the pinned osloer-reviewer app, and placeholder code
owners are intentionally omitted because they require project-specific ownership and release decisions.

## Secrets

Copy `.env.example` to `.env` locally. Ignore rules cover environment files, private keys, credential
files, and local npm authentication. Keep committed `.npmrc` free of tokens. If a secret is committed,
revoke and rotate it immediately.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), and [LICENSE](LICENSE).
