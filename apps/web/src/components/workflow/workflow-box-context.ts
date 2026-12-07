import { createContext } from 'react';
import type { WorkflowBoxActions } from '../../types/workflow.types';

export const WorkflowBoxContext = createContext<WorkflowBoxActions | null>(null);
