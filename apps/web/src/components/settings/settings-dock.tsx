import { DOCK_SHORTCUT, dockChange, dockSettings } from '@miolo/contracts';
import { Input, SegmentedControl } from '@miolo/ui';
import { useState } from 'react';
import { noticePrefsSet } from '../../services/notice/notice.utils';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import own from './settings-dock.module.css';
import type { DockChange, DockSettings, SystemNotices } from '@miolo/contracts';
import type { CSSProperties } from 'react';

const SETTINGS_DOCK_CHOICES = {
  edge: { label: 'Position on screen', note: 'The edge the dock sits on.', names: { left: 'Left', bottom: 'Bottom', right: 'Right', top: 'Top' } },
  screen: {
    label: 'Screen',
    note: 'With more than one screen: keep the dock on the main screen, or move it to the screen the mouse is on.',
    names: { main: 'Main screen', pointer: 'Follow the mouse' },
  },
  which: { label: 'Which bots', note: 'Pick them with the + on the dock; right-click a face to take it off.', names: { picked: 'The ones I pick', all: 'All' } },
  busy: { label: 'Busy sign', note: 'How a working bot shows it.', names: { bar: 'Bar', off: 'Off' } },
  askStyle: {
    label: 'When a bot needs you',
    note: 'How the strip moves while a bot asks you something.',
    names: { light: 'Running light', pulse: 'Pulse', flow: 'Flowing colours' },
  },
} as const;

const SETTINGS_DOCK_COLOUR_NAMES = {
  gradient: 'Violet to amber',
  violet: 'Violet',
  amber: 'Amber',
  rose: 'Rose',
  orchid: 'Orchid',
  sky: 'Sky',
  teal: 'Teal',
  green: 'Green',
  custom: 'Custom colour',
  blend: 'Custom gradient',
} as const;

const SETTINGS_DOCK_TOGGLES = [
  { key: 'on', label: 'Show the dock', note: 'Your bots along the border of the screen, floating over other apps.' },
  { key: 'hide', label: 'Hide while idle', note: 'It comes back when the pointer reaches the edge.' },
  { key: 'strip', label: 'Keep a thin strip', note: 'Glows when a bot needs you. Off: only the shortcut brings the dock back.' },
  { key: 'animate', label: 'Animate', note: 'Off: every change is instant.' },
  { key: 'signs', label: 'Show signs on faces', note: '✓ finished, a dot for a new message, ? asks, ! a routine failed, and the busy bar.' },
  { key: 'news', label: 'Also show bots with news', note: 'Other bots appear while they ask or have something new.' },
] as const;

interface SettingsDockProps {
  dock: DockSettings;
  notices: SystemNotices;
  onChanged: () => Promise<void>;
}

export function SettingsDock({ dock, notices, onChanged }: SettingsDockProps) {
  const [draft, setDraft] = useState(dock);
  const [sound, setSound] = useState(notices.sound);
  const [shortcut, setShortcut] = useState(dock.shortcut ?? '');
  const [shortcutError, setShortcutError] = useState<string | undefined>(undefined);
  const fallback = document.documentElement.dataset.platform === 'mac' ? DOCK_SHORTCUT.mac : DOCK_SHORTCUT.other;

  const change = (patch: DockChange) => {
    setDraft((current) => ({ ...current, ...patch }));
    void rpc.system.dock(patch).then(onChanged, () => undefined);
  };

  const changeParsed = (patch: Record<string, string>) => {
    const parsed = dockChange.safeParse(patch);

    if (parsed.success) {
      change(parsed.data);
    }
  };

  const changeShortcut = () => {
    const parsed = dockChange.shape.shortcut.safeParse(shortcut.trim() || null);

    setShortcutError(parsed.success ? undefined : parsed.error.issues[0]?.message);

    if (parsed.success) {
      change({ shortcut: parsed.data });
    }
  };

  const changeSound = (on: boolean) => {
    const next = { ...notices, sound: on };

    setSound(on);
    noticePrefsSet(next);
    void rpc.system.notices(next).then(onChanged, () => undefined);
  };

  const settingsDockChoice = (key: keyof typeof SETTINGS_DOCK_CHOICES) => {
    const { label, note, names } = SETTINGS_DOCK_CHOICES[key];
    const named = new Map<string, string>(Object.entries(names));

    return (
      <div
        className={styles.rowItem}
        key={key}
      >
        <span className={styles.rowText}>
          {label}
          <span>{note}</span>
        </span>
        <SegmentedControl
          label={label}
          options={dockSettings.shape[key].unwrap().options.map((value) => ({ value, label: named.get(value) ?? value }))}
          value={draft[key]}
          onValueChange={(value) => changeParsed({ [key]: value })}
        />
      </div>
    );
  };

  return (
    <>
      <div className={own.sliders}>
        <label className={own.slider}>
          <span className={own.sliderName}>Size</span>
          <input
            aria-label="Size"
            className={own.range}
            max={140}
            min={70}
            step={5}
            type="range"
            value={draft.size}
            onChange={(event) => setDraft({ ...draft, size: Number(event.target.value) })}
            onKeyUp={() => change({ size: draft.size })}
            onPointerUp={() => change({ size: draft.size })}
          />
          <span className={own.ends}><span>Small</span><span>Large</span></span>
        </label>
        <div className={own.slider}>
          <span className={own.sliderName}>
            <input
              aria-checked={draft.magnify}
              aria-label="Magnification"
              checked={draft.magnify}
              className={styles.toggle}
              role="switch"
              type="checkbox"
              onChange={(event) => change({ magnify: event.target.checked })}
            />
            Magnification
          </span>
          <input
            aria-label="How much faces grow"
            className={own.range}
            disabled={!draft.magnify}
            max={80}
            min={10}
            step={5}
            type="range"
            value={draft.magnifyBy}
            onChange={(event) => setDraft({ ...draft, magnifyBy: Number(event.target.value) })}
            onKeyUp={() => change({ magnifyBy: draft.magnifyBy })}
            onPointerUp={() => change({ magnifyBy: draft.magnifyBy })}
          />
          <span className={own.ends}><span>Small</span><span>Large</span></span>
        </div>
      </div>
      <div className={styles.rows}>
        {settingsDockChoice('edge')}
        {settingsDockChoice('screen')}
      </div>
      <section className={own.group}>
        <h3 className={own.title}>Look</h3>
        <div className={styles.rows}>
          <div className={styles.rowItem}>
            <span className={styles.rowText}>
              Strip colour
              <span>Full while a bot asks, dimmed while nobody needs you.</span>
            </span>
            <span className={own.swatches}>
              {dockSettings.shape.stripColour.unwrap().options.map((colour) => (
                <button
                  aria-label={SETTINGS_DOCK_COLOUR_NAMES[colour]}
                  aria-pressed={draft.stripColour === colour}
                  className={own.swatch}
                  data-colour={colour}
                  key={colour}
                  // SAFETY: React passes the custom properties through style; CSSProperties only lacks their names.
                  style={{ '--swatch-a': draft.stripCustom, '--swatch-from': draft.stripFrom, '--swatch-to': draft.stripTo } as CSSProperties}
                  type="button"
                  onClick={() => change({ stripColour: colour })}
                />
              ))}
            </span>
          </div>
          {draft.stripColour === 'custom' || draft.stripColour === 'blend' ? (
            <div className={styles.rowItem}>
              <span className={styles.rowText}>
                {draft.stripColour === 'custom' ? 'Your colour' : 'Your gradient'}
                <span>{draft.stripColour === 'custom' ? 'One colour for the line.' : 'From one end of the line to the other.'}</span>
              </span>
              <span className={own.pickers}>
                {(draft.stripColour === 'custom' ? (['stripCustom'] as const) : (['stripFrom', 'stripTo'] as const)).map((key, index) => (
                  <input
                    aria-label={['Colour', 'From', 'To'][key === 'stripCustom' ? 0 : index + 1]}
                    className={own.picker}
                    key={key}
                    type="color"
                    value={draft[key]}
                    onChange={(event) => changeParsed({ [key]: event.target.value })}
                  />
                ))}
              </span>
            </div>
          ) : null}
          {settingsDockChoice('askStyle')}
        </div>
        <div className={own.sliders}>
          <label className={own.slider}>
            <span className={own.sliderName}>Strip opacity</span>
            <input
              aria-label="Strip opacity"
              className={own.range}
              max={100}
              min={20}
              step={5}
              type="range"
              value={draft.stripOpacity}
              onChange={(event) => setDraft({ ...draft, stripOpacity: Number(event.target.value) })}
              onKeyUp={() => change({ stripOpacity: draft.stripOpacity })}
              onPointerUp={() => change({ stripOpacity: draft.stripOpacity })}
            />
            <span className={own.ends}><span>Faint</span><span>Full</span></span>
          </label>
          <label className={own.slider}>
            <span className={own.sliderName}>Background opacity</span>
            <input
              aria-label="Background opacity"
              className={own.range}
              max={100}
              min={10}
              step={2}
              type="range"
              value={draft.glass}
              onChange={(event) => setDraft({ ...draft, glass: Number(event.target.value) })}
              onKeyUp={() => change({ glass: draft.glass })}
              onPointerUp={() => change({ glass: draft.glass })}
            />
            <span className={own.ends}><span>Clear</span><span>Solid</span></span>
          </label>
        </div>
      </section>
      <div className={styles.rows}>
        {SETTINGS_DOCK_TOGGLES.map(({ key, label, note }) => (
          <div
            className={styles.rowItem}
            key={key}
          >
            <span className={styles.rowText}>
              {label}
              <span>{note}</span>
            </span>
            <input
              aria-checked={draft[key]}
              aria-label={label}
              checked={draft[key]}
              className={styles.toggle}
              role="switch"
              type="checkbox"
              onChange={(event) => change({ [key]: event.target.checked })}
            />
          </div>
        ))}
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Sound when a bot asks
            <span>The same setting as the notices&apos; sound, in General.</span>
          </span>
          <input
            aria-checked={sound}
            aria-label="Sound when a bot asks"
            checked={sound}
            className={styles.toggle}
            role="switch"
            type="checkbox"
            onChange={(event) => changeSound(event.target.checked)}
          />
        </div>
      </div>
      <div className={styles.rows}>
        {settingsDockChoice('which')}
        {settingsDockChoice('busy')}
        <div className={styles.rowItem}>
          <span className={styles.rowText}>
            Shortcut
            <span>Shows or hides the dock from anywhere. Empty: {fallback}.</span>
          </span>
          <Input
            error={shortcutError}
            label="Shortcut"
            placeholder={fallback}
            value={shortcut}
            onBlur={changeShortcut}
            onChange={(event) => setShortcut(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
          />
        </div>
      </div>
    </>
  );
}
