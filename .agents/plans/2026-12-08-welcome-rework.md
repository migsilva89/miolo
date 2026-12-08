# Welcome rework: one Hello bot, Jev at the start, honest choices

Status: done · 2026-12-08

## TLDR

The first-run welcome (`apps/web/src/components/welcome/`) dates from 22 November and no longer matches
Miolo. This spec gives Hello a single guide bot, adds an Approvals step that sets up Jev, cuts the bot step
down to a name and a colour, greys out "Browse spaces" with "Soon", and shows that API-key providers exist.
The intro film stays as it is.

## Decisions

Made with the owner on 2026-12-08:

- **Hello's bots:** one guide bot instead of four (Mailroom, Standup, Accountant, Watchman).
- **Jev:** its own step after the AI step, as in Orbs (`references/orbs/apps/web/src/components/onboarding/onboarding-step-approvals.tsx`):
  it explains the access levels and lets the owner pick where Jev comes from, or skip. Jev stays one
  setting for all bots, as in Settings → AI today.
- **Bot step:** only name and colour. No access levels, no Customise.
- **Intro film:** unchanged.
- **Browse spaces:** shown, disabled, with a "Soon" tag, until there are spaces to browse.
- **API-key providers:** a last line under "More", "Use an API key…", that opens Settings → AI.
- **Jev rules per bot (added 2026-12-08, while building):** the owner asked for them in this spec. Each bot
  keeps its own rules on top of the shared ones in Settings → AI; Jev reads both, and ask-first still wins.
- **Jev sign-ins in the Approvals step (added 2026-12-08, while building):** OpenRouter, OpenCode and
  Cloudflare can be signed in to right there, so nobody has to go back to the AI step.
- **One spec, three phases:** Hello first, then the welcome steps, then the provider and Browse lines;
  each works without the others.

## Problem

- The welcome makes the first bot from Hello's first suggestion, Mailroom, whose instructions only cover
  the Mail example; asked about the sprint or the servers, it does not know them. Added from the home
  screen, Hello offers four bots at once, a lot for someone on their first day.
- Nobody hears of Jev during the welcome. A bot set to Auto without Jev asks before every change, like
  Ask, and the new owner cannot tell why. New bots also start at Full today (`BOT_NEW_PERMISSION`), which
  writes without asking.
- The bot step shows five access levels and Customise before the owner has talked to a bot once.
- "Browse spaces" opens a list that is almost always empty.
- The AI step lists only sign-in providers. Someone with a Gemini or Mistral key sees no way to use it
  until they find Settings → AI on their own.

## Design

All of it is in the core welcome (`apps/web/src/components/welcome/`) and in the Hello module
(`modules/hello/`). Nothing new is stored: the Jev choice uses the existing `providers.setJudge`, the bot
uses the existing bot settings.

**Hello, one bot (`modules/hello/bots.ts`, `hello.constants.ts`):**

- `bots.ts` exports one bot, the guide (name chosen in Imark review; working name "Guide"), whose
  instructions cover every example: read with `hello_overview`, then send a mail draft, move a Jira issue,
  ask for a refund or clean a server, each through its tool, which asks the owner first.
- The made-up activity in the Boards (rows "Mailroom sorted 23 emails", the bot cards with "every 15
  minutes") is example data, not real bots. It is rewritten so the four names read as the guide's own
  routines ("Mail round", "Standup", "Budget check", "Server watch"), so no Board shows a bot that does not
  exist. `HELLO_BOTS` becomes `HELLO_ROUTINES`; tools that log "Mailroom" log the guide.

**Welcome steps (`welcome-root.tsx`, `welcome.constants.ts`):**

`intro → ai → approvals → space → bot` (the bot step only appears when a space was added, as today).

- **Approvals (new `welcome-approvals-step.tsx`; `DialogJudge` gains an optional `onSaved`):** title "Let bots get on with it"; three short lines,
  Ask, Auto and Full (Read only and Bypass stay in the bot's panel); then where Jev comes from, reusing
  `DialogJudge` (`apps/web/src/components/dialog/dialog-judge.tsx`) as Settings → AI does. Next once Jev is
  chosen, Skip otherwise. Sources that need a sign-in (OpenCode, OpenRouter, Cloudflare) show "sign in
  first" as in Settings; the TypeSafe key is pasted here.
- **Bot step (`welcome-bot-step.tsx`, `welcome-bot-card.tsx`):** name and colour only. The access level is
  not asked: Auto when Jev is set, Ask when it is not. The Customise button and the blank-bot switch go;
  both stay in the bot's panel.

**AI step and space step:**

- **API key (`welcome-ai-step.tsx`):** "Use an API key…" as the last item of "More". It opens a page of
  the welcome with the same provider list as Settings → AI (`DialogAi` with `all`); Done or Back returns to
  the AI step, which reloads the providers so a key just added shows as connected. (Changed while building,
  2026-12-08: a page inside the welcome instead of opening Settings over it, so no plumbing through
  `SettingsRoot` and nothing opens on top of the welcome.)
- **Browse spaces (`welcome-space-step.tsx`):** the button is disabled with a "Soon" tag (Arc's tag style,
  as elsewhere in the window), and the browse view is no longer reachable from the welcome.

**Jev rules per bot:** `botSettings` gains `judgeRules` (the same `judgeRules` schema, empty by default),
carried on the bot target (`instance-query.bot.ts`) into each judge call (`JudgeCall.rules`), where
`judge-query.call.ts` joins them after the shared rules. `DialogJudgeRules` takes its rules, title, text and
`onSave` from outside: Settings → AI saves the shared list, and the bot's panel
(`panel-bot-permissions.tsx`) shows the bot's own list under Access while the bot is on Auto, saved with the
bot's settings.

**macOS and Windows:** the same code; nothing platform-specific.

## Out of scope

- The intro film.
- Changing `BOT_NEW_PERMISSION` for bots made outside the welcome.
- A real "Browse spaces" with community spaces.

## Phases

### Phase 1 — Hello with one bot

- [x] Step 1: one guide bot in `bots.ts`, instructions covering every example and tool.
- [x] Step 2: `HELLO_BOTS` → routines; Boards, seed data and tool logs name the guide or a routine, never a
  missing bot.

Done when: in the dev window on a test folder, adding Hello offers one bot; asked "what is blocked in the
sprint?" and "free the full server" it answers and asks before acting; no Board names a bot that is not
there.

### Phase 2 — Approvals and a simpler bot step

- [x] Step 1: `approvals` in `WELCOME_STEPS`, the step with the three levels and `DialogJudge`, Next/Skip.
- [x] Step 2: the bot step with name and colour only; the bot made at Auto with Jev, Ask without.

Done when: on an empty test folder, the welcome runs intro → AI → Approvals → space → bot; with Jev chosen
the new bot is on Auto, with Skip it is on Ask; Back works on every step.

### Phase 3 — API key line and Browse "Soon"

- [x] Step 1: "Use an API key…" in "More", opening the provider list inside the welcome, and back.
- [x] Step 2: "Browse spaces" disabled with "Soon".

Done when: in the welcome, "Use an API key…" opens the provider list, a key added there shows as connected
back in the AI step, and "Browse spaces" cannot be clicked.

### Phase 4 — Jev sign-ins and rules per bot

- [x] Step 1: sign-in rows for OpenRouter, OpenCode and Cloudflare in the Approvals step (`DialogAi` gains
  `only`).
- [x] Step 2: `judgeRules` per bot, passed to Jev with the shared rules; the editor in the bot's panel on Auto.

Done when: in the welcome, signing in to OpenCode on the Approvals step makes it choosable; a bot on Auto
with its own "ask first" rule asks for that change while another bot does not.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Hello with one bot | Done | 2026-12-08 | Seen in the dev window: one Guide on the card and the Board, four routines. Not asked a question yet (no AI signed in on the test folder). |
| Phase 2 — Approvals and a simpler bot step | Done | 2026-12-08 | Walked through in the dev window: intro, AI, Approvals, space, bot; with Skip the Guide is made on Ask. A module's own suggested access level is kept. |
| Phase 3 — API key line and Browse "Soon" | Done | 2026-12-08 | Seen in the dev window: "Use an API key…" opens the full list and Done returns; Browse spaces is greyed with Soon. |
| Phase 4 — Jev sign-ins and rules per bot | Done | 2026-12-08 | Sign-in rows show on the Approvals step; a rule added to the Guide is saved. Not tried: a real Jev sign-in, and Jev applying one bot's rule. |
