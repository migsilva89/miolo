import { Button, Skeleton } from '@miolo/ui';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import dialogStyles from '../dialog/dialog.module.css';
import { SettingsModuleAdd } from './settings-module-add';
import { SettingsModuleConfirm } from './settings-module-confirm';
import { SettingsModuleRow } from './settings-module-row';
import own from './settings-modules.module.css';
import type * as SettingsTypes from '../../types/settings-modules.types';
import type { ModuleSummary, ModuleUpdateCheck, SystemInfo } from '@miolo/contracts';
import type { DropdownItem } from '@miolo/ui';

interface SettingsModulesProps {
  info: SystemInfo;
  onChanged: () => Promise<void>;
}

export function SettingsModules({ info, onChanged }: SettingsModulesProps) {
  const [modules, setModules] = useState<SettingsTypes.SettingsModulesEntry[] | null>(null);
  const [looks, setLooks] = useState<Map<string, SettingsTypes.SettingsModulesLook>>(new Map());
  const [isFailed, setIsFailed] = useState(false);
  const [logs, setLogs] = useState<{ dir: string; lines: string[] } | null>(null);
  const [checks, setChecks] = useState<Map<string, ModuleUpdateCheck>>(new Map());
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<SettingsTypes.SettingsModulesEntry | null>(null);
  const { saved, running } = info.customModules;

  const apply = ([status, list]: [SettingsTypes.SettingsModulesEntry[], ModuleSummary[]]) => {
    setModules(status);
    setLooks(new Map(list.map(({ id, description, icon }) => [
      id,
      { description, icon },
    ])));
    setIsFailed(false);
  };

  const load = () => Promise.all([
    rpc.modules.status(),
    rpc.modules.list(),
  ]).then(apply, () => setIsFailed(true));

  useEffect(() => {
    void Promise.all([
      rpc.modules.status(),
      rpc.modules.list(),
    ]).then(apply, () => setIsFailed(true));
  }, []);

  const allow = async (on: boolean) => {
    await rpc.system.customModules({ on });
    await onChanged();
    await load();
  };

  const run = async (module: SettingsTypes.SettingsModulesEntry, action: () => Promise<string | null>, done: string | null) => {
    setBusy(module.id);
    setProblem(null);
    setNotice(null);

    const error = await action();

    setBusy(null);
    setProblem(error ? `${module.name}: ${error}` : null);
    setNotice(error ? null : done);
    await load();
  };

  const showLogs = async (dir: string) => {
    setLogs(logs?.dir === dir ? null : { dir, lines: await rpc.modules.logs({ dir }) });
  };

  const checkUpdate = async (module: SettingsTypes.SettingsModulesEntry) => {
    const { check, error } = await rpc.modules.updateCheck({ id: module.id });

    if (check) {
      setChecks((current) => new Map(current).set(module.id, check));
    }

    return error;
  };

  const update = async (module: SettingsTypes.SettingsModulesEntry) => {
    const { error } = await rpc.modules.update({ id: module.id });

    setChecks((current) => {
      const next = new Map(current);

      next.delete(module.id);

      return next;
    });

    return error;
  };

  const itemsFor = (module: SettingsTypes.SettingsModulesEntry): DropdownItem[] => {
    const check = checks.get(module.id);
    const items: DropdownItem[] = [];

    if (module.state !== 'off') {
      items.push({
        label: busy === module.id ? 'Reloading…' : 'Reload',
        disabled: busy !== null,
        onSelect: () => void run(module, async () => (await rpc.modules.reload({ id: module.id })).error, `${module.name} reloaded.`),
      });
    }

    if (module.installed) {
      items.push(check?.hasUpdate
        ? {
          label: `Update to ${check.latest.slice(0, 7)}`,
          disabled: busy !== null,
          onSelect: () => void run(module, () => update(module), `${module.name} updated.`),
        }
        : {
          label: 'Check for update',
          disabled: busy !== null,
          onSelect: () => void run(module, () => checkUpdate(module), `${module.name} has no newer version.`),
        });
    }

    if (module.isCustom && module.state === 'on') {
      items.push({ label: logs?.dir === module.dir ? 'Hide log' : 'Show log', onSelect: () => void showLogs(module.dir) });
      items.push({
        label: module.isExample ? 'Stop using as an example for bots' : 'Use as an example for bots',
        onSelect: () => void rpc.modules.example({ id: module.id, on: !module.isExample }).then(load),
      });
    }

    if (module.isCustom) {
      items.push({
        label: 'Remove',
        destructive: true,
        separatorBefore: true,
        onSelect: () => setRemoving(module),
      });
    }

    return items;
  };

  const customCount = modules?.filter((module) => module.isCustom).length ?? 0;

  return (
    <>
      <div className={own.header}>
        <div className={own.headText}>
          <h3 className={own.title}>Kinds of space</h3>
          <p className={own.lead}>Each space above is made from one of these, plus your own settings, data and bots.</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setIsAdding(true)}
        >
          <Plus size={14} />
          Install a new kind
        </Button>
      </div>
      <label
        aria-label="Modules from outside Miolo"
        className={own.outside}
      >
        <span className={own.outsideText}>
          <span className={own.name}>Modules from outside Miolo</span>
          <span className={own.line}>Modules from your own folders or git links. They run with your access to files, the network and your keys.</span>
        </span>
        <input
          aria-checked={saved}
          checked={saved}
          className={dialogStyles.toggle}
          role="switch"
          type="checkbox"
          onChange={(event) => void allow(event.target.checked)}
        />
      </label>
      {saved === running ? null : <p className={own.apply}>Restart Miolo to apply this.</p>}
      {modules === null && !isFailed ? (
        <Skeleton
          label="Loading modules"
          lines={4}
        />
      ) : null}
      {isFailed ? (
        <div className={own.empty}>
          <strong>Modules did not load</strong>
          <span>Miolo could not read its list of modules.</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setIsFailed(false);
              void load();
            }}
          >Try again</Button>
        </div>
      ) : null}
      {modules ? (
        <div className={own.list}>
          {modules.map((module) => (
            <div key={module.dir}>
              <SettingsModuleRow
                isAllowed={running}
                items={itemsFor(module)}
                look={looks.get(module.id)}
                module={module}
              />
              {logs?.dir === module.dir ? <pre className={own.logs}>{logs.lines.join('\n') || 'Nothing written yet.'}</pre> : null}
            </div>
          ))}
        </div>
      ) : null}
      {modules && customCount === 0 ? (
        <div className={own.empty}>
          <strong>No modules of your own yet</strong>
          <span>Add one from a git link or a folder, and it shows up here.</span>
        </div>
      ) : null}
      {notice ? <p className={own.note}>{notice}</p> : null}
      {problem ? <p className={own.problem}>{problem}</p> : null}
      {isAdding ? (
        <SettingsModuleAdd
          info={info}
          onAdded={load}
          onAllow={allow}
          onClose={() => setIsAdding(false)}
        />
      ) : null}
      {removing ? (
        <SettingsModuleConfirm
          confirm="Remove"
          isBusy={busy !== null}
          title={`Remove ${removing.name}?`}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            const target = removing;

            setRemoving(null);
            void run(target, async () => (await rpc.modules.remove({ id: target.id })).error, `${target.name} removed.`);
          }}
        >
          <p className={own.note}>
            Miolo stops using it. If it was installed or built inside Miolo, its folder ({removing.dir}) and its code are deleted for good; a folder you added
            yourself stays on disk. Spaces made from it stay on Miolo&apos;s list until you delete them.
          </p>
        </SettingsModuleConfirm>
      ) : null}
    </>
  );
}
