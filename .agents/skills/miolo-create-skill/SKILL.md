---
name: miolo-create-skill
description: Create or change a project skill for Miolo's coding agents in .agents/skills, in the repository's format, and link it for every agent. Use when asked to add, write, split or improve a Miolo skill, or when a workflow repeats often enough to deserve one.
---

<!-- Adapted from Open Mercato (MIT), .ai/skills/om-create-skill. -->

# Create a skill

Project skills teach coding agents how to work on Miolo. They are not the skills of Miolo's own bots.

## Before writing

- Is it Miolo-specific? A workflow that fits any repository belongs in the owner's global skills;
  say so and ask before adding it here.
- Does a skill already cover it? Extend that one instead.
- Does it depend on code that is still changing? Point to the code and the docs instead of copying
  them, so the skill stays right when the code moves.

## Format

```
.agents/skills/miolo-<verb-first-name>/
  SKILL.md        required
  references/     long material, loaded only when a step needs it
  scripts/        code the skill runs (Bun, TypeScript)
```

- Folder name = `name`: `miolo-` prefix, kebab-case, verb first where possible, ≤ 64 characters.
- Frontmatter: `name` and `description` only. A skill that must run only when the owner asks (commits,
  releases) says so in its description and first step; `disable-model-invocation: true` would also stop
  the agent from loading it when the owner asks in words, or when another skill calls it.
- `description` (< 1024 characters, no `<` or `>`): what it does, then "Use when …" with the words
  the owner would actually say. Agents choose skills from this line alone.
- Body: imperative, English, under 500 lines; move the rest to `references/`.
- Copied or adapted text keeps an HTML comment naming its source; its licence is in `THIRD_PARTY_NOTICES.md`.
- No personal or work data: no names, emails, hosts or paths of one person.

## Finish

1. `bun run agents:sync` links it into `.claude/skills/`.
2. Add a line for it to the Skills list in `AGENTS.md`.
3. Check every `references/` and `scripts/` path the skill names exists.
4. Invoke it once on a real task and fix what was unclear.
