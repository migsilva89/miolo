# Lit graphite

Dark graphite cards that feel like objects lit from above: a soft vertical gradient, a faint scanline clipped
to the card, state lights that glow because they are on, and a ring whose fill is a gradient of the thing's
state colour. Calm neutral ground, so the few lit colours carry meaning.

**Suits:** machines, servers, a home lab, sensors, printers, anything monitored that can be fine, busy or
failing. **Hero:** one card per device or sensor, each with one ring.

Picture: `lit-graphite.jpg` (a greenhouse of sensors, sample data).

## Variables

```css
.board {
  --background: oklch(16.5% 0.004 260); --surface: oklch(21% 0.004 260); --surface-raised: oklch(24% 0.004 260);
  --card-top: oklch(23.5% 0.005 260); --card-bottom: oklch(19.5% 0.004 260); --well: oklch(28% 0.004 260);
  --foreground: oklch(96% 0 0); --text-secondary: oklch(80% 0.005 260); --text-muted: oklch(65% 0.006 260);
  --border: oklch(28.5% 0.004 260); --border-subtle: oklch(25% 0.004 260);
  --success: oklch(79% 0.14 162); --warning: oklch(83% 0.12 78); --danger: oklch(71% 0.155 8); --info: oklch(79% 0.095 236);
  --font-body: "Geist", system-ui, sans-serif; --font-mono: "Geist Mono", ui-monospace, monospace;
}
```

## Effects, and where

- **Card:** `linear-gradient(180deg, var(--card-top), var(--card-bottom))`, a 1 px `--border`, and a one-pixel
  top highlight (`inset 0 1px 0 oklch(100% 0 0 / .045)`). This is what makes it an object.
- **Scanline:** a `::before` on the card only, `repeating-linear-gradient(0deg, transparent 0 3px,
  oklch(100% 0 0 / .018) 3px 4px)`. Barely visible; if you can see it at a glance, it is too strong. Never on
  the ground, never on the alert or the log.
- **State lights:** 8 px dots in the state colour with `box-shadow: 0 0 8px var(--c), 0 0 2px var(--c)`. Only
  the light in the card header and the service pills; a light blinks only while something is happening now
  (printing, syncing).
- **Instrument gradient:** the ring's fill runs from the state colour at 55% to full
  (`conic-gradient(from 0deg, color-mix(in oklab, var(--c) 55%, transparent), var(--c) calc(var(--p) * 1%), var(--well) 0)`).
- **Microhistory:** 12 bars in `color-mix(in oklab, var(--c) 50%, transparent)`, the latest bar in full
  `var(--c)`.
- A physical object may be drawn in the card (a print bed as a small dot grid with the part as a gradient
  block, a tank with its fill level): a gradient inside, never a picture of the device.

## Type

Geist for names and words: device name 14 px 600, facts 12 px. Facts are a two-column list (label left in
`--text-secondary`, value right in `--foreground` 500), the values in Geist Mono with tabular figures. The
ring's readout 17–20 px 600 with its measure in 10 px muted under it. Card-header right side: the device's
role or connection, 11 px `--text-muted`, sentence case.

## The instrument

One ring per card, 76–88 px, with the value and what it measures inside ("96% disk", "24° of 35°",
"62% · 40 min"). The ring's colour is the card's state: success when fine, warning when it needs watching,
danger when failing, info when busy. The card's identity is its icon and name, never its colour.

## Do-nots

- No speedometer, needle, ticks around the ring, bezel or screws.
- No coloured card border, and no full red card: a failing device keeps its graphite card; its light, ring and
  one fact turn danger.
- No glow on text, pills, buttons or borders.
- An idle or unpaired thing is drawn at 55% opacity with its honest state, not hidden.

## Build hint

```css
.board { background: var(--background); color: var(--foreground); font: 13px/1.4 var(--font-body); }
.devices { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 14px; }
.device { position: relative; overflow: hidden; padding: 16px 18px 14px; border: 1px solid var(--border);
  border-radius: var(--radius-panel); box-shadow: inset 0 1px 0 oklch(100% 0 0 / .045);
  background: linear-gradient(180deg, var(--card-top), var(--card-bottom)); }
.device::before { content: ""; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(0deg, transparent 0 3px, oklch(100% 0 0 / .018) 3px 4px); }
.led { width: 8px; height: 8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 8px var(--c), 0 0 2px var(--c); }
.ring { --p: 50; width: 84px; aspect-ratio: 1; flex: none; border-radius: 50%; display: grid; place-items: center; position: relative;
  background: conic-gradient(color-mix(in oklab, var(--c) 55%, transparent), var(--c) calc(var(--p) * 1%), var(--well) 0); }
.ring::after { content: ""; position: absolute; inset: 7px; border-radius: 50%; background: var(--card-bottom); }
.ring > span { position: relative; z-index: 1; text-align: center; font-weight: 600; font-size: 18px; line-height: 1; font-variant-numeric: tabular-nums; }
.history { display: flex; align-items: flex-end; gap: 3px; height: 28px; }
.history i { flex: 1; border-radius: 2px; background: color-mix(in oklab, var(--c) 50%, transparent); }
.history i:last-child { background: var(--c); }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px; background: var(--well); color: var(--text-secondary); font-size: 11px; }
```
