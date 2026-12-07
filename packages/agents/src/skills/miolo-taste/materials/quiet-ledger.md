# Quiet ledger

Calm dark neutrals, one very large figure that answers the period, and one multicolour share bar beneath it.
Everything else is small, aligned and quiet, like a well-kept account book. The colour lives in the one
figure (good or bad news) and the share bar's few parts.

**Suits:** money, budgets, a fund, subscriptions, any "how much is left" question. **Hero:** the period's
figure (what is left, saved or owed), set huge, with one share bar.

Picture: `quiet-ledger.jpg` (a holiday fund, sample data).

## Variables

```css
.board {
  --background: oklch(15% 0 0); --surface: oklch(19.5% 0 0); --surface-raised: oklch(22.5% 0 0); --well: oklch(27% 0 0);
  --foreground: oklch(96% 0 0); --text-secondary: oklch(78% 0 0); --text-muted: oklch(64% 0 0);
  --border: oklch(27% 0 0); --border-subtle: oklch(24% 0 0);
  --good: oklch(79% 0.15 155); --bad: oklch(71% 0.16 20); --attention: oklch(84% 0.13 85);
  --part-1: oklch(62% 0 0); --part-2: oklch(84% 0.13 85); --part-3: oklch(79% 0.15 155); --part-4: oklch(74% 0.12 260);
  --font-body: "Geist", system-ui, sans-serif;
}
```

## Effects, and where

- **Cards:** `--surface` with a 1 px `--border` and a whisper of depth: `linear-gradient(180deg,
  oklch(100% 0 0 / .025), transparent 40%)` over the fill. No texture.
- **The share bar:** 10–12 px high, fully rounded, its parts flush with a 2 px gap; a legend of coloured dots
  under it with each part's name and amount.
- **The hero figure** in `--good` when the news is good and `--bad` when it is not; no glow, no gradient text.
- A pill for the urgent item ("Needs you · 2 bills") in `--attention` at 18% with the colour as text.

## Type

Geist. The readout: 72–96 px, weight 600, tracking −0.04em, tabular, the currency smaller (0.6×) and in the
same colour. Under it one line in `--text-secondary` saying what it is ("left this month · 4 days to payday").
Small facts: label 12 px muted, value 22–26 px 600 tabular, a one-line note under it. Amounts in lists right
aligned, tabular, two decimals.

## The instrument

One share bar under the hero. In a "where it went" card, thin budget bars (6 px, rounded) with
`used / limit` right aligned; a bar over its limit turns `--bad`, its figure too. Nothing else is drawn.

## Do-nots

- No row of equal figure boxes across the top: the hero stands alone; at most four small facts sit to its
  side in a 2×2 group.
- No pie or donut when one share bar says it.
- No red or green on amounts that are neither good nor bad news.
- No charts for a single month unless the owner asked for history.

## Build hint

```css
.board { background: var(--background); color: var(--foreground); font: 13px/1.4 var(--font-body); }
.card { padding: 20px 22px; border: 1px solid var(--border); border-radius: var(--radius-panel);
  background: linear-gradient(180deg, oklch(100% 0 0 / .025), transparent 40%), var(--surface); }
.hero { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 24px; align-items: center; }
.readout { margin: 6px 0 2px; font-size: clamp(64px, 8vw, 96px); font-weight: 600; letter-spacing: -.04em; line-height: 1; font-variant-numeric: tabular-nums; color: var(--good); }
.readout small { font-size: .6em; }
.share { display: flex; gap: 2px; height: 12px; margin-top: 18px; }
.share span { border-radius: 999px; background: var(--c); }
.legend { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 8px; color: var(--text-secondary); font-size: 12px; }
.facts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.fact { padding: 12px 14px; border-radius: calc(var(--radius-panel) - 8px); background: var(--surface-raised); }
.fact b { display: block; font-size: 24px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.budget { display: grid; grid-template-columns: 7rem 1fr auto; align-items: center; gap: 12px; padding: 7px 0; }
.budget i { height: 6px; border-radius: 999px; background: linear-gradient(90deg, var(--c) var(--p), var(--well) 0); }
@media (max-width: 720px) { .hero { grid-template-columns: 1fr; } }
```
