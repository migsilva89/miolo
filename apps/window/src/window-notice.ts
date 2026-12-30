import { Notification } from 'electron';
import type { SystemNoticeMessage } from '@miolo/contracts';

// A notice nobody holds is collected, and its click with it.
const windowNotices = new Set<Notification>();

// A bot that needs the owner, or finished, while the window is in the background; the page decides on sound. A click
// brings Miolo forward with that bot's chat open.
export function windowNoticeShow({ title, body, silent }: SystemNoticeMessage['notice'], onClick: () => void): void {
  const notice = new Notification({
    title,
    body,
    silent,
  });

  windowNotices.add(notice);
  notice.on('click', () => {
    windowNotices.delete(notice);
    onClick();
  });
  notice.on('close', () => windowNotices.delete(notice));
  notice.show();
}
