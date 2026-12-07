import { z } from 'zod';
import { instanceTarget } from './instance.types';

export const bookmark = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  address: z.url({ protocol: /^https?$/u }),
  addedBy: z.string().min(1),
});

export const bookmarkList = z.array(bookmark);

export const bookmarkAddInput = instanceTarget.extend({
  title: bookmark.shape.title,
  address: bookmark.shape.address,
  addedBy: bookmark.shape.addedBy.default('owner'),
});

export const bookmarkTarget = instanceTarget.extend({ bookmarkId: z.uuid() });

export const bookmarkRenameInput = bookmarkTarget.extend({ title: bookmark.shape.title });

export const bookmarkMoveInput = bookmarkTarget.extend({ to: z.number().int().nonnegative() });

export const bookmarkChangeResult = z.void();

export type Bookmark = z.infer<typeof bookmark>;
export type BookmarkAddInput = z.infer<typeof bookmarkAddInput>;
export type BookmarkTarget = z.infer<typeof bookmarkTarget>;
export type BookmarkRenameInput = z.infer<typeof bookmarkRenameInput>;
export type BookmarkMoveInput = z.infer<typeof bookmarkMoveInput>;
