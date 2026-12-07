import { artifactSummary } from '@miolo/contracts';
import { z } from 'zod';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFiles } from '@excalidraw/excalidraw/types';
import type { StateStore } from '@json-render/core';
import type { Artifact, artifactComponents, ArtifactVersion } from '@miolo/contracts';

export const artifactFrameMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('miolo.artifact-height'),
    height: z.number(),
    isWide: z.boolean(),
  }),
  z.object({ type: z.literal('miolo.artifact-link'), url: z.url({ protocol: /^https?$/u }) }),
  z.object({
    type: z.literal('miolo.artifact-wheel'),
    dx: z.number(),
    dy: z.number(),
  }),
]);

export interface ArtifactPaneShown {
  artifact: Artifact;
  store: StateStore;
  versions: ArtifactVersion[];
}

export interface ArtifactBoardDrawn {
  elements: readonly ExcalidrawElement[];
  files: BinaryFiles;
}

export const artifactToolOutput = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The tool output is not JSON' });

    return z.NEVER;
  }
}).pipe(artifactSummary);

export type ArtifactListItem = z.infer<typeof artifactComponents.List.props>['items'][number];
