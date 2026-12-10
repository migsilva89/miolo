import { Sparkles } from 'lucide-react';
import { Fragment } from 'react';
import { ArtifactChatCard } from '../artifact/artifact-chat-card';
import { artifactSuperseded } from '../artifact/artifact.utils';
import { ModuleResult } from '../module/module-result';
import { PanelAttachment } from '../panel/panel-attachment';
import { ChatActions } from './chat-actions';
import { ChatAnswered } from './chat-answered';
import { ChatMarkdown } from './chat-markdown';
import { ChatNotice } from './chat-notice';
import { ChatReactions } from './chat-reactions';
import { ChatSetting } from './chat-setting';
import { ChatSpaces } from './chat-spaces';
import { ChatTalkEntry } from './chat-talk-entry';
import { ChatTalkTool } from './chat-talk-tool';
import { ChatThought } from './chat-thought';
import { ChatTool } from './chat-tool';
import { chatTraceSeconds, chatTraceSkill, chatTraceTools } from './chat-trace.utils';
import styles from './chat.module.css';
import { chatBlocks, chatOpenUrl, chatQuietFrom, chatSpaceLinkId, chatSpaceLinks, chatUsedSpaces } from './chat.utils';
import type { ChatSpaces as ChatSpacesType, ChatTraceRange } from '../../types/chat.types';
import type { ArtifactSummary, BotMessage, BotSettingPage } from '@miolo/contracts';

interface ChatTurnProps {
  instanceId: string;
  botId: string;
  conversationId?: number;
  message: BotMessage;
  previous: BotMessage | null;
  next: BotMessage | null;
  isLatest: boolean;
  isCompact: boolean;
  isNew: boolean;
  revealed: string | null;
  spaces?: ChatSpacesType;
  approval: { toolId: string; text: string; canAlways: boolean; onAnswer: (answer: 'yes' | 'always' | 'no') => void } | null;
  onArtifact?: (artifact: ArtifactSummary) => void;
  onLink?: (url: string) => void;
  onReact: (emoji: string, isPresent: boolean) => void;
  onQuote?: (text: string) => void;
  onTrace?: (trace: ChatTraceRange) => void;
  onPin?: (isPinned: boolean) => void;
  onDelete?: () => void;
  onBranch?: () => void;
  onSetting?: (page: BotSettingPage) => void;
  botName: string;
  botVoice?: string | null;
  isFocus?: boolean;
}

export function ChatTurn(props: ChatTurnProps) {
  const { instanceId, botId, conversationId, message, previous, next, isLatest, isCompact, isNew, revealed, spaces, approval } = props;
  const { onArtifact, onLink, onReact, onQuote, onTrace, onPin, onDelete, onBranch, onSetting, isFocus = false } = props;
  const focus = isFocus ? (node: HTMLDivElement | null) => node?.scrollIntoView({ block: 'center' }) : undefined;

  const blocks = chatBlocks(message.parts);
  const superseded = artifactSuperseded(blocks.flatMap((block) => (block.kind === 'tools' ? block.tools : [])));
  const lastText = blocks.filter((block) => block.kind === 'text').at(-1);
  const text = message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n');

  if (message.talk) {
    return (
      <div
        className={styles.turn}
        data-entry={message.entryId}
        data-focus={isFocus || undefined}
        ref={focus}
      >
        <ChatTalkEntry at={message.at} talk={message.talk} />
      </div>
    );
  }

  const quietFrom = chatQuietFrom(message, previous);

  if (quietFrom) {
    return (
      <div
        className={styles.turn}
        data-entry={message.entryId}
        data-focus={isFocus || undefined}
        ref={focus}
      >
        <ChatNotice
          label="Nothing to report"
          text={`${props.botName} ran ${quietFrom} and found nothing worth telling you.`}
        />
      </div>
    );
  }

  if (message.role === 'user' && message.from) {
    return (
      <div
        className={styles.turn}
        data-entry={message.entryId}
        data-focus={isFocus || undefined}
        ref={focus}
      >
        <ChatNotice
          label={`From ${message.from}`}
          text={text}
        />
      </div>
    );
  }

  if (message.role === 'user') {
    return (
      <div
        className={styles.turn}
        data-entry={message.entryId}
        data-focus={isFocus || undefined}
        data-role="user"
        ref={focus}
      >
        <div
          className={styles.message}
          data-role="user"
        >
          {text}
          {message.attachments.length > 0 ? (
            <div className={styles.attachments}>
              {message.attachments.map((attachment) => (
                <PanelAttachment
                  attachment={attachment}
                  botId={botId}
                  conversationId={conversationId}
                  instanceId={instanceId}
                  key={attachment.id}
                />
              ))}
            </div>
          ) : null}
        </div>
        {isCompact ? null : (
          <ChatActions
            message={message}
            text={text}
            onBranch={onBranch}
            onDelete={onDelete}
            onPin={onPin}
          />
        )}
      </div>
    );
  }

  const used = spaces ? chatUsedSpaces(message, spaces.managed) : [];

  const openLink = (url: string) => {
    const spaceId = chatSpaceLinkId(url);

    if (spaces && spaceId !== null) {
      spaces.onShow(spaceId);
    } else {
      (onLink ?? chatOpenUrl)(url);
    }
  };

  const tools = chatTraceTools(message);
  const failedCount = tools.filter((tool) => tool.status === 'failed').length;
  const judgedCount = tools.filter((tool) => tool.judged?.isAllowed === true).length;
  const started = previous?.role === 'user' ? previous.at : message.at;

  const steps = tools.length > 0 && onTrace ? (
    <button
      className={styles.steps}
      data-failed={failedCount > 0 || undefined}
      type="button"
      onClick={() => onTrace({
        from: previous?.role === 'user' ? previous.entryId : Number(message.id),
        to: next ? Number(next.id) - 1 : Number.MAX_SAFE_INTEGER,
        tools,
      })}
    >
      {tools.length} {tools.length === 1 ? 'step' : 'steps'}
      {' · '}
      {failedCount > 0 ? `${failedCount} failed` : chatTraceSeconds(message.endedAt - started)}
      {judgedCount > 0 ? ` · ${judgedCount} let through by Jev` : null}
    </button>
  ) : null;

  return (
    <div
      className={styles.turn}
      data-entry={message.entryId}
      data-focus={isFocus || undefined}
      data-role="assistant"
      ref={focus}
    >
      {message.thinking ? <ChatThought text={message.thinking} /> : null}
      {blocks.map((block) => {
        if (block.kind === 'tools') {
          return (
            <div className={styles.tools} key={block.index}>
              {block.tools.map((tool) => {
                const skill = chatTraceSkill(tool);

                return (
                  <Fragment key={tool.id}>
                    {approval?.toolId === tool.id ? (
                      <ChatTool
                        approval={approval}
                        isNew={isNew}
                        tool={tool}
                      />
                    ) : null}
                    {skill ? <span className={styles.skill}><Sparkles size={12} />Used skill · {skill}</span> : null}
                    {superseded.has(tool.id) ? null : (
                      <ArtifactChatCard
                        instanceId={instanceId}
                        isInline={!isCompact}
                        tool={tool}
                        onLink={onLink}
                        onOpen={onArtifact}
                      />
                    )}
                    <ChatSetting
                      botName={props.botName}
                      tool={tool}
                      onOpen={onSetting}
                    />
                    <ModuleResult tool={tool} />
                    <ChatTalkTool
                      botName={props.botName}
                      tool={tool}
                    />
                    <ChatAnswered
                      botName={props.botName}
                      tool={tool}
                    />
                  </Fragment>
                );
              })}
            </div>
          );
        }

        if (block.kind === 'failure') {
          return (
            <div
              data-failed
              className={styles.message}
              data-role="assistant"
              key={block.index}
            >{block.text}</div>
          );
        }

        const isLast = block === lastText;

        return (
          <div
            className={styles.message}
            data-role="assistant"
            key={block.index}
          >
            <ChatMarkdown
              text={isLast && revealed !== null ? revealed : chatSpaceLinks(block.text, used)}
              onLink={openLink}
            />
            {isLast && !isCompact && revealed === null ? (
              <ChatReactions
                reactions={message.reactions}
                onReact={onReact}
              />
            ) : null}
          </div>
        );
      })}
      {message.attachments.length > 0 ? (
        <div className={styles.attachments} data-role="assistant">
          {message.attachments.map((attachment) => (
            <PanelAttachment
              attachment={attachment}
              botId={botId}
              conversationId={conversationId}
              instanceId={instanceId}
              key={attachment.id}
            />
          ))}
        </div>
      ) : null}
      {spaces && revealed === null ? (
        <ChatSpaces
          spaces={spaces}
          used={used}
        />
      ) : null}
      {!isCompact && revealed === null && text ? (
        <ChatActions
          isLatest={isLatest}
          lead={steps}
          message={message}
          text={text}
          voiceId={props.botVoice ?? null}
          onBranch={onBranch}
          onDelete={onDelete}
          onPin={onPin}
          onQuote={onQuote}
        />
      ) : null}
    </div>
  );
}
