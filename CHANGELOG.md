# Changelog

## [0.8.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.7.2...v0.8.0) (2027-01-01)


### Features

* Result + Zod boundary conventions ([#210](https://github.com/osloer-industries/typescript-node-template/issues/210)) ([832e14e](https://github.com/osloer-industries/typescript-node-template/commit/832e14ef6a504664740e6ed3a6619578292d4d09))


### Bug Fixes

* **ci:** align Quality with check, jscpd 0%, SonarJS .mts ([#226](https://github.com/osloer-industries/typescript-node-template/issues/226)) ([052765a](https://github.com/osloer-industries/typescript-node-template/commit/052765a1656c3ffee8e3bed0b85cf12233af1e6c))
* **ci:** narrow fleet adoption sync to org reusable pin changes ([#246](https://github.com/osloer-industries/typescript-node-template/issues/246)) ([a472cf8](https://github.com/osloer-industries/typescript-node-template/commit/a472cf8234b04409231c1dc618758ff12e7e346a))
* **ci:** org reusables v0.1.17 for fleet-adoption ci-passed and auto-merge ([#225](https://github.com/osloer-industries/typescript-node-template/issues/225)) ([ec260b0](https://github.com/osloer-industries/typescript-node-template/commit/ec260b01b45059df291436b46353d038c41247aa))
* **ci:** run fleet-adoption-doc on push for ci-passed gate ([#220](https://github.com/osloer-industries/typescript-node-template/issues/220)) ([7a00743](https://github.com/osloer-industries/typescript-node-template/commit/7a00743f86326c297ddb5618cd273830f0047f03))
* **ci:** run sonar-analyze on push when full CI runs ([#223](https://github.com/osloer-industries/typescript-node-template/issues/223)) ([8f080c5](https://github.com/osloer-industries/typescript-node-template/commit/8f080c5e8d3cf28d74d6d61feb683cf41637997c))
* **deps:** override css-what to 8.1.0 for GHSA-4x64-245j-54h4 ([#231](https://github.com/osloer-industries/typescript-node-template/issues/231)) ([0982924](https://github.com/osloer-industries/typescript-node-template/commit/0982924b0ff63da4f203d27c3733be3dff2062ba))

## [0.7.2](https://github.com/osloer-industries/typescript-node-template/compare/v0.7.1...v0.7.2) (2026-12-11)


### Bug Fixes

* **ci:** repair fleet adoption refresh workflow PR creation ([#212](https://github.com/osloer-industries/typescript-node-template/issues/212)) ([e75b5ea](https://github.com/osloer-industries/typescript-node-template/commit/e75b5ea5e9a5713eb387ad37a425794ebfb781fd))

## [0.7.1](https://github.com/osloer-industries/typescript-node-template/compare/v0.7.0...v0.7.1) (2026-12-07)


### Bug Fixes

* **deps:** resolve minimatch GHSA-3924-r96c-gp9w at 11.0.10 ([#202](https://github.com/osloer-industries/typescript-node-template/issues/202)) ([eb963c1](https://github.com/osloer-industries/typescript-node-template/commit/eb963c1196579e58a239e0834040489fabcb0d30))

## [0.7.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.6.0...v0.7.0) (2026-12-05)


### Features

* catch TS/JS duplication locally with jscpd pre-commit ([#141](https://github.com/osloer-industries/typescript-node-template/issues/141)) ([015c4e3](https://github.com/osloer-industries/typescript-node-template/commit/015c4e3afd3a75db3642d03cefc68d0b3a50765c))

## [0.6.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.5.0...v0.6.0) (2026-11-27)


### Features

* dependency-cruiser graph gate on TS 7 (swc parser) ([#174](https://github.com/osloer-industries/typescript-node-template/issues/174)) ([63ab2b5](https://github.com/osloer-industries/typescript-node-template/commit/63ab2b584e808fa85e56160bde3bfc009108ad7e))
* standardize org auto-merge for template consumers ([#159](https://github.com/osloer-industries/typescript-node-template/issues/159)) ([481a0cc](https://github.com/osloer-industries/typescript-node-template/commit/481a0ccd8614096b768ec43e11c142e8930a9de1))


### Bug Fixes

* github-actions dependabot cooldown keys ([#164](https://github.com/osloer-industries/typescript-node-template/issues/164)) ([0d5aefa](https://github.com/osloer-industries/typescript-node-template/commit/0d5aefa3054a9b943b52077bdbf7637b8c4f6365))

## [0.5.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.4.0...v0.5.0) (2026-11-20)


### Features

* **agents:** add agents:check for cited paths and npm scripts ([#156](https://github.com/osloer-industries/typescript-node-template/issues/156)) ([7b776c6](https://github.com/osloer-industries/typescript-node-template/commit/7b776c69c6a7dce62ca05de907c4f1982395407e))
* **agents:** seed shared skills with validated AGENTS.md index ([#157](https://github.com/osloer-industries/typescript-node-template/issues/157)) ([1b5094d](https://github.com/osloer-industries/typescript-node-template/commit/1b5094d4876d2c33379be82edfac54c830b0f0cb))

## [0.4.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.3.4...v0.4.0) (2026-11-19)


### Features

* SonarJS precommit gate aligned with CI ([#114](https://github.com/osloer-industries/typescript-node-template/issues/114)) ([db1464c](https://github.com/osloer-industries/typescript-node-template/commit/db1464c30a1c96cfb0311737354406f59bc0acd2))

## [0.3.4](https://github.com/osloer-industries/typescript-node-template/compare/v0.3.3...v0.3.4) (2026-11-17)


### Bug Fixes

* clear npm audit findings in root and eslint-sonarjs ([#105](https://github.com/osloer-industries/typescript-node-template/issues/105)) ([4a97b8c](https://github.com/osloer-industries/typescript-node-template/commit/4a97b8c56bcc2b1b0aba73f4ff82fb4ad49275d6))

## [0.3.3](https://github.com/osloer-industries/typescript-node-template/compare/v0.3.2...v0.3.3) (2026-11-17)


### Bug Fixes

* **deps:** resolve eight Dependabot transitive security alerts ([#132](https://github.com/osloer-industries/typescript-node-template/issues/132)) ([d382902](https://github.com/osloer-industries/typescript-node-template/commit/d382902e47b54f3565cf83468d15c37715900fe4))

## [0.3.2](https://github.com/osloer-industries/typescript-node-template/compare/v0.3.1...v0.3.2) (2026-11-16)


### Bug Fixes

* run Sonar zero-issues gate only on pull requests ([#144](https://github.com/osloer-industries/typescript-node-template/issues/144)) ([89e560e](https://github.com/osloer-industries/typescript-node-template/commit/89e560ee84623e0be6e4e446237ea87bf109f86d))

## [0.3.1](https://github.com/osloer-industries/typescript-node-template/compare/v0.3.0...v0.3.1) (2026-11-16)


### Bug Fixes

* **ci:** dedupe workflow bootstrap and strengthen greeting tests for Stryker ([#131](https://github.com/osloer-industries/typescript-node-template/issues/131)) ([5bb4d08](https://github.com/osloer-industries/typescript-node-template/commit/5bb4d08a6fadc4c132f74376dd492384f2a47f53))

## [0.3.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.2.0...v0.3.0) (2026-11-15)


### Features

* agent and local working files are not committed (ADR 0010) ([#95](https://github.com/osloer-industries/typescript-node-template/issues/95)) ([0ea27b4](https://github.com/osloer-industries/typescript-node-template/commit/0ea27b4c225b68ced6766291e8a85d3b24012f05))
* **lint:** blanket-block every type escape hatch ([#122](https://github.com/osloer-industries/typescript-node-template/issues/122)) ([7d9f398](https://github.com/osloer-industries/typescript-node-template/commit/7d9f398f8618bcc585c71233ee9f8ede9c861482))

## [0.2.0](https://github.com/osloer-industries/typescript-node-template/compare/v0.1.0...v0.2.0) (2026-11-14)


### Features

* agent-first verifiability baseline for setup and docs ([#27](https://github.com/osloer-industries/typescript-node-template/issues/27)) ([465b9fa](https://github.com/osloer-industries/typescript-node-template/commit/465b9fa208761b1cf0d3a933fce0c24120e558e9))
* escape-hatch Oxlint rules for agent shortcuts ([#62](https://github.com/osloer-industries/typescript-node-template/issues/62)) ([5d869cc](https://github.com/osloer-industries/typescript-node-template/commit/5d869cc74940eda06207d2f67a13bd84b3d4cc0d))
* gate empty catch blocks and document swallowed-error gaps ([#77](https://github.com/osloer-industries/typescript-node-template/issues/77)) ([48d5a7a](https://github.com/osloer-industries/typescript-node-template/commit/48d5a7a289f2d31a2775091981999d003d6d8e22))
* **lint:** enforce src → scripts boundary as an Oxlint rule ([#102](https://github.com/osloer-industries/typescript-node-template/issues/102)) ([2990dd8](https://github.com/osloer-industries/typescript-node-template/commit/2990dd8df2fc36213e53e4e60fde6af743f7038f))
* Phase 2 check:fast lane and provider-neutral agent guard hooks ([#101](https://github.com/osloer-industries/typescript-node-template/issues/101)) ([5904aa6](https://github.com/osloer-industries/typescript-node-template/commit/5904aa6b063900ae8aa62fc9a53372e03db3cef1))
* shrink-only suppression comment counter ([#71](https://github.com/osloer-industries/typescript-node-template/issues/71)) ([bc28770](https://github.com/osloer-industries/typescript-node-template/commit/bc28770d61035a6cb6a264737566b2f8f18d7c39))
* tighten setup verification and CI smoke coverage ([#21](https://github.com/osloer-industries/typescript-node-template/issues/21)) ([9687313](https://github.com/osloer-industries/typescript-node-template/commit/9687313e7b958b23283694a72fb21ecf72cc1087))
* upstream MCP smoke test and dependency patterns from homeexchange-mcp ([#33](https://github.com/osloer-industries/typescript-node-template/issues/33)) ([c56e974](https://github.com/osloer-industries/typescript-node-template/commit/c56e974809cf7c7aa4e161ef715d8db28d45e63d))
