# Eval tasks and lanes

Deterministic eval tasks live under [`evals/`](../evals/). They support downstream MCP servers, CLIs, and agents
([issue #54](https://github.com/osloer-industries/typescript-node-template/issues/54),
[issue #55](https://github.com/osloer-industries/typescript-node-template/issues/55),
[issue #137](https://github.com/osloer-industries/typescript-node-template/issues/137)).

## Why no LLM judge in the merge gate

Merge-gating evals must be **secret-free, reproducible, and fast**. Each task ships a programmatic **grader** and a
reference **oracle**; `npm run test:evals` proves `grade(input, solve(input))` passes and every `counterexamples`
entry fails. That pattern follows [ADR 0007](adr/0007-gate-canary-self-tests.md) negative controls — graders carry a
proof obligation, not just happy-path coverage.

Model-backed scoring and traces belong in an **opt-in** lane that never blocks merge by default.

## Task format

See [`evals/README.md`](../evals/README.md). Discovery and validation are implemented in
[`scripts/evals/load-tasks.ts`](../scripts/evals/load-tasks.ts) (strict JSON schema, kebab-case ids, no unknown keys).

Keep tasks independent of `src/` so all four `npm run setup` scenarios still pass `npm run check`.

## Oracle lane (always on)

| Command | Role |
| --- | --- |
| `npm run test:evals` | Vitest: oracle lane + `load-tasks` unit tests |
| `npm run check:fast` / `npm run check` | Include `test:evals` |

## Model lane (opt-in)

Workflow: [`.github/workflows/evals-model.yml`](../.github/workflows/evals-model.yml).

| Trigger | Behavior |
| --- | --- |
| `workflow_dispatch` | Manual run |
| Weekly schedule | Scheduled regression signal |
| `pull_request` labeled `run-evals` | Same-repo PRs only |

**Gating:** set repository variable `EVALS_MODEL_LANE=true` and configure Langfuse credentials:

| Name | Where | Purpose |
| --- | --- | --- |
| `LANGFUSE_PUBLIC_KEY` | secret | Langfuse project public API key |
| `LANGFUSE_SECRET_KEY` | secret | Langfuse project secret API key |
| `LANGFUSE_BASE_URL` | variable (optional) | Langfuse API host; defaults to `https://cloud.langfuse.com` (Langfuse Cloud EU) in workflow and action |

When disabled or unset, the job still runs, emits a `::notice::` that the feature is off, and exits **0** (never
`skipped`, so aggregate gates that treat skipped jobs as failure stay green).

The template ships **no** `evals/experiments/` tree and **no** Langfuse devDependencies — consumers opt in when they need
traces.

### Opt-in recipe

1. Add exact devDependencies: `@langfuse/client`, `@langfuse/tracing`, `@langfuse/otel`, `@opentelemetry/sdk-node`,
   and `tsx` (`npm install --save-exact`).
2. Add ADR 0009 `<!-- devDependency: … -->` markers for each new package (`src/agents-docs.test.ts` enforces them).
3. Add `evals/experiments/<name>.experiment.ts` exporting `experiment(context)` per
   [Langfuse CI docs](https://langfuse.com/docs/evaluation/experiments/experiments-ci-cd). Reuse task graders as
   Langfuse evaluators so both lanes share scoring logic.
4. Set `EVALS_MODEL_LANE=true`, secrets `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY`, and optionally variable
   `LANGFUSE_BASE_URL` (omit to use Langfuse Cloud EU at `https://cloud.langfuse.com`). Pass provider keys (for example
   `ANTHROPIC_API_KEY`) only as step `env` on the experiment step.
5. Wire `evals-model.yml` into your required checks only if you explicitly want model regressions to block merge.

### Why Langfuse (and not Promptfoo)

Org decision (2026-11-15): **Langfuse** matches tracing in [#55](https://github.com/osloer-industries/typescript-node-template/issues/55)
and ships [`langfuse/experiment-action`](https://github.com/langfuse/experiment-action) for TypeScript experiments in
CI.

**Promptfoo** is open source but [was acquired by OpenAI](https://openai.com/index/openai-to-acquire-promptfoo/) (2026-03-09)
and is YAML-config-centric. No org repo standardizes on it today; the template documents the choice here instead of
adding another config surface.

## Security and data

- Do not put production, personal, or credential-bearing data in eval fixtures (especially finance or account-backed
  repos such as lunch-money-de-invest-sync).
- No `pull_request_target`. Label-triggered runs execute only for same-repository branches so fork code never receives
  Langfuse or provider secrets.
- Store secrets with selected-repository access; never log keys or model responses containing secrets.

## MCP scenario hand-off

For `mcp` setup repos, add tasks that spawn the stdio MCP server using the patterns in
[mcp stdio smoke test](mcp-stdio-smoke-test.md) instead of importing `src/` handlers directly.
