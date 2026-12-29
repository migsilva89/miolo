import type { BotFaceProps } from '@miolo/ui';

export const WELCOME_CUSTOM = 'welcome-custom';

export const WELCOME_AI_HIDDEN = ['openai', 'radius'];

export const WELCOME_STEPS = ['intro', 'ai', 'approvals', 'space', 'bot'] as const;

export const WELCOME_JUDGE_SIGN_INS = ['opencode', 'openrouter', 'cloudflare-workers-ai'] as const;

export const WELCOME_APPROVALS = [
  { title: 'Ask', note: 'Asks you before each change.' },
  { title: 'Auto', note: 'Makes the changes you asked for and asks about the rest. Jev decides which is which.' },
  { title: 'Full access', note: 'Makes changes without asking, except for bots, spaces, modules and logins.' },
] as const;

export const WELCOME_EXAMPLES: { label: string; icon: string; level: 'needs-you' | 'calm'; reason: string; x: number; y: number; faces: Pick<BotFaceProps, 'body' | 'color'>[] }[] = [
  { label: 'Bills', icon: '💳', level: 'needs-you', reason: '2 bills due this week', x: 0.2, y: 0.17, faces: [{ body: 'cloud', color: 'violet' }] },
  { label: 'Mail', icon: '✉️', level: 'needs-you', reason: '3 waiting for an answer', x: 0.8, y: 0.16, faces: [{ body: 'pebble', color: 'amber' }] },
  { label: 'Calendar', icon: '📅', level: 'calm', reason: 'Design review in 20 min', x: 0.13, y: 0.52, faces: [{ body: 'circle', color: 'blue' }] },
  { label: 'Home', icon: '🏠', level: 'needs-you', reason: 'Boiler service on Friday', x: 0.87, y: 0.5, faces: [{ body: 'squircle', color: 'green' }, { body: 'droplet', color: 'red' }] },
  { label: 'Photos', icon: '🖼️', level: 'calm', reason: '48 new from the weekend', x: 0.8, y: 0.8, faces: [{ body: 'hexagon', color: 'cream' }] },
  { label: 'Notes', icon: '📝', level: 'calm', reason: '12 new ideas this week', x: 0.2, y: 0.8, faces: [{ body: 'triangle', color: 'pink' }] },
];

export const WELCOME_INTRO_TIMES = {
  brain: 1.1,
  brainGrown: 3.5,
  notes: 3,
  cards: 4.4,
  cardsApart: 0.42,
  wire: 0.55,
  chats: [6.9, 8.7],
  typingAfter: 0.8,
  typingPerSecond: 58,
  title: 11.9,
} as const;

export const WELCOME_AI_FEATURED = [
  { id: 'anthropic', name: 'Claude', by: 'Anthropic', how: 'Uses your Claude Pro or Max plan.', recommended: 'claude-sonnet' },
  { id: 'openai-codex', name: 'ChatGPT', by: 'OpenAI', how: 'Uses your ChatGPT Plus or Pro plan.', recommended: 'gpt-' },
] as const;

export const WELCOME_BOT_PERMISSION = {
  'read-only': 'Only reads; never changes anything',
  'ask': 'Asks before every write',
  'auto': 'Writes what you asked for, asks about the rest',
  'full': 'Writes without asking',
  'bypass': 'Asks only about bots and the computer\'s settings',
} as const;

export const WELCOME_CHATS = [
  {
    example: 'Bills',
    name: 'Penny',
    x: 0.2,
    y: 0.36,
    lines: ['The electricity and internet bills are due this week, 84 € together.', 'Want me to put them in your calendar?'],
    answers: ['Yes, add them', 'Later'],
  },
  {
    example: 'Mail',
    name: 'Pip',
    x: 0.8,
    y: 0.33,
    lines: ['3 emails are waiting for an answer. The oldest is about Friday\'s invoice.', 'I drafted a reply. Want to read it?'],
    answers: ['Show draft', 'Later'],
  },
] as const;
