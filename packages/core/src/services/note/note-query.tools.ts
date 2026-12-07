import { noteToolAddInput, noteToolReadInput, noteToolSearchInput } from '../../types/note.types';
import { noteActionSave } from './note-action.save';
import { noteQueryList } from './note-query.list';
import { NOTE_TOOL_SEARCH_LIMIT } from './note.constants';
import { noteFindEntry, noteFull } from './note.utils';
import type * as NoteTypes from '../../types/note.types';
import type { BotTool } from '@miolo/agents';
import type { z } from 'zod';

export function noteQueryTools(deps: NoteTypes.NoteServiceDeps, { botName, mayAdd }: NoteTypes.NoteToolsParams): BotTool[] {
  const noteTool = <Input extends z.ZodObject>(name: string, description: string, input: Input, run: NoteTypes.NoteToolRun<z.infer<Input>>): BotTool => {
    const { $schema: _dialect, ...parameters } = input.toJSONSchema({ io: 'input' });

    return {
      name,
      description,
      parameters,
      writes: false,
      isOwn: true,
      ask: () => '',
      run: async (args) => run(input.parse(args)),
    };
  };

  const search = noteTool(
    'notes_search',
    'Search the owner\'s own notes (the Notes window on the home screen), which they write by hand. Read them only when the owner asks about something they noted.',
    noteToolSearchInput,
    ({ query }) => JSON.stringify(noteQueryList(deps, { query })
      .filter((note) => note.deletedAt === null)
      .slice(0, NOTE_TOOL_SEARCH_LIMIT)
      .map(({ id, title, excerpt, updatedAt }) => ({
        id,
        title,
        excerpt,
        updatedAt: new Date(updatedAt).toISOString(),
      }))),
  );

  const read = noteTool('notes_read', 'Read one of the owner\'s notes in full, by the id notes_search gave.', noteToolReadInput, ({ noteId }) => {
    const note = noteFull(deps, noteFindEntry(deps, noteId));

    return note.deletedAt === null ? note.body : 'Refused: that note is in Recently Deleted.';
  });

  if (!mayAdd) {
    return [search, read];
  }

  const addDescription = 'Add a new note to the owner\'s Notes, only when they ask you to note something down. You can never change or delete their notes.';

  const add: BotTool = {
    ...noteTool('notes_add', addDescription, noteToolAddInput, ({ text }) => {
      const saved = noteActionSave(deps, {
        id: null,
        body: text,
        addedBy: botName,
      });

      return `Added the note "${saved.title}" to Notes.`;
    }),
    writes: true,
    isOwn: false,
    ask: (args) => `Add a note "${noteToolAddInput.parse(args).text.split('\n')[0]?.slice(0, 80)}" to your Notes?`,
  };

  return [search, read, add];
}
