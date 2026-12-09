'use client';
// Settings -> Account. Local Demo Mode: a plain note. Configured: magic-link sign-in, status, and the link choice.
import { useState } from 'react';
import { LOCAL_MODE_NOTE } from '../../net/config';
import { getNetRuntime } from '../../net/runtime';
import { SyncIssues } from './SyncIssues';
import { useAccount } from './useAccount';

export function AccountSection() {
  const a = useAccount();
  const outbox = getNetRuntime()?.outbox;
  const [email, setEmail] = useState('');
  if (a.mode === 'local') {
    return (
      <div className="stack tight" data-testid="account-section">
        <span className="label">Account</span>
        <p className="fine gold" data-testid="account-local-note">{LOCAL_MODE_NOTE}</p>
        <p className="fine muted">Your hero lives on this device. Rivals are local practice heroes.</p>
      </div>
    );
  }
  return (
    <div className="stack tight" data-testid="account-section">
      <span className="label">Account</span>
      {a.mode === 'signed-out' ? (
        <>
          <p className="fine muted" data-testid="account-status">Not signed in. Your progress stays on this device.</p>
          <input className="field" type="email" inputMode="email" autoComplete="email" aria-label="Email" placeholder="you@example.com" data-testid="account-email"
            style={{ minHeight: 44 }} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" data-testid="account-signin" disabled={a.busy || !/.+@.+\..+/.test(email)} onClick={() => void a.signIn(email)}>Email me a sign-in link</button>
        </>
      ) : (
        <>
          <p className="fine" data-testid="account-status">Signed in{a.email ? ` as ${a.email}` : ''}.</p>
          {a.plan && a.local && a.remote && (
            <div className="card stack tight" data-testid="link-sheet">
              <p><b>{a.plan.action === 'choose' ? 'Choose which progress to keep' : a.plan.action === 'upload-local' ? 'Upload this device\'s progress' : 'Use your account\'s progress'}</b></p>
              <p className="fine muted">{a.plan.reason}</p>
              <p className="fine">This device: {a.local.workouts} workouts, level {a.local.level}. Account: {a.remote.workouts} workouts, level {a.remote.level}.</p>
              {a.plan.action === 'upload-local' && <button className="btn primary" data-testid="link-upload" onClick={() => void a.uploadLocal()}>Upload my progress</button>}
              {a.plan.action === 'use-remote' && <p className="fine muted" data-testid="link-use-remote">Your account is what friends see. Downloading it to this device is not built yet; nothing on this device was changed.</p>}
              {a.plan.action === 'choose' && (
                <div className="row">
                  <button className="btn grow" data-testid="link-keep-remote" onClick={() => a.choose('remote')}>Keep account</button>
                  <button className="btn grow" data-testid="link-keep-local" onClick={() => a.choose('local')}>Keep this device</button>
                </div>
              )}
            </div>
          )}
          {a.userId && outbox && <SyncIssues outbox={outbox} userId={a.userId} />}
          <button className="btn ghost" data-testid="account-signout" onClick={() => void a.signOut()}>Sign out</button>
        </>
      )}
      {a.message && <p className="fine gold" role="status" data-testid="account-msg">{a.message}</p>}
    </div>
  );
}
