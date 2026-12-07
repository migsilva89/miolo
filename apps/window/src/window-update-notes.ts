import { UPDATE_NOTES_END, UPDATE_NOTES_START, UPDATE_RELEASES_REPOSITORY } from '@miolo/contracts';
import { z } from 'zod';
import type { UpdateNote } from '@miolo/contracts';

const WINDOW_NOTES_RELEASES = `https://api.github.com/repos/${UPDATE_RELEASES_REPOSITORY}/releases?per_page=30`;

const WINDOW_NOTES_MAX_VERSIONS = 10;

const WINDOW_NOTES_MAX_HEADLINES = 20;

const WINDOW_NOTES_MAX_LENGTH = 300;

const WINDOW_NOTES_TIMEOUT_MS = 10_000;

const windowNotesReleases = z.array(z.object({
  tag_name: z.string(),
  body: z.string().nullable(),
  draft: z.boolean(),
}));

function windowNotesParts(version: string): number[] {
  return version.replace(/^v/u, '').split('.').map(Number);
}

function windowNotesCompare(left: string, right: string): number {
  const [a, b] = [windowNotesParts(left), windowNotesParts(right)];
  const at = a.findIndex((part, index) => part !== (b[index] ?? 0));

  return at === -1 ? 0 : a[at] - (b[at] ?? 0);
}

// The bold opening of each "- **…**" entry between the markers; a release made before the markers gives none.
function windowNotesHeadlines(body: string): string[] {
  const start = body.indexOf(UPDATE_NOTES_START);
  const end = body.indexOf(UPDATE_NOTES_END);

  if (start === -1 || end < start) {
    return [];
  }

  return body.slice(start + UPDATE_NOTES_START.length, end)
    .split('\n')
    .map((line) => /^- \*\*(.+?)\*\*/u.exec(line)?.[1])
    .filter((headline): headline is string => headline !== undefined)
    .map((headline) => headline.replaceAll('`', '').replace(/\.$/u, '').trim().slice(0, WINDOW_NOTES_MAX_LENGTH))
    .filter((headline) => headline !== '')
    .slice(0, WINDOW_NOTES_MAX_HEADLINES);
}

// What every release after the installed one, up to the downloaded one, brings, newest first. A failure gives none,
// and the update pill works as before.
export async function windowNotesFetch(installed: string, ready: string): Promise<UpdateNote[]> {
  try {
    const answer = await fetch(WINDOW_NOTES_RELEASES, {
      headers: { accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(WINDOW_NOTES_TIMEOUT_MS),
    });

    if (!answer.ok) {
      throw new Error(`GitHub answered ${answer.status}`);
    }

    return windowNotesReleases.parse(await answer.json())
      .filter((release) => !release.draft
        && windowNotesCompare(release.tag_name, installed) > 0
        && windowNotesCompare(release.tag_name, ready) <= 0)
      .sort((left, right) => windowNotesCompare(right.tag_name, left.tag_name))
      .slice(0, WINDOW_NOTES_MAX_VERSIONS)
      .map((release) => ({ version: release.tag_name.replace(/^v/u, ''), headlines: windowNotesHeadlines(release.body ?? '') }))
      .filter((note) => note.headlines.length > 0);
  } catch (error) {
    console.error('Reading what the update brings failed:', error);

    return [];
  }
}
