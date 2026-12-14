import { it, expect } from 'vitest';
import { defaultAppearance } from '../../src/core/save/schema';
import { computeProgress } from '../../src/core/progression';
import { Club, expiry } from '../../src/arena/room';
import {
  snapshot,
  length,
  invite,
  link,
  marks,
  gates,
  takeoff,
  readRunner,
  windowMs,
} from '../../src/arena/sprint';
const data = snapshot('Asha', defaultAppearance(), computeProgress([]).morphology, 850, 'Athlete');
it('only exports confirmed race fields, strips unknown keys and replays valid jump inputs', () => {
  const runner = readRunner({
    ...data,
    history: ['secret'],
    notes: 'secret',
    look: { ...data.look, password: 'secret' },
  });
  expect(JSON.stringify(runner)).not.toContain('secret');
  expect(runner.edge).toBe(10);
  expect(() => readRunner({ ...data, v: 2 })).toThrow();
  expect(() => readRunner({ ...data, edge: 11 })).toThrow();
  const lane = { runner, id: 'not shared', ready: true, kudos: [], jumps: gates.map((_, i) => takeoff(i)) };
  const { lane: replay } = invite(link('Fair Play', lane));
  expect(replay.runner.edge).toBe(0);
  expect(marks(replay.jumps, 0).score).toBe(42);
  expect(() => invite(link('Athlete', { ...lane, jumps: [0, 1] }))).toThrow();
  expect(() => invite('#heat=' + '0'.repeat(5600))).toThrow();
  const near = [Math.ceil(takeoff(0) + windowMs(0, 0) * 1.05)];
  expect(marks(near, 0).score).toBe(0);
  expect(marks(near, 10).score).toBe(2);
});
it.each([2, 4, 8])('gates access, scores %i players from host time and closes cleanly', (n) => {
  const club = new Club();
  let now = 10000;
  const common = { v: 1, heat: 1, runner: data, mode: 'Fair Play' };
  const {
    token: host,
    room: { code },
  } = club.process({ ...common, tv: true, op: 'create' }, now);
  function send(token: string, op: string, x = {}) {
    return club.process({ ...common, code, token, op, ...x }, now);
  }
  expect(() => send(host, 'get', { v: 2 })).toThrow();
  expect(() => send('stranger', 'get')).toThrow();
  const denied = send('', 'join').token;
  send(host, 'remove', { target: send(host, 'get').room.waiting[0].id });
  expect(() => send(denied, 'get')).toThrow();
  const team = Array.from({ length: n }, () => {
    const { token, room } = send('', 'join');
    expect(room.lanes).toHaveLength(0);
    const target = send(host, 'get').room.waiting[0].id;
    expect(() => send(token, 'accept', { target })).toThrow();
    send(host, 'accept', { target });
    expect(send(token, 'ready').room.self).toBe(target);
    return token;
  });
  expect(() => send('', 'join', { mode: 'Athlete' })).toThrow();
  const lanes = send(host, 'get').room.lanes;
  expect(lanes.every((l) => !l.runner.edge)).toBeTruthy();
  expect(() => send(host, 'ready')).toThrow();
  expect(() => send(team[0], 'kudos', { target: lanes[0].id })).toThrow();
  for (let i = 0; i < 2; i++) send(team[1], 'kudos', { target: lanes[0].id });
  expect(lanes[0].kudos).toHaveLength(1);
  expect(() => send(team[0], 'start')).toThrow();
  now = send(host, 'start').room.start + takeoff(0);
  expect(() => send(host, 'jump', { seq: 1 })).toThrow();
  send(team[0], 'jump', { seq: 1, score: 300 });
  expect(() => send(team[0], 'jump', { seq: 1 })).toThrow();
  expect(() => send(team[1], 'win', { score: 200 })).toThrow();
  now += length;
  send(team[0], 'leave');
  expect(() => send(team[0], 'get')).toThrow();
  const winner = send(host, 'get').room.lanes[0];
  expect(marks(winner.jumps, 0).score).toBe(3);
  expect(send(team[1], 'get').room.lanes[0]).toEqual(winner);
  expect(send(host, 'rematch').room.lanes).toHaveLength(n - 1);
  expect(() => send(team[1], 'jump', { seq: 2 })).toThrow();
  club.sweep(now + expiry);
  expect(club.rooms.size).toBe(0);
});
