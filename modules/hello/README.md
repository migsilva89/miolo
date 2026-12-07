# hello

A tour of Miolo. One space whose Board shows four example spaces at work, on made-up data, each with its
own bot: Mail (Mailroom), Jira (Standup), Finances (Accountant) and Servers (Watchman), plus "Your own",
which says that a space can be anything and points to the Space Builder. It is the starter space the
welcome offers.

To start a new module, copy `packages/module-template`, not this folder; `packages/module-template/MODULE.md`
describes every part. Hello is the example to read for the parts the template leaves out.

| Part | In Hello |
|---|---|
| `module.ts` | `starter: true`, so the welcome offers it first |
| `settings.ts` and `choices.ts` | Which examples the tour shows (a `choices` field) |
| `data.ts` | What the card and Board show first: the tour, read from `hello.sqlite` in the space's data folder (tables made by `HELLO_STEPS`, filled from `hello.seed.ts`); the inbox comes a page at a time through `hello_mail_list` |
| `state.ts` | Needs you while anything waits; calm otherwise |
| `notes.ts` | One brain note per example |
| `tools.ts` | `hello_overview` reads (drawn in the chat by `results.tsx`); five writes ask first: `hello_mail_send`, `hello_jira_move`, `hello_refund` (the Accountant hands work to Mailroom), `hello_server_clean`, `hello_restart` |
| `bots.ts` | The four bots, with no routines, so they spend nothing on made-up data |
| `card.tsx`, `peek.tsx` | The card, and a mini Board of what waits |
| `board.tsx` | The tour, one file per tab (`board-*.tsx`) |
