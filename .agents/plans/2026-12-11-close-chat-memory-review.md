# Close-chat memory review

Status: done · 2026-12-11

## TLDR

Closing a conversation tab, or starting Main over, makes the bot save what it learned. Today it does this
silently, after the tab is gone, so the owner never sees what was kept. With this change, the confirm shows
what the bot is about to remember, edit or remove, and the owner can untick items, save, or close without
saving. A setting in Settings → AI chooses between Ask me (the default), Save on its own and Don't save.

## Decisions

Made with the owner on 2026-12-11:

- **When:** closing a conversation tab and "Start over" on Main both show the review, with the same confirm.
- **What is listed:** every change the review would make: Added, Edited (with the old text) and Removed, each
  with its own tick, all ticked to start.
- **Buttons:** Cancel (nothing happens), Close without saving (closes, nothing is kept), Save and close (keeps
  only the ticked changes). "Start over" uses the same three, with its own verbs.
- **Nothing new:** when nothing is worth keeping, the confirm says "Nothing new to remember" and closes as today.
- **When reading fails** (no network, no sign-in, the model errors): the confirm says "Couldn't read this chat"
  and offers Cancel and Close without saving.
- **Setting:** Settings → AI, right under "Model for background work": "When you close a chat: Ask me · Save on
  its own · Don't save". Ask me is the default. It covers only the moment of closing; the review every 20
  answers and after 15 minutes idle stays as it is, under each bot's "Learn on its own" switch (the owner
  agreed with the recommendation, so two switches never do the same thing).
- **Per bot:** "Learn on its own" off (or Memory off) still means no review at close and no question.
- **Tokens:** no extra reading. The review already reads only the messages after its last mark, and skips the
  model when nothing new was said; this change only moves the reading before the close.
- **Phone:** same confirm, same behaviour.

## Problem

The owner talks to Ana in a conversation called "Holiday trip": "I don't like early-morning flights, the
budget is 800 €". They close the tab. Ana rereads the chat in the background and adds both facts to her
memories, but the "Bot memory changed · 2 added" note lands in a conversation that is already closed, so the
owner only finds out by opening Ana's memories. There is no way to say "don't keep this", short of turning
off "Learn on its own" for the whole bot.

## Design

All in the core; no module is involved.

- **Split the review in two.** `memory-recap.utils.ts` today reads, asks the model and applies in one go.
  Split it into `memoryRecapPropose` (reads since the last mark, asks the model, returns the operations, the
  changes they would make with their texts, and the new mark, without writing anything) and `memoryRecapApply`
  (applies a chosen subset of the operations, moves the mark, logs the changes). The automatic reviews call
  both in a row, as today. Skill proposals keep their current path; they are not part of this list.
- **A pending review per conversation.** The service keeps the proposal in memory, keyed by bot and
  conversation, with an id, so the owner's choice applies exactly what they saw. A proposal is thrown away
  after 10 minutes, when the same conversation is reviewed again (opening the confirm again), or when the conversation gets a new message; a cancelled confirm leaves it to those rather than calling the service (the mark
  would no longer match).
- **RPC** (contracts + `rpc.router`): `bots.closeReview` (target + conversation) returns
  `{ status: 'nothing' | 'failed' | 'ready' | 'auto' | 'off', reviewId?, changes: [{ action, text, previousText? }] }`, where a change's position is its index for `keep`, and `auto` / `off` tell the confirm that the setting (or a bot that does not learn) decides without asking.
  `bots.deleteConversation` and the `reset` command gain an optional `memory: { reviewId, keep: number[] }`
  or `memory: 'skip'`. When `memory` is absent, the service follows the setting (Save on its own runs today's
  recap; Don't save skips it), so a bot or an older page that closes a conversation keeps working.
- **Setting:** `closeMemory: 'ask' | 'auto' | 'off'` in `miolo.json` (`config.types.ts`, zod, default `ask`),
  read and set through the providers RPC next to `setBackground`. When it is `ask` and the closing comes
  from a bot or a routine rather than the owner's confirm, the service saves on its own (no one to ask).
- **Page:** `chat-tabs-confirm.tsx` calls `closeReview` when it opens (the service answers `auto` or `off` at once, with no model call, unless the
  setting is `ask` and the bot learns), shows "Ana is reading this chat…" until it answers, then the list with ticks (the look of the
  mock shown to the owner on 2026-12-11: the existing confirm, a ticked list, a muted line about todos), and
  the three buttons. `dialog-ai.tsx` gets the new row under "Model for background work". Copy in English.
- **macOS and Windows:** nothing differs; it is all page and service.

## Out of scope

- Changing the review every 20 answers or after 15 minutes idle.
- Reviewing skill proposals in this confirm.
- A history page of what was kept from closed chats (the bot's Memories pane already lists everything).
- Closing a conversation from the phone's notification or any place other than the tab bar and Start over.

## Phases

### Phase 1 — Propose, then apply

- [x] Split `memoryRecap` into `memoryRecapPropose` and `memoryRecapApply`; the automatic reviews call both and
      behave exactly as today.
- [x] Keep pending proposals per bot and conversation with an id; drop them on cancel, after 10 minutes, or on a
      new message.

Done when: a review every 20 answers still adds memories and the in-chat note as before (checked with the mock
model in a test folder), and a script proves that applying a subset keeps only those operations.

### Phase 2 — The setting and the service side of closing

- [x] `closeMemory` in the config with its zod default, read and set through RPC.
- [x] `bots.closeReview`, and the optional `memory` input on `deleteConversation` and `reset`, following the
      setting when it is absent.

Done when: through RPC on a test folder, closing with `keep: [0]` saves only the first change, `'skip'` saves
nothing and moves no mark, and Don't save closes with no model call.

### Phase 3 — The confirm and the setting row

- [x] `chat-tabs-confirm.tsx`: reading state, list with ticks (Added, Edited with the old text, Removed), the
      "Nothing new to remember" and "Couldn't read this chat" cases, the three buttons; the same for Start over.
- [x] `dialog-ai.tsx`: "When you close a chat" with the three choices.

Done when: in a Paseo tab on a test folder with the mock model, closing a chat with new facts shows them,
unticking one and saving keeps only the others in Ana's Memories, Close without saving keeps nothing, a chat
with nothing new shows "Nothing new to remember" and closes with one click, the same works with `?mobile`, and the full gate is green.

## Implementation Status

| Phase | Status | Date | Notes |
|---|---|---|---|
| Phase 1 — Propose, then apply | Done | 2026-12-11 | Reset on a test folder with the mock model adds memories as before; subset proven in Phase 2. |
| Phase 2 — The setting and the service side of closing | Done | 2026-12-11 | RPC on a test folder: `keep: [0]` saved one, `skip` none, Don't save made no model call, Save on its own saved all, a model error returns `failed`; facts already known come back as nothing. |
| Phase 3 — The confirm and the setting row | Done | 2026-12-11 | In a Paseo tab on a test folder with the mock model: unticking one and saving kept only the other (desktop, `?mobile` and Start over), Close without saving kept nothing, a chat with nothing new shows "Nothing new to remember" and moves the mark so it is not read again, the setting persists. The confirm stays on screen with Radix `sticky="always"` when its tab is scrolled out of view. Full gate green. |
