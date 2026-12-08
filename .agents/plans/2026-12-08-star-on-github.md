# Ask for a star on GitHub

Status: done · 2026-12-08

## TLDR

Stars are how people find an open-source project on GitHub, and Miolo never asks for one. The coffee button
on the home bar becomes a star button that opens a small popover with two ways to help, "Star on GitHub"
and "Buy me a coffee", as the website does. Settings → About gets a "Like Miolo?" row next to the coffee
row. Nothing ever pops up on its own.

## Decisions

Made with the owner on 2026-12-08 (mock: `.local/mocks/star/index.html`):

- **One button, two ways to help:** the coffee button on the home bar becomes a star; a click opens a
  popover with "Star on GitHub" and "Buy me a coffee", like miolo.migsilva.dev pairs them.
- **The icon:** a grey star outline like the other bar icons, filled amber only on hover. Not a heart.
- **No automatic ask:** no card that appears on its own (an earlier draft had one, asked at most twice;
  dropped). So nothing is stored and there are no rules about when to ask.
- **Settings → About:** a fixed "Like Miolo?" row with "★ Star on GitHub", under the coffee row.

## Problem

The repository is public since 2026-12-07 and its stars decide how often GitHub shows it in search and
lists. Today the only asks are for a coffee (the home bar button and the About row); a star, which costs
nothing, is never mentioned.

## Design

All of it is in the page (`apps/web`); it is about Miolo itself, so it is core, and it needs no service,
RPC or stored state.

- **Address:** `SETTINGS_GITHUB_URL` (the repository, with `?utm_source=miolo-app` like the coffee one) next
  to `SETTINGS_COFFEE_URL` in `apps/web/src/components/settings/settings.constants.ts`.
- **The button and popover (`home-support.tsx` + `home-support.module.css`, in
  `apps/web/src/components/home/`):** replaces the coffee button in `home-root.tsx`, same place and size,
  tooltip "Support Miolo". A lucide `Star` icon in the bar's grey; on hover its colour and fill turn amber
  (an Arc token). It opens Arc's `Popover` (as `home-mini.tsx` does) with the title "Miolo is free, and
  stays free", a line under it, and two rows, each with an icon, a name, one line of text and an arrow:
  "Star on GitHub · How other people find Miolo" and "Buy me a coffee · Keeps the next release coming".
  A row opens its address with `rpc.system.openUrl` and closes the popover.
- **About (`settings-about.tsx`):** the "Like Miolo?" row, "A star on GitHub helps other people find it.",
  with a "★ Star on GitHub" button opening the same address.

**macOS and Windows:** the same code.

## Out of scope

- A card or prompt that asks on its own.
- Knowing who starred, or showing the star count.
- Any ask outside the app (README, site).

## Phases

### Phase 1 — Star button, popover and About row

- [x] Step 1: `SETTINGS_GITHUB_URL`, and `home-support.tsx` replacing the coffee button in `home-root.tsx`.
- [x] Step 2: the "Like Miolo?" row in Settings → About.

Done when: in the dev window the bar shows a grey star that turns amber on hover; a click opens the
popover; each row opens its page in the browser and the popover closes; the About row opens the
repository.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Star button, popover and About row | Done | 2026-12-08 | Seen in the dev window: grey star, amber on hover, popover with both rows. The rows were not clicked (they would open the browser on the owner's Mac). |
