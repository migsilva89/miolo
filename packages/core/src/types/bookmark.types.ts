import { bookmarkList } from '@miolo/contracts';
import { z } from 'zod';

export interface BookmarkServiceDeps {
  dirOf: (instanceId: string) => string | undefined;
  onChanged: () => void;
}

export interface BookmarkToolsParams {
  instanceId: string;
  botName: string;
}

export const bookmarkStored = bookmarkList.catch([]);

export const bookmarkToolListInput = z.object({}).strict();

export const bookmarkToolAddInput = z.object({
  title: z.string().trim().min(1).max(200).describe('A short name for the bookmark'),
  address: z.url({ protocol: /^https?$/u }).describe('The page address, such as https://example.com/login'),
}).strict();
