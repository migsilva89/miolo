import { Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './memory.module.css';
import type { BotLearnedSkillList } from '@miolo/contracts';

interface MemorySkillsProps {
  instanceId: string;
  botId: string;
}

export function MemorySkills({ instanceId, botId }: MemorySkillsProps) {
  const [list, setList] = useState<BotLearnedSkillList | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void rpc.bots.learnedSkills({ instanceId, botId }).then(setList, () => undefined);
  }, [instanceId, botId, version]);

  if (!list || list.skills.length === 0) {
    return null;
  }

  const act = (action: 'undo' | 'delete', slug: string) => {
    void rpc.bots.learnSkill({
      instanceId,
      botId,
      action,
      slug,
    }).then(() => setVersion(version + 1), () => undefined);
  };

  return (
    <div className={styles.group}>
      <h3 className={styles.title}>Skills it learned<span>{`${list.skills.length} of ${list.limit}`}</span></h3>
      <ul className={styles.rows}>
        {list.skills.map((skill) => (
          <li className={styles.row} key={skill.slug}>
            <div className={styles.body}>
              <strong className={styles.label}>{skill.name}</strong>
              <span className={styles.text}>{skill.description}</span>
              <span className={styles.marks}>
                <span className={styles.mark}>{new Date(skill.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
              </span>
            </div>
            <div className={styles.actions}>
              {skill.hasPrevious ? (
                <button
                  aria-label={`Undo the last change to ${skill.name}`}
                  className={styles.icon}
                  title="Undo the last change"
                  type="button"
                  onClick={() => act('undo', skill.slug)}
                ><Undo2 size={14} /></button>
              ) : null}
              <button
                aria-label={`Delete ${skill.name}`}
                className={styles.icon}
                title="Delete"
                type="button"
                onClick={() => act('delete', skill.slug)}
              ><Trash2 size={14} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
