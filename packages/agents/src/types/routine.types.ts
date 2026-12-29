import type { RoutineService } from '../services/routine/routine.service';
import type { Context } from '@earendil-works/chord/context';
import type * as PiTypes from '@earendil-works/pi-durable';
import type * as ContractTypes from '@miolo/contracts';

export interface RoutineServiceDeps {
  harness: PiTypes.Harness;
  task: RoutineTask;
  instanceId: string;
}

export interface RoutineTaskDeps {
  blocked: () => string | null;
  noted: (conversationId: number) => void;
}

export type RoutineTask = PiTypes.Task<RoutineTaskInput, RoutineTaskState, null, object>;

export interface RoutineContextParams {
  context: Context;
}

export type RoutineRecord = ContractTypes.Routine & {
  taskId: PiTypes.TaskId<null>;
  revision: number;
  scheduleRevision: number;
  occurrence: number;
  noted?: string | null;
};

export interface RoutineDocument extends PiTypes.JsonObject {
  routines: Record<string, RoutineRecord>;
}

export interface RoutineConversationParams {
  conversationId: PiTypes.ConversationId;
}

export type RoutineCreateParams = ContractTypes.RoutineCreateInput & RoutineConversationParams & { id?: string; createdBy: 'owner' | 'bot' };
export type RoutineUpdateParams = ContractTypes.RoutineUpdateInput & RoutineConversationParams;
export type RoutineTargetParams = ContractTypes.RoutineTarget & RoutineConversationParams;

export interface RoutineTaskInput {
  routineId: string;
}

export type RoutineTaskState =
  | { phase: 'check' }
  | { phase: 'wait'; revision: number; until: number | null }
  | { phase: 'deliver'; scheduleRevision: number; occurrence: number; prompt: string; name?: string; isManual: boolean };

export type RoutineTaskRuntime = PiTypes.TaskRuntime<RoutineTaskInput, RoutineTaskState, null, object>;
export type RoutineWaitState = Extract<RoutineTaskState, { phase: 'wait' }>;
export type RoutineDeliverState = Extract<RoutineTaskState, { phase: 'deliver' }>;

export interface RoutineToolDeps {
  routines: RoutineService;
  bot: { instanceId: string; botId: string };
}
