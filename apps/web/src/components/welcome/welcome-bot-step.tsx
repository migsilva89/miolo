import { BOT_NEW_PERMISSION } from '@miolo/contracts';
import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { useProviderModels } from '../../hooks/use-provider-models';
import { useProviders } from '../../hooks/use-providers';
import { rpc } from '../../services/rpc/rpc.client';
import { homeNewBot } from '../home/home.utils';
import { PanelBotPage } from '../panel/panel-bot-page';
import { WelcomeBotCard } from './welcome-bot-card';
import { WelcomeBotChat } from './welcome-bot-chat';
import styles from './welcome-bot.module.css';
import { WelcomeFrame } from './welcome-frame';
import { welcomeBotCopy, welcomeBotShown } from './welcome.utils';
import type * as ContractsTypes from '@miolo/contracts';

const WELCOME_BOT_BLANK: ContractsTypes.ModuleBotSuggestion = {
  name: 'Bot',
  face: { body: 'circle', color: 'turquoise' },
  instructions: '',
  permission: BOT_NEW_PERMISSION,
  routines: [],
};

interface WelcomeBotStepProps {
  index: number;
  space: ContractsTypes.InstanceSummary | null;
  onBack: () => void;
  onDone: (bot: ContractsTypes.BotTarget | null) => Promise<void>;
}

export function WelcomeBotStep({ index, space, onBack, onDone }: WelcomeBotStepProps) {
  const { list } = useProviders();
  const models = useProviderModels();
  const [modules, setModules] = useState<ContractsTypes.ModuleSummary[] | null>(null);
  const [isBlank, setIsBlank] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [color, setColor] = useState<ContractsTypes.ModuleBotSuggestion['face']['color'] | null>(null);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [botId, setBotId] = useState<string | null>(space?.bots[0]?.id ?? null);
  const [custom, setCustom] = useState<ContractsTypes.BotSettings | null>(null);
  const [isAwake, setIsAwake] = useState(false);
  const [isCustomising, setIsCustomising] = useState(false);
  const [isWaking, setIsWaking] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const module = modules?.find((candidate) => candidate.id === space?.module) ?? null;
  const suggested = module?.bots[0] ?? null;
  const base = isBlank || !suggested ? WELCOME_BOT_BLANK : suggested;

  const { name: shownName, face } = welcomeBotShown({
    custom,
    name,
    color,
    space,
    base,
  });

  const spaceName = space?.label ?? 'space';
  const finalName = shownName.trim() || base.name;
  const hasAi = Boolean(list?.defaultModel);
  const copy = welcomeBotCopy(shownName, spaceName, isAwake, suggested !== null && !isBlank);
  const draft = homeNewBot(finalName, face, { instructions: base.instructions, permission: base.permission });

  useEffect(() => {
    void rpc.modules.list().then(setModules);
  }, []);

  const wake = async () => {
    if (!space) {
      return;
    }

    setIsWaking(true);
    setFailure(null);

    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const earlier = botId ? await rpc.bots.history({ instanceId: space.id, botId }) : null;

      if (botId && earlier && earlier.messages.length > 0) {
        setIsAwake(true);

        return;
      }

      const id = botId ?? (await rpc.bots.create({ instanceId: space.id, values: draft })).botId;

      setBotId(id);
      await Promise.all(base.routines.filter((routine) => !skipped.has(routine.name)).map(async (routine) => rpc.routines.create({
        instanceId: space.id,
        botId: id,
        name: routine.name,
        prompt: routine.prompt,
        schedule: { kind: 'cron', expression: routine.cron, timezone },
        isEnabled: true,
      })));

      if (!botId) {
        await Promise.all((module?.bots.slice(1) ?? []).map(async (bot) => {
          const made = await rpc.bots.create({
            instanceId: space.id,
            values: homeNewBot(bot.name, bot.face, { instructions: bot.instructions, permission: bot.permission }),
          });

          await Promise.all(bot.routines.map(async (routine) => rpc.routines.create({
            instanceId: space.id,
            botId: made.botId,
            name: routine.name,
            prompt: routine.prompt,
            schedule: { kind: 'cron', expression: routine.cron, timezone },
            isEnabled: true,
          })));
        }));
      }

      setIsAwake(true);

      if (hasAi) {
        await rpc.bots.send({
          instanceId: space.id,
          botId: id,
          text: `Hi ${finalName}! Have a first look at my ${spaceName}: use your tools to read what is there, and tell me in a few short lines what you see. Then ask me where to start, with three choices.`,
          attachments: [],
        });
      }
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setIsWaking(false);
    }
  };

  const finish = async (bot: ContractsTypes.BotTarget | null) => {
    await rpc.welcome.finish();
    await onDone(bot);
  };

  const choose = async (questionId: number, choice: string) => {
    if (space && botId) {
      await rpc.bots.reply({
        instanceId: space.id,
        botId,
        questionId,
        choices: [choice],
      });
    }

    await finish(space && botId ? { instanceId: space.id, botId } : null);
  };

  if (isCustomising && space) {
    return (
      <WelcomeFrame
        actions={null}
        index={index}
        text="The same settings the bot has inside Miolo. Each change is kept as you make it; you can change them later from its chat."
        title={`Customise ${finalName}`}
        onBack={() => setIsCustomising(false)}
      >
        <div className={styles.custom}>
          <PanelBotPage
            isBeside
            botId={botId}
            instanceId={space.id}
            models={models}
            page={null}
            spaceLabel={spaceName}
            stored={custom ?? draft}
            onBack={() => setIsCustomising(false)}
            onCreated={(id) => {
              setBotId(id);
              setIsCustomising(false);
              void rpc.bots.settings.get({ instanceId: space.id, botId: id }).then(setCustom);
            }}
            onSaved={(id) => void rpc.bots.settings.get({ instanceId: space.id, botId: id }).then(setCustom)}
          />
        </div>
      </WelcomeFrame>
    );
  }

  return (
    <WelcomeFrame
      actions={(
        <WelcomeBotStepActions
          canBlank={suggested !== null && botId === null}
          isAwake={isAwake}
          isBlank={isBlank}
          isReady={!isWaking && space !== null && list !== null && shownName.trim() !== ''}
          isWaking={isWaking}
          name={finalName}
          spaceName={spaceName}
          suggestedName={suggested?.name ?? null}
          onCustomise={() => setIsCustomising(true)}
          onFinish={() => void finish(null)}
          onToggleBlank={() => {
            setIsBlank(!isBlank);
            setName(null);
            setColor(null);
          }}
          onWake={() => void wake()}
        />
      )}
      index={index}
      text={copy.text}
      title={copy.title}
      onBack={isAwake ? null : onBack}
    >
      <div className={styles.wrap}>
        <WelcomeBotCard
          bot={custom ? { ...base, permission: custom.permission } : base}
          face={face}
          isAwake={isAwake || custom !== null}
          isBlank={isBlank || !suggested}
          name={shownName}
          skipped={skipped}
          spaceName={spaceName}
          onColor={setColor}
          onName={setName}
          onSkipped={setSkipped}
        />
        <WelcomeBotStepChat
          botId={isAwake ? botId : null}
          face={face}
          hasAi={hasAi}
          name={shownName}
          space={space}
          onChoose={(questionId, choice) => void choose(questionId, choice)}
        />
      </div>
      {failure ? <p className={styles.error}>{failure}</p> : null}
    </WelcomeFrame>
  );
}

interface WelcomeBotStepChatProps {
  space: ContractsTypes.InstanceSummary | null;
  botId: string | null;
  name: string;
  face: ContractsTypes.BotFace;
  hasAi: boolean;
  onChoose: (questionId: number, choice: string) => void;
}

function WelcomeBotStepChat({ space, botId, name, face, hasAi, onChoose }: WelcomeBotStepChatProps) {
  if (space && botId && hasAi) {
    return (
      <WelcomeBotChat
        botId={botId}
        face={face}
        instanceId={space.id}
        name={name}
        spaceName={space.label}
        onChoose={onChoose}
      />
    );
  }

  return (
    <div className={styles.chat}>
      <p className={styles.ghost}>
        {hasAi ? <>This is where you will talk to {name}.<br />It wakes up when you press the button.</> : null}
        {hasAi ? null : <>{name} will answer once you connect an AI<br />in Settings → AI.</>}
      </p>
    </div>
  );
}

interface WelcomeBotStepActionsProps {
  name: string;
  spaceName: string;
  suggestedName: string | null;
  canBlank: boolean;
  isAwake: boolean;
  isBlank: boolean;
  isReady: boolean;
  isWaking: boolean;
  onCustomise: () => void;
  onFinish: () => void;
  onToggleBlank: () => void;
  onWake: () => void;
}

function WelcomeBotStepActions(props: WelcomeBotStepActionsProps) {
  const { name, spaceName, suggestedName, canBlank, isAwake, isBlank, isReady, isWaking, onCustomise, onFinish, onToggleBlank, onWake } = props;

  if (isAwake) {
    return (
      <>
        <span className={styles.hint}>All set. Your {spaceName} card is on the home screen.</span>
        <Button size="sm" onClick={onFinish}>Open Miolo</Button>
      </>
    );
  }

  return (
    <>
      {canBlank && suggestedName ? (
        <button
          className={styles.link}
          type="button"
          onClick={onToggleBlank}
        >{isBlank ? `Or use ${suggestedName}, the bot ${spaceName} suggests` : 'Or start from a blank bot'}</button>
      ) : null}
      <Button
        size="sm"
        variant="ghost"
        onClick={onFinish}
      >Skip</Button>
      <Button
        disabled={!isReady}
        size="sm"
        variant="secondary"
        onClick={onCustomise}
      >Customise</Button>
      <Button
        disabled={!isReady}
        size="sm"
        onClick={onWake}
      >{isWaking ? 'Waking up…' : `Wake ${name} up`}</Button>
    </>
  );
}
