import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { useProviders } from '../../hooks/use-providers';
import { rpc } from '../../services/rpc/rpc.client';
import { DialogAi } from '../dialog/dialog-ai';
import { DialogJudge } from '../dialog/dialog-judge';
import styles from './welcome-approvals.module.css';
import { WelcomeFrame } from './welcome-frame';
import { WELCOME_APPROVALS, WELCOME_JUDGE_SIGN_INS } from './welcome.constants';
import { welcomeJudgeOn } from './welcome.utils';
import type { JudgeState } from '@miolo/contracts';

interface WelcomeApprovalsStepProps {
  index: number;
  onBack: () => void;
  onNext: () => void;
}

export function WelcomeApprovalsStep({ index, onBack, onNext }: WelcomeApprovalsStepProps) {
  const providers = useProviders();
  const { list } = providers;
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    void rpc.providers.judge().then((state) => setIsOn(welcomeJudgeOn(state)), () => undefined);
  }, []);

  const connected = list ? list.providers.filter((provider) => provider.connected).map((provider) => provider.id).join(',') : null;

  return (
    <WelcomeFrame
      actions={isOn ? <Button size="sm" onClick={onNext}>Next</Button> : (
        <Button
          size="sm"
          variant="ghost"
          onClick={onNext}
        >Skip</Button>
      )}
      index={index}
      text="Each bot has an access level. Auto is the comfortable one, and it needs Jev: a small judge that lets through the changes you asked for and asks you about the rest."
      title="Let bots get on with it"
      onBack={onBack}
    >
      <div className={styles.wrap}>
        <dl className={styles.levels}>
          {WELCOME_APPROVALS.map((level) => (
            <div className={styles.level} key={level.title}>
              <dt>{level.title}</dt>
              <dd>{level.note}</dd>
            </div>
          ))}
        </dl>
        {connected === null ? null : (
          <DialogJudge
            connected={connected}
            onSaved={(state: JudgeState) => setIsOn(welcomeJudgeOn(state))}
          />
        )}
        {isOn ? null : (
          <>
            <p className={styles.note}>Jev comes from one of these. Sign in to one, then choose it above.</p>
            <DialogAi
              only={[...WELCOME_JUDGE_SIGN_INS]}
              providers={providers}
            />
          </>
        )}
        <p className={styles.note}>
          {isOn
            ? 'Your first bot starts on Auto.'
            : 'Skip this and your first bot starts on Ask: it asks you before each change. Set Jev up later in Settings → AI, then move the bot to Auto in its settings.'}
        </p>
      </div>
    </WelcomeFrame>
  );
}
