# Connecting a module to a service

How a module reaches an outside account: a key, a sign-in found on the computer, a device-flow login,
or a command-line tool. The bot that builds modules reads this through `module_examples`; the types
it refers to are printed with it.

## Before you write any code

1. Find how the owner already reaches the service on this computer: a command-line tool signed in
   (`gws`, `gcloud`, `op`…), a key they can paste, or an account to sign in to.
2. Try **one read** of real data that way (the list of calendars, the last messages). If it fails
   because a login or a permission is missing, run the command that fixes it with `terminal_run` and
   wait for the owner. Never read the tool's credential files, and never print a token.
3. Only then build. A space whose card cannot read its data is worse than no space.

## Connected accounts (Microsoft, Google and the services in account_list)

When the service is in `account_list`, use a connected account: the owner signs in on the service's own
page, or pastes an app password into a hidden field, and nobody types a token. Miolo keeps the sign-in,
renews it, and hands the module a fresh secret each time.

In `settings.ts`, a list of account ids marked `accounts`, with the service and what it is for:

```ts
export default z.object({
  mailAccounts: z.array(z.string()).default([]).meta({
    title: 'Accounts',
    accounts: { connector: 'microsoft', scopes: ['mail'] },
    description: 'The Outlook accounts this space reads.',
  }),
});
```

The space's settings show it as a list with "Add account". In the chat, `account_connect` asks the owner
for an account and `account_use` puts its id into the space. A module reads each one with
`context.account(id)`:

```ts
for (const id of context.settings.mailAccounts) {
  const access = await context.account(id);   // { account, kind, secret } or null

  if (!access) {
    continue;                                  // state.ts says "Reconnect … in Space settings"
  }

  // kind 'oauth': secret is an access token, valid for a few minutes; ask again each time, never store it.
  const reply = await fetch('https://graph.microsoft.com/v1.0/me/messages?$top=5', {
    headers: { Authorization: `Bearer ${access.secret}` },
  });
}
```

For `kind: 'app-password'` (Gmail), `secret` is the app password: log in to `imap.gmail.com:993` (TLS) as
`access.account`, with an IMAP library from npm such as `imapflow` (see Libraries). A module reaches only
the accounts listed in its own settings; any other id answers null.

Which way per service:

| Service | For | Way |
| --- | --- | --- |
| Microsoft | mail, calendar, files, contacts, tasks | Sign in (Microsoft Graph) |
| Google | mail (Gmail) | App password, read over IMAP |
| Google | calendar, drive, sheets, docs and the rest | The `gws` or `gog` command-line tool, as below |

`account_list` says which ways this copy of Miolo offers; a sign-in needs Miolo's registration with the
service and is missing from some builds.

## A key the owner pastes

In `settings.ts`, mark the field `secret`. It is kept in the system store, never in `miolo.json`, and
the module reads it with `context.secret('<key>')`. Never write a key, password or token to a file in the
space's folder (a tool's keyring password, a token cache): that folder travels when the owner exports the
space. A tool that needs one in a file gets it from `context.secret` when the module runs it:

```ts
export default z.object({
  token: z.string().meta({
    title: 'API key',
    secret: true,
    signIn: true,          // Settings and the welcome offer "Sign in" for this field (with signin.ts)
    env: 'SERVICE_TOKEN',  // optional: the space's bots get it as this variable in commands
    hosts: ['api.example.com'], // and only for these hosts
    description: 'Make one at example.com → Settings → API keys.',
  }),
});
```

## A sign-in (`signin.ts`)

`ModuleSignIn` (see the types): `found(context)` returns `{ account, secret }` when the computer is
already signed in (a command-line tool that prints its token, like `gcloud auth print-access-token`); `account(context, secret)` checks a secret
and returns the account name; `deviceFlow` (or `null`) starts a browser login that gives a code and
polls until it is done. The owner is always asked before a found sign-in is used.

## A command-line tool

When a signed-in tool already reaches the service, call it from the module instead of storing a key.
Keep the tool's path in settings, so the owner can point at another install:

```ts
// settings.ts
export default z.object({
  tool: z.string().default('gws').meta({ title: 'Command', description: 'The gws command, or its full path' }),
});

// example.utils.ts
import { delimiter } from 'node:path';

const EXAMPLE_DIRS = ['/opt/homebrew/bin', '/usr/local/bin'];

export async function exampleRun(tool: string, args: string[]): Promise<{ ok: true; json: unknown } | { ok: false; problem: string }> {
  const found = Bun.which(tool, { PATH: [process.env.PATH ?? '', ...EXAMPLE_DIRS].join(delimiter) });

  if (!found) {
    return { ok: false, problem: `${tool} is not installed on this computer` };
  }

  const child = Bun.spawn([found, ...args], { stdout: 'pipe', stderr: 'pipe' });
  const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);

  if (await child.exited !== 0) {
    return { ok: false, problem: err.trim().split('\n').at(-1) ?? `${tool} failed` };
  }

  return { ok: true, json: JSON.parse(out) };
}
```

Then `state.ts` turns a problem into the card's line (`level: 'needs-you'`, the problem as the
reason), and `data.ts` parses the JSON with a zod schema before the Board sees it. Tools a bot calls
(`tools.ts`) use the same helper. A login the tool needs is the owner's to do: the bot runs it with
`terminal_run`.

Apps launched from the Dock do not get the shell's `PATH`, so look in the usual folders as above
(Homebrew, `/usr/local/bin`, `~/.local/bin`, nvm's folder for Node tools), and say clearly on the card
when the tool is missing.

## What to keep out

- No personal data in the module: accounts, emails and hosts go in settings.
- Never read Miolo's own app files or another data folder; this guide and the types are the
  reference. If something is missing here, ask the owner.
