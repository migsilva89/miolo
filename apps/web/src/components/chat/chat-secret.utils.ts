const CHAT_SECRET_WORD = /[A-Za-z0-9_\-./+=]{24,512}/gu;

const CHAT_SECRET_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

const CHAT_SECRET_HEX_ID = /^(?:[0-9a-f]{24,31}|[0-9a-f]{40}|[0-9a-f]{64})$/iu;

const CHAT_SECRET_SLUG = /^[a-z0-9]{1,11}(?:[-_.][a-z0-9]{1,11})+$/u;

const CHAT_SECRET_ENTROPY_MIN = 3.5;

const CHAT_SECRET_SKIPPED_WORDS = new Set(['IS', 'THE', 'MY', 'HERE', 'USE', 'THIS', 'IT', 'AND', 'WITH', 'E', 'O', 'A', 'É', 'ESTA', 'ESTE', 'AQUI']);

function chatSecretEntropy(word: string): number {
  const counts = new Map<string, number>();

  for (const char of word) {
    counts.set(char, (counts.get(char) ?? 0) + 1);
  }

  return [...counts.values()].reduce((total, count) => {
    const share = count / word.length;

    return total - share * Math.log2(share);
  }, 0);
}

function chatSecretToken(text: string, index: number, length: number): string {
  const start = text.lastIndexOf(' ', index) + 1;
  const end = text.indexOf(' ', index + length);

  return text.slice(start, end < 0 ? text.length : end).split('\n').find((part) => part.includes(text.slice(index, index + length))) ?? '';
}

function chatSecretLooks(word: string, token: string): boolean {
  const isUrlOrPath = token.includes('://') || token.startsWith('www.') || /^(?:\/|\.\/|~\/|[A-Za-z]:\\)/u.test(token);

  return !isUrlOrPath
    && /[A-Za-z]/u.test(word)
    && /\d/u.test(word)
    && !CHAT_SECRET_UUID.test(word)
    && !CHAT_SECRET_HEX_ID.test(word)
    && !CHAT_SECRET_SLUG.test(word)
    && chatSecretEntropy(word) >= CHAT_SECRET_ENTROPY_MIN;
}

export function chatSecretFind(text: string): string[] {
  const found = [...text.matchAll(CHAT_SECRET_WORD)]
    .filter((match) => chatSecretLooks(match[0], chatSecretToken(text, match.index, match[0].length)))
    .map((match) => match[0]);

  return [...new Set(found)];
}

export function chatSecretName(text: string, secret: string): string {
  const before = text.slice(0, text.indexOf(secret)).replaceAll(/[^\p{L}\p{N}\s_]/gu, ' ').trim().split(/\s+/u).reverse();
  const word = before.map((part) => part.toUpperCase()).find((part) => /^[A-Z][A-Z0-9_]{2,63}$/u.test(part) && !CHAT_SECRET_SKIPPED_WORDS.has(part));

  return word ?? 'API_KEY';
}

export function chatSecretMask(secret: string): string {
  return `${secret.slice(0, 4)}••••${secret.slice(-4)}`;
}
