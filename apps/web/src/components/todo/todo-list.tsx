import { Tooltip } from '@miolo/ui';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBotConversationsPicked } from '../../hooks/use-bot-conversations';
import { rpc } from '../../services/rpc/rpc.client';
import styles from './todo-list.module.css';
import type { TodoGroup } from '@miolo/contracts';

const TODO_REFRESH_MS = 3000;

interface TodoListProps {
  instanceId: string;
  botId: string;
  botName: string;
}

export function TodoList({ instanceId, botId, botName }: TodoListProps) {
  const [groups, setGroups] = useState<TodoGroup[] | null>(null);
  const { pickedId, pick } = useBotConversationsPicked(instanceId, botId);
  const here = groups?.find((group) => group.conversationId === pickedId) ?? groups?.find((group) => group.isRoot);
  const todos = here?.todos ?? null;
  const conversationId = here && !here.isRoot ? here.conversationId : undefined;
  const others = (groups ?? []).filter((group) => group !== here && group.todos.some((todo) => !todo.isDone));
  const [version, setVersion] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const reload = () => setVersion((current) => current + 1);

  const todoAdd = async () => {
    const text = title.trim();

    if (!text) {
      return;
    }

    await rpc.todos.create({
      instanceId,
      botId,
      conversationId,
      title: text,
    });
    setTitle('');
    setIsAdding(false);
    reload();
  };

  useEffect(() => {
    let alive = true;

    const todoLoad = () => void rpc.todos.all({ instanceId, botId }).then((loaded) => {
      if (alive) {
        setGroups(loaded);
      }
    }, () => undefined);

    todoLoad();

    const timer = setInterval(todoLoad, TODO_REFRESH_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, version, pickedId]);

  return (
    <section aria-label="Todos" className={styles.root}>
      <div className={styles.head}>
        <h3 className={styles.title}>{here && !here.isRoot ? `Todos · ${here.name}` : 'Todos'}</h3>
        <button
          className={styles.add}
          disabled={isAdding}
          type="button"
          onClick={() => setIsAdding(true)}
        ><Plus size={12} /> Todo</button>
      </div>
      {todos?.length === 0 && !isAdding ? (
        <p className={styles.empty}>No todos yet. Add one here, or ask {botName} in the chat to keep track of something.</p>
      ) : null}
      {(todos && todos.length > 0) || isAdding ? (
        <div className={styles.rows}>
          {isAdding ? (
            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                void todoAdd();
              }}
            >
              <input
                // oxlint-disable-next-line jsx-a11y/no-autofocus -- the field was just opened by the owner to type in it.
                autoFocus
                aria-label="Todo"
                className={styles.field}
                placeholder="What to do"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') {
                    return;
                  }

                  event.stopPropagation();
                  setIsAdding(false);
                }}
              />
              <button className={styles.add} type="submit">Add</button>
            </form>
          ) : null}
          {todos?.map((todo) => (
            <div
              className={styles.row}
              data-done={todo.isDone || undefined}
              key={todo.id}
            >
              <input
                aria-label={`Mark ${todo.title} ${todo.isDone ? 'open' : 'done'}`}
                checked={todo.isDone}
                type="checkbox"
                onChange={(event) => void rpc.todos.update({
                  instanceId,
                  botId,
                  conversationId,
                  todoId: todo.id,
                  isDone: event.target.checked,
                }).then(reload)}
              />
              <span className={styles.text}>{todo.title}</span>
              {todo.from ? <span className={styles.by}>from {todo.from}</span> : null}
              {todo.createdBy ? <span className={styles.by}>{todo.createdBy === 'owner' ? 'by you' : 'by the bot'}</span> : null}
              <Tooltip content="Remove">
                <button
                  aria-label={`Remove ${todo.title}`}
                  className={styles.icon}
                  type="button"
                  onClick={() => void rpc.todos.remove({
                    instanceId,
                    botId,
                    conversationId,
                    todoId: todo.id,
                  }).then(reload)}
                ><Trash2 size={14} /></button>
              </Tooltip>
            </div>
          ))}
        </div>
      ) : null}
      {others.length > 0 ? (
        <div className={styles.others}>
          <h3 className={styles.title}>Other tabs</h3>
          {others.map((group) => (
            <div className={styles.rows} key={group.conversationId}>
              <div className={styles.group}>
                <span>{group.name}</span>
                <button
                  className={styles.open}
                  type="button"
                  onClick={() => pick(group.conversationId)}
                >Open →</button>
              </div>
              {group.todos.filter((todo) => !todo.isDone).map((todo) => (
                <div className={styles.row} key={todo.id}>
                  <span className={styles.text}>{todo.title}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
