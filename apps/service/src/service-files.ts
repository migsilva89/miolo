import { botAttachmentTarget } from '@miolo/contracts';
import { instanceFileOfPath, rpcAuthorized } from '@miolo/core';
import { join } from 'node:path';
import type { ServiceAttachmentsParams, ServiceFilesParams, ServiceToolsParams } from './types/service.types';

const SERVICE_FILES_RANGE = /^bytes=(\d*)-(\d*)$/u;

export function serviceFiles({ instances, token, isDevice }: ServiceFilesParams): (request: Request) => Response {
  return (request) => {
    if (!rpcAuthorized(request.headers, token, isDevice)) {
      return new Response(null, { status: 401 });
    }

    const path = instanceFileOfPath(instances.queries.running(), new URL(request.url).pathname);

    if (!path) {
      return new Response(null, { status: 404 });
    }

    return serviceFileResponse(request, path);
  };
}

function serviceFileResponse(request: Request, path: string, extra: Record<string, string> = {}): Response {
  const file = Bun.file(path);
  const headers = { 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'content-type': file.type, ...extra };
  const range = SERVICE_FILES_RANGE.exec(request.headers.get('range') ?? '');

  if (!range) {
    return new Response(file, { headers });
  }

  const size = file.size;
  const start = range[1] === '' ? Math.max(0, size - Number(range[2])) : Number(range[1]);
  const end = range[1] !== '' && range[2] !== '' ? Math.min(Number(range[2]), size - 1) : size - 1;

  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  }

  return new Response(file.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) },
  });
}

export function serviceAttachments({ bots, token, isDevice }: ServiceAttachmentsParams): (request: Bun.BunRequest<'/attachments/:attachmentId'>) => Promise<Response> {
  return async (request) => {
    if (!rpcAuthorized(request.headers, token, isDevice)) {
      return new Response(null, { status: 401 });
    }

    const query = new URL(request.url).searchParams;
    const conversationId = query.get('conversationId');

    const target = botAttachmentTarget.safeParse({
      instanceId: query.get('instanceId'),
      botId: query.get('botId'),
      conversationId: conversationId === null ? undefined : Number(conversationId),
      attachmentId: request.params.attachmentId,
    });

    if (!target.success) {
      return new Response(null, { status: 400 });
    }

    const found = await bots.queries.attachmentFile(target.data).catch(() => null);

    if (!found || !await Bun.file(found.path).exists()) {
      return new Response(null, { status: 404 });
    }

    return serviceFileResponse(request, found.path, {
      'content-type': found.attachment.mediaType,
      'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(found.attachment.name)}`,
    });
  };
}

export function serviceFilesModule(moduleBuilds: string): (request: Bun.BunRequest<'/modules/:id/:hash/:file'>) => Promise<Response> {
  return async (request) => {
    const { id, hash, file } = request.params;

    if (!/^[a-z0-9-]+$/u.test(id) || !/^[a-f0-9]+$/u.test(hash) || !['view.js', 'view.css'].includes(file)) {
      return new Response(null, { status: 404 });
    }

    const found = Bun.file(join(moduleBuilds, id, hash, file));

    return await found.exists() ? new Response(found, { headers: { 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response(null, { status: 404 });
  };
}

export function serviceNoteFiles(notes: ServiceToolsParams['notes'], isAllowed: (headers: Headers) => boolean): (request: Bun.BunRequest<'/notes/files/:noteId/:file'>) => Response {
  return (request) => {
    if (!isAllowed(request.headers)) {
      return new Response(null, { status: 401 });
    }

    const path = notes.queries.image(request.params);

    return path ? new Response(Bun.file(path), { headers: { 'cache-control': 'private, max-age=31536000, immutable' } }) : new Response(null, { status: 404 });
  };
}
