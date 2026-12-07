import { Button } from '@miolo/ui';
import { useState } from 'react';
import styles from './panel-bot-page.module.css';

interface PanelBotMcpAddProps {
  botName: string;
  onAdd: (server: { name: string; address: string; isForAll: boolean }) => Promise<string | null>;
}

export function PanelBotMcpAdd({ botName, onAdd }: PanelBotMcpAddProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [isForAll, setIsForAll] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const add = async () => {
    setIsAdding(true);

    const failure = await onAdd({
      name: name.trim(),
      address: address.trim(),
      isForAll,
    });

    setIsAdding(false);
    setProblem(failure);

    if (failure === null) {
      setName('');
      setAddress('');
    }
  };

  return (
    <form
      className={styles.mcpAdd}
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <p className={styles.mcpAddTitle}>Add an MCP server</p>
      <input
        aria-label="Server name"
        className={styles.input}
        placeholder="Name, like notion"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <input
        aria-label="Address or command"
        className={styles.input}
        placeholder="https://mcp.notion.com/mcp, or a command like npx -y some-server"
        value={address}
        onChange={(event) => setAddress(event.target.value)}
      />
      <div className={styles.mcpAddScope} role="radiogroup">
        <label>
          <input
            checked={!isForAll}
            name="mcp-scope"
            type="radio"
            onChange={() => setIsForAll(false)}
          />
          Only {botName}
        </label>
        <label>
          <input
            checked={isForAll}
            name="mcp-scope"
            type="radio"
            onChange={() => setIsForAll(true)}
          />
          Every bot
        </label>
      </div>
      {problem ? <p className={styles.hint}>{problem}</p> : null}
      <Button
        disabled={isAdding || name.trim() === '' || address.trim() === ''}
        size="sm"
        type="submit"
      >{isAdding ? 'Adding…' : 'Add'}</Button>
    </form>
  );
}
