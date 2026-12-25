---
adr: "0001"
title: Record agent-hardening decisions in ADRs
status: accepted
created: 2026-11-05
updated: 2026-12-25
changelog:
  - date: 2026-11-05
    summary: Accepted ADR process for agent-hardening decisions (#68).
  - date: 2026-12-25
    summary: Backfill YAML frontmatter (fleet ADR standard phase 1).
---

# ADR 0001: Record agent-hardening decisions in ADRs

## Status

Accepted

## Context

The template is being hardened for agent-driven development (escape-hatch lint, harness
protection, MCP contract tests, fleet CI). Several choices affect the public contract of
repos created from this template (for example harness layout, hook wiring files, or CI
placement).

## Decision

- Store architecture decisions as markdown ADRs under `docs/adr/`.
- Link new ADRs from `docs/adr/README.md` and mention the process in `AGENTS.md`.
- Flag decisions that need maintainer approval in the ADR body before implementation merges.

## Consequences

- Agents and humans have a durable, reviewable log beyond issue comments.
- Template consumers can diff ADRs during template-sync PRs.
- Additional ADRs should stay small; supersede rather than silently edit accepted ADRs.

## Alternatives considered

No separate alternatives were recorded at acceptance; establishing the ADR process was the goal of
the scaffold.
