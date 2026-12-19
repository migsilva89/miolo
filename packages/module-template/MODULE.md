# The module format

A module is a folder. Only `module.ts` is required; every other part is on when its file exists. This
folder is the template new modules start from: copy it, rename the id, name and prefixes, and keep only the
parts the module needs. `modules/hello` is a finished example of every part at work.

| File | What it gives | In the template |
|---|---|---|
| `module.ts` | The module's id, name, description, icon (an emoji or an inline SVG, shown when adding a space) and version; `refresh` (minutes, 1–120) when the space reads something outside Miolo, so Miolo refreshes its card, Board data and events together on that time | Yes |
| `settings.ts` | The space's settings, as a zod object; a field marked `secret` is kept in the system store | Yes: a greeting and an example secret |
| `state.ts` | The card's level and one line of reason on the home screen | Yes |
| `card.tsx` | The card drawn on the home screen | Yes |
| `board.tsx` | The large panel opened from the card. `ask(text)` writes to the space's bot; `ask(text, { bot: 'Cody' })` writes to that bot (by name or id) wherever it lives, even with no space, and opens its chat | Yes |
| `peek.tsx` | The mini Board: a small view opened from an arrow under the card, on the home screen; it gets the Board's data | Yes |
| `tools.ts` | Tools the space's bots and its Board can call; a tool that changes data says `changes`, so Miolo reads the space again in the background; a tool with `writes` also asks the owner first. A tool may return `{ kind, data, text }` instead of text, and the chat draws it with the matching entry of `results.tsx`; it may add `changes`, or return `{ text, changes }`, to say what it changed in the Board data (see below) | Yes: `template_greeting`, drawn |
| `results.tsx` | How the chat draws a tool's `{ kind, data }`: for each kind, a zod schema for `data` and a component; an unknown kind or data that fails the schema stays text | Yes: `greeting` |
| `bots.ts` | Bots the module suggests, each with a one-line `about` and the routines it brings; they fill the bot form, and the owner creates them | No |
| `data.ts` | Data the card and board read from the service; it gets `{ isFresh }` and skips any cache when it is true | No |
| `notes.ts` | Notes shown as points in the brain: `id`, `title`, `body`, `links`, and optionally `group` (an area such as `infra`, shown in the map's legend and searchable on its own) and `tone` (its colour: teal, sky, violet, orchid, rose, amber or green). A large store (a vector database, thousands of documents) passes a summary, one note per collection or topic, and gives bots a search tool for the detail | No |
| `signin.ts` | A sign-in to an outside account, whose secret is kept for the space | No |
| `choices.ts` | The options of a settings field marked `choices`, drawn as checkboxes; the stored list holds the unticked ones | No |
| `events.ts` | What can happen in the space (a PR opened, a mail arrived), so a workflow can start on it: `kinds` with plain labels, and `check(context, since)` returning what happened since last time, each event with a unique `key`, a one-line `title` and the `text` the workflow's first step reads. Miolo calls it on each refresh of the space (its `refresh`, or every 5 minutes) while a workflow listens; the first call only records `since` | No |

A suggestion from `bots.ts` only fills the form. The bot the owner creates from it is theirs: changing
`bots.ts` changes no bot that already exists.

Hello uses every part listed here, on made-up data: read its `data.ts`, `notes.ts`, `signin.ts`,
`choices.ts` and `bots.ts` for those the template leaves out.

**Actions that feel instant.** The owner never waits for an action to see its result:

- The Board passes `expect` to `run`: the changes the action will make to the Board data. Miolo shows them
  the moment the owner allows the action (at once for a tool without `writes`), runs it in the background,
  and puts the Board back, with a warning beside the button, if it fails.
- The tool returns the same `changes` it really made, `{ text, changes }`. Miolo applies them to the space's
  data without reading the space again; its next scheduled read checks them.
- A change is one of `{ op: 'remove', list, match }`, `{ op: 'put', list, match, item }` (merged into the
  matching items, or added when none match) or `{ op: 'set', path, value }`. `list` and `path` are dotted
  paths into what `data.ts` returns (`rows`, `money.bills`); `match` is a few fields that pick the items
  (`{ id: 'm9', account: 'work' }`).
- A list the Board loaded itself with `run` (a search, a second page) is the Board's own: change it in
  `onAllowed`, which Miolo calls the moment the owner allows, and put it back if `run` answers `failed`.
- Disable only the pressed item's buttons while its action runs, never every button: Miolo already refuses
  the same action twice.

```tsx
run('mail_archive', { id: row.id }, { expect: [{ op: 'remove', list: 'rows', match: { id: row.id } }] });
```

`run` answers `done`, `failed` (already put back and shown), `cancelled`, or `late` when the tool is still
running after two minutes: nothing is put back then, and the Board updates when the tool ends. `hello`'s
Jira tab (`hello_jira_move`, `BoardWaiting`) is a working example.

**Data.** Where a space keeps its data, JSON or SQLite, how to design its tables and its tools, and how
it shows a change at once: `packages/module-kit/DATA.md` (`module_examples` returns it as `data`).

**Libraries.** A module may use npm libraries written in JavaScript (three.js, a chart library): list
them under `dependencies` in its `package.json`. Miolo installs them for the module, with the owner's OK,
and puts them in the card, Board and service bundles; install scripts never run, and a library with parts
built for one system (a `.node` file, `binding.gyp`, an `os` or `cpu` field) is refused, so the module works
the same on macOS and Windows. Miolo's own (`zod`, `react`, `@miolo/*`) are never installed: they come
from Miolo.

**Files from a folder.** A settings field marked `.meta({ folder: true })` holds a folder the space may
serve. The card and Board load a file inside it by link, `/files/<instanceId>/<field>/<path in the folder>`,
in an `<img>`, `<video>` or `fetch`; videos seek without downloading the whole file. Use it for anything
bigger than a thumbnail; `data` is for small values. A path outside the folder is refused.
