import type { makeBotService } from '@miolo/agents';
import type * as CoreTypes from '@miolo/core';

export function serviceCardBots(instances: ReturnType<typeof CoreTypes.makeInstanceService>, bots: () => ReturnType<typeof makeBotService>) {
  return (instanceId: string) => instances.queries.bots(instanceId).map(({ id, values }) => ({
    id,
    name: values.name,
    face: values.face,
    backdrop: values.backdrop,
    voice: values.voice,
    on: values.on,
    busy: bots().queries.busy({ instanceId, botId: id }),
    ...bots().queries.asking({ instanceId, botId: id }),
    answeredAt: bots().queries.answeredAt({ instanceId, botId: id }),
    spaces: values.spaces.filter((spaceId) => spaceId !== instanceId),
    managesSpaces: values.managesSpaces,
    alwaysNotify: values.alwaysNotify,
    place: instances.queries.botPlace({ instanceId, botId: id }),
  }));
}
