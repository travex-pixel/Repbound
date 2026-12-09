import { describe, expect, it } from 'vitest';
import { ATTRIBUTES } from '../../src/core/types';
import type { BattleRecord, PublicHeroCard } from '../../src/core/types';
import { simulatedRivals } from '../../src/core/social/rivals';
import { buildChallengeSetup, compareCards, rivalryRecord } from '../../src/core/social/challenge';
import { LocalSocialBackend, FRIEND_CODE_ALPHABET, friendCode, normaliseFriendCode } from '../../src/core/social/backend';
import { normaliseAttributes } from '../../src/core/combat/stats';
import { runBattle } from '../../src/core/combat/sim';
import { generateDemoProfile } from '../../src/core/demo/profiles';
import { computeProgress } from '../../src/core/progression';
import { resolveChallenge } from '../../src/core/social/resolve';

const NOW = '2026-12-09T07:30:00+10:00';
const rivals = simulatedRivals(NOW);
const [mara, hale] = rivals.map((r) => r.card);
const sum = (a: PublicHeroCard['attributes']) => ATTRIBUTES.reduce((s, k) => s + a[k], 0);

describe('simulated rivals', () => {
  it('are deterministic for a fixed nowIso', () => {
    expect(simulatedRivals(NOW)).toEqual(rivals);
  });
  it('are six genuine, labelled-simulated characters with distinct archetypes', () => {
    expect(rivals).toHaveLength(6);
    expect(rivals.every((r) => r.card.simulated && r.card.playerId.startsWith('sim:') && r.tagline.length > 10)).toBe(true);
    expect(new Set(rivals.map((r) => r.card.archetype.id)).size).toBe(6);
    expect(new Set(rivals.map((r) => r.card.name)).size).toBe(6);
    const levels = rivals.map((r) => r.card.level);
    expect(Math.min(...levels)).toBeLessThanOrEqual(4);
    expect(Math.max(...levels)).toBeGreaterThanOrEqual(25);
    for (const r of rivals) expect(r.card.combat.stats.hp).toBeGreaterThan(100);
  });
  it('are visually diverse', () => {
    expect(new Set(rivals.map((r) => r.card.look.appearance.frame))).toEqual(new Set(['female', 'male']));
    expect(new Set(rivals.map((r) => r.card.look.appearance.skinTone)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(rivals.map((r) => r.card.look.appearance.hairColor)).size).toBeGreaterThanOrEqual(5);
  });
  it('carry no workout data', () => {
    for (const r of rivals) {
      const json = JSON.stringify(r);
      expect(json).not.toMatch(/workout|performedAt|distanceKm|durationMin|exercises/i);
      expect(Object.keys(r.card).sort()).toEqual(
        ['archetype', 'attributes', 'combat', 'level', 'look', 'name', 'playerId', 'record', 'simulated', 'snapshotAt', 'stage'],
      );
    }
  });
  it('shift with nowIso without changing character', () => {
    const later = simulatedRivals('2027-02-01T10:00:00+10:00');
    expect(later.map((r) => r.card.archetype.id)).toEqual(rivals.map((r) => r.card.archetype.id));
  });
});

describe('challenge set-up', () => {
  const heroCard = hale;
  const setup = (mode: 'friendly' | 'balanced') =>
    buildChallengeSetup(mode, heroCard.combat, heroCard.attributes, heroCard.level, mara, 42);

  it('friendly keeps real stats on both sides', () => {
    const s = setup('friendly');
    expect(s.mode).toBe('friendly');
    expect(s.a.stats).toEqual(heroCard.combat.stats);
    expect(s.b.stats).toEqual(mara.combat.stats);
  });
  it('balanced rescales both sides to the same attribute budget and discards real items and level', () => {
    const s = setup('balanced');
    expect(s.a.stats).not.toEqual(heroCard.combat.stats);
    expect(s.b.stats).not.toEqual(mara.combat.stats);
    // Two heroes with identical proportions but different totals, levels and kit land on identical stats.
    const same = { ...mara, attributes: { ...hale.attributes } };
    const x = buildChallengeSetup('balanced', hale.combat, hale.attributes, 34, same, 1);
    expect(x.a.stats).toEqual(x.b.stats);
    expect(Math.abs(sum(hale.attributes) - 240)).toBeGreaterThan(20); // a real total, far from the budget
    expect(sum(normaliseAttributes(hale.attributes))).toBeCloseTo(240, 0);
    expect(sum(normaliseAttributes(mara.attributes))).toBeCloseTo(240, 0);
  });
  it('balanced is volume-blind: a beginner and a veteran with the same proportions get identical stats', () => {
    const scaled = { ...hale.attributes };
    for (const k of ATTRIBUTES) scaled[k] = Math.round(hale.attributes[k] * 0.5 * 100) / 100;
    const a = buildChallengeSetup('balanced', hale.combat, hale.attributes, 34, mara, 1).a.stats;
    const b = buildChallengeSetup('balanced', hale.combat, scaled, 3, mara, 1).a.stats;
    for (const k of ['atk', 'def', 'hp', 'spd'] as const) expect(Math.abs(a[k] - b[k]) / a[k]).toBeLessThan(0.02);
  });
  it('produces setups the sim can run, deterministically', () => {
    const s = setup('balanced');
    const r1 = runBattle(s);
    expect(runBattle(s).events).toEqual(r1.events);
    expect(['a', 'b', 'draw']).toContain(r1.winner);
  });
});

describe('rivalryRecord', () => {
  const rec = (rivalId: string, winner: BattleRecord['winner'], at: string, mode: 'friendly' | 'boss' = 'friendly'): BattleRecord => {
    const s = buildChallengeSetup('friendly', hale.combat, hale.attributes, hale.level, mara, 1);
    return {
      id: at, at, winner, ticks: 100, opponentName: 'x', opponentSimulated: true,
      setup: { ...s, mode, b: { ...s.b, id: rivalId } },
    };
  };
  it('counts wins, losses, draws and the last fight for one rival only', () => {
    const battles = [
      rec(mara.playerId, 'a', '2026-12-01T10:00:00Z'),
      rec(mara.playerId, 'b', '2026-12-03T10:00:00Z'),
      rec(mara.playerId, 'draw', '2026-12-02T10:00:00Z'),
      rec(mara.playerId, 'a', '2026-12-04T10:00:00Z', 'boss'),
      rec('sim:other', 'a', '2026-12-05T10:00:00Z'),
    ];
    expect(rivalryRecord(battles, mara.playerId)).toEqual({ wins: 1, losses: 1, draws: 1, lastAt: '2026-12-03T10:00:00Z' });
    expect(rivalryRecord([], mara.playerId)).toEqual({ wins: 0, losses: 0, draws: 0, lastAt: null });
  });
});

describe('compareCards', () => {
  it('gives deltas and a plain-English style summary', () => {
    const you = { ...hale, attributes: { ...mara.attributes, endurance: mara.attributes.endurance - 20, power: mara.attributes.power + 20 } };
    const c = compareCards(you, mara);
    for (const k of ATTRIBUTES) expect(c.deltas[k]).toBeCloseTo(you.attributes[k] - mara.attributes[k], 1);
    expect(c.summary).toBe('Mara out-endures you; you hit harder.');
    expect(c.levelDelta).toBe(you.level - mara.level);
    expect(compareCards(hale, mara).summary).toBe('Mara moves faster; you hit harder.');
  });
  it('says so when evenly matched', () => {
    expect(compareCards(mara, mara).summary).toMatch(/similar ways/);
  });
});

describe('friend codes', () => {
  it('are short, unambiguous and unique across the rivals', () => {
    const codes = rivals.map((r) => friendCode(r.card.playerId));
    expect(new Set(codes).size).toBe(6);
    for (const c of codes) {
      expect(c).toHaveLength(6);
      expect([...c].every((ch) => FRIEND_CODE_ALPHABET.includes(ch))).toBe(true);
    }
    expect(FRIEND_CODE_ALPHABET).not.toMatch(/[01OIL]/);
    expect(normaliseFriendCode(' ab-c d ')).toBe('ABCD');
  });
});

describe('LocalSocialBackend', () => {
  const me = (): PublicHeroCard => ({ ...hale, playerId: 'local:player', name: 'You', simulated: false });
  it('round trip: add a rival by code, challenge, read the battle', async () => {
    const be = new LocalSocialBackend({ me, now: () => NOW });
    expect(be.live).toBe(false);
    const profile = await be.getMe();
    expect(profile.friendCode).toBe(friendCode('local:player'));
    expect(await be.listFriends()).toEqual([]);
    await expect(be.addFriendByCode('ZZZZZZ')).rejects.toThrow(/No friend/);
    await expect(be.createChallenge({ opponentId: mara.playerId, mode: 'friendly' })).rejects.toThrow(/friends/);

    const friend = await be.addFriendByCode(friendCode(mara.playerId).toLowerCase());
    expect(friend.card.playerId).toBe(mara.playerId);
    expect((await be.addFriendByCode(friendCode(mara.playerId))).since).toBe(friend.since);
    expect(await be.listFriends()).toHaveLength(1);

    const ch = await be.createChallenge({ opponentId: mara.playerId, mode: 'balanced' });
    expect(ch).toMatchObject({ status: 'resolved', simulated: true, mode: 'balanced' });
    expect(await be.listChallenges()).toEqual([ch]);
    const battle = await be.getBattle(ch.battleId!);
    expect(battle?.simulated).toBe(true);
    expect(battle?.record.opponentSimulated).toBe(true);
    expect(battle?.record.winner).toBe(ch.winner);
    expect(battle?.record.setup.b.id).toBe(mara.playerId);
    expect(runBattle(battle!.record.setup).winner).toBe(battle!.result.winner);
    expect(await be.getBattle('nope')).toBeNull();
    expect(rivalryRecord([battle!.record], mara.playerId).wins + rivalryRecord([battle!.record], mara.playerId).losses
      + rivalryRecord([battle!.record], mara.playerId).draws).toBe(1);
  });
});

describe('resolveChallenge (server-side contract, run locally)', () => {
  const side = (id: 'iron-week2' | 'gale-developed', playerId: string) => {
    const p = generateDemoProfile(id, NOW);
    return { playerId, hero: p.hero, loadout: p.loadout, workouts: p.workouts };
  };
  const args = { mode: 'balanced' as const, challenger: side('iron-week2', 'u1'), opponent: side('gale-developed', 'u2'), seed: 7, nowIso: NOW, battleId: 'b1' };

  it('is deterministic and derives cards purely from the ledgers', () => {
    const a = resolveChallenge(args);
    expect(resolveChallenge(args)).toEqual(a);
    expect(a.challengerCard.simulated).toBe(false);
    expect(a.challengerCard.attributes).toEqual(computeProgress(args.challenger.workouts).attributes);
    expect(a.record.setup.seed).toBe(7);
    expect(a.record.opponentSimulated).toBe(false);
    expect(runBattle(a.record.setup).winner).toBe(a.summary.winner);
  });
  it('ignores a loadout the ledger has not unlocked', () => {
    const cheat = { ...args, challenger: { ...args.challenger, loadout: { abilities: ['forgefall', 'tempest-rush'], signature: 'lotus-cascade', tactic: 'aggressive' as const } } };
    const r = resolveChallenge(cheat);
    expect(r.challengerCard.combat.loadout.signature).not.toBe('lotus-cascade');
    expect(r.challengerCard.combat.loadout.abilities).not.toContain('tempest-rush');
  });
  it('leaks no workout data in anything it returns', () => {
    expect(JSON.stringify(resolveChallenge(args))).not.toMatch(/performedAt|distanceKm|durationMin|exercises|demo-iron/);
  });
});
