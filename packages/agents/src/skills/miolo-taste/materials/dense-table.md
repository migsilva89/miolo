# Dense table

Compact rows, one trend chart and precise numerals, inside soft dark cards. For when the owner's task is to
compare many similar things. Density is the design: the rows are tight and aligned, the chart is the one
picture, and one column is lit.

**Suits:** apps, repositories, packages, servers in a fleet, sales by product, any comparison. **Hero:** the
trend chart over the table, one series lit and the rest dim; or the table itself, sorted by what needs the
owner.

Picture: `dense-table.jpg` (a set of open-source packages, sample data).

## Variables

```css
.board {
  --background: oklch(16% 0.003 250); --surface: oklch(20% 0.004 250); --surface-raised: oklch(23% 0.004 250); --well: oklch(26% 0.004 250);
  --foreground: oklch(95% 0 0); --text-secondary: oklch(77% 0.005 250); --text-muted: oklch(63% 0.006 250);
  --border: oklch(27% 0.004 250); --border-subtle: oklch(23.5% 0.004 250);
  --lit: oklch(78% 0.12 240); --dim: oklch(48% 0.01 250); --good: oklch(79% 0.14 160); --bad: oklch(71% 0.155 15);
  --font-body: "Geist", system-ui, sans-serif; --font-mono: "Geist Mono", ui-monospace, monospace;
}
```

## Effects, and where

- **Cards:** `--surface`, 1 px `--border`, a soft top-light gradient (`oklch(100% 0 0 / .025)` to transparent).
- **The chart:** an area under the lit series fading from `--lit` at 28% to transparent; dim series as 1.5 px
  lines in `--dim`; faint horizontal grid lines in `--border-subtle`; the last point marked with its value.
  An anomaly is a soft `--bad` band behind the period, not a red line.
- **Rows:** 38–42 px, split by `--border-subtle` rows inside the card; hover a `--surface-raised` fill; the
  chosen row a soft fill, never an outline.

## Type

Geist 13 px for names; numbers in tabular figures right aligned, the column head 12 px muted sentence case.
Ids, versions and hosts in Geist Mono 12 px. A small stat column beside the chart: three figures at most,
each 22 px 600 with its change (good or bad colour) under it.

## The instrument

**One** trend chart (a line or bars over 30 days) and, in the table, at most one tiny instrument per row in
one aligned column (a 60 px sparkline or a thin bar).

## Do-nots

- No equal stat cards row; the stat column is narrow and stacked beside the chart.
- No zebra stripes, no vertical rules between columns.
- Never more than one coloured column; status is a dot plus a word.

## Build hint

```css
.board { background: var(--background); color: var(--foreground); font: 13px/1.4 var(--font-body); }
.card { padding: 16px 18px; border: 1px solid var(--border); border-radius: var(--radius-panel);
  background: linear-gradient(180deg, oklch(100% 0 0 / .025), transparent 30%), var(--surface); }
.table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.table th { padding: 0 10px 8px; color: var(--text-muted); font-size: 12px; font-weight: 500; text-align: left; }
.table td { height: 40px; padding: 0 10px; border-top: 1px solid var(--border-subtle); white-space: nowrap; }
.table td.num, .table th.num { text-align: right; }
.table tr:hover td { background: var(--surface-raised); }
.mono { font-family: var(--font-mono); font-size: 12px; color: var(--text-secondary); }
.chart .area { fill: url(#lit-fade); } .chart .lit { stroke: var(--lit); stroke-width: 2; fill: none; } .chart .dim { stroke: var(--dim); stroke-width: 1.5; fill: none; }
```
