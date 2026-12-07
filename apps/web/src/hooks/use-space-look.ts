import { useEffect, useEffectEvent, useState } from 'react';
import { browserIsAvailable } from '../components/browser/browser.utils';
import { spaceLookAct, spaceLookPicture, spaceLookWait } from '../components/space/space-look.utils';
import { rpc } from '../services/rpc/rpc.client';
import type { SpaceLooking } from '../types/space.types';
import type * as ContractsTypes from '@miolo/contracts';

const SPACE_LOOK_RETRY_MS = 1500;

const SPACE_LOOK_SETTLE_MS = 3000;

const SPACE_LOOK_PARTS: ContractsTypes.ModuleLookPart[] = ['card', 'board'];

async function spaceLookSend(result: ContractsTypes.ModuleLookResultInput) {
  await rpc.modules.lookResult(result).catch(async () => {
    await spaceLookWait(SPACE_LOOK_RETRY_MS);
    await rpc.modules.lookResult(result).catch(() => undefined);
  });
}

export function useSpaceLook(instances: ContractsTypes.InstanceSummary[]) {
  const [looking, setLooking] = useState<SpaceLooking | null>(null);

  const lookTake = useEffectEvent(async (request: ContractsTypes.ModuleLookRequest) => {
    const instance = instances.find((candidate) => candidate.id === request.instanceId);

    if (!instance) {
      await spaceLookSend({
        id: request.id,
        pictures: [],
        notes: [`There is no space ${request.instanceId}.`],
      });

      return;
    }

    const isFocused = Boolean(request.tab ?? request.width ?? request.click);
    const parts = request.parts ?? SPACE_LOOK_PARTS;

    setLooking({
      instance,
      width: request.width,
      isFocused,
      parts,
    });
    await spaceLookWait(SPACE_LOOK_SETTLE_MS);

    const background = getComputedStyle(document.documentElement).getPropertyValue('--background').trim() || '#0b0b0c';

    if (isFocused) {
      const shown = await spaceLookAct(request, background);

      setLooking(null);
      await spaceLookSend({ id: request.id, ...shown });

      return;
    }

    const pictures = await parts.reduce<Promise<ContractsTypes.ModuleLookResultInput['pictures']>>(async (done, part) => {
      const taken = await done;
      const node = document.querySelector<HTMLElement>(`[data-look="${part}"]`);
      const data = node ? await spaceLookPicture(node, background) : null;

      return data ? [...taken, { part, data }] : taken;
    }, Promise.resolve([]));

    setLooking(null);
    await spaceLookSend({ id: request.id, pictures });
  });

  useEffect(() => {
    if (!browserIsAvailable()) {
      return;
    }

    const watching = new AbortController();
    let turn = Promise.resolve();

    const lookListen = async (): Promise<void> => {
      try {
        for await (const request of await rpc.modules.lookWatch(undefined, { signal: watching.signal })) {
          turn = turn.then(async () => lookTake(request)).catch(() => undefined);
        }
      } catch {
        await Promise.resolve();
      }

      if (!watching.signal.aborted) {
        await spaceLookWait(SPACE_LOOK_RETRY_MS);
        await lookListen();
      }
    };

    void lookListen();

    return () => watching.abort();
  }, []);

  return looking;
}
