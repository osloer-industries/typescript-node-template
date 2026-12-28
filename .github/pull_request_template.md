# Pull request

## Why

- **Original request:** What was asked for, in plain language (issue title, user story, or link to the request).
- **Linked issue:** Closes #
- **Problem solved:** What was wrong or missing, and what this change fixes for users or maintainers.

## Summary

What changed at a high level (behavior, APIs, or harness).

What did this remove or reuse?

Use a Conventional Commit title, for example `feat: add JSON output` or `fix(cli): handle empty input`.
The squash-merge commit uses this title so Release Please can calculate the version and changelog.

## Acceptance criteria

- [ ] Behavior matches the linked issue (or PR summary) and tests cover success, failure, and boundary cases where relevant
- [ ] Public exports, CLI behavior, plugin interfaces, or MCP tools are documented when changed

## Fleet adoption

- [ ] Workflow, org reusable, or template harness feature changes update [docs/fleet-adoption.md](../docs/fleet-adoption.md)
- [ ] Consuming repositories have a linked PR or issue recorded in that table (or `not adopted, no tracking issue`)

## Verification

See [AGENTS.md](../AGENTS.md) and the
[org agent workflow standard](https://github.com/osloer-industries/.github/blob/main/.github/agents-org-workflow-block.md)
for the verification ladder. At minimum:

- [ ] `npm run check` (includes `lint:md` and `lint:md-links`)
- [ ] `npm audit --omit=dev` when dependencies or the lockfile changed
- [ ] Setup or scenario changes exercised via `scripts/setup.test.ts` when `scripts/setup-lib.ts` profiles changed
- [ ] Documentation updated if behavior changed
- [ ] No secrets, credentials, or generated files committed

## Ready for review

See [AGENTS.md](../AGENTS.md) and the
[org agent workflow standard](https://github.com/osloer-industries/.github/blob/main/.github/agents-org-workflow-block.md)
(Agent workflow). Confirm all of the following before requesting review:

- [ ] No merge conflicts; branch is up to date with `main` (merge `main` in — do not rebase or force-push)
- [ ] Every required check on the current head is green (pending is not ready)
- [ ] No unresolved review threads, requested changes, or open SonarCloud issues
- [ ] `## Why` above names the request, links the issue when one exists, and explains the problem in plain language
