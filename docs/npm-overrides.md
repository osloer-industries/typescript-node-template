# npm overrides for transitive audits

`npm audit --omit=dev` reports vulnerabilities in the **production** dependency tree.
Sometimes the fix exists only in a newer transitive version and upstream has not released
yet. npm **`overrides`** in `package.json` force a single resolved version for a package
name across the tree.

This template already uses minimal examples for transitive dev-tooling gaps:

```json
"overrides": {
  "basic-ftp": "6.2.6",
  "css-what": "8.1.0",
  "domutils": "4.1.0",
  "katex": "0.19.1",
  "minimatch": "11.0.10",
  "qs": "6.16.1",
  "zod": "4.6.7"
}
```

Active root overrides and why (see `package.json`):

| Package | Version | Reason |
| --- | --- | --- |
| `basic-ftp` | `6.2.6` | Transitive via `markdown-link-check` / `proxy-agent` ([GHSA-5pm8-86m8-9m6r](https://github.com/advisories/GHSA-5pm8-86m8-9m6r)). |
| `css-what` | `8.1.0` | Transitive via `cheerio-select` / `css-select` on the `markdown-link-check` → `cheerio` chain ([GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4)); parents still declare `^6.1.0` until upstream bumps. |
| `domutils` | `4.1.0` | Transitive via `cheerio`, `cheerio-select`, `css-select`, and `htmlparser2` on the `markdown-link-check` → `markdown-link-extractor` → `html-link-extractor` → `cheerio` chain ([GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [GHSA-qx47-vpjg-465w](https://github.com/advisories/GHSA-qx47-vpjg-465w), [GHSA-pvqx-4ghw-x6gp](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp)); parents still declare `^3.x` until upstream bumps. |
| `qs` | `6.16.1` | `@stryker-mutator/core@10.1.1` pins `typed-rest-client@~2.3.0`, which resolves `qs@6.15.1`. |
| `minimatch` | `11.0.10` | `@stryker-mutator/core@10.1.1` pins `minimatch@~10.2.4`; override lifts the tree above [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) and [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w). |
| `katex` | `0.19.1` | `micromark-extension-math` via `markdownlint` ([GHSA-238p-pmpm-9mq7](https://github.com/advisories/GHSA-238p-pmpm-9mq7)). |
| `zod` | `4.6.7` | Transitive via `@modelcontextprotocol/sdk` ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)). |

In `packages/eslint-sonarjs`, ESLint and typescript-eslint ranges resolve `minimatch@11.0.10` without a package override.

## When an override is acceptable

1. **`npm audit --omit=dev`** shows a high or critical finding on a **transitive**
   production dependency.
2. The overridden version is a **patch or minor** upgrade that matches the parent package's
   supported range, or release notes confirm compatibility.
3. **`npm run check`** and integration tests pass after the override.
4. You record **why** the override exists (link to advisory or upstream issue).

Prefer upgrading a **direct** dependency first. Use overrides for transitive gaps, not to
skip audits.

## How to add one

1. Add the override with an **exact** version (match `.npmrc` `save-exact=true` policy).
2. Run `npm install --save-exact` (or the minimal install that refreshes the lockfile).
3. Run `npm audit --omit=dev --audit-level=high` and `npm run check`.
4. Document the override in the pull request and, if long-lived, in a short comment in
   `package.json` above the `overrides` block or in the advisory tracking issue.

## Retiring an override

1. After a direct or transitive dependency bump, run `npm audit --omit=dev` and confirm the
   advisory no longer applies.
2. Remove the override entry and regenerate `package-lock.json`.
3. Run `npm run check` and mention the removal in the pull request.

Do not use overrides to pin vulnerable versions, disable audits, or replace required
dependency upgrades without review.
