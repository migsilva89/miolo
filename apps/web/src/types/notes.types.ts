import type * as ContractsTypes from '@miolo/contracts';

export interface NotesSection {
  label: string;
  notes: ContractsTypes.NoteSummary[];
}

export interface NotesImageFitted {
  blob: Blob;
  type: ContractsTypes.NoteImageType;
}
