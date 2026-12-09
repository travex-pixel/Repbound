// SupabaseSocialBackend: SocialBackend over supabase-js. NOT VERIFIED against a live project (no credentials in the
// authoring environment); unit-tested with a fake client, and the SQL it relies on is proven with PGlite (tests/unit/rls.test.ts).
//
// Authority: the client never sends attributes, XP, items or results. Workouts go to the `submit-workouts` edge function
// through the outbox (the op id is the idempotency key); the server recomputes and returns a snapshot. That snapshot is
// kept as the SERVER card (what friends see) in its own storage key. It never overwrites the local save: the local save
// is the player's own ledger.
import type { Battle, Challenge, Friend, SocialBackend, SocialMe } from '../core/social/backend';
import { isUploadableWorkout, validateWorkout } from '../core/workouts/validate';
import { normaliseFriendCode } from '../core/social/backend';
import type { ChallengeMode } from '../core/social/challenge';
import type { BattleRecord, PublicHeroCard, Workout } from '../core/types';
import type { StorageLike } from '../core/save/store';
import { runBattle } from '../core/combat/sim';
import type { Outbox, OutboxOp, SendResult } from '../state/outbox';
import { assertUploadable, DemoUploadError } from './link';
import { mapErrorToSendResult, messageOf } from './errors';

type Res<T = unknown> = { data: T | null; error: unknown };
/** The slice of supabase-js used here. SupabaseClient satisfies it; tests supply a fake. */
export interface Builder extends PromiseLike<Res> {
  select(cols?: string): Builder; eq(col: string, v: unknown): Builder; in(col: string, v: unknown[]): Builder;
  order(col: string, o?: { ascending?: boolean }): Builder; limit(n: number): Builder;
  update(v: unknown): Builder; single(): Builder; maybeSingle(): Builder;
}
export interface SbClient {
  from(table: string): Builder;
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<Res>;
  functions: { invoke(name: string, opts: { body: unknown }): PromiseLike<Res> };
  auth: { getUser(): PromiseLike<{ data: { user: { id: string } | null }; error: unknown }> };
}

export const SERVER_CARD_KEY = 'repbound:server-card:';
export const submitOpId = (workoutId: string) => `submit:${workoutId}`;

export class PendingFriendError extends Error {
  constructor(readonly friendshipId: string) { super('Request sent. Your friend appears here once they accept.'); this.name = 'PendingFriendError'; }
}

export interface SubmitResponse {
  conflicts?: { opId: string; errors: string[] }[]; retry?: { opId: string; errors: string[] }[];
  accepted?: string[]; rejected?: { opId: string; errors: string[] }[]; snapshot?: PublicHeroCard; rulesVersion?: number; simVersion?: number;
}

export interface SupabaseBackendOptions { client: SbClient; storage: StorageLike; outbox: Outbox; now: () => string }

export class SupabaseSocialBackend implements SocialBackend {
  readonly live = true;
  constructor(private readonly o: SupabaseBackendOptions) {}

  private async userId(): Promise<string> {
    const { data, error } = await this.o.client.auth.getUser();
    if (error || !data.user) throw new Error('Not signed in.');
    return data.user.id;
  }

  async getMe(): Promise<SocialMe> {
    const id = await this.userId();
    const r = await this.o.client.from('profiles').select('display_name, friend_code').eq('id', id).single();
    const p = r.data as { display_name: string; friend_code: string } | null;
    if (r.error || !p) throw new Error('Profile not found.');
    return { playerId: id, name: p.display_name, friendCode: p.friend_code };
  }

  // ── server card (what others see) ──
  /** The last authoritative card the server returned for this account, or null. Separate from the local save. */
  async getServerCard(): Promise<PublicHeroCard | null> {
    try {
      const raw = this.o.storage.getItem(SERVER_CARD_KEY + (await this.userId()));
      return raw ? (JSON.parse(raw) as PublicHeroCard) : null;
    } catch { return null; }
  }
  private async storeServerCard(card: PublicHeroCard, account?: string): Promise<void> {
    this.o.storage.setItem(SERVER_CARD_KEY + (account ?? await this.userId()), JSON.stringify(card));
  }

  /** The client card is ignored: an empty submit asks the server to recompute and return the snapshot. */
  async publishSnapshot(_card?: PublicHeroCard): Promise<void> {
    const r = await this.invokeSubmit([]);
    if (r.error) throw new Error(messageOf(r.error));
  }

  /** Cosmetic profile (name, appearance, loadout request). The server clamps the loadout; stats are never accepted. */
  async publishProfile(p: { displayName?: string; appearance?: unknown; loadout?: unknown }): Promise<void> {
    const id = await this.userId();
    const patch: Record<string, unknown> = {};
    if (p.displayName !== undefined) patch.display_name = p.displayName;
    if (p.appearance !== undefined || p.loadout !== undefined) patch.hero_config = { appearance: p.appearance, loadout: p.loadout };
    const r = await this.o.client.from('profiles').update(patch).eq('id', id);
    if (r.error) throw new Error(messageOf(r.error));
  }

  // ── workouts via the outbox ──
  /** Queue a workout for the server. Demo saves can never be queued. The caller keeps its local ledger untouched. */
  enqueueWorkout(workout: Workout, slot: string, uid?: string): OutboxOp {
    assertUploadable(slot);
    if (!isUploadableWorkout(workout)) throw new DemoUploadError();
    return this.o.outbox.enqueue(submitOpId(workout.id), 'submit-workouts', { workout, uid }, this.o.now());
  }

  private invokeSubmit(items: { opId: string; workout: Workout }[], account?: string) {
    return this.o.client.functions.invoke('submit-workouts', { body: { workouts: items, ...(account && { account }) } });
  }

  private async acknowledgement(op: OutboxOp, reply: Res, uid?: string): Promise<SendResult> {
    if (reply.error) return mapErrorToSendResult(reply.error);
    const body = (reply.data ?? {}) as SubmitResponse;
    const conflict = body.conflicts?.find(x => x.opId === op.id);
    if (conflict) return { status: 'conflict', reason: conflict.errors.join('; ') };
    const bad = body.rejected?.find(x => x.opId === op.id);
    if (bad) return { status: 'rejected', reason: bad.errors.join('; ') || 'rejected by server' };
    const retry = body.retry?.find(x => x.opId === op.id);
    if (retry) return { status: 'retry', error: retry.errors.join('; ') };
    if (!body.accepted?.includes(op.id)) return { status: 'retry', error: 'server did not acknowledge the op' };
    if (body.snapshot) await this.storeServerCard(body.snapshot, uid);
    return { status: 'ok' };
  }

  private async sendChange(op: OutboxOp): Promise<SendResult> {
    const p = op.payload as { uid?: string; before?: Workout; after?: Workout | null; baseVersion?: number } | null;
    const before = validateWorkout(p?.before);
    if (!p?.uid || !before.ok || !isUploadableWorkout(before.workout)) return { status: 'rejected', reason: 'Invalid original workout.' };
    if (op.kind === 'edit-workout') {
      const next = validateWorkout(p.after);
      if (!next.ok || !isUploadableWorkout(next.workout) || next.workout.id !== before.workout.id)
        return { status: 'rejected', reason: 'Invalid edited workout.' };
    }
    const id = before.workout.id;
    let baseVersion = p.baseVersion;
    if (baseVersion === undefined) {
      // Existing linked saves only recorded workout ids. Compare the exact version the player edited before pinning a server version.
      const read = await this.o.client.from('workouts').select('data,version,last_op_id').eq('owner_id', p.uid).eq('id', id).maybeSingle();
      if (read.error) return { status: 'retry', error: messageOf(read.error) };
      if (await this.userId() !== p.uid) return { status: 'retry', error: 'Account changed while reading the workout.' };
      const row = read.data as { data?: unknown; version?: number; last_op_id?: string } | null;
      if (!row) return op.kind === 'delete-workout' ? { status: 'ok' } : { status: 'conflict', reason: 'The account workout was deleted.' };
      const stored = validateWorkout(row.data);
      if (row.last_op_id !== op.id && (!stored.ok || JSON.stringify(stored.workout) !== JSON.stringify(before.workout)))
        return { status: 'conflict', reason: 'The account workout changed on another device.' };
      // A reload can lose the local pin after the server commits. An edit increments exactly once.
      baseVersion = row.last_op_id === op.id && op.kind === 'edit-workout' && row.version
        ? row.version - 1 : row.version;
      if (!Number.isSafeInteger(baseVersion) || !baseVersion || baseVersion < 1)
        return { status: 'retry', error: 'Workout version unavailable.' };
      this.o.outbox.pinWorkoutVersion(op, baseVersion);
    }
    const kind = op.kind === 'edit-workout' ? 'edit' : 'delete';
    const mutation = { kind, opId: op.id, id, baseVersion, before: before.workout, ...(kind === 'edit' && { workout: p.after }) };
    const reply = await this.o.client.functions.invoke('submit-workouts', { body: { account: p.uid, mutation } });
    const context = (reply.error as { context?: Response } | null)?.context;
    if (context?.status === 400 && typeof context.clone === 'function') {
      const body = await context.clone().json().catch(() => null) as { error?: string } | null;
      if (body?.error === 'bad batch') return { status: 'retry', error: 'Server does not support versioned edits yet.' };
    }
    return this.acknowledgement(op, reply, p.uid);
  }

  /** Outbox sender. Pass to outbox.drain(backend.send, ...) while online and signed in. */
  readonly send = async (op: OutboxOp): Promise<SendResult> => {
    try {
      if (op.kind === 'submit-workouts') {
        const workout = (op.payload as { workout?: Workout } | null)?.workout;
        if (!workout) return { status: 'rejected', reason: 'malformed op payload' };
        const uid = (op.payload as { uid?: string }).uid;
        const reply = await this.invokeSubmit([{ opId: op.id, workout }], uid);
        return await this.acknowledgement(op, reply, uid);
      }
      if (op.kind === 'edit-workout' || op.kind === 'delete-workout') return await this.sendChange(op);
      if (op.kind === 'profile') {
        await this.publishProfile((op.payload ?? {}) as Parameters<SupabaseSocialBackend['publishProfile']>[0]);
        return { status: 'ok' };
      }
      return { status: 'rejected', reason: `unsupported op kind: ${op.kind}` };
    } catch (e) { return mapErrorToSendResult(e); }
  };

  // ── friends ──
  async listFriends(): Promise<Friend[]> {
    const me = await this.userId();
    const fr = await this.o.client.from('friendships').select('requester_id, addressee_id, created_at').eq('status', 'accepted');
    if (fr.error) throw new Error(messageOf(fr.error));
    const rows = (fr.data ?? []) as { requester_id: string; addressee_id: string; created_at: string }[];
    if (!rows.length) return [];
    const since = new Map(rows.map((x) => [x.requester_id === me ? x.addressee_id : x.requester_id, x.created_at]));
    const snaps = await this.o.client.from('hero_snapshots').select('owner_id, card').in('owner_id', [...since.keys()]);
    if (snaps.error) throw new Error(messageOf(snaps.error));
    return ((snaps.data ?? []) as { owner_id: string; card: PublicHeroCard }[]).map((s) => ({ card: { ...s.card, simulated: false }, since: since.get(s.owner_id) ?? '' }));
  }

  /** Sends a request. Returns the friendship id; the friend appears in listFriends once they accept. */
  async requestFriendByCode(code: string): Promise<{ friendshipId: string }> {
    const r = await this.o.client.rpc('add_friend_by_code', { code: normaliseFriendCode(code) });
    if (r.error || typeof r.data !== 'string') throw new Error(messageOf(r.error ?? 'No friend found with that code.'));
    return { friendshipId: r.data };
  }

  /** SocialBackend contract: resolves with the Friend if already accepted, else throws PendingFriendError. */
  async addFriendByCode(code: string): Promise<Friend> {
    const { friendshipId } = await this.requestFriendByCode(code);
    const me = await this.userId();
    const fr = await this.o.client.from('friendships').select('requester_id, addressee_id, status').eq('id', friendshipId).single();
    const row = fr.data as { requester_id: string; addressee_id: string; status: string } | null;
    if (row?.status === 'accepted') {
      const other = row.requester_id === me ? row.addressee_id : row.requester_id;
      const found = (await this.listFriends()).find((x) => x.card.playerId === other);
      if (found) return found;
    }
    throw new PendingFriendError(friendshipId);
  }

  /** Requests waiting for this player. Names are not readable until accepted (RLS), so only ids are returned. */
  async listIncomingRequests(): Promise<{ friendshipId: string; createdAt: string }[]> {
    const me = await this.userId();
    const r = await this.o.client.from('friendships').select('id, created_at').eq('addressee_id', me).eq('status', 'pending');
    if (r.error) throw new Error(messageOf(r.error));
    return ((r.data ?? []) as { id: string; created_at: string }[]).map((x) => ({ friendshipId: x.id, createdAt: x.created_at }));
  }

  async respondToRequest(friendshipId: string, accept: boolean): Promise<void> {
    const r = await this.o.client.from('friendships').update({ status: accept ? 'accepted' : 'blocked' }).eq('id', friendshipId);
    if (r.error) throw new Error(messageOf(r.error));
  }

  // ── challenges (resolved on the server; the client sends only opponent and mode) ──
  async createChallenge(args: { opponentId: string; mode: ChallengeMode }): Promise<Challenge> {
    const me = await this.userId();
    const r = await this.o.client.functions.invoke('resolve-challenge', { body: { opponentId: args.opponentId, mode: args.mode } });
    if (r.error) throw new Error(messageOf(r.error));
    const d = r.data as { challengeId: string; battleId: string; summary: { winner: Challenge['winner'] } };
    const now = this.o.now();
    return { id: d.challengeId, challengerId: me, opponentId: args.opponentId, mode: args.mode, status: 'resolved', seed: 0, createdAt: now, resolvedAt: now, battleId: d.battleId, winner: d.summary.winner, simulated: false };
  }

  async listChallenges(): Promise<Challenge[]> {
    const r = await this.o.client.from('challenges').select('id, challenger_id, opponent_id, mode, status, seed, created_at, resolved_at, result').order('created_at', { ascending: false }).limit(50);
    if (r.error) throw new Error(messageOf(r.error));
    type Row = { id: string; challenger_id: string; opponent_id: string; mode: ChallengeMode; status: string; seed: number; created_at: string; resolved_at: string | null; result: { winner?: Challenge['winner'] } | null };
    return ((r.data ?? []) as Row[]).map((c) => ({
      id: c.id, challengerId: c.challenger_id, opponentId: c.opponent_id, mode: c.mode,
      status: c.status === 'resolved' ? 'resolved' : c.status === 'pending' ? 'pending' : 'declined',
      seed: c.seed, createdAt: c.created_at, resolvedAt: c.resolved_at ?? undefined, winner: c.result?.winner, simulated: false,
    }));
  }

  /** The stored record has no event log; the battle is replayed from its server-built setup (deterministic). */
  async getBattle(id: string): Promise<Battle | null> {
    const r = await this.o.client.from('battles').select('id, challenge_id, record').eq('id', id).maybeSingle();
    if (r.error) throw new Error(messageOf(r.error));
    const b = r.data as { id: string; challenge_id: string; record: BattleRecord } | null;
    if (!b) return null;
    return { id: b.id, challengeId: b.challenge_id, record: b.record, result: runBattle(b.record.setup), simulated: false };
  }
}
