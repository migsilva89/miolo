import type { ModuleConnector } from '@miolo/module-kit';

const GOOGLE_IMAP_HOST = 'imap.gmail.com';

const GOOGLE_IMAP_PORT = 993;

function googleQuote(text: string): string {
  return `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
}

async function googleImapCheck(account: string, secret: string): Promise<string | null> {
  const answer = Promise.withResolvers<string | null>();
  let received = '';
  let isSent = false;

  const socket = await Bun.connect({
    hostname: GOOGLE_IMAP_HOST,
    port: GOOGLE_IMAP_PORT,
    tls: true,
    socket: {
      data: (open, chunk) => {
        received += chunk.toString();

        if (!isSent && received.includes('* OK')) {
          isSent = true;
          open.write(`a1 LOGIN ${googleQuote(account)} ${googleQuote(secret)}\r\n`);
        }

        if (/^a1 OK/mu.test(received)) {
          open.write('a2 LOGOUT\r\n');
          answer.resolve(null);
        } else if (/^a1 (?:NO|BAD)/mu.test(received)) {
          answer.resolve('Gmail refused this address and app password. Check the address, and make a new app password if this one was deleted.');
        }
      },
      error: () => answer.resolve('Miolo could not reach Gmail; check the internet connection.'),
      close: () => answer.resolve('Gmail closed the connection before answering.'),
    },
  }).catch(() => null);

  if (!socket) {
    return 'Miolo could not reach Gmail; check the internet connection.';
  }

  try {
    return await answer.promise;
  } finally {
    socket.end();
  }
}

export default {
  id: 'google',
  name: 'Google',
  icon: '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#ea4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5L6.4 10C7.2 7.8 9.4 6 12 6z"/></svg>',
  ways: [
    {
      kind: 'app-password',
      label: 'Gmail app password',
      help: 'https://myaccount.google.com/apppasswords',
      hint: 'On that Google page, name a new app password "Miolo" and copy its 16 letters. The page appears only when 2-Step Verification is on.',
      scopes: ['mail'],
      check: googleImapCheck,
    },
  ],
} satisfies ModuleConnector;
