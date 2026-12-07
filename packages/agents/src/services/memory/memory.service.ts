import { memoryApply, memoryRead, memoryUpdate } from './memory.utils';
import type * as MemoryTypes from '../../types/memory.types';
import type { MemoryList } from '@miolo/contracts';

export function makeMemoryService() {
  return {
    queries: {
      list: (scope: MemoryTypes.MemoryScope): MemoryList => {
        const file = memoryRead(scope);

        return { memories: file.memories, limit: scope.limit, learning: file.learning };
      },
    },
    actions: {
      change: async (scope: MemoryTypes.MemoryScope, ops: MemoryTypes.MemoryOp[]): Promise<void> => {
        await memoryUpdate(scope, (file) => ({ ...file, memories: memoryApply(file.memories, ops, 'owner', scope.limit).memories }));
      },
    },
  };
}

export type MemoryService = ReturnType<typeof makeMemoryService>;
