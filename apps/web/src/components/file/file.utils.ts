const FILE_PATH = '/files/';

export function fileLinkOf(url: string): string | null {
  try {
    const parsed = new URL(url, location.origin);

    return parsed.origin === location.origin && parsed.pathname.startsWith(FILE_PATH) ? `${parsed.pathname}${parsed.search}` : null;
  } catch {
    return null;
  }
}

export function fileNameOf(url: string): string {
  const last = url.split('?')[0]?.split('/').at(-1) ?? '';

  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
