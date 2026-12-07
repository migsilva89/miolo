# Quality gate

What "green" means in Miolo. `miolo-green` runs it; `miolo-review` reads it.

## Checks

Run from the repository root:

```sh
bun install --frozen-lockfile
bun run check                                   # TypeScript, every workspace and the window (run `bunx electrobun prepare` in apps/window once)
bun run lint                                    # Oxlint with an architecture preset (oxlint-plugin-arch)
bun run lint:dead                               # Fallow: unused files, exports and dependencies
bun run lint:cycles                             # Fallow: no import cycles
bun run service:check                           # the service starts empty, refuses no token, adds hello, runs the module template from outside Miolo in its own process, keeps settings and secrets (secrets out of miolo.json), deletes a secret
bun run voice:check                             # the speech engine (sherpa-onnx) loads in Bun on this system and refuses a missing model
bun run agents:sync                             # links still resolve; the tree stays clean
```

Every pull request to the public repository runs `.github/workflows/check.yml` on Linux: `check`, `lint`,
`lint:dead` and `lint:cycles`. It is skipped in a private copy, where the gate above is run on the computer.

The Windows CI (`.github/workflows/windows-check.yml`) runs the same commands on Windows, except
`agents:sync`, plus a `window` job that opens the window and checks that it starts the service, which
starts empty and adds `hello`. It runs only when started by hand (Actions → windows-check → Run
workflow), because Windows minutes cost double: start it before a release and for any change that may
behave differently on Windows. A change that only passes on macOS is not green.

There are no tests yet. Add them only when the owner asks; an empty test task is not coverage.

## Review

- The core (`apps/`, `packages/`) names no module and no domain.
- Modules never import each other; they reach each other only through tools (events and slots are planned).
- No personal or work data: names, accounts, emails, hosts, paths of one person or company.
- Nothing imports from `references/` or a path outside the repository. Copied code comes from a project
  whose licence allows it, and that licence and notice are in `THIRD_PARTY_NOTICES.md`.
- Platform code has a Windows counterpart. Paths use `node:path`, never hard-coded separators.
- Validate external values (config files, settings, network) with zod at the boundary.
- No compatibility shims, speculative options or wrappers with one caller.
- Everything written is in English.

## Protected enforcement

TypeScript, Oxlint and Fallow config, CI workflows and these checks change only when the owner asks.
Keep rule severities; never add a suppression to pass. Suppressions,
skipped checks or narrowed scopes are not fixes.
