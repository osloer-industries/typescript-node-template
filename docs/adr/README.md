# Architecture Decision Records

We document significant technical decisions as short ADRs in this folder. They follow the
[org ADR standard](https://github.com/osloer-industries/.github/blob/main/docs/adr/README.md), which also says when an
external provider needs one.

## Format

Copy [TEMPLATE.md](TEMPLATE.md) when authoring a new ADR. Each numbered file is
`NNNN-short-title.md` with:

- **YAML frontmatter** (required) — `adr`, `title`, `status`, `created`, `updated`, and a
  `changelog` list (`date` + `summary` per entry). Put revision history in `changelog`; keep the
  **Status** section to a single word in title case (`Proposed`, `Accepted`, `Deprecated`, or
  `Superseded`) and match frontmatter `status` in lowercase.
- **Status** — current lifecycle state
- **Context** — what forced the decision
- **Decision** — what we chose
- **Consequences** — trade-offs and follow-ups
- **Alternatives considered** — options we rejected and why

When you change an ADR, add a changelog entry and set `updated` to that entry’s date.

Markdown under `docs/adr/` uses [`.markdownlint.json`](.markdownlint.json) so YAML `title` and the
document H1 do not trip `MD025`.

## Index

| ADR | Title |
| --- | --- |
| [0001](0001-record-agent-hardening-decisions.md) | Record agent-hardening decisions in ADRs |
| [0002](0002-agents-md-single-instruction-file.md) | AGENTS.md is the single agent-instruction file |
| [0003](0003-typescript-scripts-on-node-24.md) | Repo scripts and CI helpers are TypeScript on Node 24 |
| [0004](0004-workflow-security-zizmor-and-actionlint.md) | Workflow security via zizmor and checksum-verified actionlint |
| [0005](0005-placement-template-vs-org-github.md) | CI reusables in org `.github`, repo-shaped config in the template |
| [0006](0006-escape-hatch-lint-and-suppression-baseline.md) | Escape-hatch lint with shrink-only suppression baseline |
| [0007](0007-gate-canary-self-tests.md) | Gate canary self-tests alongside CI lint |
| [0008](0008-codeql-on-private-repos.md) | CodeQL on private repositories |
| [0009](0009-tooling-and-quality-gate-stack.md) | Tooling and quality-gate stack |
| [0010](0010-agent-and-local-files-not-committed.md) | Agent and local working files are not committed |
| [0011](0011-fleet-adoption-table.md) | Fleet adoption table and workflow sync gate |
| [0012](0012-result-and-zod-boundary-conventions.md) | Result for expected errors and Zod at every boundary |
