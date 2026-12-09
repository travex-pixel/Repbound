// SocialBackend: what the UI needs from "friends", for a private alpha of 5-10 friends.
// LocalSocialBackend implements it with the simulated rivals and resolves challenges on the device,
// flagging everything `simulated: true`. A Supabase implementation is contract-only (docs/MULTIPLAYER.md):
// there, challenges are resolved server-side and the client never supplies attributes, items or results.
import type { BattleRecord, BattleResult, PublicHeroCard } from '../types';
import { hashSeed } from '../rng';
import { runBattle } from '../combat/sim';
import { buildChallengeSetup, type ChallengeMode } from './challenge';
import { simulatedRivals, type RivalProfile } from './rivals';

export interface SocialMe {
  playerId: string;
  name: string;
  friendCode: string;
}

export interface Friend {
  card: PublicHeroCard;
  tagline?: string;
  /** ISO time the friendship was made. */
  since: string;
}

export interface Challenge {
  id: string;
  challengerId: string;
  opponentId: string;
  mode: ChallengeMode;
  status: 'pending' | 'resolved' | 'declined';
  seed: number;
  createdAt: string;
  resolvedAt?: string;
  battleId?: string;
  winner?: BattleResult['winner'];
  /** True when the opponent is a local simulated rival: never a live player. */
  simulated: boolean;
}

export interface Battle {
  id: string;
  challengeId: string;
  record: BattleRecord;
  result: BattleResult;
  simulated: boolean;
}

export interface SocialBackend {
  /** True only for implementations talking to real players. LocalSocialBackend is false. */
  readonly live: boolean;
  getMe(): Promise<SocialMe>;
  /** Publish the player's public card. A live backend derives the card server-side from the ledger and ignores client numbers. */
  publishSnapshot(card: PublicHeroCard): Promise<void>;
  listFriends(): Promise<Friend[]>;
  addFriendByCode(code: string): Promise<Friend>;
  createChallenge(args: { opponentId: string; mode: ChallengeMode }): Promise<Challenge>;
  listChallenges(): Promise<Challenge[]>;
  getBattle(id: string): Promise<Battle | null>;
}

// ── Friend codes: 6 characters, no 0/O/1/I/L so they survive being read aloud or typed from a screenshot ──
export const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const FRIEND_CODE_LENGTH = 6;

/** Deterministic short code for a player id. Not a secret: it only lets a friend find you. */
export function friendCode(playerId: string): string {
  let h = hashSeed('repbound-friend-code', playerId);
  let out = '';
  for (let i = 0; i < FRIEND_CODE_LENGTH; i++) {
    out += FRIEND_CODE_ALPHABET[h % FRIEND_CODE_ALPHABET.length];
    h = Math.floor(h / FRIEND_CODE_ALPHABET.length);
    if (h === 0) h = hashSeed('repbound-friend-code', playerId, i + 1);
  }
  return out;
}

/** Upper-case, strip spaces and dashes. */
export function normaliseFriendCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '');
}

export interface LocalSocialOptions {
  /** The player's current public card (side 'a' in every challenge). */
  me: () => PublicHeroCard;
  now: () => string;
}

export class LocalSocialBackend implements SocialBackend {
  readonly live = false;
  private readonly rivals: RivalProfile[];
  private friends = new Map<string, Friend>();
  private challenges: Challenge[] = [];
  private battles = new Map<string, Battle>();

  constructor(private readonly opts: LocalSocialOptions) {
    this.rivals = simulatedRivals(opts.now());
  }

  async getMe(): Promise<SocialMe> {
    const c = this.opts.me();
    return { playerId: c.playerId, name: c.name, friendCode: friendCode(c.playerId) };
  }

  async publishSnapshot(_card: PublicHeroCard): Promise<void> {
    // Nothing to publish locally: challenges read the player's current card through opts.me().
  }

  async listFriends(): Promise<Friend[]> {
    return [...this.friends.values()];
  }

  /** Codes of the simulated rivals, for the UI to offer as "invite codes" in the local demo. */
  rivalCodes(): { code: string; name: string }[] {
    return this.rivals.map((r) => ({ code: friendCode(r.card.playerId), name: r.card.name }));
  }

  async addFriendByCode(code: string): Promise<Friend> {
    const want = normaliseFriendCode(code);
    const rival = this.rivals.find((r) => friendCode(r.card.playerId) === want);
    if (!rival) throw new Error('No friend found with that code.');
    const existing = this.friends.get(rival.card.playerId);
    if (existing) return existing;
    const friend: Friend = { card: rival.card, tagline: rival.tagline, since: this.opts.now() };
    this.friends.set(rival.card.playerId, friend);
    return friend;
  }

  async createChallenge(args: { opponentId: string; mode: ChallengeMode }): Promise<Challenge> {
    const friend = this.friends.get(args.opponentId);
    if (!friend) throw new Error('You can only challenge friends.');
    if (args.mode !== 'friendly' && args.mode !== 'balanced') throw new Error(`Unknown duel mode: ${String(args.mode)}`);
    const me = this.opts.me();
    const now = this.opts.now();
    const seed = hashSeed('repbound-challenge', me.playerId, friend.card.playerId, args.mode, this.challenges.length);
    const setup = buildChallengeSetup(args.mode, me.combat, me.attributes, me.level, friend.card, seed);
    const result = runBattle(setup);
    const id = `c-${seed.toString(36)}-${this.challenges.length}`;
    const battleId = `b-${seed.toString(36)}-${this.challenges.length}`;
    const record: BattleRecord = {
      id: battleId, at: now, setup, winner: result.winner, ticks: result.ticks,
      opponentName: friend.card.name, opponentSimulated: true,
    };
    this.battles.set(battleId, { id: battleId, challengeId: id, record, result, simulated: true });
    const challenge: Challenge = {
      id, challengerId: me.playerId, opponentId: friend.card.playerId, mode: args.mode, status: 'resolved',
      seed, createdAt: now, resolvedAt: now, battleId, winner: result.winner, simulated: true,
    };
    this.challenges.push(challenge);
    return challenge;
  }

  async listChallenges(): Promise<Challenge[]> {
    return [...this.challenges];
  }

  async getBattle(id: string): Promise<Battle | null> {
    return this.battles.get(id) ?? null;
  }
}
