import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../src/core/save/store';
import { Outbox, OUTBOX_KEY } from '../../src/state/outbox';
import { SyncIssues } from '../../src/ui/settings/SyncIssues';

it('shows persisted sync failures only to the owning account and updates on a drain', async () => {
  const storage = createMemoryStorage();
  const outbox = new Outbox(storage);
  const afterWrite = vi.fn();
  const off = outbox.subscribe(afterWrite);
  const stamp = '2026-01-01T12:00:00Z';
  const entries = [
    ['upload', 'player-one'], ['delete', 'player-one'], ['private', 'player-two'], ['legacy', undefined],
  ] as const;
  for (const [id, uid] of entries) outbox.enqueue(id, id === 'delete' ? 'delete-workout' : 'submit-workouts', { uid }, stamp);
  await outbox.drain(async op => op.id === 'delete'
    ? { status: 'conflict', reason: 'Workout version changed' }
    : { status: 'rejected', reason: `Invalid ${op.id}` }, 0, stamp);
  expect(afterWrite).toHaveBeenCalledTimes(8);
  expect(outbox.getRevision()).toBe(8);
  off();
  outbox.dismissConflict('missing');
  expect(afterWrite).toHaveBeenCalledTimes(8);

  const persisted = new Outbox(storage);
  const view = (userId: string) => renderToStaticMarkup(createElement(SyncIssues, { outbox: persisted, userId }));
  expect(view('player-one')).toContain('Sync issues (2)');
  expect(view('player-one')).toContain('Workout deletion · Conflict');
  expect(view('player-one')).toContain('Invalid upload');
  expect(view('player-one')).not.toMatch(/Invalid (private|legacy)/);
  expect(view('unknown')).toBe('');
});

it('keeps Settings readable when saved issue records are malformed', () => {
  const storage = createMemoryStorage();
  storage.setItem(OUTBOX_KEY, JSON.stringify({ v: 1, ops: [], conflicts: [null, {}], rejected: {} }));
  const outbox = new Outbox(storage);
  expect(renderToStaticMarkup(createElement(SyncIssues, { outbox, userId: 'player' }))).toBe('');
});
