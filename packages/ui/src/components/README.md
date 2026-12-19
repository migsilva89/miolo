# `@miolo/ui` for modules

What a module's card, Board, mini Board and drawn results may use. Every runtime export of
`packages/ui/src/entry.browser.ts` has a section here; the module-building bot reads it through
`module_examples`, and an export without a section is listed as "no notes yet", so the list cannot
drift from the package.

Import from `@miolo/ui` only; Miolo hands the page's own copy to every module. Style with a
`<name>.module.css` next to the component and Arc's CSS variables (`--space-3`, `--text-sm`,
`--text-secondary`, `--radius-md`…).

### GlassCard

The card on the home screen: icon, title, one line of reason, coloured by level. A module's
`card.tsx` is usually only this.

```tsx
<GlassCard icon="⏰" level={state.level} reason={state.reason} title={label} onOpen={onOpen} />
```

### Button

A button. `variant`: primary, secondary, ghost, danger; `size`: sm, md, lg; `loading` shows a spinner.

```tsx
<Button size="sm" variant="secondary" onClick={() => void run('my_tool')}>Refresh</Button>
<Button size="sm" onClick={() => void run('my_archive', { id }, { expect: [{ op: 'remove', list: 'rows', match: { id } }] })}>Archive</Button>
```

### Input

A labelled text field; `description` under it, `error` in red.

```tsx
<Input label="City" value={city} onChange={(event) => setCity(event.target.value)} />
```

### SegmentedControl

Tabs as one pill: `options` of `{ value, label }`, the chosen `value`, `onValueChange`.

```tsx
<SegmentedControl label="View" options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} value={view} onValueChange={setView} />
```

### Skeleton

A grey placeholder while data loads: `lines`, `avatar`, a `label` for screen readers.

```tsx
<Skeleton label="Loading" lines={3} />
```

### Tooltip

Text shown on hover over one element: `content`, `side` (top, bottom, left, right).

```tsx
<Tooltip content="Last read 5 minutes ago"><span>5 min</span></Tooltip>
```

### TextShimmer

Text that shimmers while something runs.

```tsx
<TextShimmer>Reading the feed</TextShimmer>
```

### Gauge

One value on a dial, with an optional `tone` (accent, success, warning, danger) or `thresholds`.

```tsx
<Gauge label="Disk" value={91} max={100} detail="91% used" tone="warning" />
```

### Sparkline

A small line of recent numbers, with the current `value` and a `change`.

```tsx
<Sparkline label="Stars this week" data={[3, 5, 4, 8]} value="8" change="+4" tone="success" />
```

### BarChart

Bars by category: `data` of `{ key, label, value }`, a `label` and a `period`.

```tsx
<BarChart label="Spending" period="This month" unit="€" data={[{ key: 'food', label: 'Food', value: 320 }]} />
```

### LineChart

Lines over time: `data` of `{ key, label, values: { [seriesKey]: number } }` and `series` of `{ key, label }`.

```tsx
<LineChart label="Temperature" unit="°C" series={[{ key: 'tokyo', label: 'Tokyo' }]} data={[{ key: '1', label: 'Mon', values: { tokyo: 18 } }]} />
```

### DonutChart

Parts of a whole: `data` of `{ key, label, value }`, a `label`.

```tsx
<DonutChart label="Time" unit="h" data={[{ key: 'work', label: 'Work', value: 6 }, { key: 'rest', label: 'Rest', value: 2 }]} />
```

### UsageMeter

How much of a limit is used, in coloured `segments` of `{ id, label, value }`.

```tsx
<UsageMeter label="Storage" limit={100} unit="GB" segments={[{ id: 'photos', label: 'Photos', value: 40 }]} />
```

### ActivityHeatmap

A year of days coloured by count: `days` of `{ date: 'YYYY-MM-DD', count }`, a `label` and a `period`.

```tsx
<ActivityHeatmap label="Runs" period="2026" days={[{ date: '2026-11-16', count: 1 }]} />
```

### ModuleIcon

A module's icon (an emoji or an inline SVG) at a `size`.

```tsx
<ModuleIcon icon="⏰" name="Clock" size={20} />
```

### DropdownMenu

A menu from one button: `label`, `items` of `{ label, onSelect }`.

```tsx
<DropdownMenu label="Sort" items={[{ label: 'Newest', onSelect: () => setSort('new') }]} />
```

### Dialog

A modal window, used by Miolo itself; a module's Board already sits in one, so a module rarely needs it.

### DialogClose

Closes the surrounding `Dialog`.

### DialogContent

The body of a `Dialog`.

### Popover

A small floating panel next to an anchor; `PopoverTrigger` opens it and `PopoverContent` holds it.

### PopoverAnchor

Where a `Popover` points when the trigger is elsewhere.

### PopoverClose

Closes the surrounding `Popover`.

### PopoverContent

The panel of a `Popover`.

### PopoverTrigger

The element that opens a `Popover`.

### BotFace

A bot's face, used by Miolo for bots; modules rarely need it.

### COLOR_BY_ID

The colours of bot faces, by id; Miolo's own.

### ProviderLogo

The logo of a model provider; Miolo's own.

### motionTokens

Shared motion values (durations, springs, easings) for components animated with `motion`.

### PortalContainer

Miolo's own: the window sets it around a Board so tooltips, popovers, menus and dialogs carry the Board's
direction (its `data-style` and variables). A module never uses it; set the direction on the Board's root and its
popovers follow.
