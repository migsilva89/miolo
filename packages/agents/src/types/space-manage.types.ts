import { BRAIN_LOOK_LEVEL, brainLookColour } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';
import type * as ContractsTypes from '@miolo/contracts';

export const spaceManageAdd = z.object({
  module: z.string().min(1).max(128).describe('A module ID from space_types.'),
  label: z.string().trim().min(1).max(80).describe('The space\'s name on its card, such as "Work mail".'),
}).strict();

export const spaceManageUpdate = z.object({
  spaceId: z.string().min(1).max(128).describe('A space ID from space_list.'),
  label: z.string().trim().min(1).max(80).optional().describe('A new name for the space.'),
  on: z.boolean().optional().describe('Turn the space on or off.'),
  peek: z.boolean().optional().describe('Show or hide the mini Board under the space\'s card, when its kind has one.'),
}).strict().refine((input) => input.label !== undefined || input.on !== undefined || input.peek !== undefined, 'Give a new label, on, or peek.');

export const spaceManageBrainLook = z.object({
  brightness: z.number().min(BRAIN_LOOK_LEVEL.min).max(BRAIN_LOOK_LEVEL.max).optional()
    .describe(`How bright the points and links are: 1 is the calm default, ${BRAIN_LOOK_LEVEL.min} is very dark, ${BRAIN_LOOK_LEVEL.max} is very bright.`),
  glow: z.number().min(0).max(BRAIN_LOOK_LEVEL.max).optional()
    .describe(`How much light spreads around the points: 1 is the default, 0 is none, ${BRAIN_LOOK_LEVEL.max} is a strong haze.`),
  colours: z.record(z.string().min(1).max(40), brainLookColour.nullable()).optional()
    .describe('A colour per group, keyed by the group\'s exact name from brain_look\'s groups, as #rrggbb; null gives a group its own colour back.'),
  reset: z.boolean().optional().describe('Put everything back to the calm default before applying the rest.'),
}).strict();

export const spaceManageArgs = z
  .object({
    module: z.string().optional(),
    label: z.string().optional(),
    spaceId: z.string().optional(),
    on: z.boolean().optional(),
    peek: z.boolean().optional(),
  })
  .catch({});

export const spaceManageNoParameters = Type.Object({}, { additionalProperties: false });
export const spaceManageAddParameters = Type.Unsafe<z.input<typeof spaceManageAdd>>(z.toJSONSchema(spaceManageAdd, { io: 'input' }));
export const spaceManageBrainLookParameters = Type.Unsafe<z.input<typeof spaceManageBrainLook>>(z.toJSONSchema(spaceManageBrainLook, { io: 'input' }));
export const spaceManageUpdateParameters = Type.Unsafe<z.input<typeof spaceManageUpdate>>(z.toJSONSchema(spaceManageUpdate, { io: 'input' }));

export interface SpaceManage {
  types: () => ContractsTypes.ModuleSummary[];
  list: () => ContractsTypes.InstanceSummary[];
  add: (input: ContractsTypes.InstanceAddInput) => Promise<string>;
  rename: (input: ContractsTypes.InstanceRenameInput) => Promise<void>;
  enable: (input: ContractsTypes.InstanceEnableInput) => Promise<void>;
  peek: (input: ContractsTypes.InstancePeekInput) => Promise<void>;
  brainLook: () => ContractsTypes.BrainLook;
  brainGroups: () => string[];
  setBrainLook: (look: ContractsTypes.BrainLook) => Promise<void>;
  accountUse: (input: SpaceManageAccountUse) => Promise<string | null>;
}

export interface SpaceManageAccountUse {
  instanceId: string;
  id: string;
  connector: string;
}
