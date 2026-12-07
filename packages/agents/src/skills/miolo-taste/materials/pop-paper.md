# Pop paper

Warm paper, flat saturated colour, a thick curved ink contour with a hard offset shadow, and one oversized
lead. It reads like a bright magazine pasted up by hand: size says what matters, colour says which section.
Light ground in either Miolo theme.

**Suits:** news, feeds, reading lists, podcasts, newsletters, anything chosen and read. **Hero:** the lead
item, two columns and two rows wide, in its section's full colour.

Picture: `pop-paper.jpg` (a week of podcasts, sample data).

## Variables

```css
.board {
  --background: oklch(97.5% 0.025 85); --surface: oklch(100% 0 0); --ink: oklch(17% 0 0);
  --foreground: var(--ink); --text-secondary: oklch(36% 0 0); --text-muted: oklch(46% 0 0);
  --border: var(--ink); --contour: 2.5px; --lift: 5px;
  --cat-1: oklch(54% 0.25 293); --cat-2: oklch(66% 0.19 45); --cat-3: oklch(58% 0.15 240);
  --cat-4: oklch(58% 0.21 15); --cat-5: oklch(60% 0.15 155);
  --font-body: "Libre Franklin", system-ui, sans-serif;
}
```

## Effects, and where

- **Contour:** every card, pill and tab has `var(--contour) solid var(--ink)` and keeps Miolo's radius. The
  card gets `box-shadow: var(--lift) var(--lift) 0 var(--ink)`; pills and tabs a smaller 3 px lift.
- **Flat colour:** a card is filled with its section's colour at 14% on white
  (`color-mix(in oklab, var(--cat) 14%, white)`); the lead is the full colour with white text. No gradients,
  no soft shadows, no texture.
- **Section tag:** a small pill in the full section colour, white text, uppercase with light tracking
  (`.05em`), the only uppercase on the Board.
- A pressed tab is ink-filled with paper text; hover lifts by 1 px.

## Type

Libre Franklin throughout. Board title 900 at 40–44 px, tracking −0.03em. The lead's headline 900 at 30–36 px,
line height 1.1. A card's headline 700 at 17–18 px. Body 400 at 13.5 px in `--text-secondary`. Source and time
12 px `--text-muted`. Numbers (counts, a match score) 700 tabular.

## The instrument

The **size of the card** is the instrument: relevance decides span (lead 2×2, a strong one 2×1, the rest
1×1). Section counts are pills beside the title ("AI 17"). A match or relevance score sits top right of each
card as a figure with its unit ("92% match").

## Do-nots

- No soft drop shadows, glass, gradients or glows: the shadow is hard ink.
- No emoji as icons: actions are pills with a word and, when needed, a Lucide icon in ink.
- No second hero: only the lead is full colour.
- Never thin hairline cards: a card without its contour is a sign the material was lost.

## Build hint

```css
.board { background: var(--background); color: var(--ink); font: 13.5px/1.45 var(--font-body); padding: 28px clamp(14px, 3vw, 40px); }
.title { font-size: clamp(32px, 4vw, 44px); font-weight: 900; letter-spacing: -.03em; margin: 0; }
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); grid-auto-flow: dense; gap: 16px; }
.item { --cat: var(--cat-1); display: flex; flex-direction: column; gap: 8px; padding: 16px 18px;
  background: color-mix(in oklab, var(--cat) 14%, white); border: var(--contour) solid var(--ink);
  border-radius: var(--radius-panel); box-shadow: var(--lift) var(--lift) 0 var(--ink); }
.item.lead { grid-column: span 2; grid-row: span 2; background: var(--cat); color: white; }
.item h3 { margin: 0; font-size: 17px; font-weight: 700; line-height: 1.2; }
.item.lead h3 { font-size: clamp(26px, 2.6vw, 34px); font-weight: 900; line-height: 1.1; }
.tag { align-self: flex-start; padding: 2px 9px; border-radius: 999px; background: var(--cat); color: white; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; }
.lead .tag { background: white; color: var(--cat); }
.act { padding: 4px 12px; border: 2px solid var(--ink); border-radius: 999px; background: white; font-weight: 700; font-size: 12px; }
.act.primary { background: var(--ink); color: white; }
@media (max-width: 600px) { .item.lead { grid-column: auto; grid-row: auto; } }
```
