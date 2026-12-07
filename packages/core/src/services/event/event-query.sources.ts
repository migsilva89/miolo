import type * as EventTypes from '../../types/event.types';
import type * as ContractsTypes from '@miolo/contracts';

export function eventQuerySources(deps: EventTypes.EventServiceDeps): ContractsTypes.WorkflowEventSources {
  return deps.running().flatMap(({ module, context }) => (module.events ? [{
    instanceId: context.instanceId,
    label: context.label,
    icon: module.definition.icon ?? '',
    kinds: module.events.kinds,
  }] : []));
}
