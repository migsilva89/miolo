import { defineCatalog } from '@json-render/core';
import { defineRegistry, JSONUIProvider, Renderer, useBoundProp } from '@json-render/react';
import { schema } from '@json-render/react/schema';
import { artifactComponents } from '@miolo/contracts';
import { ActivityHeatmap, BarChart, DonutChart, Gauge, LineChart, Sparkline, UsageMeter } from '@miolo/ui';
import { CircleAlert, ExternalLink, Info } from 'lucide-react';
import { use, useId } from 'react';
import { ChatMarkdown } from '../chat/chat-markdown';
import { ArtifactChart } from './artifact-chart';
import { ArtifactFigure } from './artifact-figure';
import { ArtifactList } from './artifact-list';
import { ArtifactMermaid } from './artifact-mermaid';
import { ArtifactTabs } from './artifact-tabs';
import { ARTIFACT_CHART_COLORS, ARTIFACT_GAUGE_TONES } from './artifact.constants';
import styles from './artifact.module.css';
import { artifactChartRows, artifactLinkContext, artifactSentiment } from './artifact.utils';
import type { StateStore } from '@json-render/core';
import type { ArtifactSpec } from '@miolo/contracts';

interface ArtifactBlocksHeadingProps {
  text: string;
  level?: '1' | '2' | '3';
}

function ArtifactBlocksHeading({ text, level = '2' }: ArtifactBlocksHeadingProps) {
  if (level === '1') {
    return <h1 className={styles.heading} data-level="1">{text}</h1>;
  }

  if (level === '3') {
    return <h3 className={styles.heading} data-level="3">{text}</h3>;
  }

  return <h2 className={styles.heading} data-level="2">{text}</h2>;
}

const { registry: artifactBlocksRegistry } = defineRegistry(defineCatalog(schema, { components: artifactComponents, actions: {} }), {
  components: {
    Stack: ({ props, children }) => (
      <div
        className={styles.stack}
        data-direction={props.direction ?? 'vertical'}
        data-gap={props.gap ?? 'md'}
      >{children}</div>
    ),
    Grid: ({ props, children }) => (
      <div
        className={styles.grid}
        data-columns={props.columns ?? '2'}
      >{children}</div>
    ),
    Card: ({ props, children }) => (
      <section
        className={styles.card}
        data-tone={props.tone}
      >
        {props.title ? (
          <h3 className={styles.cardTitle}>
            {props.icon ? <span className={styles.tile}>{props.icon}</span> : null}
            {props.title}
          </h3>
        ) : null}
        {props.description ? <p className={styles.muted}>{props.description}</p> : null}
        {children}
      </section>
    ),
    Section: ({ props, children }) => (
      <details className={styles.section} open={props.open ?? true}>
        <summary>{props.title}</summary>
        <div className={styles.stack} data-gap="md">{children}</div>
      </details>
    ),
    Tabs: ({ props, children }) => <ArtifactTabs tabs={props.tabs}>{children}</ArtifactTabs>,
    Separator: () => <hr className={styles.separator} />,
    Heading: ({ props }) => <ArtifactBlocksHeading level={props.level} text={props.text} />,
    Text: ({ props }) => <p className={props.variant === 'muted' ? styles.muted : styles.text}>{props.text}</p>,
    Markdown: ({ props }) => <div className={styles.text}><ChatMarkdown text={props.text} /></div>,
    Badge: ({ props }) => (
      <span
        className={styles.badge}
        data-tone={props.tone}
        data-variant={props.variant ?? 'secondary'}
      >{props.text}</span>
    ),
    Alert: ({ props }) => (
      <div
        className={styles.alert}
        data-variant={props.variant ?? 'default'}
        role="alert"
      >
        {props.variant === 'default' || !props.variant ? <Info size={16} /> : <CircleAlert size={16} />}
        <div>
          <strong>{props.title}</strong>
          {props.description ? <span> {props.description}</span> : null}
        </div>
      </div>
    ),
    KeyValue: ({ props }) => (
      <dl className={styles.list}>
        {props.items.map((item, index) => (
          <div className={styles.row} key={`${item.label}-${index}`}>
            <dt className={styles.muted}>{item.label}</dt>
            <dd className={styles.number}>{item.value}</dd>
          </div>
        ))}
      </dl>
    ),
    List: ({ props }) => <ArtifactList items={props.items} />,
    Status: ({ props }) => (
      <div className={styles.status}>
        <span className={styles.dot} data-state={props.state} />
        <span className={styles.rowText}>
          <strong>{props.label}</strong>
          {props.description ? <span className={styles.muted}>{props.description}</span> : null}
        </span>
      </div>
    ),
    Stat: ({ props }) => (
      <ArtifactFigure
        change={props.change}
        footer={props.hint}
        icon={props.icon}
        label={props.label}
        sentiment={artifactSentiment(props.sentiment, props.trend)}
        tone={props.tone}
        value={props.value}
      />
    ),
    Metric: ({ props }) => (
      <ArtifactFigure
        change={props.change}
        footer={props.context}
        icon={props.icon}
        label={props.label}
        sentiment={artifactSentiment(props.sentiment, props.change?.startsWith('-') ? 'down' : 'up')}
        tone={props.tone}
        value={`${props.prefix ?? ''}${props.value}${props.suffix ?? ''}`}
      />
    ),
    Progress: ({ props }) => (
      <div className={styles.progress}>
        <div className={styles.row}>
          <span>{props.label}</span>
          <span className={styles.meta}>{props.value}%</span>
        </div>
        <span className={styles.track}><span style={{ width: `${props.value}%` }} /></span>
        {props.hint ? <span className={styles.muted}>{props.hint}</span> : null}
      </div>
    ),
    Gauge: ({ props }) => (
      <section className={styles.card}>
        <Gauge
          detail={[props.status, props.description].filter(Boolean).join(' · ') || undefined}
          label={props.unit ? `${props.label} (${props.unit})` : props.label}
          max={props.max}
          tone={ARTIFACT_GAUGE_TONES[props.tone ?? 'default']}
          value={props.value}
        />
      </section>
    ),
    UsageMeter: ({ props }) => (
      <section className={styles.card}>
        <UsageMeter
          label={props.title}
          limit={props.total}
          segments={props.parts.map((part) => ({ id: part.label, label: part.label, value: part.value }))}
          unit={props.unit}
        />
        {props.caption ? <p className={styles.muted}>{props.caption}</p> : null}
      </section>
    ),
    LineChart: ({ props }) => (
      <ArtifactChart
        caption={props.caption}
        change={props.change}
        title={props.title}
        value={props.value}
      >
        <LineChart
          categoryLabel={props.x}
          data={artifactChartRows(props.data, props.x, props.series)}
          label={props.title ?? 'Line chart'}
          series={props.series.map((item, index) => ({ ...item, color: item.tone ? `var(--tone-${item.tone})` : ARTIFACT_CHART_COLORS[index] }))}
        />
      </ArtifactChart>
    ),
    BarChart: ({ props }) => (
      <section className={styles.card}>
        <BarChart
          averageLabel="Average"
          categoryLabel={props.x}
          data={artifactChartRows(props.data, props.x, props.series).map((row) => ({
            key: row.key,
            label: row.label,
            axisLabel: row.axisLabel,
            value: row.values[props.series[0].key] ?? 0,
          }))}
          label={props.title ?? props.series[0].label}
          period={props.caption ?? props.title ?? ''}
          showAverage={props.average ?? true}
          unit={props.unit}
        />
      </section>
    ),
    PieChart: ({ props }) => (
      <ArtifactChart caption={props.caption} title={props.title}>
        <DonutChart
          data={props.data.map((part, index) => ({
            key: part.label,
            label: part.label,
            value: part.value,
            color: part.tone ? `var(--tone-${part.tone})` : ARTIFACT_CHART_COLORS[index % ARTIFACT_CHART_COLORS.length],
          }))}
          label={props.title ?? 'Parts of a whole'}
          totalLabel={props.centerLabel}
        />
      </ArtifactChart>
    ),
    Sparkline: ({ props }) => (
      <section className={styles.card}>
        <Sparkline
          change={props.change}
          data={props.data}
          label={props.label ?? ''}
          value={props.value}
          width={320}
        />
      </section>
    ),
    Heatmap: ({ props }) => (
      <section className={styles.card}>
        <ActivityHeatmap
          days={props.days.map((day) => ({ date: day.date, count: day.value }))}
          label={props.title ?? 'Activity'}
          period={props.caption ?? ''}
          unit={{ one: '', other: '' }}
        />
      </section>
    ),
    Mermaid: ({ props }) => <ArtifactMermaid caption={props.caption} code={props.code} />,
    Table: ({ props }) => (
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>{props.columns.map((column) => <th data-align={column.align ?? 'left'} key={column.key}>{column.label}</th>)}</tr>
          </thead>
          <tbody>
            {props.rows.map((row, index) => (
              <tr key={index}>
                {props.columns.map((column) => <td data-align={column.align ?? 'left'} key={column.key}>{row[column.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
    Checklist: ({ props, bindings }) => {
      const id = useId();
      const [items = [], setItems] = useBoundProp(props.items, bindings?.items);

      return (
        <ul className={styles.list}>
          {items.map((item, index) => (
            <li
              className={styles.row}
              data-done={item.done || undefined}
              key={`${item.title}-${index}`}
            >
              <input
                checked={item.done}
                className={styles.check}
                id={`${id}-${index}`}
                type="checkbox"
                onChange={(event) => setItems(items.map((entry, position) => (position === index ? { ...entry, done: event.target.checked } : entry)))}
              />
              <label className={styles.rowText} htmlFor={`${id}-${index}`}>
                <span className={styles.checkTitle}>{item.title}</span>
                {item.description ? <span className={styles.muted}>{item.description}</span> : null}
              </label>
            </li>
          ))}
        </ul>
      );
    },
    Toggle: ({ props, bindings }) => {
      const id = useId();
      const [checked = false, setChecked] = useBoundProp(props.checked, bindings?.checked);

      return (
        <label className={styles.row} htmlFor={id}>
          <span className={styles.rowText}>
            <span>{props.label}</span>
            {props.description ? <span className={styles.muted}>{props.description}</span> : null}
          </span>
          <input
            aria-checked={checked}
            checked={checked}
            className={styles.switch}
            id={id}
            role="switch"
            type="checkbox"
            onChange={(event) => setChecked(event.target.checked)}
          />
        </label>
      );
    },
    Select: ({ props, bindings }) => {
      const id = useId();
      const [value, setValue] = useBoundProp(props.value, bindings?.value);

      return (
        <div className={styles.field}>
          <label className={styles.label} htmlFor={id}>{props.label}</label>
          <select
            className={styles.input}
            id={id}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          >
            {props.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      );
    },
    Notes: ({ props, bindings }) => {
      const id = useId();
      const [value = '', setValue] = useBoundProp(props.value, bindings?.value);

      return (
        <div className={styles.field}>
          {props.label ? <label className={styles.label} htmlFor={id}>{props.label}</label> : null}
          <textarea
            className={styles.input}
            defaultValue={value}
            id={id}
            key={value}
            placeholder={props.placeholder}
            rows={3}
            onBlur={(event) => event.target.value !== value && setValue(event.target.value)}
          />
        </div>
      );
    },
    LinkButton: ({ props }) => {
      const onLink = use(artifactLinkContext);

      return (
        <button
          className={styles.button}
          type="button"
          onClick={() => onLink(props.url)}
        >
          {props.label}
          <ExternalLink size={13} />
        </button>
      );
    },
    Image: ({ props }) => (
      <figure className={styles.figure}>
        <img
          alt={props.alt}
          loading="lazy"
          src={props.url}
        />
        {props.caption ? <figcaption className={styles.muted}>{props.caption}</figcaption> : null}
      </figure>
    ),
  },
});

interface ArtifactBlocksProps {
  spec: Extract<ArtifactSpec, { root: string }>;
  store: StateStore;
  onLink: (url: string) => void;
}

export function ArtifactBlocks({ spec, store, onLink }: ArtifactBlocksProps) {
  return (
    <artifactLinkContext.Provider value={onLink}>
      <JSONUIProvider registry={artifactBlocksRegistry} store={store}>
        <Renderer registry={artifactBlocksRegistry} spec={spec} />
      </JSONUIProvider>
    </artifactLinkContext.Provider>
  );
}
