import { randomBytes } from 'node:crypto';
import { canJump, length, marks, readRunner, type Mode, type Lane, type Room } from './sprint';
const nonce = () => randomBytes(24).toString('hex');
type Member = { gone?: boolean; lane: Lane; seen: number; approved: boolean; seq: number; taps: number[] };
type Heat = {
  code: string;
  started: number;
  mode: Mode;
  created: number;
  seen: number;
  heat: number;
  owner: string;
  members: Map<string, Member>;
  tv: boolean;
};
export const expiry = 10 * 60 * 1000;
function invalid(message = 'Invalid action'): never {
  throw Error(message);
}
// The single room host owns wall time. The only competitive input is jump.
// Results are derived from accepted server timestamps. No player ledger is attached.
export class Club {
  rooms = new Map<string, Heat>();
  sweep(now: number) {
    for (const [code, r] of this.rooms)
      if (now - r.seen >= expiry || now - r.created >= 6 * expiry) this.rooms.delete(code);
  }
  process(input: unknown, now = Date.now()): { token: string; room: Room } {
    this.sweep(now);
    const a = input as Record<string, unknown>;
    if (a?.v !== 1) invalid('Update both screens to the same version.');
    const op = a.op;
    const key = typeof a.token === 'string' ? a.token : '';
    let token = key,
      r = this.rooms.get(String(a.code));
    if (op === 'create') {
      if (this.rooms.size >= 16) invalid('All rooms are busy.');
      if (a.mode !== 'Fair Play' && a.mode !== 'Athlete') invalid();
      token = nonce();
      let code: string;
      do {
        code = randomBytes(4).toString('hex').toUpperCase();
      } while (this.rooms.has(code));
      r = {
        owner: token,
        mode: a.mode,
        code,
        created: now,
        started: 0,
        seen: now,
        heat: 1,
        tv: a.tv === true,
        members: new Map(),
      };
    }
    if (!r) invalid('Room closed or code incorrect.');
    const host = r.owner === token,
      tv = host && r.tv;
    if (op === 'join' || op === 'create') {
      if (r.started) invalid('Race already underway.');
      if (r.members.size >= 8 + (r.tv ? 1 : 0)) invalid('Room full.');
      if (op === 'join') {
        if (a.mode !== r.mode) invalid('Choose ' + r.mode + ' before joining.');
        if (key) invalid('Already joined.');
        token = nonce();
      }
      const runner = readRunner(a.runner);
      if (r.mode === 'Fair Play') runner.edge = 0;
      r.members.set(token, {
        approved: host,
        seq: 0,
        taps: [],
        seen: now,
        lane: { runner, id: nonce().slice(0, 12), jumps: [], kudos: [], ready: false },
      });
      this.rooms.set(r.code, r);
    }
    const me = r.members.get(token);
    if (!me || me.gone) invalid('Invite declined or access ended.');
    me.taps = me.taps.filter((t) => now - t < 1000);
    if (me.taps.length >= 24) invalid('Slow down a little.');
    me.taps.push(now);
    me.seen = now;
    if (me.approved) r.seen = now;
    const target = [...r.members].find(([, m]) => m.lane.id === a.target);
    const players = () =>
      [...r!.members].filter(([k, m]) => m.approved && (!r!.tv || r!.owner !== k)).map(([, m]) => m.lane);
    const done = r.started > 0 && now >= r.started + length;
    if (op === 'leave') {
      if (host) this.rooms.delete(r.code);
      else if (r.started) me.gone = true;
      else r.members.delete(token);
    } else if (op === 'accept' || op === 'remove') {
      if (!host || !target || target[0] === token || r.started) invalid();
      if (op === 'accept') target[1].approved = true;
      else r.members.delete(target[0]);
    } else if (!['get', 'join', 'create'].includes(String(op))) {
      if (!me.approved || a.heat !== r.heat) invalid('Join this heat first.');
      if (op === 'kudos') {
        if (tv || !target?.[1].approved || target[0] === token || !players().includes(target[1].lane))
          invalid();
        const k = target[1].lane.kudos;
        if (!k.includes(me.lane.id)) k.push(me.lane.id);
      } else if (op === 'ready') {
        if (tv || r.started) invalid();
        me.lane.ready = true;
      } else if (op === 'start') {
        if (!host || r.started || players().length < 2 || players().some((p) => !p.ready))
          invalid('Two or more athletes must be ready.');
        for (const [key, m] of r.members) if (!m.approved) r.members.delete(key);
        r.started = now + 3000;
      } else if (op === 'jump') {
        if (tv || !r.started || !Number.isSafeInteger(a.seq) || Number(a.seq) <= me.seq) invalid();
        me.seq = Number(a.seq);
        const t = now - r.started;
        if (canJump(me.lane.jumps, t)) me.lane.jumps.push(t);
      } else if (op === 'rematch') {
        if (!host || !done) invalid();
        r.started = 0;
        r.heat++;
        for (const [key, m] of r.members) {
          if (m.gone) {
            r.members.delete(key);
            continue;
          }
          m.lane.jumps = [];
          m.lane.ready = false;
          m.seq = 0;
        }
      } else invalid();
    }
    const lanes = me.approved ? players() : [];
    if (done) lanes.sort((a, b) => marks(b.jumps, b.runner.edge).score - marks(a.jumps, a.runner.edge).score);
    return {
      token,
      room: {
        self: me.approved ? me.lane.id : '',
        host,
        spectator: tv,
        lanes,
        heat: r.heat,
        start: r.started,
        now,
        code: r.code,
        mode: r.mode,
        waiting: host
          ? [...r.members.values()]
              .filter((m) => !m.approved)
              .map((m) => ({ id: m.lane.id, alias: m.lane.runner.alias }))
          : [],
      },
    };
  }
}
