---
name: miolo-setup
description: Set up a computer (macOS or Windows) to develop and run Miolo — Bun, dependencies, agent links, the window toolchain, a model sign-in — check that it works, and start a first module. Use when someone clones Miolo on a new machine, when a contributor wants to start writing modules, when the work PC needs it, or when the local setup is broken.
---

# Setup

Report each step as done, skipped (why) or failed (the output). Stop at the first failure and fix it
with `miolo-root-cause` before going on.

## 1. Tools

- **Bun** at the version in `package.json` (`packageManager`).
  macOS: `curl -fsSL https://bun.sh/install | bash`. Windows (PowerShell): `powershell -c "irm bun.sh/install.ps1 | iex"`.
- **Git**, and **gh** logged in to the account of the person doing the work (only for pull requests).
- Windows only: the WebView2 runtime (Windows 11 ships it), and Developer Mode on (Settings → System →
  For developers) so `agents:sync` can create symbolic links; otherwise run the terminal as
  administrator once.

## 2. Repository

```sh
git clone https://github.com/migsilva89/miolo.git && cd miolo
bun install
bun run agents:sync                        # links CLAUDE.md and .claude/skills to .agents/
(cd apps/window && bunx electrobun prepare)  # downloads the window's Electrobun SDK, needed by `check`
```

A contributor without push rights forks first and clones the fork.

## 3. Check

Run the gate in `.agents/references/quality-gate.md`. The quick version:

```sh
bun run check          # TypeScript, every workspace and the window
bun run service:check  # starts the service in a temporary folder, lists the hello space, stops it
```

## 4. Open the window

```sh
cd apps/window && bunx electrobun dev
```

It starts the service if none is running, and the home screen shows the `hello` card around the brain.
To try things without touching this computer's real data, start it with `MIOLO_DATA_DIR` set to an
empty folder (PowerShell: `$env:MIOLO_DATA_DIR = "..."`).

Bots need a model. In the window: Settings → AI, sign in to Claude or GPT (a subscription or an API
key), and pick the default model. The sign-in is kept in the data folder of this computer only.

## 5. Start a module

Modules live in `modules/`, beside `hello` (a tour of Miolo), and arrive through pull requests like any
other change. Use `miolo-create-module`: it asks what the module is for, copies the module template, writes the
parts, runs the checks and shows the card in the window. `packages/module-template/MODULE.md` lists every part a
module can have and what each gives.

A folder outside the repository also loads, through `moduleDirs` in `miolo.json` (in the data
folder), for a private module that should never be shared.

## Data folder

Settings, bots, secrets and `miolo.json` live outside the repository: `~/Library/Application
Support/Miolo` on macOS, `%APPDATA%\Miolo` on Windows, or `MIOLO_DATA_DIR` when set. Accounts and
keys are entered there, per computer; never copy them into a repository or between a work and a
personal machine.

## When you finish

Run `bun run dev:stop` in your own worktree (it stops everything run from that checkout, so never in the owner's main checkout while they use it); nothing you started may keep running. A mock server is a file under the checkout's `.local/mocks/`, run from there (never `bun -e`), so `dev:stop` finds it.
