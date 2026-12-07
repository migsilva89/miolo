import { SECRET_PART_BYTES, SECRET_PARTS_MARK } from './secret.constants';

export function secretService(dataDir: string): string {
  return process.env.MIOLO_DATA_DIR ? `miolo:${dataDir}` : 'miolo';
}

export function secretName({ instanceId, key }: { instanceId: string; key: string }): string {
  return `${instanceId}.${key}`;
}

export function secretPartName(name: string, index: number): string {
  return `${name}#${index}`;
}

export function secretPartCount(stored: string | null): number {
  if (!stored?.startsWith(SECRET_PARTS_MARK)) {
    return 0;
  }

  const count = Number(stored.slice(SECRET_PARTS_MARK.length));

  return Number.isInteger(count) && count > 0 ? count : 0;
}

export function secretSplit(value: string): string[] {
  const parts: string[] = [];
  let part = '';
  let bytes = 0;

  for (const char of value) {
    const size = Buffer.byteLength(char);

    if (bytes + size > SECRET_PART_BYTES) {
      parts.push(part);
      part = '';
      bytes = 0;
    }

    part += char;
    bytes += size;
  }

  return [...parts, part];
}

export async function secretDeleteParts(service: string, name: string): Promise<void> {
  const count = secretPartCount(await Bun.secrets.get({ service, name }));

  await Promise.all(Array.from({ length: count }, async (_, index) => Bun.secrets.delete({ service, name: secretPartName(name, index + 1) })));
}
