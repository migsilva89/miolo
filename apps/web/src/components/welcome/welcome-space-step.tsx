import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from '../dialog/dialog.module.css';
import { WelcomeConnect } from './welcome-connect';
import { WelcomeFrame } from './welcome-frame';
import { WelcomeSpace, WelcomeSpaceBrowse } from './welcome-space';
import { WELCOME_CUSTOM } from './welcome.constants';
import type { InstanceSummary, ModuleSummary } from '@miolo/contracts';

interface WelcomeSpaceStepProps {
  index: number;
  instances: InstanceSummary[];
  resumedId: string | null;
  onBack: () => void;
  onNext: (choice: 'space' | 'custom' | 'none') => void;
}

export function WelcomeSpaceStep({ index, instances, resumedId, onBack, onNext }: WelcomeSpaceStepProps) {
  const [modules, setModules] = useState<ModuleSummary[] | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [spaceId, setSpaceId] = useState(resumedId);
  const [isBusy, setIsBusy] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const space = instances.find((instance) => instance.id === spaceId) ?? null;
  const chosen = modules?.find((module) => module.id === (space?.module ?? chosenId)) ?? null;
  const example = modules?.find((module) => module.starter) ?? null;
  const found = modules?.filter((module) => module !== example) ?? [];

  useEffect(() => {
    void rpc.modules.list().then(setModules);
  }, []);

  const attempt = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setFailure(null);

    try {
      await action();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setIsBusy(false);
    }
  };

  const add = async (module: ModuleSummary) => {
    const added = await rpc.instances.add({ module: module.id, label: module.name });

    setChosenId(module.id);
    setIsConnected(false);
    setSpaceId(added.id);
  };

  const next = () => void attempt(async () => {
    if (chosenId === WELCOME_CUSTOM) {
      onNext('custom');

      return;
    }

    if (chosen) {
      await add(chosen);
    }
  });

  const browseAdd = (module: ModuleSummary) => void attempt(async () => {
    setAddingId(module.id);
    await add(module).finally(() => setAddingId(null));
  });

  const leaveConnect = async () => {
    const leaving = spaceId;

    setSpaceId(null);
    setIsConnected(false);
    setFailure(null);

    if (leaving) {
      await rpc.instances.remove({ instanceId: leaving }).catch(() => undefined);
    }
  };

  if (spaceId && chosen) {
    return (
      <WelcomeFrame
        actions={(
          <Button
            disabled={!isConnected}
            size="sm"
            onClick={() => onNext('space')}
          >Next</Button>
        )}
        index={index}
        text="Miolo sets it up on this computer, with your own login when it needs one."
        title={`Connect ${chosen.name}`}
        onBack={() => void leaveConnect()}
      >
        <WelcomeConnect
          instance={space}
          instanceId={spaceId}
          key={spaceId}
          module={chosen}
          onReady={setIsConnected}
        />
      </WelcomeFrame>
    );
  }

  if (isBrowsing) {
    return (
      <WelcomeFrame
        actions={null}
        index={index}
        text="The kinds of space Miolo found on this computer. Add one and Miolo sets it up with you."
        title="Browse spaces"
        onBack={() => setIsBrowsing(false)}
      >
        <WelcomeSpaceBrowse
          busyId={addingId}
          modules={found}
          onAdd={browseAdd}
        />
        {failure ? <p className={styles.error}>{failure}</p> : null}
      </WelcomeFrame>
    );
  }

  return (
    <WelcomeFrame
      actions={(
        <>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onNext('none')}
          >Skip</Button>
          <Button
            disabled={chosenId === null || isBusy}
            size="sm"
            onClick={next}
          >{isBusy ? 'Setting up…' : 'Next'}</Button>
        </>
      )}
      index={index}
      text="One thing of yours for Miolo to look after. It comes with its bots. Add more any time from the + on the home screen."
      title="Your first space"
      onBack={onBack}
    >
      <WelcomeSpace
        chosenId={chosenId}
        example={example}
        isLoading={modules === null}
        onBrowse={() => setIsBrowsing(true)}
        onChoose={setChosenId}
      />
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </WelcomeFrame>
  );
}
