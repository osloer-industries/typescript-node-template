---
adr: "0009"
title: Tooling and quality-gate stack
status: accepted
created: 2026-11-05
updated: 2026-12-27
changelog:
  - date: 2026-11-05
    summary: Initial tooling and quality-gate stack ADR scaffold.
  - date: 2026-11-10
    summary: Document org workflow-security and CodeQL reusables.
  - date: 2026-11-11
    summary: MCP contract coverage and tool annotations.
  - date: 2026-11-13
    summary: Add knip unused-export detection.
  - date: 2026-11-14
    summary: SonarCloud zero-issues gate; fast-check; Stryker mutation tests.
  - date: 2026-11-15
    summary: Scope jscpd to Markdown, YAML, and shell.
  - date: 2026-11-16
    summary: SonarCloud CI scan with coverage; ci-passed aggregate; PR-only zero-issues.
  - date: 2026-11-19
    summary: SonarJS pre-commit gate aligned with CI.
  - date: 2026-11-20
    summary: agents:check gate and shared Agent Skills index.
  - date: 2026-11-23
    summary: Adopt full org workflow stack.
  - date: 2026-11-24
    summary: Dependabot github-actions cooldown keys.
  - date: 2026-11-26
    summary: dependency-cruiser graph gate on TypeScript 7.
  - date: 2026-11-28
    summary: jscpd pre-commit duplication gate.
  - date: 2026-12-02
    summary: Pin TypeScript 7.1 beta; dependency-cruiser TypeScript parser.
  - date: 2026-12-03
    summary: SonarJS package drops duplicate require-await rules.
  - date: 2026-12-05
    summary: Convert dependency-cruiser config to TypeScript.
  - date: 2026-12-17
    summary: Align Quality job with check, jscpd 0%, SonarJS .mts.
  - date: 2026-12-25
    summary: Add YAML frontmatter and standard Decision sections.
  - date: 2026-12-27
    summary: Point the SonarQube Cloud provider choice to the org ADR.
---

# ADR 0009: Tooling and quality-gate stack

## Status

Accepted

## Context

The template runs many linters, test tools, and CI integrations. Agents and maintainers need a single
place that records **why** each tool is in the stack and what we rejected. Operational detail stays in
`AGENTS.md` and [docs/sonar-quality-gate.md](../sonar-quality-gate.md); this ADR is the decision log.

Related: [issue #60](https://github.com/osloer-industries/typescript-node-template/issues/60),
PR [#27](https://github.com/osloer-industries/typescript-node-template/pull/27) (verifiability baseline),
PR [#13](https://github.com/osloer-industries/typescript-node-template/pull/13) (type-aware Oxlint),
[ADR 0004](0004-workflow-security-zizmor-and-actionlint.md),
[ADR 0008](0008-codeql-on-private-repos.md).

## Decision

Maintain this file as the canonical catalog of root devDependencies, `packages/eslint-sonarjs`
devDependencies, and CI integrations. Each subsection records **Why chosen**, **Alternatives
considered**, and **Why they lost** (or equivalent).

## Consequences

- Pull requests that add, remove, or replace stack tools must update the matching subsection here.
- Operational commands and thresholds stay in `AGENTS.md` and linked docs; this ADR records **why**
  each tool remains in the stack.

## Alternatives considered

Rejected options are recorded per tool in subsections below. A single fleet-wide shortlist does not
apply to the full stack.

---

## Root `package.json` devDependencies

### `oxlint`

<!-- devDependency: oxlint -->

**Why chosen:** Primary fast linter for `src/`, `scripts/`, and `packages/` with type-aware TypeScript
rules, Vitest plugin rules, and escape-hatch enforcement ([#13](https://github.com/osloer-industries/typescript-node-template/pull/13),
[#62](https://github.com/osloer-industries/typescript-node-template/pull/62)). Present since the initial
template ([#2101f66](https://github.com/osloer-industries/typescript-node-template/commit/2101f66)).

**Alternatives considered:** ESLint as the only linter; Biome as an all-in-one linter.

**Why they lost:** ESLint alone is slower at template scale and duplicates SonarJS’s ESLint path; Biome
would replace Oxlint + parts of the markdown/dup stack without matching the SonarJS `recommended` parity
we already enforce via `eslint-plugin-sonarjs` in `packages/eslint-sonarjs`.

### `oxlint-tsgolint`

<!-- devDependency: oxlint-tsgolint -->

**Why chosen:** Oxlint optional companion for **type-aware** analysis when `.oxlintrc.json` sets
`options.typeAware: true` ([#13](https://github.com/osloer-industries/typescript-node-template/pull/13)).

**Alternatives considered:** Type-aware ESLint-only analysis for all rules.

**Why they lost:** Type-aware ESLint for the full rule set is already split to SonarJS package; Oxlint
type-aware rules need `oxlint-tsgolint` in the Oxlint ecosystem today.

### `typescript` (root)

<!-- devDependency: typescript -->

**Why chosen:** Authoritative **`tsc`** typecheck and emit for application code on **TypeScript 7**
(`npm run typecheck`, `npm run build`). Initial template shipped TS 7
([#2101f66](https://github.com/osloer-industries/typescript-node-template/commit/2101f66)).

**Alternatives considered:** Stay on TypeScript 5.x/6.x for slower upgrade churn; single TS version for
ESLint and `tsc` by downgrading root.

**Why they lost:** Template targets current TS for consumers; downgrading root would block TS 7 consumers.
Split compiler version for SonarJS is documented in
[docs/sonar-quality-gate.md](../sonar-quality-gate.md) and
the nested `typescript` devDependency in `packages/eslint-sonarjs`.

**TypeScript 7.1 beta pin:** root pins **`7.1.0-beta`** exactly ([#188](https://github.com/osloer-industries/typescript-node-template/issues/188)).
7.1 restores a programmatic API (`typescript/sync`, `typescript/ast`) that dependency-cruiser's default parser uses.
The exact pin keeps nightlies out; move to `7.1.0` stable when it ships. The 7.1 API is not the classic
`typescript` API, so `packages/eslint-sonarjs` stays on TypeScript 6 until typescript-eslint supports TypeScript 7.

### `@fast-check/vitest`

<!-- devDependency: @fast-check/vitest -->

**Why chosen:** Vitest-native property-test integration for template `src/index.test.ts`, the MCP scaffold handler
(`scripts/mcp-contract.test.ts`, generated `src/index.test.ts` for the **mcp** profile) per
[issue #52](https://github.com/osloer-industries/typescript-node-template/issues/52) and
[issue #88](https://github.com/osloer-industries/typescript-node-template/issues/88).

**Alternatives considered:** Manual example tables only; raw `fast-check` without the Vitest bridge.

**Why they lost:** Tables do not shrink or broaden inputs; the Vitest bridge keeps property tests in the same
runner and coverage gate as unit tests.

### `@modelcontextprotocol/sdk`

<!-- devDependency: @modelcontextprotocol/sdk -->

**Why chosen:** Dev-only pin of the same MCP SDK version as the **mcp** setup profile so template-level
`InMemoryTransport` contract tests do not re-scaffold a runner script ([#66](https://github.com/osloer-industries/typescript-node-template/pull/66),
[#88](https://github.com/osloer-industries/typescript-node-template/issues/88)).

**Alternatives considered:** Only test via generated-project child-process runners.

**Why they lost:** In-process contract tests give clearer failures for `listTools`, annotations, and validation
errors while generated repos still own the runtime `dependencies` pin.

### `fast-check`

<!-- devDependency: fast-check -->

**Why chosen:** Property-based assertions for the template `createGreeting` export, greet handler validation in MCP
contract and generated tests ([#52](https://github.com/osloer-industries/typescript-node-template/issues/52),
[#88](https://github.com/osloer-industries/typescript-node-template/issues/88)).

**Alternatives considered:** Example-only tables for `createGreeting` and MCP handlers.

**Why they lost:** Properties shrink failing inputs and express trim/default invariants without redundant cases;
MCP contract work established the pattern before downstream servers copy it.

### `vitest`

<!-- devDependency: vitest -->

**Why chosen:** ESM-native test runner colocated with `*.test.ts`, integrated with Oxlint Vitest rules,
and used in CI via `npm run test:coverage` ([#2101f66](https://github.com/osloer-industries/typescript-node-template/commit/2101f66),
[#27](https://github.com/osloer-industries/typescript-node-template/pull/27)).

**Alternatives considered:** Node.js built-in test runner only; Jest.

**Why they lost:** Built-in runner lacks the same Vitest+Oxlint ecosystem; Jest is heavier and less aligned
with ESM `NodeNext` defaults in this template.

### `@vitest/coverage-v8`

<!-- devDependency: @vitest/coverage-v8 -->

**Why chosen:** V8 coverage provider for **80%** thresholds in `vitest.config.ts` and LCOV output in
`npm run check` / `CI / Quality` ([#27](https://github.com/osloer-industries/typescript-node-template/pull/27)).

**Alternatives considered:** Istanbul/nyc; no coverage gate.

**Why they lost:** Vitest documents V8 as the primary provider; skipping coverage would not enforce template
coverage contracts in `AGENTS.md`.

### `@stryker-mutator/core`

<!-- devDependency: @stryker-mutator/core -->

**Why chosen:** Mutation testing on `src/` with an **80%** break threshold (`stryker.config.mjs`), separate
from Vitest coverage ([#51](https://github.com/osloer-industries/typescript-node-template/issues/51)).

**Alternatives considered:** No mutation gate; PIT-style manual review only.

**Why they lost:** Coverage alone does not prove tests catch real faults; Stryker is the standard JS mutation
runner and pairs with the existing Vitest suite.

### `@stryker-mutator/vitest-runner`

<!-- devDependency: @stryker-mutator/vitest-runner -->

**Why chosen:** Runs mutants through the same Vitest config as unit tests (`vitest.config.ts`) without a
custom Jest/Mocha adapter.

**Alternatives considered:** `@stryker-mutator/jest-runner`; command-runner invoking `npm test` per mutant.

**Why they lost:** Template standardizes on Vitest; command-runner is slower and harder to scope per mutant.

### `dependency-cruiser`

<!-- devDependency: dependency-cruiser -->

**Why chosen:** Whole-module graph gate (`npm run lint:deps`) for cycles, unresolvable imports,
production imports of `devDependencies`, `src/` → `scripts/` boundaries, and orphans
([issue #118](https://github.com/osloer-industries/typescript-node-template/issues/118)). Rules live in
`.dependency-cruiser.ts`; Oxlint `no-restricted-imports` mirrors `src-not-scripts` for in-editor feedback only.

**Alternatives considered:** Oxlint import rules only; ESLint `import/no-cycle` and `import/no-extraneous-dependencies`.

**Why they lost:** Per-file rules do not see multi-file cycles or graph-level orphans; dependency-cruiser is the
authority for architecture edges (aligned with [issue #49](https://github.com/osloer-industries/typescript-node-template/issues/49)).

**TypeScript 7:** dependency-cruiser 18.8+ supports TypeScript **>=7.1** through the 7.1 API (7.0.x is
unsupported), so the config uses the default TypeScript parser with `tsPreCompilationDeps: true` so type-only
imports stay in the graph (gate canary: "rejects type-only imports from scripts/"). On TypeScript 7.0 the template
used `parser: "swc"` with `@swc/core` ([#118](https://github.com/osloer-industries/typescript-node-template/issues/118));
that workaround and the `@swc/core` devDependency were removed with the 7.1 beta pin
([#188](https://github.com/osloer-industries/typescript-node-template/issues/188)).

### `jscpd`

<!-- devDependency: jscpd -->

**Why chosen:** Local duplication detection with a **0%** `threshold` in `.jscpd.json` on TypeScript, JavaScript,
Markdown, workflow YAML, and shell (Bash) in `src/`, `scripts/`, `packages/`, tests, and docs
([#27](https://github.com/osloer-industries/typescript-node-template/pull/27),
[#224](https://github.com/osloer-industries/typescript-node-template/issues/224)). Markdown, docs, workflow YAML, and
shell must stay at 0% duplicated lines; SonarCloud remains the pull-request gate for TypeScript/JavaScript duplication
metrics and zero-open-issues.

**Alternatives considered:** Sonar duplication only (no local TS/JS jscpd); Markdown/workflow-only jscpd scope.

**Why they lost:** Sonar-only feedback arrives on the pull request, after duplicated TypeScript has already landed
locally. Markdown-only jscpd missed the failure mode that prompted expanding scope.

### `knip`

<!-- devDependency: knip -->

**Why chosen:** Detect unused files, exports, and dependencies in the root template and
`packages/eslint-sonarjs`, wired as `npm run lint:knip` inside `npm run check`
([issue #53](https://github.com/osloer-industries/typescript-node-template/issues/53)). Configuration
lives in `knip.config.ts` (workspace entries for setup scripts, Vitest, `.d.mts` companions, and the
SonarJS helper package).

**Alternatives considered:** ESLint `import/no-unused-modules` only; manual review; TypeScript
`noUnusedLocals` alone (file-scoped only).

**Why they lost:** ESLint import rules do not cover unused npm dependencies or orphan files; TypeScript
unused locals do not trace the full dependency graph. Knip matches the pattern already used in
[vakt](https://github.com/osloer-industries/vakt).

**False positives:** Prefer deleting dead code or dropping unused dependencies. `knip.config.ts` may
list genuine entry points (CLI scripts, fixture templates, module declaration files). Justify any
`ignore*` config in this ADR before adding it. The **dependency-cruiser** Knip plugin (enabled in
`knip.config.ts`) treats `.dependency-cruiser.ts` and the `depcruise` binary as entry points.

### `markdownlint-cli2`

<!-- devDependency: markdownlint-cli2 -->

**Why chosen:** Markdown structure/style lint for docs and READMEs in `npm run lint:md`.

**Alternatives considered:** markdownlint-cli v1; no markdown lint.

**Why they lost:** **Rationale not recorded, inferred:** cli2 is the maintained batch interface aligned with
config in `.markdownlint-cli2.jsonc`; skipping markdown lint would allow broken lists/headings in agent docs.

### `@osloer-industries/markdown-link-check`

<!-- devDependency: @osloer-industries/markdown-link-check -->

**Why chosen:** Link checking via org fork pinned by git tag in `package.json` (`npm run lint:md-links`);
documented in `AGENTS.md` because Dependabot does not bump git-tag dependencies.

**Alternatives considered:** Upstream `markdown-link-check`; no link checking.

**Why they lost:** Fork carries org-specific fixes/tags; no link check allows dead links in harness docs.

### `agents:check` (npm script)

**Why chosen:** `scripts/agents-check.ts` validates repository paths and `package.json` script names cited
in agent guidance (`AGENTS.md`, `CONTRIBUTING.md`, PR template, and `docs/agent-guard-hooks.md`). It runs in
`npm run check` and `npm run check:fast` so path and command rot is caught offline before agents act on stale
instructions ([#134](https://github.com/osloer-industries/typescript-node-template/issues/134)).

**Alternatives considered:** Rely on markdown link checking only; Langfuse-style check in postinstall.

**Why they lost:** Link checks do not validate backticked paths or `npm run` commands; postinstall would slow
`npm ci` and fight CI `--ignore-scripts`.

### `agents:index` (npm script)

**Why chosen:** `node scripts/agents-check.ts index` (`npm run agents:index`) regenerates the Skills table in
`AGENTS.md` from `.agents/skills/*/SKILL.md` frontmatter
([#135](https://github.com/osloer-industries/typescript-node-template/issues/135)).
`agents:check` fails when the committed index is stale.

**Alternatives considered:** Hand-edited index tables; generating the whole `AGENTS.md` file.

**Why they lost:** Manual tables drift; full-file generation would fight human-edited sections outside the
marker block.

### `lefthook`

<!-- devDependency: lefthook -->

**Why chosen:** Git hooks runner for **`npm run precommit`** on every commit (`lefthook.yml`, `npm run
prepare`); that script includes jscpd (see **jscpd** above). CI **Quality** runs **`npm run check`** so CI matches
the local pre-merge ladder (issue [#224](https://github.com/osloer-industries/typescript-node-template/issues/224));
CI uses `npm ci --ignore-scripts` so hooks are not installed in Actions
([#32](https://github.com/osloer-industries/typescript-node-template/pull/32), [#114](https://github.com/osloer-industries/typescript-node-template/pull/114)).

**Alternatives considered:** Husky; no pre-commit hooks.

**Why they lost:** **Rationale not recorded, inferred:** Lefthook supports per-command globs without
extra shell scripts; Husky would work but switching cost with no recorded driver issue.

### `@types/node`

<!-- devDependency: @types/node -->

**Why chosen:** TypeScript typings for Node.js APIs in `src/` and `scripts/` matching engine **Node 24**
(`.nvmrc`).

**Alternatives considered:** `@types/node` major pinned to older Node; inline custom typings.

**Why they lost:** Dependabot ignores major bumps for `@types/node` in `.github/dependabot.yml` to avoid
accidental engine mismatch; custom typings do not scale.

---

## `packages/eslint-sonarjs` devDependencies

### `packages/eslint-sonarjs` — `eslint`

<!-- devDependency: packages/eslint-sonarjs/eslint -->

**Why chosen:** ESLint 9 flat config runner for `eslint-plugin-sonarjs` in an isolated package
([#27](https://github.com/osloer-industries/typescript-node-template/pull/27)).

**Alternatives considered:** Oxlint `jsPlugins` loading SonarJS; ESLint at repo root for all rules.

**Why they lost:** Oxlint + SonarJS plugin fails under root TS 7 (documented in
[docs/sonar-quality-gate.md](../sonar-quality-gate.md)); root ESLint would duplicate Oxlint’s role for
non-Sonar rules.

### `packages/eslint-sonarjs` — `eslint-plugin-sonarjs`

<!-- devDependency: packages/eslint-sonarjs/eslint-plugin-sonarjs -->

**Why chosen:** Local **Sonar `recommended`** rules (`npm run lint:sonarjs`) to shift-left SonarCloud
findings ([#27](https://github.com/osloer-industries/typescript-node-template/pull/27)).

**Alternatives considered:** SonarCloud-only analysis; Semgrep rules in ESLint.

**Why they lost:** Sonar-only waits for PR feedback; Semgrep rule model differs from Sonar rule keys the
team already gates on in SonarCloud.

### `packages/eslint-sonarjs` — `@typescript-eslint/parser`

<!-- devDependency: packages/eslint-sonarjs/@typescript-eslint/parser -->

**Why chosen:** TypeScript parser for SonarJS ESLint on `src/**/*.ts` and `scripts/**/*.ts` with
`projectService: true` in `eslint.config.mjs`.

**Alternatives considered:** Babel parser; untyped ESLint.

**Why they lost:** SonarJS TS rules expect typed AST; untyped parsing misses many rules.

### `packages/eslint-sonarjs` — `typescript`

<!-- devDependency: packages/eslint-sonarjs/typescript -->

**Why chosen:** Pin **TypeScript 6** for the parser/compiler API used by `@typescript-eslint/parser` while
root stays on **TypeScript 7** ([#27](https://github.com/osloer-industries/typescript-node-template/pull/27),
[docs/sonar-quality-gate.md](../sonar-quality-gate.md)).

**Alternatives considered:** Single TS 7 everywhere; downgrade root to TS 6.

**Why they lost:** `ts-api-utils` / SonarJS plugin load breaks under TS 7 for Oxlint jsPlugins; downgrading
root would violate template TS 7 goal.

---

## CI and GitHub automation (workflows / org reusables)

### CI: Dependabot

<!-- ci-tool: dependabot -->

**Why chosen:** Weekly npm and GitHub Actions updates with **cooldown** and grouped dev-deps
(`.github/dependabot.yml`, [#61](https://github.com/osloer-industries/typescript-node-template/pull/61));
npm roots use full semver cooldown windows; **`github-actions` uses `default-days` only** (Dependabot does not
accept semver cooldown keys on that ecosystem). `github-actions` on `/` also bumps pinned
`osloer-industries/.github` reusable workflow SHAs.

**Alternatives considered:** Renovate; manual-only bumps.

**Why they lost:** **Rationale not recorded, inferred:** Dependabot is native to GitHub with org-familiar
PR flow; Renovate adds another bot/policy surface.

### CI: Dependency review (org reusable)

<!-- ci-tool: dependency-review-action -->

**Why chosen:** Fail PRs that introduce **high** severity vulnerable dependencies via org
`dependency-review.yml` (thin caller `.github/workflows/dependency-review.yml`; GitHub Dependency Review on
public repos).

**Alternatives considered:** `npm audit` only in CI.

**Why they lost:** Audit in Quality job covers manifest; dependency-review adds GitHub Advisory diff on PR
changes.

### CI: CodeQL (`github/codeql-action`)

<!-- ci-tool: codeql -->

**Why chosen:** Scheduled and PR JavaScript/TypeScript analysis via org reusable
`codeql-javascript-typescript.yml` (caller job on `.github/workflows/ci.yml`; public repos use Code Scanning
upload; private repos use SARIF artifact mode per org doc).

**Alternatives considered:** Disable CodeQL on private repos pending license/GHAS
([ADR 0008](0008-codeql-on-private-repos.md)).

**Why they lost:** ADR 0008 is **proposed**; workflow remains until Thomas decides replacement (Semgrep CE,
GHAS, Sonar-only).

### CI: SonarQube Cloud Node scan (org reusable)

<!-- ci-tool: sonarqube-cloud-node -->

**Why chosen:** Org `sonarqube-cloud-node.yml` on `.github/workflows/ci.yml` runs `npm run coverage:sonar` and
uploads analysis plus LCOV coverage (`sonar.javascript.lcov.reportPaths` in `sonar-project.properties`).
Automatic Analysis must stay **off** on SonarCloud projects ([docs/sonar-quality-gate.md](../sonar-quality-gate.md)).

**Alternatives considered:** the choice of provider is recorded for the whole org in
[ADR 0004 of osloer-industries/.github](https://github.com/osloer-industries/.github/blob/main/docs/adr/0004-sonarqube-cloud-quality-gate.md).

### CI: SonarCloud zero open issues (org reusable)

<!-- ci-tool: sonarcloud-zero-issues -->

**Why chosen:** Org `sonarcloud-zero-issues.yml` on `.github/workflows/ci.yml` enforces zero open SonarCloud
issues on the PR head after the CI scan job completes.

### CI: ci-passed aggregate (org reusable)

<!-- ci-tool: ci-passed -->

**Why chosen:** Org `ci-passed.yml` on `.github/workflows/ci.yml` aggregates every upstream CI job and fails closed
when any needed job fails or is cancelled. Skip rules: `sonar-zero-open-issues` may be **skipped** only off
`pull_request`; on `pull_request` it must succeed. The calling job keeps `name: ci-passed` so branch protection can
require check context **`ci-passed / ci-passed`**. Consuming repos should register only that context—not individual
scanner jobs. Future `harness-approval` tolerance when `guardrail-detect` outputs
`guardrail_changed: false` is tracked for org `ci-passed-gate.ts` in
[#103](https://github.com/osloer-industries/typescript-node-template/pull/103).

### CI: zizmor

<!-- ci-tool: zizmor -->

**Why chosen:** Static analysis for workflow supply-chain mistakes via org reusable `workflow-security.yml`
(caller `.github/workflows/workflow-security.yml`, [ADR 0004](0004-workflow-security-zizmor-and-actionlint.md);
zizmor `advanced-security: false`, fail closed, strictest default thresholds).

**Alternatives considered:** poutine; octoscan.

**Why they lost:** Documented in ADR 0004 — overlap and duplicate baselines vs zizmor as primary.

### CI: actionlint

<!-- ci-tool: actionlint -->

**Why chosen:** Workflow syntax/semantics lint with **checksum-verified** actionlint in the same org reusable
as zizmor ([ADR 0004](0004-workflow-security-zizmor-and-actionlint.md), [consuming-org-reusables.md](../consuming-org-reusables.md)).

**Alternatives considered:** Unpinned curl install; rely on GitHub’s workflow editor only.

**Why they lost:** Unpinned installs are supply-chain risk; editor does not catch all cross-job issues.

### CI: `npm audit` (Quality job)

<!-- ci-tool: npm-audit -->

**Why chosen:** High-severity production dependency audit in CI and documented in `AGENTS.md` after lockfile
changes.

**Alternatives considered:** OWASP Dependency-Check; no audit.

**Why they lost:** **Rationale not recorded, inferred:** `npm audit` is built into npm with zero extra
services for a template.
