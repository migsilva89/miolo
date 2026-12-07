---
name: miolo-implement
description: Implement an approved Miolo spec from .agents/plans phase by phase, verifying each phase and recording progress in the spec. Use when asked to implement, build or code a spec or some of its phases, or to continue a spec already in progress.
---

<!-- Adapted from Open Mercato (MIT), .ai/skills/om-implement-spec. -->

# Implement a spec

## Before coding

1. Find the spec in `.agents/plans/`. It must be approved by the owner; if it still has Open
   Questions, stop and use `miolo-spec`.
2. Read the spec fully, `AGENTS.md`, `.agents/references/architecture.md`,
   `.agents/references/quality-gate.md`, and the `references/` sources the spec names.
3. Scope: the phases the owner named, otherwise all of them in order. Work on a branch named
   `<type>/<kebab-description>` unless the owner says otherwise.

## Each phase

1. **Plan.** List the files to create or change and anything copied from `references/` (with its
   source path). Show the plan in a few lines before coding.
2. **Build.** Follow nearby code. Copied code needs a licence that allows it, and its licence and notice in `THIRD_PARTY_NOTICES.md`. Validate
   outside values with zod. Use parallel agents only for independent files.
3. **Run it.** Run what the phase's "Done when" says, for real: the service, the window, the module.
   Type-checking is not running.
4. **Self-review** with `miolo-review code` on the phase's changes. Fix every P0 and P1 before moving on.
5. **Record.** Tick the steps in the spec and update its Implementation Status table with the date
   and a short note. After the first phase, set the spec's Status line to `in progress · <date>`.

Tests only when the owner asks for them.

## After the last phase

Set the spec's Status line to `done · <date>` (see `miolo-spec` → Status), then run `miolo-green`. Report in the owner's format: what works, what it means, what they must do. Do
not commit; offer `miolo-commit-pr`.

## Rules

- A blocker (missing decision, failing external tool, unclear spec) stops the phase and goes to the
  owner; never work around it silently.
- A change the spec did not foresee goes back into the spec first.
- Never weaken a check to make a phase pass.
- Run `bun run dev:stop` in your own worktree (it stops everything run from that checkout, so never in the owner's main checkout while they use it); nothing you started may keep running. A mock server is a file under the checkout's `.local/mocks/`, run from there (never `bun -e`), so `dev:stop` finds it.
