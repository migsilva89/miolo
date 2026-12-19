# A space's data: the database, the tools and staying fresh

How a module keeps its data, gives the Board and the bots a way in, and shows a change the moment it
happens. The bot that builds modules reads this through `module_examples` (`data`); Hello
(`modules/hello`) does everything here on made-up data: read its `hello.store.ts`, `hello.constants.ts`,
`tools.ts`, `data.ts` and `board-mail.tsx`.

Design the data before you write the module, and name its tables and tools in the plan you show the
owner.

## 1. Where data lives

`context.dataDir` is the space's own folder. Each space has its own, so two spaces of one module (two
mail accounts) never share data. It travels with the space when the owner exports it, so never put a
key, a token or a password in it: those go in settings fields marked `secret`.

Only the service parts (`data.ts`, `state.ts`, `tools.ts`, `events.ts`, `notes.ts`) read or write it.
The card and the Board never touch it: they get `data`, and call tools with `run`.

## 2. JSON or SQLite

| Use | When |
|---|---|
| One JSON file | A small thing read and written whole: a few lists of settings, under a few hundred items, no search |
| `bun:sqlite` | Lists that grow, a history, search, filters, sorting, anything shown a page at a time |

`bun:sqlite` is built into Bun on macOS and Windows: import `Database` from `'bun:sqlite'`, nothing to
install.

## 3. Designing the database

**One file per space**, `join(context.dataDir, '<module>.sqlite')`. Open it for each call and close it
when the call ends, with a small helper:

```ts
export function helloDb<Result>(dataDir: string, work: (db: Database) => Result): Result {
  const db = new Database(join(dataDir, 'hello.sqlite'), { create: true, strict: true });

  try {
    db.run('PRAGMA journal_mode = WAL');
    db.run('PRAGMA busy_timeout = 5000');
    db.transaction(() => helloMigrate(db)).immediate();

    return work(db);
  } finally {
    db.close();
  }
}
```

Opening SQLite is fast, and nothing stays open when the space is turned off, removed or moved (Windows
refuses to move an open file). `strict: true` lets you bind `$name` parameters as `{ name }`.

**Tables.** One table per kind of thing (`mails`, `issues`, `transactions`), plural, lower case.

**Columns.**
- `id TEXT PRIMARY KEY NOT NULL`: the outside id when the item comes from a service, else one you make
  (`randomUUID()`). Without `NOT NULL`, SQLite lets a text primary key be empty.
- `created_at` and `updated_at` as `INTEGER` milliseconds (`Date.now()`).
- A plain column for everything a list filters, sorts or shows. One `extra TEXT` column of JSON for
  loose fields nobody filters by.
- Yes/no as `INTEGER` 0 or 1. Money as `INTEGER` cents (`amount_cents`), never a float.
- One-of-a-kind values (a sprint's name, a pending proposal) in a small `facts (key, value)` table of
  JSON, read and written through zod.

**Indexes follow the lists.** One index per list query: its filter columns first, its sort columns last,
ending with the id so the order is stable: `CREATE INDEX mails_tag_received ON mails (tag, received_at
DESC, id DESC)`. Check a query with `EXPLAIN QUERY PLAN`; add no index "just in case".

**Changes of shape.** `PRAGMA user_version` holds the version. Keep a list of steps, each a few lines of
SQL, and run the missing ones when the file opens. Read the version inside the same `immediate`
transaction that runs the steps (and fills the first data), so two calls opening a new file at once
never see a half-made database, and leave a file from a newer version alone:

```ts
function helloMigrate(db: Database): void {
  const version = db.query<{ user_version: number }, []>('PRAGMA user_version').get()?.user_version ?? 0;

  if (version >= HELLO_STEPS.length) {
    return;
  }

  for (const step of HELLO_STEPS.slice(version)) {
    db.run(step);
  }

  db.run(`PRAGMA user_version = ${HELLO_STEPS.length}`);
}
```

Never change a step that has shipped: add a new one. Never drop a column that holds data without a step
that moves the data first.

**Reading.** Check every row with the module's zod schema before it leaves the service
(`helloMail.parse(row)`); rename columns to the schema's names in SQL (`sender AS "from"`).

**Writing.** Writes that belong together go in one transaction: `db.transaction(() => { … })()`. The
function inside is synchronous: no `await` in a transaction, or part of it commits even when the rest
fails. Fetch from outside first, then write everything in one go.

**Search.** `LIKE` is enough for a few thousand rows; for text the owner searches often, an FTS5 table.

## 4. The API: the space's tools

Tools are the only way into the data. The Board calls them with `run`, bots call them by name, and
other modules never touch the database.

- **Names** `<module>_<thing>_<verb>`: `_list`, `_get`, `_create`, `_update`, `_delete`, and plain actions
  (`_archive`, `_pay`, `_send`).
- **`_list`** takes filters, a `limit` (default 20 to 50, at most 200) and a `cursor`, and returns
  `{ kind, data: { items, next }, text }`. Sort in SQL on a stable order (`received_at DESC, id DESC`) and
  make the cursor the last row's sort values, so paging never skips or repeats a row. The Board reads
  `data` from `run`; a bot reads `text`.
- **`_get`** takes an id and returns one item, or plain words when there is none ("No mail m9").
- **Inputs** are zod objects with `.describe()` on every field, so bots know what to send.
- **Flags.** Every tool that changes data says `changes: true`. Add `writes: true` only where the owner
  must approve first (sending, paying, deleting): it asks in the Board and asks bots set to "ask". A
  read tool says neither, and running it never makes Miolo read the space again. `isBoardOnly` hides a
  tool from bots.
- **What changed.** A tool that changes data returns `{ text, changes }`: the changes it made to what
  `data.ts` returns (remove, put or set, as in `MODULE.md`, "Actions that feel instant"). Miolo applies
  them without reading the space again, and the Board passes the same changes as `expect`, so the owner
  sees the result the moment they allow it.
- **Errors** in words the owner understands, never a stack.
- **`data.ts`** returns only what the card and the Board need on first paint: counts, the first page,
  what waits for the owner. Everything else comes through `_list` and `_get`.

## 5. Flows

**The owner acts in the Board**

```
Board: run('hello_jira_move', {}, { expect })
  → the owner allows; the Board shows `expect` at once
  → the tool writes, in one transaction, and returns { text, changes }
  → Miolo applies `changes` to the space's data (no read); without `changes`, it reads the space again,
    fresh, in the background
  → changedAt moves
  → the card and the Board show the change; the Board reloads its lists
  → if the tool fails, the Board drops `expect` and shows why beside the button
```

**A bot acts**

```
bot: hello_jira_move {}             → its `changes`, or the same fresh read
bot: a shell command or a file edit  → it calls space_refresh { spaceId } → the same fresh read
```

**An outside source (a mail server, an API)**

```
read with isFresh: false, and the last sync is older than the space's refresh (or the database is empty)
  → fetch only what changed since the cursor saved in the database
  → write the rows and the new cursor in one transaction (upsert by the outside id)
any other read (isFresh: true, or a recent sync)
  → read the database only: the Board never waits on the network once there is local data
the owner acts
  → write to the outside source first, then to the database with its new updated_at
```

A sync never replaces a row with an older `updated_at`, so a sync that fetched before the owner's action
cannot undo it. If the outside write works and the local one fails, the next sync brings it in.

**Notes and events** read the same database, never the outside source again.

## 6. Fresh after a change

- A tool that changes data drops the module's cache for that space before it returns.
- `data` and `state` get `{ isFresh }` as their second argument; when it is true, skip every cache and
  put the new value in it, so the next ordinary read already sees the change.
- A Board that loads lists with `run` reloads them when `changedAt` changes (it is a Board prop):

```tsx
useEffect(() => {
  void run('hello_mail_list', { limit: 20 }).then((result) => { … });
}, [run, changedAt]);
```

`changedAt` moves only after a change, never after a timer read or the Board's own reads, so this never
loops. With the database in between, most modules need no cache at all; keep one only for a slow outside
source, keyed by `instanceId`, never longer than the space's `refresh`.

## 7. `refresh`

Set `refresh` in `module.ts` only when the space reads something outside Miolo. Local data needs no
timer: Miolo reads the space again after every change. A space with `events.ts` is also read every
5 minutes while a workflow listens to it.

## Check before hand-over

- Does every tool that changes data say `changes: true`?
- Does a change made in the Board show on the card and the Board at once?
- Does every Board action that changes data pass `expect`, and does its tool return `changes`?
- Does a change made by a bot show at once, without opening anything?
- Does the Board open at once when the outside source is slow?
- Do two spaces of the module keep separate data?
