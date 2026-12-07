export function botClockText(content: string, at: number): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const local = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'full',
    timeStyle: 'long',
    timeZone,
  }).format(at);

  return `[Now: ${local}, time zone ${timeZone}, ${at} in epoch milliseconds]\n\n${content}`;
}
