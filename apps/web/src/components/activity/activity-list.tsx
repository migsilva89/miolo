import { ArrowLeft, ChevronRight, Square } from 'lucide-react';
import { useState } from 'react';
import { useBotActivity } from '../../hooks/use-bot-activity';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './activity.module.css';
import { activityRuns, activityWhen } from './activity.utils';

const ACTIVITY_PAGE = 30;

interface ActivityListProps {
  instanceId: string;
  botId: string;
  botName: string;
}

export function ActivityList({ instanceId, botId, botName }: ActivityListProps) {
  const [subagent, setSubagent] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(ACTIVITY_PAGE);
  const { chat, subagents } = useBotActivity(instanceId, botId, subagent);
  const runs = activityRuns(chat?.messages ?? []);

  return (
    <section aria-label="Activity" className={styles.root}>
      {subagent ? (
        <button
          className={styles.back}
          type="button"
          onClick={() => setSubagent(null)}
        ><ArrowLeft size={13} /> {botName}</button>
      ) : null}
      {!subagent && subagents.length > 0 ? (
        <>
          <h3 className={styles.title}>Subagents</h3>
          <ul className={styles.rows}>
            {subagents.map((agent) => (
              <li className={styles.row} key={agent.name}>
                <button
                  className={styles.rowMain}
                  type="button"
                  onClick={() => setSubagent(agent.name)}
                >
                  <span className={styles.state} data-busy={agent.busy || undefined} />
                  <span className={styles.text}>{agent.name}</span>
                  <span className={styles.meta}>{agent.busy ? 'working' : 'idle'}</span>
                </button>
                {agent.busy ? (
                  <button
                    aria-label={`Stop ${agent.name}`}
                    className={styles.icon}
                    type="button"
                    onClick={() => void rpc.bots.subagentStop({
                      instanceId,
                      botId,
                      name: agent.name,
                    }).catch(() => undefined)}
                  ><Square fill="currentColor" size={10} /></button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <h3 className={styles.title}>{subagent ? `${subagent}'s runs` : 'Runs'}</h3>
      {runs.length === 0 ? <p className={styles.empty}>{chat ? 'Nothing run yet.' : 'Loading…'}</p> : (
        <ul className={styles.rows}>
          {runs.slice(0, shown).map((run) => (
            <li className={styles.run} key={run.id}>
              <button
                aria-expanded={openId === run.id}
                className={styles.rowMain}
                type="button"
                onClick={() => setOpenId(openId === run.id ? null : run.id)}
              >
                <span className={styles.state} data-failed={run.isFailed || undefined} />
                <span className={styles.text}>{run.request || 'A message'}</span>
                <span className={styles.meta}>{run.trigger} · {activityWhen(run.at)} · {run.steps.length} {run.steps.length === 1 ? 'step' : 'steps'}</span>
                <ChevronRight
                  className={styles.chevron}
                  data-open={openId === run.id || undefined}
                  size={14}
                />
              </button>
              {openId === run.id ? (
                <ol className={styles.steps}>
                  {run.steps.map((step) => (
                    <li
                      className={styles.step}
                      data-status={step.status}
                      key={step.id}
                    >{step.title}</li>
                  ))}
                  {run.reply ? <li className={styles.reply}>{run.reply.slice(0, 400)}</li> : null}
                </ol>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {runs.length > shown ? (
        <button
          className={styles.back}
          type="button"
          onClick={() => setShown(shown + ACTIVITY_PAGE)}
        >Show more</button>
      ) : null}
    </section>
  );
}
