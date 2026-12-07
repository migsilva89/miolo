---
name: miolo-spec
description: Write a plan (spec) for a Miolo feature, module or core change before any code, and get it reviewed by the owner. Use when asked to plan, spec, design or scope something new in Miolo, when a change touches the core or more than one module, or before miolo-implement. Also reviews an existing spec against Miolo's architecture.
---

<!-- Adapted from Open Mercato (MIT), .ai/skills/om-spec-writing. -->

# Spec

A spec says what will be built, why, and in which phases, before code. It lives in
`.agents/plans/<YYYY-MM-DD>-<kebab-title>.md`, in English, using
[references/spec-template.md](references/spec-template.md).

## Workflow

1. **Load context.** Read `AGENTS.md`, `.agents/references/architecture.md`
   and the code the change touches. If the change adapts code from another project, read that
   project's source and licence now.
2. **Ask first, in the conversation.** Before writing any file, list the decisions where a wrong
   guess would rewrite the spec, each answerable with a choice, and ask the owner in the conversation
   (the runtime's choice prompt when it has one, recommended option first). Always check one: does the
   brief bundle two things that would each work without the other? If so, ask whether to split it.
   **Do not write the spec until every question is answered.** The review tool is for reading a
   finished spec, not for answering questions.
3. **Record the answers.** Create the file with TLDR, a Decisions section (each answer, with the
   date) and Problem.
4. **Fill in.** Write Design and Phases from the decisions.
   Each phase ends with something that runs; each step is small enough to verify.
5. **Check** the spec against [Architecture checks](#architecture-checks). Fix what fails.
6. **Review.** Hand the finished spec to the owner for review (their own instructions say with which
   tool). Apply their notes; the spec is ready only when they approve it, and its Status line becomes
   `approved`.

## Status

The line under the title is `Status: <state> · <YYYY-MM-DD>`, the date the state was set. One of:

- `draft` — written, not yet approved.
- `approved` — the owner approved it; no phase built yet.
- `in progress` — some phases built (`miolo-implement` sets it).
- `done` — every phase that is not marked optional is built (`miolo-implement` sets it).
- `removed in #<PR>` — a later change deleted what it built. Add a dated line at the top of its
  Decisions saying what went and what stays. When only part went, keep the state and say so there and in
  the phase's Implementation Status row.

The Implementation Status table says the same as the Status line; when they disagree, fix the line.

## Architecture checks

- **Core knows no module.** Does the spec make `apps/` or `packages/` mention a domain? Then the
  design is wrong: move it into a module, an event or a slot.
- **No module imports another.** Optional partners are used only when present and their absence
  breaks nothing; hard dependencies go in `requires`.
- **Instances.** Does it still work when the module is turned on twice, with different settings?
- **Window closed.** Anything that must happen on time lives in the service, never the window.
- **Both systems.** Every platform-specific piece names its Windows counterpart.
- **Nothing personal.** Accounts, emails, hosts and names live in settings, never in code or spec examples.
- **Library first.** Is there a pi, Electrobun, Bun or zod feature that does this already?
- **Copy, never import** from `references/`; name the source file of anything copied.
- **Smallest design.** Cut options, layers and settings nobody asked for.

## Reviewing an existing spec

Report as: Summary (1–3 sentences), then findings under Critical (breaks an architecture check),
High (missing phase or failure case), Medium, Low, each with the line and the fix.
