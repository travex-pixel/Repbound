'use client';
// Friends tab, multiplayer panel. Local Demo Mode: the agreed label. Configured and signed in: your friend code,
// an add-friend input, incoming requests and live friends. Simulated rivals (below, in Friends.tsx) stay labelled SIMULATED.
import { useCallback, useEffect, useState } from 'react';
import { LOCAL_MODE_NOTE } from '../../net/config';
import { PendingFriendError } from '../../net/supabaseBackend';
import type { Friend, SocialMe } from '../../core/social/backend';
import { useAccount } from '../settings/useAccount';

export function OnlinePanel() {
  const a = useAccount();
  const [me, setMe] = useState<SocialMe | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [incoming, setIncoming] = useState<{ friendshipId: string; displayName: string }[]>([]);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const signedIn = a.mode === 'signed-in';
  const { backend } = a;

  const refresh = useCallback(async () => {
    const b = backend();
    if (!b) return;
    try { setMe(await b.getMe()); setFriends(await b.listFriends()); setIncoming(await b.listIncomingRequests()); } catch (e) { setMsg((e as Error).message); }
  }, [backend]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads remote data when the session appears
  useEffect(() => { if (signedIn) void refresh(); }, [signedIn, refresh]);

  if (a.mode === 'local') return <p className="fine gold" data-testid="friends-note">{LOCAL_MODE_NOTE}. Rivals marked SIMULATED are local practice heroes.</p>;
  if (!signedIn) return <p className="fine muted" data-testid="friends-note">Sign in under Settings, Account to play with friends. Rivals marked SIMULATED are local practice heroes.</p>;

  const add = async () => {
    const b = backend();
    if (!b) { setMsg('Friends are not available yet in this build.'); return; }
    try { await b.addFriendByCode(code); setMsg('Added.'); setCode(''); void refresh(); }
    catch (e) { setMsg(e instanceof PendingFriendError ? e.message : (e as Error).message); if (e instanceof PendingFriendError) setCode(''); }
  };
  const respond = async (id: string, ok: boolean) => { try { await backend()?.respondToRequest(id, ok); } catch (e) { setMsg((e as Error).message); } void refresh(); };

  return (
    <div className="card stack tight" data-testid="online-panel">
      <div className="row between"><span className="label">Your friend code</span><b className="num gold" data-testid="my-friend-code">{me?.friendCode ?? '······'}</b></div>
      <div className="row">
        <input className="field grow" aria-label="Friend code" placeholder="Friend code" autoCapitalize="characters" data-testid="add-friend-input" style={{ minHeight: 44 }} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn" data-testid="add-friend-btn" disabled={code.trim().length < 6} onClick={() => void add()}>Add</button>
      </div>
      {incoming.map((r) => (
        <div key={r.friendshipId} className="row between" data-testid="friend-request">
          <span className="fine" style={{ overflowWrap: 'anywhere' }}><b>{r.displayName}</b> wants to be friends.</span>
          <span className="row"><button className="btn small" onClick={() => void respond(r.friendshipId, true)}>Accept</button><button className="btn small ghost" onClick={() => void respond(r.friendshipId, false)}>Decline</button></span>
        </div>
      ))}
      {friends.map((f) => (
        <div key={f.card.playerId} className="row between" data-testid="live-friend"><b>{f.card.name}</b><span className="num gold">Lv {f.card.level}</span></div>
      ))}
      {msg && <p className="fine gold" role="status" data-testid="online-msg">{msg}</p>}
    </div>
  );
}
