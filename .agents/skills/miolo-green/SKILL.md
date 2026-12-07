---
name: miolo-green
description: "Run and repair the repository's complete local CI gate before a PR, push, release, or handoff. Default to the full repository; partial gates require an explicit request."
---

<!-- Copied from Orbs (MIT), .agents/skills/orbs-green, and adapted for Miolo. -->

# Green

Produce a **green gate**: every locally reproducible check the repository and its PR CI require passes from the repo root after all fixes. Default scope: the whole repo, every workspace and package.

## 1. Resolve the gate

In Miolo the gate is `.agents/references/quality-gate.md`: start there. CI also runs on Windows; a check that cannot be reproduced locally on Windows is an external-only blocker named in the verdict, never silently dropped.


- Run every command from the Git root. In a monorepo, target members with the task runner, workspace filter, `--manifest-path` or the tool's working-dir option. Record `git status --short` first.
- Read agent instructions, contributor/testing/release docs, the root task runner, manifests, lockfiles and CI workflows. Follow the workspaces declared in `package.json`.
- Repo scripts and exact CI commands win; `quality-gate.md` lists them.
- Build a matrix: every relevant CI job maps to a local command (including generated-file/schema checks and integration/e2e when local prerequisites exist) or a named external-only blocker. Every workspace counted exactly once.

## 2. Scope

**Full** unless the user explicitly asks for partial. Full uses repo-wide commands with no file, folder, package or test filters; flags left from earlier debugging don't count. **Partial** runs exactly the requested boundary, lists omitted gates and is never called CI-ready.

## 3. Fix, then verify

1. Run the repo's lint fixer and formatter writer across the scope (or the tool's own fix mode if only checks are documented).
2. Inspect the diff. Keep pre-existing user changes; never weaken gates, assertions or coverage thresholds.
3. Run each matrix command independently so one failure doesn't hide others. Capture command and exit status.
4. Fix failures within the task's scope and repeat.
5. Rerun the **entire matrix from a clean start**. Earlier targeted reruns are diagnostics, not the gate.

Unrelated product changes, missing credentials or services, or external infra → stop and report. A blocker is a failed gate.

## 4. Verdict

`FULL LOCAL GATE: PASS` only when, in the final pass, every full-mode command succeeded, every workspace was included, nothing was skipped, narrowed or swapped for a lighter command, generated files and the tree are in the expected state, and `git status --short` was rechecked with all gate-made changes reported. Otherwise `FULL LOCAL GATE: FAIL` or `PARTIAL GATE: PASS|FAIL`.

End with the verdict, exact commands and statuses, files changed by fixers, and skipped checks or blockers. Never say "green" or "CI-ready" below this bar.

Last, run `bun run dev:stop` in your own worktree (it stops everything run from that checkout, so never in the owner's main checkout while they use it); nothing you started may keep running. A mock server is a file under the checkout's `.local/mocks/`, run from there (never `bun -e`), so `dev:stop` finds it.
