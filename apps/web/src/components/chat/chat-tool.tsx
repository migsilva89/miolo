import { motionTokens, TextShimmer } from '@miolo/ui';
import { ChevronRight, CircleAlert, CircleCheck, LoaderCircle, ShieldQuestion } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { chatTraceJudgedNote } from './chat-trace.utils';
import styles from './chat.module.css';
import { chatToolTitle } from './chat.utils';
import type { BotToolCall } from '@miolo/contracts';

interface ChatToolProps {
  tool: BotToolCall;
  isNew: boolean;
  approval: { text: string; canAlways: boolean; onAnswer: (answer: 'yes' | 'always' | 'no') => void } | null;
}

export function ChatTool({ tool, isNew, approval }: ChatToolProps) {
  const [isOpen, setIsOpen] = useState(false);
  const reduced = useReducedMotion();
  const title = chatToolTitle(tool.name);
  const status = approval ? 'waiting' : tool.status;

  const icon = {
    running: <LoaderCircle className={styles.spin} size={14} />,
    waiting: <ShieldQuestion size={14} />,
    done: <CircleCheck size={14} />,
    failed: <CircleAlert size={14} />,
  }[status];

  const label = { running: 'running', waiting: 'waiting for you', done: 'done', failed: 'failed' }[status];

  return (
    <motion.div
      animate={{ opacity: 1, height: 'auto' }}
      className={styles.tool}
      data-status={status}
      initial={reduced || !isNew ? false : { opacity: 0, height: 0 }}
      transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}
    >
      <button
        aria-expanded={tool.input ? isOpen : undefined}
        aria-label={`${title}: ${label}`}
        className={styles.toolHead}
        disabled={!tool.input}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={styles.toolIcon}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              initial={{ opacity: 0, scale: 0.6 }}
              key={status}
              transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
            >{icon}</motion.span>
          </AnimatePresence>
        </span>
        <span className={styles.toolTitle}>{status === 'running' ? <TextShimmer>{title}</TextShimmer> : title}</span>
        {status === 'done' ? null : <span className={styles.toolMeta}>{label}</span>}
        {tool.input ? (
          <ChevronRight
            className={styles.chevron}
            data-open={isOpen || undefined}
            size={14}
          />
        ) : null}
      </button>
      {approval ? (
        <div className={styles.toolApproval}>
          <p>{approval.text}</p>
          {tool.judged ? (
            <p className={styles.toolJudged}>
              {chatTraceJudgedNote(tool.judged)}
            </p>
          ) : null}
          <div className={styles.toolActions}>
            <button
              data-primary
              className={styles.act}
              type="button"
              onClick={() => approval.onAnswer('yes')}
            >Allow</button>
            {approval.canAlways ? (
              <button
                className={styles.act}
                type="button"
                onClick={() => approval.onAnswer('always')}
              >Always</button>
            ) : null}
            <button
              className={styles.act}
              type="button"
              onClick={() => approval.onAnswer('no')}
            >Deny</button>
          </div>
        </div>
      ) : null}
      <AnimatePresence initial={false}>
        {isOpen && tool.input ? (
          <motion.div
            animate={{ height: 'auto', opacity: 1 }}
            className={styles.toolBody}
            exit={{ height: 0, opacity: 0 }}
            initial={{ height: 0, opacity: 0 }}
            transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}
          >
            <span className={styles.toolLabel}>Input</span>
            <pre className={styles.pre}>{tool.input}</pre>
            {tool.output === null ? null : (
              <>
                <span className={styles.toolLabel}>Output</span>
                <pre className={styles.pre}>{tool.output || '(empty)'}</pre>
              </>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
