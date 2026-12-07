import { useEffect, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import type { TerminalSummary } from '@miolo/contracts';

const spaceTerminalAsked = new Map<string, Promise<TerminalSummary[]>>();

const SPACE_TERMINAL_POLL_MS = 1500;

async function spaceTerminalFirst(instanceId: string): Promise<TerminalSummary[]> {
  const open = await rpc.terminals.list({ instanceId });

  if (open.length > 0) {
    return open;
  }

  return [await rpc.terminals.open({
    instanceId,
    cols: 80,
    rows: 24,
  })];
}

export function useSpaceTerminal(instanceId: string) {
  const [terminals, setTerminals] = useState<TerminalSummary[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const spaceTerminalFailed = (error: Error) => setFailure(error.message);

  useEffect(() => {
    let isLive = true;
    const asked = spaceTerminalAsked.get(instanceId) ?? spaceTerminalFirst(instanceId);

    spaceTerminalAsked.set(instanceId, asked);

    asked.then((found) => {
      if (isLive) {
        setTerminals(found);
      }
    }).catch(spaceTerminalFailed).finally(() => {
      if (spaceTerminalAsked.get(instanceId) === asked) {
        spaceTerminalAsked.delete(instanceId);
      }
    });

    return () => {
      isLive = false;
    };
  }, [instanceId]);

  useEffect(() => {
    const seen = new Set<string>();

    const timer = setInterval(() => {
      void rpc.terminals.list({ instanceId }).then((listed) => {
        const opened = listed.filter((terminal) => terminal.isByBot && !seen.has(terminal.id)).at(-1);

        listed.forEach((terminal) => seen.add(terminal.id));
        setTerminals(listed);

        if (opened) {
          setChosen(opened.id);
        }
      }, () => undefined);
    }, SPACE_TERMINAL_POLL_MS);

    return () => clearInterval(timer);
  }, [instanceId]);

  const active = terminals.find((terminal) => terminal.id === chosen) ?? terminals.at(0) ?? null;

  const add = async () => {
    const opened = await rpc.terminals.open({
      instanceId,
      cols: 80,
      rows: 24,
    }).catch(spaceTerminalFailed);

    if (opened) {
      setTerminals((current) => [...current, opened]);
      setChosen(opened.id);
    }
  };

  const isBusy = async (terminalId: string) => {
    const listed = await rpc.terminals.list({ instanceId });

    return listed.find((terminal) => terminal.id === terminalId)?.isBusy ?? false;
  };

  const close = async (terminalId: string) => {
    await rpc.terminals.close({ terminalId }).catch(spaceTerminalFailed);
    setTerminals((current) => current.filter((terminal) => terminal.id !== terminalId));
  };

  return { terminals, active, failure, choose: setChosen, add, isBusy, close };
}
