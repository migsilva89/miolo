export type NetResolved = { kind: 'public'; addresses: string[] } | { kind: 'local' } | { kind: 'unknown'; reason: string };

export type NetFetched = { kind: 'response'; response: Response } | { kind: 'refused'; reason: string };
