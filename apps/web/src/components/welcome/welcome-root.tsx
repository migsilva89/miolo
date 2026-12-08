import { useEffect, useRef, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import { WelcomeAiStep } from './welcome-ai-step';
import { WelcomeApprovalsStep } from './welcome-approvals-step';
import { WelcomeBotStep } from './welcome-bot-step';
import { WelcomeIntro } from './welcome-intro';
import { WelcomeSpaceStep } from './welcome-space-step';
import { WELCOME_STEPS } from './welcome.constants';
import styles from './welcome.module.css';
import type { BotTarget, InstanceSummary } from '@miolo/contracts';

interface WelcomeRootProps {
  instances: InstanceSummary[];
  onDone: (bot: BotTarget | null) => Promise<void>;
}

export function WelcomeRoot({ instances, onDone }: WelcomeRootProps) {
  const resumedId = instances[0]?.id ?? null;

  const [step, setStep] = useState<(typeof WELCOME_STEPS)[number]>(() => {
    if (instances[0]?.bots.length) {
      return 'bot';
    }

    return resumedId ? 'space' : 'intro';
  });

  const index = WELCOME_STEPS.indexOf(step);
  const screen = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    screen.current?.querySelector<HTMLElement>(':is(button, a[href], input):not([inert] *)')?.focus();
  }, [step]);

  const afterSpace = async (choice: 'space' | 'custom' | 'none') => {
    if (choice === 'space') {
      setStep('bot');

      return;
    }

    await rpc.welcome.finish();

    if (choice === 'custom') {
      await rpc.system.customModules({ on: true });
    }

    await onDone(choice === 'custom' ? await rpc.bots.spaceBuilder() : null);
  };

  const back = () => setStep(WELCOME_STEPS[index - 1] ?? 'intro');

  return (
    <dialog
      open
      aria-label="Welcome to Miolo"
      aria-modal="true"
      className={styles.screen}
      ref={screen}
    >
      <div aria-hidden="true" className={styles.drag} />
      {step === 'intro' ? (
        <WelcomeIntro onNext={() => setStep('ai')} />
      ) : null}
      {step === 'ai' ? (
        <WelcomeAiStep
          index={index}
          onBack={back}
          onNext={() => setStep('approvals')}
        />
      ) : null}
      {step === 'approvals' ? (
        <WelcomeApprovalsStep
          index={index}
          onBack={back}
          onNext={() => setStep('space')}
        />
      ) : null}
      {step === 'space' ? (
        <WelcomeSpaceStep
          index={index}
          instances={instances}
          resumedId={resumedId}
          onBack={back}
          onNext={(choice) => void afterSpace(choice).catch(async () => onDone(null))}
        />
      ) : null}
      {step === 'bot' ? (
        <WelcomeBotStep
          index={index}
          space={instances[0] ?? null}
          onBack={back}
          onDone={onDone}
        />
      ) : null}
    </dialog>
  );
}
