import { contract } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { implement } from '@orpc/server';
import { rpcAuthorized } from './rpc.utils';
import type { RpcContext } from '../types/rpc.types';

const rpcBase = implement(contract).$context<RpcContext>();

export const authedRouter = rpcBase.use(async ({ context, next }) => {
  if (!rpcAuthorized(context.reqHeaders, context.token, context.phone.queries.isDevice)) {
    throw new Errors.UNAUTHORIZED();
  }

  return next();
});

export const windowRouter = authedRouter.use(async ({ context, next }) => {
  if (!rpcAuthorized(context.reqHeaders, context.token)) {
    throw new Errors.UNAUTHORIZED();
  }

  return next();
});
