# Soft planes

Pale, slightly tinted translucent layers stacked on a light canvas, like sheets of frosted paper. The calendar
or the list is the hero; the only accent is today, or the one item that needs the owner. Friendly, roomy,
quiet.

**Suits:** mail, an agenda, a family week, tasks, bookings, anything organised by time. **Hero:** the week or
the day as a large rounded plane, today lifted and in the accent.

Picture: `soft-planes.jpg` (a family week, sample data).

## Variables

```css
.board {
  --background: oklch(97% 0.012 250); --surface: oklch(100% 0 0 / .72); --surface-raised: oklch(100% 0 0 / .9);
  --well: oklch(94% 0.014 250);
  --foreground: oklch(22% 0.02 260); --text-secondary: oklch(42% 0.02 260); --text-muted: oklch(52% 0.02 260);
  --border: oklch(90% 0.015 250); --border-subtle: oklch(93% 0.012 250);
  --accent: oklch(56% 0.19 265); --accent-soft: oklch(92% 0.05 265);
  --tone-1: oklch(60% 0.15 165); --tone-2: oklch(62% 0.17 35); --tone-3: oklch(58% 0.17 320);
  --font-body: "Figtree", system-ui, sans-serif;
}
```

## Effects, and where

- **Planes:** `--surface` over the canvas, a 1 px `--border`, and a soft lift
  (`0 1px 2px oklch(30% 0.03 260 / .05), 0 8px 24px oklch(30% 0.03 260 / .06)`). A plane inside a plane is one
  step whiter.
- **Today:** the accent at full on the date numeral and a `--accent-soft` fill on its column; a thin accent
  line marks "now" in the day.
- **Events** are rounded chips in their person's or calendar's tone at 14% with a 3 px left mark in the full
  tone. One tone per person or calendar, kept everywhere.
- The canvas may carry one very faint diagonal wash in two neighbouring hues (2–3% chroma); never a coloured
  page.

## Type

Figtree 400 and 500 (Geist works too). The week's numerals 22–26 px 500, today's in the accent. Event titles
13 px 500 on one line, time in tabular 12 px muted. Section labels 12 px 500 sentence case.

## The instrument

The calendar grid itself: seven columns (or the day's hours), each event a chip placed by time. The past is
dimmed to 55%; today and next come first in a list view.

## Do-nots

- No heavy borders or dark headers on the calendar; the planes and the accent do the work.
- No accent on more than today and the one thing that needs the owner.
- No dark ground: this material stays light in either Miolo theme.

## Build hint

```css
.board { background: linear-gradient(135deg, oklch(97% 0.016 250), oklch(97.5% 0.014 300)); color: var(--foreground); font: 13px/1.4 var(--font-body); }
.plane { padding: 18px 20px; border: 1px solid var(--border); border-radius: var(--radius-panel); background: var(--surface);
  box-shadow: 0 1px 2px oklch(30% 0.03 260 / .05), 0 8px 24px oklch(30% 0.03 260 / .06); backdrop-filter: blur(12px); }
.week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
.day { display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: calc(var(--radius-panel) - 10px); min-height: 160px; }
.day.today { background: var(--accent-soft); }
.day .num { font-size: 24px; font-weight: 500; font-variant-numeric: tabular-nums; }
.day.today .num { color: var(--accent); }
.day.past { opacity: .55; }
.event { --t: var(--tone-1); padding: 5px 8px; border-radius: 10px; border-left: 3px solid var(--t);
  background: color-mix(in oklab, var(--t) 14%, white); font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (max-width: 720px) { .week { grid-template-columns: 1fr; } .day { min-height: 0; } }
```
