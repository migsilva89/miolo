import { resolveElementProps, validateSpec } from '@json-render/core';
import { ARTIFACT, artifactComponents, artifactSpec } from '@miolo/contracts';
import { Errors } from '@miolo/errors';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { artifactBoardItemsSpec, artifactRecordFile } from '../../types/artifact.types';
import { artifactBoardFromItems } from './artifact-board.utils';
import { ARTIFACT_DIR, ARTIFACT_PICTURE, ARTIFACT_PICTURE_WAIT, ARTIFACT_RECORD } from './artifact.constants';
import type * as ArtifactTypes from '../../types/artifact.types';
import type * as ContractsTypes from '@miolo/contracts';

function artifactSpaceDir(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string): string {
  const dir = deps.dirOf(instanceId);

  if (!dir) {
    throw new Errors.NOT_FOUND({ resource: 'space', resourceId: instanceId });
  }

  return join(dir, ARTIFACT_DIR);
}

function artifactDir(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, artifactId: string): string {
  return join(artifactSpaceDir(deps, instanceId), artifactId);
}

export function artifactRecords(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string): ArtifactTypes.ArtifactRecord[] {
  const root = artifactSpaceDir(deps, instanceId);

  if (!existsSync(root)) {
    return [];
  }

  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, ARTIFACT_RECORD)))
    .flatMap((entry) => {
      const parsed = artifactRecordFile.safeParse(readFileSync(join(root, entry.name, ARTIFACT_RECORD), 'utf8'));

      return parsed.success ? [parsed.data] : [];
    })
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, ARTIFACT.listLimit);
}

export function artifactSizeBy(deps: ArtifactTypes.ArtifactServiceDeps, { instanceId, by }: ArtifactTypes.ArtifactSizeParams): number {
  if (!deps.dirOf(instanceId)) {
    return 0;
  }

  return artifactRecords(deps, instanceId)
    .filter((record) => record.createdBy === by)
    .flatMap((record) => readdirSync(artifactDir(deps, instanceId, record.id)).map((name) => join(artifactDir(deps, instanceId, record.id), name)))
    .reduce((total, file) => total + statSync(file).size, 0);
}

export function artifactRecord(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, artifactId: string): ArtifactTypes.ArtifactRecord {
  const file = join(artifactDir(deps, instanceId, artifactId), ARTIFACT_RECORD);

  if (!existsSync(file)) {
    throw new Errors.NOT_FOUND({ resource: 'artifact', resourceId: artifactId });
  }

  return artifactRecordFile.parse(readFileSync(file, 'utf8'));
}

export function artifactReadSpec(
  deps: ArtifactTypes.ArtifactServiceDeps,
  instanceId: string,
  record: ArtifactTypes.ArtifactRecord,
  version = record.version,
): ContractsTypes.ArtifactSpec {
  const file = join(artifactDir(deps, instanceId, record.id), `v${version}.json`);

  if (!record.versions.some((item) => item.version === version) || !existsSync(file)) {
    throw new Errors.NOT_FOUND({ resource: 'artifact version', resourceId: `${record.id}@${version}` });
  }

  return artifactSpec.parse(JSON.parse(readFileSync(file, 'utf8')));
}

export function artifactAssertCurrent(record: ArtifactTypes.ArtifactRecord, version: number) {
  if (record.version !== version) {
    throw new Errors.CONFLICT({ internal: `Artifact ${record.id} is at version ${record.version}, not ${version}. Read it again.` });
  }
}

export function artifactKind(spec: ContractsTypes.ArtifactSpec): ContractsTypes.ArtifactSummary['kind'] {
  if (artifactIsBoard(spec)) {
    return 'whiteboard';
  }

  return artifactIsBlocks(spec) ? 'blocks' : 'html';
}

export function artifactStoredSpec(spec: ContractsTypes.ArtifactBotSpec | ContractsTypes.ArtifactSpec): ContractsTypes.ArtifactSpec {
  if (Object.hasOwn(spec, 'items')) {
    const { items } = artifactBoardItemsSpec.parse(spec);

    return { whiteboard: artifactBoardFromItems(items), state: {} };
  }

  return artifactSpec.parse(spec);
}

export function artifactIsBoard(spec: ContractsTypes.ArtifactSpec): spec is ArtifactTypes.ArtifactBoardSpec {
  return Object.hasOwn(spec, 'whiteboard');
}

export function artifactPictureFile(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, artifactId: string, version: number): string {
  return join(artifactDir(deps, instanceId, artifactId), `v${version}.${ARTIFACT_PICTURE}`);
}

export function artifactWritePicture(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, artifactId: string, version: number, picture: string) {
  writeFileSync(artifactPictureFile(deps, instanceId, artifactId, version), Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
}

async function artifactPictureWaitFor(file: string, left: number): Promise<boolean> {
  if (existsSync(file) || left <= 0) {
    return existsSync(file);
  }

  await Bun.sleep(ARTIFACT_PICTURE_WAIT.stepMs);

  return artifactPictureWaitFor(file, left - ARTIFACT_PICTURE_WAIT.stepMs);
}

export async function artifactPictureSeen(
  deps: ArtifactTypes.ArtifactServiceDeps,
  { instanceId, artifactId, version }: ContractsTypes.ArtifactGetInput,
): Promise<ArtifactTypes.ArtifactPictureSeen[]> {
  const record = artifactRecord(deps, instanceId, artifactId);
  const file = artifactPictureFile(deps, instanceId, artifactId, version ?? record.version);
  const isShown = record.kind === 'html' ? await artifactPictureWaitFor(file, ARTIFACT_PICTURE_WAIT.ms) : existsSync(file);

  return (record.kind === 'whiteboard' || record.kind === 'html') && isShown ? [{ data: readFileSync(file).toString('base64'), mimeType: 'image/png' }] : [];
}

export function artifactWriteInPlace(
  deps: ArtifactTypes.ArtifactServiceDeps,
  instanceId: string,
  record: ArtifactTypes.ArtifactRecord,
  spec: ContractsTypes.ArtifactSpec,
  by: string,
) {
  artifactAssertSpec(spec);
  writeFileSync(join(artifactDir(deps, instanceId, record.id), `v${record.version}.json`), JSON.stringify(spec));
  artifactWriteRecord(deps, instanceId, {
    ...record,
    updatedAt: Date.now(),
    updatedBy: by,
  });
}

export function artifactWriteVersion(
  deps: ArtifactTypes.ArtifactServiceDeps,
  instanceId: string,
  record: ArtifactTypes.ArtifactRecord,
  spec: ContractsTypes.ArtifactSpec,
  by: string,
) {
  artifactAssertSpec(spec);

  const dir = artifactDir(deps, instanceId, record.id);
  const now = Date.now();
  const version = record.versions.length === 0 ? 1 : record.version + 1;
  const versions = [{ version, title: record.title, createdAt: now, by }, ...record.versions];
  const kept = versions.slice(0, ARTIFACT.versionsKept);

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `v${version}.json`), JSON.stringify(spec));
  versions.slice(ARTIFACT.versionsKept).forEach((old) => {
    rmSync(join(dir, `v${old.version}.json`), { force: true });
    rmSync(artifactPictureFile(deps, instanceId, record.id, old.version), { force: true });
  });
  artifactWriteRecord(deps, instanceId, {
    ...record,
    kind: artifactKind(spec),
    version,
    updatedAt: now,
    updatedBy: by,
    versions: kept,
  });
}

export function artifactWriteRecord(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, record: ArtifactTypes.ArtifactRecord) {
  const dir = artifactDir(deps, instanceId, record.id);

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, ARTIFACT_RECORD), JSON.stringify(record, null, 2));
}

export function artifactRemoveDir(deps: ArtifactTypes.ArtifactServiceDeps, instanceId: string, artifactId: string) {
  artifactRecord(deps, instanceId, artifactId);
  rmSync(artifactDir(deps, instanceId, artifactId), { recursive: true, force: true });
}

function artifactAssertSpec(spec: ContractsTypes.ArtifactSpec) {
  const issues = artifactSpecIssues(spec);

  if (issues.length > 0) {
    const message = `The artifact is not valid: ${issues.join('; ')}. Check the blocks with artifact_blocks.`;

    throw new Errors.VALIDATION_ERROR({ internal: message, fields: { spec: { message } } });
  }
}

function artifactSpecIssues(spec: ContractsTypes.ArtifactSpec): string[] {
  const bytes = new TextEncoder().encode(JSON.stringify(spec)).length;
  const most = artifactIsBoard(spec) ? ARTIFACT.boardBytesMax : ARTIFACT.specBytesMax;

  if (bytes > most) {
    return [`it is ${bytes} bytes, more than ${most}`];
  }

  if (!artifactIsBlocks(spec)) {
    return [];
  }

  if (!artifactHasTree(spec)) {
    return [`its elements must form one tree from "${spec.root}", at most ${ARTIFACT.depthMax} deep, with no element left out`];
  }

  return [
    ...validateSpec(spec).issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message),
    ...Object.entries(spec.elements).flatMap(([key, element]) => {
      const component = Object.entries(artifactComponents).find(([name]) => name === element.type)?.[1];

      if (!component) {
        return [`"${key}" has an unknown type ${element.type}`];
      }

      const parsed = component.props.safeParse(resolveElementProps(element.props, { stateModel: spec.state }));

      return parsed.success ? [] : [`"${key}" (${element.type}): ${parsed.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join(', ')}`];
    }),
  ];
}

function artifactIsBlocks(spec: ContractsTypes.ArtifactSpec): spec is ArtifactTypes.ArtifactBlocksSpec {
  return Object.hasOwn(spec, 'root');
}

function artifactHasTree(spec: ArtifactTypes.ArtifactBlocksSpec): boolean {
  const seen = new Set<string>();
  const pending = [{ id: spec.root, depth: 1 }];

  while (pending.length > 0) {
    const next = pending.pop();

    if (!next || next.depth > ARTIFACT.depthMax || seen.has(next.id) || !Object.hasOwn(spec.elements, next.id)) {
      return false;
    }

    seen.add(next.id);
    spec.elements[next.id].children.forEach((child) => pending.push({ id: child, depth: next.depth + 1 }));
  }

  return seen.size === Object.keys(spec.elements).length;
}
