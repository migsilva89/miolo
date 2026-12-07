# Making a Board look finished

A Board is judged as a working screen the owner reads every day. It should look made for its subject, with care:
the state readable at a glance, every state drawn, nothing cut on a phone. The design rules and the look come from
the `miolo-taste` skill (its frame, direction, visual budget, material recipes and signs); this guide is how to
build them. Example modules show code structure, not a look to copy.

## Miolo's frame, never overridden

- The Board sits in a 34 px shell (`--radius-surface`); cards are 26 px (`--radius-panel`); controls 18 px
  (`--radius-control`); state and actions are pills (`--radius-pill`). A direction never sets these.
- Rounded cards group things. Straight lines live only inside a card (charts, scales, row separators); a Board is
  never built from 1 px seams or a grid of boxes.
- One icon family (Lucide, from `lucide-react`). Each physical thing or entity has its own recognisable icon; a
  glowing dot says state, never identity.

## A direction on the Board root

- The Board's root element carries `data-style="<slug>"` (a material from `miolo-taste/materials`, or a name of
  your own for a new one) and its CSS class sets the material's variables and effects: `--background`, `--surface`,
  `--surface-muted`, `--foreground`, `--text-secondary`, `--text-muted`, `--border`, `--border-strong`, `--accent`,
  `--accent-foreground`, `--font-display`, `--font-body`, `--font-mono`, and the state colours when the material
  has its own. The material's card gradients, lights and contours are plain CSS in the module's stylesheet. Never set them on `:root`: module CSS is global.
- Arc's components read these variables, so buttons, charts and meters take the direction, and Miolo copies the
  root's `data-style` and variables onto its popovers, menus, tooltips and dialogs while the Board is open.
- Fonts come from Miolo's font set (`module_examples` lists the families): name one in CSS and it loads, offline.
  Never link a web font and never put a font file in the module.
- The mini Board's root carries the same `data-style` and variables. The card on the home screen keeps Miolo's
  look.
- Set `--background` on the root so the direction keeps its ground in either Miolo theme; text keeps 4.5:1 and
  marks 3:1 against it.

## Layout

- **Fill the width.** A Board opens wide, often 1,600 px or more. Use one of these layouts:
  - **List and reader** (mail, messages, notes): a list column about 360–420 px wide, and a reader that takes the
    rest. The list is never a narrow strip beside an empty panel.
  - **Side and panel** (accounts, repositories, projects): a 240–280 px side list that picks what the panel shows.
  - **One column** for short content: max-width about 880 px, centred.
- **Below 820 px wide** (a container query on the Board's root), the side list becomes a picker button above the
  panel.
- **At 360 px** (a phone, the narrow pane) nothing is cut: columns stack, rows keep one line with an ellipsis,
  numbers never wrap.
- **One header.** The Board already has a title bar with the space's name; do not repeat it. A panel header is the
  thing chosen (a repository name, an email subject), with its facts in one muted line below.
- **Spacing from tokens:** `--space-*` for gaps (12–16 px between cards, 14–20 px inside), the frame's radii for
  surfaces and controls. Rows are 40–56 px high.

## Surfaces and text

- Compose around the subject's entities: one card per thing (a device, a story, the month), each with its one
  reading, up to four facts and a small history mark. Lists of things sit in one card, rows split by
  `--border-subtle`; never one bordered box per row.
- Three levels of text: `--foreground` for what matters, `--text-secondary` for the second line, `--text-muted`
  for small labels and times. The hero figure uses the readout role (`--text-readout`, weight 600, tabular);
  measurements use tabular figures; `--font-mono` only for what an instrument wrote and for logs.
- Titles: `--font-display`, `--text-xl`, weight 600. Body text: `--text-sm`. Labels: `--text-xs`, sentence case.
- One hero answers the owner's first question (the skill's direction names it). No row of three to five equal
  figure boxes unless comparing exactly those figures is the task.

## Instruments

Draw the data, don't write it. Every reading with a limit, a history or parts gets its instrument from
`@miolo/ui` (`module_examples` lists them with their props); they read the direction's variables, and
`--series-1` to `--series-4` on the root colour the charts.

- A level against a limit: `UsageMeter` (strip, detail) or a thin meter bar in a row.
- A share of a whole, or a reading against a stated scale: `Gauge` with thresholds, its `unit` and its `scale`
  shown (`variant="precise"` for an instrument with a threshold mark and optional ticks). One per entity; no
  needles.
- A reading over time: `Sparkline` in the strip, a tiny line in a row, `LineChart` for the story in the detail.
- Parts of a whole: `DonutChart` or `BarChart`. Days of activity: `ActivityHeatmap`.
- Progress: a bar with the percentage and the time left. Past runs: a strip of small lamps, the latest at the
  right.

Rows carry at most one small instrument each, aligned in one column. Deeper diagnostics (a 24-hour chart, the
parts, full logs) open on selection, not on the first screen.

## Colour

- Colour has a job: a state, a category, the one hero. The chrome stays neutral; the material decides the rest.
- States: `--success` (fine, done), `--warning` (waiting), `--danger` (failing), always with a word or icon too.
  A change beside a number is coloured by whether it is good news for that number, whichever way it moved.
- When several things must be told apart (accounts, series), give each one colour and keep it everywhere: its
  mark, tag, legend and chart line. Miolo's tones (`--tone-teal`, `--tone-sky`…) are the default set; a direction
  may define its own.
- Effects are judged by purpose (the skill's `signs.md`): a card gradient, a faint texture clipped to a card, a
  halo on a live light, a gradient inside an instrument, a bold contour are material when the recipe names them.
  Never full-page fog, glowing card borders, gradient text or halos on every control.

## States

Every region that loads data draws all four states: loading, empty, error and full. A Board that draws only the
full state is a quarter done.

- **Loading:** `Skeleton` rows shaped like the real rows, never a line of text such as "Loading…".
- **Empty:** a short sentence that says why and what to do, centred in the space it fills, with the action as a
  `Button`. An empty reader shows a quiet icon and one line, with no bordered box around empty space.
- **Error or signed out:** say what is wrong and the one step that fixes it, with the button for it.
- **Fresh:** the time of the last read, small and muted, at the bottom of the list.

## Life

- Hover on every row and control: `background: var(--surface-muted)` with
  `transition: background var(--duration-fast) var(--ease-standard)`.
- The chosen row stays marked (`aria-pressed` or `aria-current`) with the same background.
- Row actions appear on hover and focus, and always below 820 px.
- Add `@media (prefers-reduced-motion: reduce)` to any animation.

## Working with it

A Board is used, not only read. What the owner would do with an item, they do from the Board, without asking.

- **Name things as the owner knows them.** An account is its address or the name the owner gave it, never
  "Account 1"; the same name in the tabs, the rows, the card and the mini Board.
- **Actions on the item.** Each row or item has its actions as icon buttons with a tooltip (open, reply,
  archive, move, delete, mark done…), shown on hover and always on the selected item; a destructive one in
  `--danger`. Pick the actions the service really offers for that kind of item and that the owner would use.
- **Hand work to the right bot.** A button that hands an item to a bot outside the space calls `ask(text, { bot: 'Cody' })`; for something that must happen on its own every time (an event), suggest a workflow (workflow_create) instead of a button.
- **Confirm with the tool's own words.** Every tool with `writes` (sending, paying, deleting) has `ask`, a plain question naming the item
  ("Archive «Promo -70%» in you@example.com?"). `run` shows it beside the button the owner pressed; never build
  a confirmation of your own, and never leave the default. A tool only the Board should call gets
  `isBoardOnly: true`: bots never see it.
- **Links open in Miolo.** Use `<a href>` or `props.open(url)`: the page opens in Miolo's browser, and a right
  click offers the owner's own browser; `props.open(url, { isExternal: true })` opens the owner's browser
  directly. Links inside a sandboxed iframe (a mail's body) need `allow-popups` on the iframe and
  `target="_blank"` on the link. Never copy a link instead, and never `window.open`.
- **No row of equal cards.** A row of same-size stat cards with an icon tile each is the default look of every
  dashboard. Attach figures to their entity; when entity cards do share a row, never leave one alone on a line.
- **One line per item.** A mark, the name, the one value that matters, the time; what needs the owner first and
  in full, what is fine packed small or folded ("4 others fine"). Unread or waiting in bold. Today's items show the time, older ones "yesterday" or "23 Nov". Choosing an item opens
  it beside the list, not in a new view.
- **Say how often it reads outside.** A module that reads a mailbox, a service or an API sets `refresh` in
  `module.ts` to the minutes the owner chose. Miolo then refreshes the card, the Board's data and the
  events together on that time, shows it in the space's settings and gives the space a Refresh now button.
  So the module keeps no timer or long cache of its own, and draws no refresh button.
- **Notes come in groups.** When the owner's notes have areas (projects, people, a folder, a tag), give each
  note its `group`, and a `tone` when the source has a colour for it, so the brain map shows each area in its
  colour. Never add one point per area just to cluster them.
- **Offer the events the owner would react to.** A module that watches something that changes (mail,
  tickets, PRs, a calendar) has `events.ts` with the few kinds the owner would want a workflow to start on,
  named as they would say it ("Mail arrived", "Ticket assigned to you"), each event's `text` holding what a
  bot needs to act without opening the service.
- **Never a click that does nothing.** Every click answers at once: the item opens, a spinner or skeleton
  shows while it loads, a short note says what happened ("Archived"). Load the first items before they are
  clicked.

## The card and the mini Board

- **The card** on the home screen has one shape for every space: the icon, the space's name and one
  line. That line is the one fact the owner wants at a glance ("3 to review", "73 unread"), never a
  description of the space. Its state calls the owner (`needs-you`) only when something waits for them.
- **The mini Board** opens from the card. It is small (300 px wide), in the space's direction: the state line
  and the few rows that matter most, each one click from the Board, and at most one or two actions.

## Check before you show it

Look at the pictures from space_look (every tab, and the phone width: it takes `tab`, `width` and `click`) and go
through this list. Fix every "no" before you tell the owner it is ready.

1. Does every button and link do what it says? Run each tool a button calls that only reads, check each link's
   address, give every tool with `writes` its `ask`, and no `writes` on a tool that only saves what the owner typed, and say which actions you could not try without changing the
   owner's data.
2. Can the state be read in three seconds, before any small text? Is there one hero, within the visual budget,
   and does what needs the owner come first? Does every entity have its icon and every gauge its unit and scale?
   Is the material there (depth, light or contour), not flat fills and hairlines?
3. Hide the space's name: could this Board belong to any space? If so, go back to its world.
4. Go through `miolo-taste/signs.md`: name every sign you see and where, and fix it. Is the frame Miolo's (34/26/18
   px, pills, rounded cards, no straight-line page)?
5. Does the Board fill its width, with one header and no title repeated from the title bar?
6. Is every state named and coloured, and can every text, mark and icon be read against its ground?
7. Does every region draw loading, empty and error, each saying what to do?
8. Is anything cut, overlapping or wrapped one word per line at 360 px?
