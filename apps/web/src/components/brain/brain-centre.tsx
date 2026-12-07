import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './brain-centre.module.css';
import { BrainLegend } from './brain-legend';
import { BrainScene } from './hub/BrainScene';
import type { BrainLit, BrainView } from '../../types/brain.types';
import type { ScreenPoint } from './hub/BrainScene';
import type { BrainReadResult, InstanceSummary } from '@miolo/contracts';
import type { RefObject } from 'react';

interface BrainCentreProps {
  view: BrainView;
  instances: InstanceSummary[];
  paused: boolean;
  pins: RefObject<Map<string, ScreenPoint>>;
  lit: BrainLit | null;
  onFocus: (lit: BrainLit | null) => void;
  onOpen: (instanceId: string, botId?: string) => void;
}

export function BrainCentre({ view: { graph, notes, spaces, groups }, instances, paused, pins, lit, onFocus, onOpen }: BrainCentreProps) {
  const anchor = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [read, setRead] = useState<BrainReadResult | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const groupOf = new Map(graph.points.map((point) => [point.id, point.group]));
  const isShown = (id: string) => !hidden.has(groupOf.get(id) ?? '');
  const shownNotes = hidden.size === 0 ? notes : notes.filter((note) => isShown(note.id));
  const shownLinks = hidden.size === 0 ? graph.links : graph.links.filter((link) => isShown(link.source) && isShown(link.target));

  const toggleGroup = (name: string) => setHidden((current) => {
    const next = new Set(current);

    if (!next.delete(name)) {
      next.add(name);
    }

    return next;
  });

  const selected = graph.points.find((point) => point.id === selectedId);
  const hovered = graph.points.find((point) => point.id === hover?.id);
  const linkCount = selected ? graph.links.filter((link) => link.source === selected.id || link.target === selected.id).length : 0;
  const sourceLabel = instances.find((instance) => instance.id === selected?.source)?.label ?? selected?.source;

  const busy = instances.flatMap((instance) => {
    const bots = instance.bots.filter((bot) => bot.busy).map((bot) => `bot:${instance.id}/${bot.id}`);

    return bots.length > 0 ? [`card:${instance.id}`, ...bots] : [];
  });

  const litStrands = lit?.pointId === null ? spaces[lit.instanceId]?.strands.filter(({ botId }) => lit.botId === undefined || botId === lit.botId) : undefined;
  const glow = lit?.pointId === null ? litStrands?.map((strand) => strand.pointId) ?? [] : busy;

  const brainHover = (next: { id: string; x: number; y: number } | null) => {
    setHover(next);
    if (next?.id === hover?.id) {
      return;
    }

    const point = graph.points.find((candidate) => candidate.id === next?.id);

    onFocus(point ? { instanceId: point.source, pointId: point.id } : null);
  };

  const select = (id: string | null) => {
    const point = graph.points.find((candidate) => candidate.id === id);

    setSelectedId(id);
    setRead(null);

    if (point) {
      void rpc.brain.read({ id: point.id }).then(setRead, () => undefined);
    }
  };

  return (
    <>
      <div className={styles.scene} data-asleep={notes.length === 0 || undefined}>
        <BrainScene
          anchor={anchor}
          glow={glow}
          links={shownLinks}
          look={graph.look}
          notes={shownNotes}
          paused={paused}
          pins={pins}
          selectedId={selectedId}
          onHover={brainHover}
          onSelect={select}
        />
      </div>
      <BrainLegend
        groups={groups}
        hidden={hidden}
        onToggle={toggleGroup}
      />
      <div className={styles.anchor} ref={anchor}>
        {selected ? (
          <section
            aria-label={selected.label}
            className={styles.popover}
            key={selected.id}
            ref={(node) => node?.style.setProperty('--topic', spaces[selected.source]?.colour ?? '#f2c28b')}
          >
            <header className={styles.head}>
              <span className={styles.topic}>
                <i aria-hidden="true" />
                {sourceLabel} · {selected.kind === 'card' ? 'space' : selected.kind}
              </span>
              <button
                aria-label="Close"
                className={styles.close}
                type="button"
                onClick={() => setSelectedId(null)}
              >
                <X size={14} />
              </button>
            </header>
            <h2 className={styles.title}>{selected.label}</h2>
            <p className={styles.text}>{read?.id === selected.id ? read.text : selected.excerpt}</p>
            <footer className={styles.foot}>
              {selected.kind === 'bot' || selected.kind === 'card' || selected.kind === 'routine' ? (
                <button
                  className={styles.open}
                  type="button"
                  onClick={() => onOpen(selected.source, selected.kind === 'bot' ? selected.id.slice(selected.id.indexOf('/') + 1) : undefined)}
                >{selected.kind === 'bot' ? 'Open the bot' : 'Open its space'}</button>
              ) : null}
              {linkCount} {linkCount === 1 ? 'link' : 'links'}
            </footer>
          </section>
        ) : null}
      </div>
      {hover && hovered && !selectedId ? (
        <div
          className={styles.tooltip}
          role="tooltip"
          style={{ left: hover.x, top: hover.y }}
        >
          {hovered.label}
        </div>
      ) : null}
    </>
  );
}
