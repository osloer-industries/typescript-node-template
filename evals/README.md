# Eval tasks

This directory holds **deterministic eval tasks** for agents, CLIs, and MCP tools. Each task pairs a natural-language
`instruction` with a reference **oracle** (`solve`) and a programmatic **grader** (`grade`). The oracle lane runs on
every `npm run check` via `npm run test:evals`; there is no LLM-as-judge in the merge gate.

## Layout

```text
evals/
  README.md                 # this file
  oracle.eval.test.ts       # Vitest: oracle lane for every task
  tasks/
    <task-id>/
      task.json             # metadata, input, counterexamples
      oracle.ts             # export function solve(input)
      grader.ts             # export function grade(input, output)
```

### `task.json`

| Field | Required | Description |
| --- | --- | --- |
| `id` | yes | Kebab-case id; must match the parent directory name. |
| `instruction` | yes | What the agent or model must accomplish. |
| `input` | yes | JSON value passed to `solve` and `grade`. |
| `counterexamples` | yes | Known-bad **outputs** that must fail `grade(input, output)`. |
| `tags` | no | String labels for filtering or reporting. |

Task discovery and validation live in `scripts/evals/load-tasks.ts` (strict schema, no unknown keys).

## Writing tasks

- Keep tasks **self-contained**. Do not import `src/` — `npm run setup` replaces `src/index.ts` per scenario.
- Put shared helpers beside the task or under `evals/` if multiple tasks need them.
- For MCP repos, add tasks that spawn the stdio server (see [mcp stdio smoke test](../docs/mcp-stdio-smoke-test.md))
  instead of importing application code directly.

## Lanes

| Lane | When it runs | Purpose |
| --- | --- | --- |
| Oracle | `npm run test:evals` in `check` / `check:fast` | Prove graders and reference solutions stay aligned. |
| Model (opt-in) | `.github/workflows/evals-model.yml` when enabled | Langfuse experiments and traces; never gates merge by default. |

Langfuse Cloud EU (`https://cloud.langfuse.com`) is the default `LANGFUSE_BASE_URL`; override with a repository variable
when using another region. See [docs/evals.md](../docs/evals.md) for the model lane opt-in recipe and security notes.
