# Provider-neutral agent guard hooks

Phase 2 hardening ([issue #60](https://github.com/osloer-industries/typescript-node-template/issues/60))
ships **TypeScript hook scripts** under `scripts/agent-hooks/` plus a committed neutral manifest
(`scripts/agent-hooks/hooks.json`). Per-tool hook wiring under vendor state directories is
**never committed** ([ADR 0010](adr/0010-agent-and-local-files-not-committed.md),
[issue #47](https://github.com/osloer-industries/typescript-node-template/issues/47)); vakt renders
it locally from the manifest.

Tooling context: [ADR 0003](adr/0003-typescript-scripts-on-node-24.md),
[ADR 0009](adr/0009-tooling-and-quality-gate-stack.md).

## Exit codes

| Code | Meaning | Typical use |
| --- | --- | --- |
| `0` | Ok | Allow the agent action or stop |
| `1` | Warn | Surface a problem; provider may allow retry |
| `2` | Block | Deny the action (Claude Code hook semantics) |

## Input contract

Hooks read **JSON from stdin** when it is not a TTY, otherwise **argv flags**:

| Field | Type | Scripts | Description |
| --- | --- | --- | --- |
| `paths` | `string[]` | `block-guardrail-edits` | Repository-relative paths the agent is about to write |
| `fastCheckStrike` | non-negative integer | `pre-stop-fast-check` | `0` = first failed stop attempt (warn); `≥ 1` = block |

Argv equivalents:

- `--paths path/a.ts,path/b.ts`
- `--fast-check-strike 0`

Example stdin for a PreToolUse-style edit guard:

```json
{ "paths": ["AGENTS.md", "src/index.ts"] }
```

Example stdin for a Stop hook after a failed fast check (second attempt):

```json
{ "fastCheckStrike": 1 }
```

## Neutral manifest (`hooks.json`)

The manifest maps neutral events to repo scripts (no duplicated policy text):

| Event | Script | Role |
| --- | --- | --- |
| `preEdit` | `block-guardrail-edits.ts` | Block writes to harness/guardrail paths |
| `stop` | `pre-stop-fast-check.ts` | Run `npm run check:fast` before the agent ends a turn |

vakt reads this file during project sync, maps each provider’s native hook events onto these
neutral names, and writes **gitignored** wiring plus stdin adapters (see
[osloer-industries/vakt#144](https://github.com/osloer-industries/vakt/issues/144)).

### Opt-in: `vakt sync --project`

From the repository root, after [vakt](https://github.com/osloer-industries/vakt) is installed:

```bash
vakt sync --project
```

This generates local provider hook configuration that invokes the scripts above. Re-run after
pulling manifest changes. CI and CODEOWNERS remain the backstop when hooks are not installed.

## Scripts

### `block-guardrail-edits.ts`

Blocks writes to paths that match the same guardrail list as
[`scripts/check-guardrail-changes.ts`](../scripts/check-guardrail-changes.ts) and
[`CODEOWNERS`](../CODEOWNERS). Exit `2` when any path is a guardrail path.

```bash
node scripts/agent-hooks/block-guardrail-edits.ts --paths AGENTS.md,src/index.ts
```

### `pre-stop-fast-check.ts`

Runs `npm run check:fast` before an agent ends a turn. On failure:

- `fastCheckStrike` `0` → exit `1` (warn; fix and retry)
- `fastCheckStrike` `≥ 1` → exit `2` (block; hand off to a human)

Providers should increment `fastCheckStrike` across repeated failed stop attempts in the same session.

```bash
node scripts/agent-hooks/pre-stop-fast-check.ts --fast-check-strike 0
```

## Fast verification lane

`npm run check:fast` is the subset used by the stop hook: Oxlint, suppression baseline,
`agents:check`, `lint:deps`, typecheck, SonarJS, and Vitest **excluding** `*.integration.test.ts` (setup scenario installs).
Use it while iterating; run full `npm run check` before opening a pull request (see `AGENTS.md`).

## Lefthook pre-commit

`lefthook.yml` runs **`npm run precommit`** on every commit (Oxlint, SonarJS, jscpd on `src/`, `scripts/`,
`packages/`, docs, and workflows, typecheck, and Vitest). jscpd scans the full configured tree in
`lint:dup`, not staged files alone, so cross-file clones are detected reliably.

## Optional guardrail pre-commit hook

To fail locally when staging guardrail paths (human or agent), add a `pre-commit` command that
passes staged paths into `block-guardrail-edits`. The template does not enable this by default so
maintainers can edit harness files locally; CI blocks merges until the CODEOWNER approves the
`harness-approval` deployment on the pull request ([ADR 0014](adr/0014-blocking-guardrail-change-check.md)).
