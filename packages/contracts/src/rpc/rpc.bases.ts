import { errorSchemas } from '@miolo/errors';
import { oc } from '@orpc/contract';

export const ocAuth = oc.errors({ UNAUTHORIZED: errorSchemas.UNAUTHORIZED });

export const ocFind = ocAuth.errors({ NOT_FOUND: errorSchemas.NOT_FOUND });

export const ocWrite = ocFind.errors({ VALIDATION_ERROR: errorSchemas.VALIDATION_ERROR, CONFLICT: errorSchemas.CONFLICT });
