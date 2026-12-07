import * as contracts from '@miolo/contracts';
import * as ui from '@miolo/ui';
import * as React from 'react';
import * as ReactDom from 'react-dom';
import * as ReactDomClient from 'react-dom/client';
import * as jsxRuntime from 'react/jsx-runtime';
import * as zod from 'zod';
import { z } from 'zod';
import type { ViewModule } from '@miolo/module-kit';

export const MODULE_VIEWS_POLL_MS = 3000;

export type ModuleViewFactory = (require: (name: string) => object) => ViewModule;

export const moduleViewHosts = new Map<string, object>([
  ['react', React],
  ['react/jsx-runtime', jsxRuntime],
  ['react-dom', ReactDom],
  ['react-dom/client', ReactDomClient],
  ['zod', zod],
  ['@miolo/contracts', contracts],
  ['@miolo/module-kit', {}],
  ['@miolo/ui', ui],
]);

export const moduleToolDrawn = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The tool output is not JSON' });

    return z.NEVER;
  }
}).pipe(z.object({
  result: z.object({
    module: z.string(),
    kind: z.string(),
    data: z.json(),
  }),
  text: z.string(),
}));

export interface ModuleStyleCopied {
  key: string;
  names: string[];
}
