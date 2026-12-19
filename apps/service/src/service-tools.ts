import type { ServiceBotFind, ServiceToolsParams } from './types/service.types';

export function serviceBotFind(deps: ServiceToolsParams, params: ServiceBotFind) {
  const { instances, artifacts, media, bookmarks, terminals, modules, brain, notes, later } = deps;
  const target = instances.queries.bot(params);

  const spaces = [
    { instanceId: target.instanceId, label: target.label, prefix: '' },
    ...target.spaces.map((space) => ({ instanceId: space.id, label: space.label, prefix: `${space.id}__` })),
  ];

  const artifactTools = target.artifacts ? artifacts.queries.tools({ name: target.name, spaces }) : [];
  const mediaTools = media.queries.tools({ dir: target.dir, spaces });
  const bookmarkTools = target.browser ? bookmarks.queries.tools({ instanceId: target.instanceId, botName: target.name }) : [];
  const terminalTools = terminals.queries.tools({ instanceId: target.instanceId });

  const moduleScope = instances.queries.moduleScope(target);
  const moduleTools = moduleScope ? modules.queries.tools(moduleScope) : [];

  const noteTools = notes.queries.tools({ botName: target.name, mayAdd: instances.queries.botSettings(params).addsNotes });

  const coreTools = [...brain.queries.tools(target), ...artifactTools, ...mediaTools, ...bookmarkTools, ...terminalTools, ...moduleTools, ...noteTools];

  return { ...target, tools: [...target.tools, ...coreTools, ...later.workflowTools(target.instanceId)] };
}
