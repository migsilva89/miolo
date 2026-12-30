import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { readFile, stat } from 'node:fs/promises';
import { basename, isAbsolute, relative, resolve } from 'node:path';
import { attachmentSendInput, attachmentSendParameters } from '../../types/attachment.types';
import { ATTACHMENT_BYTES_MAX, ATTACHMENT_FILES, ATTACHMENT_SEND_TOOL } from './attachment.constants';
import { attachmentWrite } from './attachment.utils';

function attachmentToolOutput(text: string) {
  return { output: [{ type: 'text' as const, text }] };
}

export function attachmentToolsExtension(dir: string, botId: string) {
  const send = defineTool({
    name: ATTACHMENT_SEND_TOOL,
    description: 'Send the owner a file from your folder: it shows at that point of your reply in the chat, and in the space\'s Media, where the owner can open and save it. '
      + 'Make the file first (write it, or make it with a command), then send it by its path in your folder; a file you wrote with file_write is found by the same path. Any type, up to 10 MB.',
    parameters: attachmentSendParameters,
    replay: 'unsafe',
    execute: async (params, api) => {
      const { path } = attachmentSendInput.parse(params);

      const candidates = [resolve(dir, path), resolve(dir, ATTACHMENT_FILES, path)].filter((candidate) => {
        const inside = relative(dir, candidate);

        return inside && !inside.startsWith('..') && !isAbsolute(inside);
      });

      const found = await Promise.all(candidates.map(async (candidate) => ({ file: candidate, stat: await stat(candidate).catch(() => null) })));
      const { file, stat: size } = found.find((item) => item.stat?.isFile()) ?? { file: null, stat: null };

      if (!file || !size) {
        return attachmentToolOutput(`Refused: there is no file at ${path} in your folder.`);
      }

      if (size.size > ATTACHMENT_BYTES_MAX) {
        return attachmentToolOutput(`Refused: ${path} is larger than 10 MB.`);
      }

      const attachment = await attachmentWrite({
        dir,
        conversationId: String(api.conversationId),
        name: basename(file),
        mediaType: Bun.file(file).type.split(';')[0] ?? 'application/octet-stream',
        data: await readFile(file),
        by: botId,
      });

      return attachmentToolOutput(JSON.stringify(attachment));
    },
  });

  return defineExtension({ name: 'miolo.attachment-tools', tools: [send] });
}
