<p align="center">
  <img src=".github/assets/app-icon.png" width="128" height="128" alt="Miolo app icon">
</p>

<h1 align="center">Miolo</h1>

<p align="center">
  <strong>Your own bots, working in spaces, on your computer.</strong><br><br>
  A desktop app for macOS and Windows. One card on the home screen for each thing you look<br>
  after (mail, machines, money, a project), with its own data, its own Board and its own bots.<br><br>
  <a href="https://miolo.migsilva.dev"><strong>miolo.migsilva.dev</strong></a>: what it does, guides and download
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS-Apple%20silicon-blue?style=flat-square" alt="macOS on Apple silicon">
  <img src="https://img.shields.io/badge/Windows-x64-blue?style=flat-square" alt="Windows x64">
  <img src="https://img.shields.io/badge/Bun-1.4-orange?style=flat-square" alt="Bun 1.4">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/licence-MIT-lightgrey?style=flat-square" alt="MIT licence">
  <a href="https://github.com/migsilva89/miolo/releases/latest">
    <img src="https://img.shields.io/github/v/release/migsilva89/miolo?style=flat-square" alt="Latest release">
  </a>
  <a href="https://buymeacoffee.com/migsilva?utm_source=github-miolo">
    <img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-%E2%98%95-FFDD00?style=flat-square" alt="Buy me a coffee">
  </a>
</p>

https://github.com/user-attachments/assets/97ec842b-d61f-4b35-8299-6b5e565c1e40

<p align="center"><em>A one-minute tour, with sound: spaces, bots that ask before they act, skills, and one search across every chat. The data is made up.</em></p>

> **Status: early.** Miolo is used every day by a few people and changes between versions. It is not
> production-ready: expect rough edges, and keep a copy of anything you cannot lose.

## What it does

- **Spaces.** Every card is a space. A space has a card with its state, a Board (its full screen), and
  the bots that work in it.
- **Bots.** A bot has a chat, a memory, tools, routines that run on a schedule, and skills it can learn.
  Bots talk to each other, ask you before anything that changes something, and can use a browser, a
  terminal and files.
- **The brain.** What your spaces and bots know, in one place you can read and correct.
- **Modules.** Every kind of space is a module. Miolo ships with `hello`, a tour on made-up data; the
  rest you write, or ask a bot to build for you.
- **Your own models.** Sign in with the model accounts you already have. Keys and sign-ins stay in your
  computer's settings.
- **Your phone.** Open Miolo from your phone through Tailscale, a private network between your own devices.

<p align="center">
  <img src=".github/assets/miolo-board.png" width="1000" alt="A space's Board: a bot waiting for a yes on a reply it drafted, with the mail it sorted below. The data is made up.">
</p>

## Install

On a Mac with Apple silicon, with [Homebrew](https://brew.sh):

```sh
brew install --cask migsilva89/miolo/miolo
```

Or download the latest release:

- **macOS** (Apple silicon): [`Miolo.dmg`](https://github.com/migsilva89/miolo/releases/latest/download/Miolo.dmg), signed and notarised.
- **Windows** (x64): the installer on the [releases page](https://github.com/migsilva89/miolo/releases/latest).
  It is not signed yet, so Windows asks before running it.

Miolo updates itself from the same releases.

## Build from source

You need [Bun](https://bun.sh) 1.4.2.

```sh
git clone <this repository> && cd miolo
bun install
cd apps/window && bunx electrobun prepare && cd ../..
bun run service
```

The full setup for both systems, the window included, is in
[`.agents/skills/miolo-setup/SKILL.md`](.agents/skills/miolo-setup/SKILL.md).

## Write a module

A module is a folder. Only `module.ts` is required; every other part (settings, a card, a Board, tools
for bots, notes for the brain, a sign-in, suggested bots) is on when its file exists. A module can live
outside this repository and needs no change here.

- Start from [`packages/module-template`](packages/module-template).
- Read [`modules/hello`](modules/hello), a tour of what a space can do.
- The parts are in [`packages/module-kit`](packages/module-kit): `DATA.md`, `DESIGN.md` and `CONNECTING.md`.

## How it is built

```
apps/window/      the window (Electrobun): finds or starts the service and opens its page
apps/web/         the page the window draws (React, CSS modules)
apps/service/     the always-running service (Bun): data, agents, routines
packages/         core, agents, contracts, errors, module-kit, ui
modules/          official modules
connectors/       ways to connect outside accounts
```

The core knows no module, and modules never import each other. The design is in
[`.agents/references/architecture.md`](.agents/references/architecture.md), and illustrated in
`docs/miolo-in-pictures.html`.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: it says what gets merged and
what belongs in a module of your own. Pull requests are merged by the maintainers.

To report a security problem, see [SECURITY.md](SECURITY.md).

## Thanks

Miolo's bots are built on [Orbs](https://github.com/nikuscs/orbs) by [nikuscs](https://github.com/nikuscs):
its agent runtime, the service around it and its agent skills.

Miolo is free and stays free. If it saves you time, you can [buy me a coffee](https://buymeacoffee.com/migsilva?utm_source=github-miolo) — it keeps the next release coming.

## Licence

[MIT](LICENSE). What Miolo took from other projects, and their licences, is in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
