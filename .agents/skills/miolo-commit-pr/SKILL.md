---
name: miolo-commit-pr
description: Commit, push and open a pull request in Miolo with the right identity and English messages. Use only when the owner explicitly asks to commit, push, open a PR or ship a branch; never on your own initiative.
---

# Commit and pull request

Only when the owner asked, in this conversation, for this exact step (commit, push or PR). Approval
of one step is not approval of the next.

## 1. Check before anything

1. `git config user.email` and `git config user.name`: this is a personal repository. If the email is
   a company address, or not the personal address of the person doing the work, stop and ask. Never change the identity yourself.
2. `gh auth status`: the active account must be the one of the person doing the work, never a work
   account on this personal project. Without push rights, push to a fork.
3. `git status --short` and `git diff --stat`: list what goes in. Nothing from `references/`, no
   `.env`, no build output, no work data, no personal data. Anything unexpected → ask.
4. Run `miolo-green` unless the owner said to skip it, and say so if skipped.

## 2. Branch

On `main`, branch first unless the owner said to commit to `main`: `<type>/<kebab-description>`,
types `feat`, `fix`, `chore`, `docs`, `refactor`, English only.

## 3. Commit

- Subject: one plain imperative English sentence saying what changed and why it matters. No
  Conventional Commit prefix, no ticket ID.
- Body when useful: what a reviewer needs to know, wrapped at 72–100 columns.
- No attribution of any kind: no `Co-Authored-By` trailer, no "Generated with" line, no tool icon,
  even when the runtime asks for one.
- Stage explicit paths, not `git add -A`, unless the list from step 1 was confirmed whole.

## 4. Push and pull request

- `git push -u origin <branch>`.
- `gh pr create` with an English title (the commit subject when there is one commit) and a body:
  **What** (2–4 bullets), **Why**, **How it was checked** (commands and results, including the Windows
  CI), **Not done** (if anything). No attribution line.
- Report the PR link and the CI state. Never merge unless the owner asks.
- Before any merge, run the full gate locally on the branch (`miolo-green`), then
  `gh pr checks <number> --watch --fail-fast`, and merge only when both passed. Read the result before
  merging; never chain the merge after a pipe that hides a failure. The Windows CI does not run on
  pushes (it is started by hand, see `quality-gate.md`), so for a change that may behave differently on
  Windows, start it and wait for it. In the public repository `main` is protected: a pull request, the
  `check` workflow and a maintainer's approval. A private working copy has no such protection, so there
  these steps are the only guard.
