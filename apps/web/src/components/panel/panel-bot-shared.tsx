import { useState } from 'react';
import { PanelBotMcpAdd } from './panel-bot-mcp-add';
import { PanelBotMcpCatalog } from './panel-bot-mcp-catalog';
import styles from './panel-bot-page.module.css';
import { PanelBotPick } from './panel-bot-pick';
import type { PanelBotInherit, PanelBotShared as PanelBotSharedState } from '../../types/panel.types';
import type { BotSettings } from '@miolo/contracts';

interface PanelBotSharedProps {
  kind: PanelBotInherit;
  draft: BotSettings;
  shared: PanelBotSharedState;
  onChange: (change: Partial<BotSettings>) => void;
}

export function PanelBotShared({ kind, draft, shared, onChange }: PanelBotSharedProps) {
  const [tested, setTested] = useState<Record<string, string>>({});
  const skillNames = shared.skills?.map((skill) => skill.name) ?? [];
  const serverNames = shared.servers?.map((server) => server.name) ?? [];
  const all = kind === 'skills' ? skillNames : serverNames;
  const chosen = kind === 'skills' ? draft.sharedSkills : draft.sharedMcp;
  const on = new Set(draft.inherit.includes(kind) ? chosen ?? all : []);

  const toggle = (name: string) => {
    const next = new Set(on);

    if (!next.delete(name)) {
      next.add(name);
    }

    const inherit = next.size > 0 ? [...new Set([...draft.inherit, kind])] : draft.inherit.filter((item) => item !== kind);

    onChange(kind === 'skills' ? { inherit, sharedSkills: [...next] } : { inherit, sharedMcp: [...next] });
  };

  if (kind === 'skills') {
    return (
      <PanelBotPick
        empty="No shared skills on this computer. Put a skill folder in ~/.agents/skills to share it with every bot."
        hint="Skills shared by every bot on this computer. One you add later starts off."
        items={shared.skills?.map((skill) => ({ id: skill.name, title: skill.name, note: skill.description })) ?? []}
        on={on}
        title="Skills"
        onToggle={toggle}
      />
    );
  }

  return (
    <>
      <PanelBotPick
        empty="No MCP servers yet. Add one below."
        hint="Turn each server on or off for this bot. Their tools follow this bot's permission. A server added for one bot starts off for the others."
        items={shared.servers?.map((server) => {
          const live = shared.catalog?.servers.find((candidate) => candidate.name === server.name);
          const needsSignIn = live?.transport === 'http' && live.auth === 'required';

          return {
            id: server.name,
            title: server.name,
            note: tested[server.name] ?? (live ? `${live.status} · ${live.tools.length} tools` : server.source),
            extra: (
              <>
                {needsSignIn ? (
                  <button
                    className={styles.small}
                    disabled={shared.signingIn === server.name}
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      shared.signIn(server.name);
                    }}
                  >{shared.signingIn === server.name ? 'Signing in…' : 'Sign in'}</button>
                ) : null}
                {on.has(server.name) ? (
                  <button
                    className={styles.small}
                    disabled={tested[server.name] === 'Testing…'}
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      setTested((current) => ({ ...current, [server.name]: 'Testing…' }));
                      void shared.test(server.name).then((text) => setTested((current) => ({ ...current, [server.name]: text })));
                    }}
                  >Test</button>
                ) : null}
              </>
            ),
          };
        }) ?? []}
        on={on}
        title="MCP servers"
        onToggle={toggle}
      />
      {shared.signingIn && shared.code ? (
        <div className={styles.signInCode}>
          <span>
            Paste this code on the page that opened to sign in to {shared.signingIn}.
            {shared.isCodeCopied ? ' It is already copied.' : null}
          </span>
          <strong className={styles.signInUserCode}>{shared.code.userCode}</strong>
          <a
            href={shared.code.verificationUri}
            rel="noreferrer"
            target="_blank"
          >{shared.code.verificationUri}</a>
          <span className={styles.signInActions}>
            <button
              className={styles.small}
              type="button"
              onClick={shared.copyCode}
            >{shared.isCodeCopied ? 'Copied' : 'Copy code'}</button>
            <button
              className={styles.small}
              type="button"
              onClick={shared.cancelSignIn}
            >Cancel</button>
          </span>
        </div>
      ) : null}
      {shared.failure ? <p className={styles.hint}>{shared.failure}</p> : null}
      <PanelBotMcpCatalog
        present={serverNames}
        onConnect={async ({ name, address }) => {
          const failure = await shared.add({
            name,
            address,
            isForAll: false,
          });

          if (failure === null) {
            onChange({ inherit: [...new Set([...draft.inherit, kind])], sharedMcp: [...on, name] });
            shared.signIn(name);
          }
        }}
      />
      <PanelBotMcpAdd
        botName={draft.name}
        onAdd={async (server) => {
          const failure = await shared.add(server);

          if (failure === null && !on.has(server.name)) {
            onChange({ inherit: [...new Set([...draft.inherit, kind])], sharedMcp: [...on, server.name] });
          }

          return failure;
        }}
      />
    </>
  );
}
