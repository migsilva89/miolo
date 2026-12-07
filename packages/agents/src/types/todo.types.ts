import type { Context } from '@earendil-works/chord/context';
import type * as PiTypes from '@earendil-works/pi-durable';
import type * as ContractsTypes from '@miolo/contracts';

export interface TodoServiceDeps { harness: PiTypes.Harness; }
export interface TodoContextParams { context: Context; }
export interface TodoDocument extends PiTypes.JsonObject { nextId: number; todos: ContractsTypes.Todo[]; }
export interface TodoConversationParams { conversationId: PiTypes.ConversationId; }
export type TodoOthers = (conversationId: number) => Promise<{ id: number; name: string; open: number }[]>;

export type TodoCreateParams = Omit<ContractsTypes.TodoCreateInput, 'instanceId' | 'botId'> & TodoConversationParams & { createdBy: ContractsTypes.TodoCreatedBy };
export type TodoUpdateParams = Omit<ContractsTypes.TodoUpdateInput, 'instanceId' | 'botId'> & TodoConversationParams;
export type TodoTargetParams = Omit<ContractsTypes.TodoTarget, 'instanceId' | 'botId'> & TodoConversationParams;
export type TodoReorderParams = Omit<ContractsTypes.TodoReorderInput, 'instanceId' | 'botId'> & TodoConversationParams;
