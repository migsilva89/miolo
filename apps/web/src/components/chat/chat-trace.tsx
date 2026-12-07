import { Bot, ChevronRight, MessageSquare, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './chat-trace.module.css';
import { chatTraceFigures, chatTraceJudgedLog, chatTraceJudgedTag, chatTraceSeconds } from './chat-trace.utils';
import { chatToolTitle } from './chat.utils';
import type { BotToolCall, BotTrace } from '@miolo/contracts';
import type { CSSProperties } from 'react';

interface ChatTraceProps {
  instanceId: string;
  botId: string;
  botName: string;
  conversationId?: number;
  from: number;
  to: number;
  tools: BotToolCall[];
}

export function ChatTrace({ instanceId, botId, botName, conversationId, from, to, tools }: ChatTraceProps) {
  const [trace, setTrace] = useState<{ value: BotTrace; at: number } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const run = { alive: true };

    void (async () => {
      try {
        const value = await rpc.bots.trace({
          instanceId,
          botId,
          conversationId,
          from,
          to,
        });

        if (run.alive) {
          setTrace({ value, at: Date.now() });
        }
      } catch {
        if (run.alive) {
          setFailure('The trace could not be read.');
        }
      }
    })();

    return () => {
      run.alive = false;
    };
  }, [instanceId, botId, conversationId, from, to]);

  const figures = trace ? chatTraceFigures(trace.value, trace.at) : null;
  const toolOf = (toolId: string | null) => tools.find((tool) => tool.id === toolId) ?? null;

  // SAFETY: React passes the custom properties --start and --width through style; CSSProperties only lacks their names.
  const bar = (startedAt: number, endedAt: number) => ({
    '--start': `${figures ? (startedAt - figures.start) / figures.span * 100 : 0}%`,
    '--width': `${figures ? Math.max(0.6, (endedAt - startedAt) / figures.span * 100) : 0}%`,
  } as CSSProperties);

  return (
    <section aria-label="Trace" className={styles.trace}>
      {failure ? <p className={styles.note}>{failure}</p> : null}
      {!trace && !failure ? <p className={styles.note}>Reading the steps…</p> : null}
      {figures && trace ? (
        <>
          <dl className={styles.figures}>
            <div><dt>Duration</dt><dd>{chatTraceSeconds(figures.span)}</dd></div>
            <div><dt>Cost</dt><dd>${figures.cost.toFixed(3)}</dd></div>
            <div><dt>Tokens</dt><dd>{figures.tokens.toLocaleString('en-GB')}</dd></div>
            <div><dt>Model calls</dt><dd>{figures.models}</dd></div>
            <div><dt>Tool calls</dt><dd>{figures.tools}</dd></div>
            <div><dt>Errors</dt><dd data-bad={figures.errors > 0 || undefined}>{figures.errors}</dd></div>
          </dl>
          <ol className={styles.steps}>
            <li className={styles.row}>
              <span className={styles.label}><Bot size={14} /><strong>{botName}</strong></span>
              <span className={styles.track} style={bar(figures.start, figures.start + figures.span)}>
                <span className={styles.bar} data-kind="all" />
                <span className={styles.time}>{chatTraceSeconds(figures.span)} · ${figures.cost.toFixed(3)}</span>
              </span>
            </li>
            {trace.value.steps.map((step, index) => {
              const tool = toolOf(step.toolId);
              const ended = step.endedAt ?? figures.start + figures.span;
              const isOpen = step.toolId !== null && openId === step.toolId;
              const Icon = step.kind === 'model' ? MessageSquare : Wrench;

              return (
                <li className={styles.step} key={`${step.kind}-${step.toolId ?? index}`}>
                  <button
                    aria-expanded={tool ? isOpen : undefined}
                    className={styles.row}
                    data-status={step.status}
                    disabled={!tool}
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : step.toolId)}
                  >
                    <span className={styles.label}>
                      {tool ? (
                        <ChevronRight
                          className={styles.chevron}
                          data-open={isOpen || undefined}
                          size={12}
                        />
                      ) : <span className={styles.chevronSpace} />}
                      <Icon size={13} />
                      <span className={styles.name}>{step.kind === 'tool' ? chatToolTitle(step.label) : step.label}</span>
                      {tool?.judged ? (
                        <em className={styles.judged} data-asked={tool.judged.isAllowed ? undefined : true}>
                          {chatTraceJudgedTag(tool.judged)}
                        </em>
                      ) : null}
                    </span>
                    <span className={styles.track} style={bar(step.startedAt, ended)}>
                      <span
                        className={styles.bar}
                        data-kind={step.kind}
                        data-status={step.status}
                      />
                      <span className={styles.time}>
                        {step.endedAt === null ? 'running' : chatTraceSeconds(ended - step.startedAt)}
                        {figures.slowest === index ? <em className={styles.slowest}>Slowest</em> : null}
                      </span>
                    </span>
                  </button>
                  {isOpen && tool ? (
                    <div className={styles.detail}>
                      {tool.judged ? (
                        <>
                          <span>Jev</span>
                          <pre>{chatTraceJudgedLog(tool.judged)}</pre>
                        </>
                      ) : null}
                      <span>Input</span>
                      <pre>{tool.input}</pre>
                      {tool.output === null ? null : (
                        <>
                          <span>Output</span>
                          <pre>{tool.output || '(empty)'}</pre>
                        </>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
          <p className={styles.legend}>
            <span data-kind="model">Model call</span>
            <span data-kind="tool">Tool call</span>
            <span data-kind="failed">Failed</span>
          </p>
        </>
      ) : null}
    </section>
  );
}
