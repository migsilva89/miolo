import type { PanelAttachmentTarget } from '../../types/panel.types';

export function panelAttachmentUrl({ instanceId, botId, conversationId, attachmentId }: PanelAttachmentTarget): string {
  const query = new URLSearchParams({ instanceId, botId });

  if (conversationId !== undefined) {
    query.set('conversationId', String(conversationId));
  }

  return `/attachments/${encodeURIComponent(attachmentId)}?${query.toString()}`;
}
