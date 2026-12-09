'use client';
import { useSyncExternalStore } from 'react';
import { opAccount } from '../../net/sync';
import type { Outbox, OutboxConflict } from '../../state/outbox';

const labels = {
  'edit-workout': 'Workout edit',
  'submit-workouts': 'Workout upload',
  'delete-workout': 'Workout deletion',
  challenge: 'Challenge',
  profile: 'Profile update',
};

function visibleIssues(entries: OutboxConflict[], userId: string) {
  if (!Array.isArray(entries)) return [];
  return entries.filter(issue =>
    issue?.op && opAccount(issue.op) === userId && Object.hasOwn(labels, issue.op.kind)
    && typeof issue.reason === 'string' && typeof issue.at === 'string' && Number.isFinite(Date.parse(issue.at)),
  );
}

export function SyncIssues({ outbox, userId }: { outbox: Outbox; userId: string }) {
  useSyncExternalStore(outbox.subscribe, outbox.getRevision, outbox.getRevision);
  const issues = [
    ...visibleIssues(outbox.conflicts(), userId).map(issue => ({ ...issue, status: 'Conflict' })),
    ...visibleIssues(outbox.rejected(), userId).map(issue => ({ ...issue, status: 'Rejected' })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (!issues.length) return null;
  return (
    <section aria-label="Sync issues" className="card stack tight">
      <strong>Sync issues ({issues.length})</strong>
      <p className="fine muted">These changes did not reach your account. You can keep playing on this device.</p>
      <ul className="stack tight" style={{ paddingInlineStart: 18, overflowWrap: 'anywhere' }}>
        {issues.map(({ op, status, reason, at }, index) => (
          <li key={`${op.id}-${at}-${index}`}>
            <b>{labels[op.kind]} · {status}</b>
            <div className="fine">{reason}</div>
            <time className="fine muted" dateTime={at}>{new Date(at).toLocaleString()}</time>
          </li>
        ))}
      </ul>
    </section>
  );
}
