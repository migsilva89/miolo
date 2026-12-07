# Studio wall

A charcoal wall where the work itself is pinned up: thumbnails are the hero, each with a small status tag and
its length or count. Numbers and tables step back; the pieces carry the colour.

**Suits:** media, video, photos, 3D models, designs, drafts, anything made. **Hero:** the latest pieces as a
row or grid of thumbnails, the one that waits for the owner outlined in the accent.

Picture: `studio-wall.jpg` (a photo studio's shoots, sample data).

## Variables

```css
.board {
  --background: oklch(15.5% 0.003 60); --surface: oklch(20% 0.004 60); --surface-raised: oklch(23.5% 0.004 60); --well: oklch(27% 0.004 60);
  --foreground: oklch(96% 0.003 60); --text-secondary: oklch(78% 0.005 60); --text-muted: oklch(64% 0.006 60);
  --border: oklch(28% 0.004 60);
  --accent: oklch(80% 0.15 160); --waiting: oklch(84% 0.13 85); --done: oklch(79% 0.14 160); --draft: oklch(76% 0.08 260);
  --font-body: "Geist", system-ui, sans-serif;
}
```

## Effects, and where

- **Thumbnails:** a 16:10 well, radius `calc(var(--radius-panel) - 10px)`, the image covering it. With no image
  (a mock, a missing file), a soft two-stop gradient in the project's colour with the kind's Lucide icon
  centred at 40% opacity; never a grey box.
- **Badges on the thumbnail:** duration or count bottom right on `oklch(0% 0 0 / .6)` with a 6 px blur, 11 px
  tabular; status tag top left as a pill ("Draft", "Waiting for you", "Done").
- **The waiting piece:** a 2 px accent ring outside the thumbnail (`outline: 2px solid var(--accent);
  outline-offset: 2px`), the only outline on the Board.
- Cards: `--surface` with a 1 px `--border` and a soft top-light gradient (`oklch(100% 0 0 / .03)` to
  transparent).

## Type

Geist. Piece title 13 px 500 on one line, project and date 11.5 px muted under it. Small counts 26–30 px 600
tabular with their label under. A compact project table: 13 px rows, 40 px high, colour dot per project.

## The instrument

The **thumbnail grid**: the latest 6–8 pieces, filter pills above it (All, Video, Image, Audio). A thin
progress bar under a piece that is being made, with "3 of 5".

## Do-nots

- No KPI row above the wall: two or three small counts may stack in a narrow column beside it.
- No grey placeholder boxes; no stock photos.
- The project table is second, never the hero.

## Build hint

```css
.board { background: var(--background); color: var(--foreground); font: 13px/1.4 var(--font-body); }
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr)); gap: 12px; }
.piece { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.thumb { --c: var(--draft); position: relative; aspect-ratio: 16 / 10; border-radius: calc(var(--radius-panel) - 10px);
  background: linear-gradient(140deg, color-mix(in oklab, var(--c) 55%, black), color-mix(in oklab, var(--c) 22%, black)); display: grid; place-items: center; overflow: hidden; }
.thumb svg { width: 28px; height: 28px; opacity: .4; stroke: white; fill: none; stroke-width: 2; }
.thumb .len { position: absolute; right: 6px; bottom: 6px; padding: 2px 6px; border-radius: 999px; background: oklch(0% 0 0 / .6); backdrop-filter: blur(6px); font-size: 11px; font-variant-numeric: tabular-nums; }
.thumb .tag { position: absolute; left: 6px; top: 6px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 500; background: color-mix(in oklab, var(--s) 24%, black); color: var(--s); }
.piece.waiting .thumb { outline: 2px solid var(--accent); outline-offset: 2px; }
.piece b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
```
