import { INSTANCE_IMPORT_MAX_BYTES } from '@miolo/contracts';
import { rpcAuthorized } from '@miolo/core';
import { serviceImportRefusal } from './types/service.types';
import type { InstanceImportAnswer } from '@miolo/contracts';
import type { RpcContext } from '@miolo/core';

function serviceImportRefused(refusal: string, status: number): Response {
  const answer: InstanceImportAnswer = { preview: null, refusal };

  return Response.json(answer, { status });
}

export async function serviceImport({ archive, token, phone }: Pick<RpcContext, 'archive' | 'token' | 'phone'>, request: Request): Promise<Response> {
  if (!rpcAuthorized(request.headers, token, phone.queries.isDevice)) {
    return new Response(null, { status: 401 });
  }

  if (Number(request.headers.get('content-length') ?? 0) > INSTANCE_IMPORT_MAX_BYTES) {
    return serviceImportRefused('This file is larger than 1 GB, so it is not imported.', 413);
  }

  try {
    const answer: InstanceImportAnswer = { preview: await archive.actions.upload(new Uint8Array(await request.arrayBuffer())), refusal: null };

    return Response.json(answer);
  } catch (error) {
    const refusal = serviceImportRefusal.safeParse(error);

    return serviceImportRefused(refusal.success ? refusal.data.data.fields.file.message : 'This file could not be read.', 400);
  }
}
