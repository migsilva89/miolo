import { Button } from '@miolo/ui';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-tabs.module.css';
import type { BotCloseMemoryChoice, BotCloseReview, BotConversation } from '@miolo/contracts';

const CHAT_TABS_CONFIRM_WORDS = {
  saved: 'Added',
  updated: 'Edited',
  forgotten: 'Removed',
} as const;

interface ChatTabsConfirmProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversation: BotConversation;
  onCancel: () => void;
  onConfirm: (memory: BotCloseMemoryChoice | undefined) => void;
}

export function ChatTabsConfirm({ instanceId, botId, botName, conversation, onCancel, onConfirm }: ChatTabsConfirmProps) {
  const [review, setReview] = useState<BotCloseReview | null>(null);
  const [kept, setKept] = useState<number[]>([]);
  const working = conversation.busy ? ' It is working and will be stopped.' : '';
  const isAsking = review?.status === 'ready' || review?.status === 'nothing' || review?.status === 'failed';
  const close = conversation.isRoot ? 'Start over' : 'Close';

  useEffect(() => {
    void rpc.bots.closeReview({
      instanceId,
      botId,
      conversationId: conversation.id,
    })
      .catch((): BotCloseReview => ({ status: 'failed', reviewId: null, changes: [] }))
      .then((answer) => {
        setReview(answer);
        setKept(answer.changes.map((_change, index) => index));
      });
  }, [instanceId, botId, conversation.id]);

  const chatTabsConfirmTick = (index: number) => {
    setKept((shown) => (shown.includes(index) ? shown.filter((item) => item !== index) : [...shown, index].sort((left, right) => left - right)));
  };

  const chatTabsConfirmSave = () => {
    onConfirm(review?.reviewId ? { reviewId: review.reviewId, keep: kept } : undefined);
  };

  return (
    <div className={styles.confirm}>
      <p className={styles.confirmText}>
        {conversation.isRoot
          ? <>Start <b>{conversation.name}</b> over?{working}</>
          : <>Close <b>{conversation.name}</b>?{working}</>}
        {review === null ? <> {botName} is reading this chat…</> : null}
        {review?.status === 'ready' ? <> {botName} would remember:</> : null}
        {review?.status === 'nothing' ? <> Nothing new to remember.</> : null}
        {review?.status === 'failed' ? <> Couldn&apos;t read this chat, so nothing new is saved.</> : null}
        {review?.status === 'auto' ? <> {botName} saves what it learned here first.</> : null}
      </p>
      {review?.status === 'ready' ? (
        <ul className={styles.confirmList}>
          {review.changes.map((change, index) => (
            <li key={`${change.action}/${change.text}`}>
              <label className={styles.confirmItem}>
                <input
                  checked={kept.includes(index)}
                  type="checkbox"
                  onChange={() => chatTabsConfirmTick(index)}
                />
                <span>
                  <b>{CHAT_TABS_CONFIRM_WORDS[change.action]}:</b> {change.text}
                  {change.action === 'updated' && change.previousText ? <s className={styles.confirmWas}>{change.previousText}</s> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
      <p className={styles.confirmNote}>
        {conversation.isRoot
          ? 'The bot stops seeing this chat and starts from nothing; the old messages stay above a line to read. It keeps its memory, routines and todos.'
          : `Its open todos move to Main, and ${botName} can still find this chat when you ask. It leaves the tab bar.`}
      </p>
      <div className={styles.confirmActions}>
        <Button
          size="sm"
          variant="ghost"
          onClick={onCancel}
        >Cancel</Button>
        {review?.status === 'ready' ? (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onConfirm('skip')}
            >{close} without saving</Button>
            <Button
              size="sm"
              variant="primary"
              onClick={chatTabsConfirmSave}
            >Save and {close.toLowerCase()}</Button>
          </>
        ) : (
          <Button
            disabled={review === null}
            size="sm"
            variant={conversation.isRoot ? 'primary' : 'danger'}
            onClick={() => onConfirm(isAsking ? 'skip' : undefined)}
          >{review?.status === 'failed' ? `${close} without saving` : close}</Button>
        )}
      </div>
    </div>
  );
}
