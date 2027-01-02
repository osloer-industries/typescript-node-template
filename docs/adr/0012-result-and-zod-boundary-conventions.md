---
adr: "0012"
title: Result for expected errors and Zod at every boundary
status: accepted
created: 2026-12-23
updated: 2026-12-25
changelog:
  - date: 2026-12-23
    summary: Accepted Result and Zod boundary conventions (#210).
  - date: 2026-12-25
    summary: Add YAML frontmatter (fleet ADR standard phase 1).
---

# ADR 0012: Result for expected errors and Zod at every boundary

## Status

Accepted

## Context

Fleet repos used ad hoc `{ ok, data | error }` shapes, string throws, and unparsed `JSON.parse` /
`fetch().json()` results. Agents and humans need one obvious idiom for **expected** failures and one for
**untrusted input**, with linters rejecting the gaps Oxlint previously allowed (see
[issue #117](https://github.com/osloer-industries/typescript-node-template/issues/117)).

Related: [issue #60](https://github.com/osloer-industries/typescript-node-template/issues/60) (phase 3),
[issue #49](https://github.com/osloer-industries/typescript-node-template/issues/49) (layout follow-up),
[ADR 0003](0003-typescript-scripts-on-node-24.md) (TypeScript scripts), [ADR 0007](0007-gate-canary-self-tests.md).

## Decision

1. **Zod 4 (exact-pinned)** is the only schema library. Values from outside the process stay `unknown`
   until `safeParse` / `parse` succeeds. Map schema failures into typed `Result` errors at the boundary.
2. **`Result<T, E extends AppError>`** — zero-dependency helpers in `src/shared/result.ts` with
   `AppError` subclasses in `src/shared/errors.ts` ([issue #117](https://github.com/osloer-industries/typescript-node-template/issues/117)
   option (a); neverthrow, better-result, and Effect are not org defaults).
3. **Error class standard**
   - Class name `<Noun><Failure>Error`; `kind` PascalCase without `Error` suffix; stable `code`
     `<MODULE>_<NOUN>_<FAILURE>`; human `message` without secrets; flat primitive `details`; optional
     `cause` for adapters (logged, not shown to users).
   - Handlers use exhaustive `switch (error.kind)` with `assertNever` in `default`.
4. **Defects vs expected errors** — Invariant violations and programmer mistakes use `throw new Error(...)`
   (or `assertNever`); they are never returned in a `Result`. `typescript/only-throw-error` requires
   thrown values to extend `Error`.
5. **Oxlint** — Enable as `error`: `typescript/no-unsafe-assignment`, `no-unsafe-member-access`,
   `no-unsafe-return`, `no-unsafe-call`, `no-unsafe-argument`, `typescript/switch-exhaustiveness-check`,
   `typescript/only-throw-error` on all TypeScript. Untyped `**/*.mjs` files listed in
   `quality/js-allowlist.json` keep a scoped override until converted per [ADR 0003](0003-typescript-scripts-on-node-24.md)
   and [issue #148](https://github.com/osloer-industries/typescript-node-template/issues/148);
   silently ignoring `.mjs` is not allowed.
6. Setup profiles **mcp**, **cli**, and **npm-package** copy `src/shared/errors.ts` and
   `src/shared/result.ts` verbatim from the template and include a boundary-parse example plus an error-path test.

## Consequences

- Template and fleet consumers migrate `JSON.parse` / HTTP JSON paths to Zod + `unknown` narrowing.
- `#119` copies the shared modules into generated v2 architecture; keep them minimal.
- Banning `throw` inside domain modules needs #49 layout plus a path-scoped plugin rule
  (out of scope for #117).
- **Fleet adoption checklist** (parent / tracking issues): adopt lint rules, shared modules, and Zod 4 exact pin in:
  - lunch-money-de-invest-sync — [osloer-industries/lunch-money-de-invest-sync#11](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/11)
  - vakt — [osloer-industries/vakt#134](https://github.com/osloer-industries/vakt/issues/134) (exact-pinned Zod 4)
  - homeexchange-mcp — [osloer-industries/homeexchange-mcp#93](https://github.com/osloer-industries/homeexchange-mcp/issues/93)
  - coast-fire-visualizer — [osloer-industries/coast-fire-visualizer#9](https://github.com/osloer-industries/coast-fire-visualizer/issues/9)
  - expat-finance-hub — [osloer-industries/expat-finance-hub#33](https://github.com/osloer-industries/expat-finance-hub/issues/33)

## Alternatives considered

- **neverthrow / better-result / Effect** — rejected as org defaults ([issue #117](https://github.com/osloer-industries/typescript-node-template/issues/117)).
- **Silent `.mjs` exclusion from unsafe rules** — rejected; scoped override with #148 tracking only.
- **Ban all `throw` in `src/`** — deferred until #49 module layout exists.
