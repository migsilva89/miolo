import type * as HelloSchemas from './hello.schemas';
import type { z } from 'zod';

const MINUTE = 60_000;

const HOUR = 60 * MINUTE;

const DAY = 24 * HOUR;

export function helloSeed(now: number): z.infer<typeof HelloSchemas.helloStore> {
  return {
    activity: [
      { bot: 'Mail round', text: 'Sorted 23 emails, archived 14 newsletters and drafted 1 reply', at: now - 12 * MINUTE },
      { bot: 'Server watch', text: 'backup-01 is at 91% disk; proposed a clean-up', at: now - 40 * MINUTE },
      { bot: 'Standup', text: 'Wrote today\'s standup for Sprint 14', at: now - 3 * HOUR },
      { bot: 'Budget check', text: 'Found a streaming charge taken twice', at: now - 5 * HOUR },
    ],
    mail: {
      inbox: [
        { id: 'm1', from: 'Marta Reis', subject: 'Contract renewal: can we talk Thursday?', preview: 'Hi! Before the end of the month I would like to go over the new terms…', at: now - 25 * MINUTE, tag: 'reply' },
        { id: 'm2', from: 'Northwind Air', subject: 'Your booking LIS → BER is confirmed', preview: 'Booking ref K7QW2P · 12 Dec, 07:40 · Seat 14A', at: now - 2 * HOUR, tag: 'travel' },
        { id: 'm3', from: 'Grocer Online', subject: 'Receipt for order #48213', preview: '€64.20 · delivered Saturday', at: now - 4 * HOUR, tag: 'receipt' },
        { id: 'm4', from: 'Design Weekly', subject: 'Issue 212: motion in interfaces', preview: 'This week: springs, easing curves and when to stop animating…', at: now - 6 * HOUR, tag: 'archived' },
        { id: 'm5', from: 'Rui Matos', subject: 'Photos from Saturday', preview: 'Shared an album with you: 48 photos', at: now - 9 * HOUR, tag: 'fyi' },
      ],
      drafts: [
        {
          id: 'd1',
          to: 'Marta Reis',
          subject: 'Re: Contract renewal',
          body: 'Hi Marta, Thursday works. Shall we say 15:00 on a call? I will read the new terms before then and send you my notes on Wednesday.',
          answers: 'm1',
        },
      ],
    },
    jira: {
      project: 'PAY',
      sprint: 'Sprint 14',
      daysLeft: 4,
      issues: [
        { key: 'PAY-131', title: 'Refunds over €500 need a second approver', status: 'todo', who: 'A', points: 5, blocked: null },
        { key: 'PAY-140', title: 'Export statements as CSV', status: 'todo', who: 'R', points: 3, blocked: null },
        { key: 'PAY-142', title: 'Card payments fail for 3-D Secure v1 banks', status: 'doing', who: 'Y', points: 8, blocked: 'Blocked 3 days: waiting on the bank\'s sandbox' },
        { key: 'PAY-137', title: 'Show fees before the payment is confirmed', status: 'doing', who: 'M', points: 3, blocked: null },
        { key: 'PAY-139', title: 'Retry webhooks with backoff', status: 'review', who: 'Y', points: 5, blocked: null },
        { key: 'PAY-128', title: 'Move invoices to the new PDF service', status: 'done', who: 'A', points: 5, blocked: null },
        { key: 'PAY-133', title: 'Audit log for admin actions', status: 'done', who: 'M', points: 5, blocked: null },
      ],
      standup: 'Yesterday: PAY-139 merged, waiting for review. Today: PAY-137, the fees screen. Blocked: PAY-142 still needs the bank\'s sandbox.',
      proposal: { key: 'PAY-139', text: 'PAY-139 was merged yesterday. Move it to Done?' },
    },
    money: {
      month: 'November',
      budget: 2400,
      categories: [
        { name: 'Home', spent: 820, budget: 850 },
        { name: 'Food', spent: 512, budget: 600 },
        { name: 'Transport', spent: 164, budget: 250 },
        { name: 'Subscriptions', spent: 71, budget: 60 },
        { name: 'Going out', spent: 275, budget: 400 },
      ],
      transactions: [
        { id: 't1', merchant: 'Grocer Online', amount: -64.2, category: 'Food', at: now - 4 * HOUR, from: 'From a receipt in Mail', flag: null },
        { id: 't2', merchant: 'StreamFlix', amount: -12.99, category: 'Subscriptions', at: now - 6 * DAY, from: null, flag: 'Charged twice' },
        { id: 't3', merchant: 'StreamFlix', amount: -12.99, category: 'Subscriptions', at: now - 6 * DAY, from: null, flag: 'Charged twice' },
        { id: 't4', merchant: 'City Metro', amount: -40, category: 'Transport', at: now - 8 * DAY, from: null, flag: null },
        { id: 't5', merchant: 'Salary', amount: 2950, category: 'Income', at: now - 9 * DAY, from: null, flag: null },
      ],
      proposal: { text: 'StreamFlix took €12.99 twice on 18 November. Draft an email asking them for a refund?' },
    },
    servers: {
      machines: [
        { name: 'web-01', role: 'Website', cpu: 23, memory: 61, disk: 48, up: '41 days' },
        { name: 'db-01', role: 'Database', cpu: 41, memory: 78, disk: 66, up: '41 days' },
        { name: 'backup-01', role: 'Nightly backups', cpu: 7, memory: 22, disk: 91, up: '112 days' },
        { name: 'home-nas', role: 'Photos and files', cpu: 3, memory: 35, disk: 58, up: '9 days' },
      ],
      proposal: { name: 'backup-01', text: 'Delete backup logs older than 30 days on backup-01? It frees about 38 GB.' },
    },
  };
}
