---
name: miolo-taste
description: "How a Miolo Board, mini Board, card, mock or artifact should look: Miolo's fixed rounded frame, a five-line direction (subject, the owner's first question, the hero object, density, material), a visual budget for the first screen, type roles with a readout for the hero figure, one precise instrument per thing, a material recipe that gives the cards depth, light or contour, and the rendered picture checked against the signs. Read it before you design or change a module's views, a mock of a space, or an artifact."
---

# Miolo taste

A good Board is a few soft objects, each telling one story, with one of them clearly the most important. The
cards feel made of something: lit from above, glowing where something is live, or cut from bright paper with
a bold edge. The numbers are precise and quiet; the words are plain. The owner knows in three seconds whether
anything needs them, and which thing it is.

A Board fails in two opposite ways: flat and generic (a row of equal figures, lists, straight lines, no
material), or loud and literal (speedometers, red tiles, a costume of the subject). Both come from drawing
before deciding what the one object is.

The home screen stays calm: home cards keep Miolo's own look. A space's direction shows on its Board and its
mini Board.

## Rules that win over everything else

1. **Real data in a live space; labelled sample data in a mock.** A live space shows only what a source gave:
   never an invented number, name or trend. When a source has not answered, say so in one quiet line ("No
   answer since 14:02"), never a guessed "off". A mock is full of realistic sample data, marked "Design
   preview · sample data".
2. **Only what the owner asked for.** Suggest a figure, chart or panel with a question; never add it unasked.
3. **Plain words.** Headings name the thing and its count ("Needs you · 1"), buttons are a verb ("Restart",
   "See proposal"), times are exact ("since 14:02"). No hype words. Write in the owner's language.
4. **Nothing cut.** Every view works at 360 px (the phone and the narrow pane) and wide. Long names end with an
   ellipsis on one line; numbers never wrap.
5. **Quiet motion.** Hover brightens; a light blinks only when something is live right now.

## 1. The frame is Miolo's, always

A direction never changes these. They are what makes a Board feel like Miolo and not a web page.

- **Shapes.** The Board is a 34 px shell (`--radius-surface`). Miolo clips the Board to that shell, so its outer element
  paints the material's ground edge to edge and needs no radius of its own. Cards are 26 px (`--radius-panel`). Controls are
  18 px (`--radius-control`). State and actions are pills (`--radius-pill`). An element inside a card follows
  inner radius = outer radius − padding (a 26 px card with 14 px padding holds 12 px wells).
- **Grouping is by rounded cards.** A card holds one thing: a device, a story, the month, a queue. Straight
  lines are allowed only *inside* a card: a chart, a scale, a row separator, an alignment rule. A page is never
  built from hairline seams, a grid of boxes or rules between regions.
- **Surfaces in three steps:** the ground, the card one step up, a well one step down or up for wells, inputs
  and pills. Air between cards (12–16 px), air inside (14–20 px), more air around the page (24–40 px).
- **Icons:** one family, Lucide (the kit's icons; in a mock, draw them as inline SVG: 24 viewBox, 2 px stroke,
  round caps, no fill). Every physical thing or entity gets a recognisable icon: a laptop for a Mac, a
  circuit board for a Pi, a printer, a TV, a bank, a newspaper. **A glowing dot says state, never identity.**
  No emoji as icons.
- **Controls:** compact pills, sentence case, a verb. Selection is a soft fill, never a bright outline.

## 2. A direction, inside the frame

Before the mock, write these five lines in your plan:

- **Subject:** what the space is for.
- **First question:** what the owner wants to know in the first three seconds ("does any machine need me?",
  "what happened today that I care about?", "how much is left this month?").
- **Hero object:** the one thing that dominates and answers that question. Name it as an object, not a
  layout: "one card per device, each with one ring", "the lead story, twice the size of the rest", "this
  month's balance, set huge, with one share bar", "the latest pieces as thumbnails".
- **Density:** airy (a few big objects), balanced, or dense (a table to compare).
- **Material:** one recipe from `materials/` (section 6), or a new one written the same way.

Then a character in two or three concrete words ("watchful, warm, exact"). Never "clean", "modern", "sleek",
"minimal" or "premium": they describe every template.

**A direction chooses** the palette, the type roles, the one instrument and its material. **It never chooses**
the radius, the page geometry or the controls; section 1 owns those. The owner's words win: "like Notion",
"darker", "our colours" replace the material's palette, never the frame.

## 3. The visual budget for the first screen

What shows before any click or scroll:

- **One hero**, by size and colour. Only one thing on the screen is big and bright.
- **One urgent-action region**, when something needs the owner: one rounded card, each item one line with its
  action. When nothing needs them, a calm line says so.
- **A compact overview per entity:** one main reading, up to four facts, one small history mark (a 12-bar
  microhistory, a short line). Its few services or parts as pills, at most three or four.
- **Everything else folds.** Deeper diagnostics, full logs, processes, healthy lists and old events go behind
  a click on the entity, a tab, or "3 more". A short recent log (three to five lines) is fine under the cards.
- **No row of three to five equal figures** unless the owner's task is to compare exactly those figures. A
  figure belongs to the thing it measures, inside its card.
- **Count before showing.** Count the competing regions on the first screen. More than five, or a second
  thing as big as the hero, means cut. If the owner has to read more than one screen to know what needs them,
  cut.

Compose around the subject's entities. Attach each reading, state and action to the entity it belongs to. A
thing that is idle or not set up is drawn muted, with its honest state ("not paired yet"), not hidden and not
dressed as healthy.

## 4. Type that reads as advanced

- **Words:** one compact sans: Geist, unless the material names another family from Miolo's font set
  (`module_examples` lists them; name one in CSS and it loads, offline). Body 13–14 px, line height 1.4.
- **Figures:** every measurement in tabular numerals (`font-variant-numeric: tabular-nums`), the unit smaller
  and muted beside the number, decimals aligned.
- **Mono** (`--font-mono`, Geist Mono) only for values an instrument wrote (a reading in a fact list, a
  timestamp in a log) and for logs, hosts, paths and ids. Never for labels, names, headings or prose.
- **The readout role** is the hero figure: `--text-readout` size, weight 600, tracking −0.03em, line height 1,
  tabular. One per screen (or one per entity inside its instrument, smaller: `--text-readout-sm`).
- **Weights:** 400 for text, 500 for names and labels, 600 only for the readout and an entity's name. A
  pop material may go heavier on headlines (800–900); it says so.
- **Labels:** sentence case, 11–12 px, `--text-muted` at full contrast. No wide-tracked uppercase headings;
  a small tag (a category pill) may be uppercase with light tracking when the material names it.
- **Three sizes plus the readout** per screen is plenty.

## 5. Instruments: one per thing, always with its scale

Draw the reading that matters with one instrument that fits it; write the rest as aligned facts.

| The data | Its instrument |
|---|---|
| A share of a whole (disk used, battery, a job done) | a ring (a conic gradient with an inner well, or the kit's `Gauge`) with the value and what it measures inside |
| A reading with a limit that is not a percentage (°C, GB free) | a ring whose scale is stated (`47° of 85°`) or the figure large with a threshold mark; the unit always shown |
| A reading over time | a microhistory: 12 small bars or a short line, tinted with the thing's state colour, the latest at the right |
| Progress (a print, a download) | the ring or a bar with the percentage **and** the time left |
| Parts of a whole (where the money went) | one share bar split in a few named colours, with its legend |
| Budget against limit, per kind | thin budget bars with `used / limit`, over the limit in the danger colour |
| A run of past results (backups, builds) | a strip of small lamps, the latest at the right |

Every ring and gauge **states its unit, its scale, its threshold and its time**, in the instrument or right
under it. A percentage ring for a temperature is a lie unless the scale is written. **One instrument per
entity**, never two dials on one card. No needles, ticks for their own sake, bezels, screws or speedometer
faces: an instrument is a precise reading, not a costume.

In a mock the kit's components do not run, so draw them: a ring as
`background: conic-gradient(var(--c) calc(var(--p) * 1%), var(--well) 0)` with an inner circle on top; a
microhistory as a flex row of 12 `<i>` with heights in percent; a share bar as a flex row of coloured spans;
a line as an SVG polyline with its last point marked. The build then uses `Gauge`, `Sparkline`, `UsageMeter`
and `BarChart`, or keeps the drawn version when it carries the material better.

## 6. Material: what the cards are made of

Read `materials/INDEX.md` beside this file with the read tool (no shell command is needed for any file of this
skill), choose the recipe that fits the subject's world, and read its file and look at its picture. A recipe
gives the variables, the effects allowed and where, the type pairing, its one instrument and its do-nots. The
picture beside each recipe shows the balance of depth, colour and density; take its material, never its
layout or its subject.

Effects are judged by their purpose, not their CSS name (`signs.md` has the full list):

- **Expected when the material names it:** a low-contrast vertical gradient within a card; a very faint
  texture clipped to a card; a small halo on a live state light; a gradient inside a physical progress or
  instrument; a bold curved contour with an offset shadow; a soft shadow that says "this card is above".
- **Never:** full-page colour fog, glowing card borders, gradient headline text, halos on every control,
  texture over prose, fake hardware, an effect that makes health or failure ambiguous.

A Board with no material at all (flat fills, unlit dots, solid bars, hairlines) is as much a failure as a
costume. When a recipe names an effect, draw it.

**Colour has jobs.** State colours (`--success`, `--warning`, `--danger`) mean state only; a device's colour
is never its health. Category colours (a news section, a spending kind) stay the same everywhere they appear.
The hero gets the strongest colour; the chrome stays neutral.

## 7. The quality bar, in a few lines

Aim for the level of the best product teams, translated into Miolo's frame:

- **Apple:** calm hierarchy, honest status words, small type that stays legible, one reading per widget.
  Not: macOS window chrome, blur everywhere.
- **Arc:** soft enveloping surfaces, personable colour that belongs to one space, continuity between areas.
  Not: a whole page washed in colour.
- **Raycast:** crisp one-line rows, compact pills, selection as a soft fill, instant feedback. Not: glass for
  its own sake.
- **Geist (Vercel):** numeric discipline, one series lit and the rest dim, the anomaly marked in the chart,
  each border drawn once. Not: the black-and-white SaaS stat-card kit.
- **Fluent:** depth that explains overlap and selection; materials with a stated purpose. Not: acrylic on
  every panel.
- **Material 3:** colour roles instead of raw hues, large rounded shapes, adaptive layout. Not: its universal
  component silhouette.

## 8. Mocks and artifacts

- A mock of a space is hand-written HTML and CSS in its direction: the Board inside a 34 px shell with the
  space's name line, then the mini Board (300 px wide, only when the owner wants one) and the home card (Miolo's look: icon, name, one line).
  Set the variables and the background on the outer element; name the material's fonts in CSS.
- Use the artifact kit's `m-*` classes only where they fit the material; they are a fallback for quick
  artifacts, not the look of a space.
- Under the mock, one strip of the real states (loading as skeleton rows, empty with its action, error with
  its fix), small.
- Beside the mock, **one alternative** as a swatch and a title (its material, two colours, its hero), so the
  owner can say "the other one" without a second mock.
- Other artifacts (a report, a chart, a plan) use the blocks and Miolo's look unless they belong to a space
  with a direction.

## 9. Check the picture, not the code

After `artifact_get` (a mock) or `space_look` (a Board), look at the picture:

1. **The three-second test.** Cover the small text. Can you tell what needs the owner, and which thing?
2. **The budget.** Count the regions on the first screen; one hero; nothing as big as it; no equal-figure row.
3. **The material.** Put the picture beside the recipe's picture. Are the cards lit, lit where live, or
   contoured as the recipe says? Flat fills and unlit dots mean the material was lost: draw it.
4. **Identity and scale.** Every entity has its icon; every ring names its unit, scale and time.
5. **`signs.md`.** List each sign you find and where; fix them all.
6. **Phone width and every tab** (`space_look` takes `tab`, `width` and `click`).
7. **Name-cover test.** Hide the space's name: could this Board belong to any space? Go back to the hero.

Fix and look again; at most three renders per round, then say plainly what is still open.
