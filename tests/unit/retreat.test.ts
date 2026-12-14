import { expect, it } from 'vitest';
import { newSave, defaultAppearance } from '../../src/core/save/schema';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { restyle } from '../../src/core/character/style';
import { zones, furniture, layout, lakeside, routines } from '../../src/core/character/retreat';
import { flightStart, fly, gate, returnBird, shuttleX } from '../../src/ui/athlete/flight';

it('allows exactly the known furniture, independent of workout credit and clothing unlocks', () => {
  const date = '2026-12-01T12:00:00Z';
  const hero = restyle(
    { name: 'River', createdAt: date, appearance: defaultAppearance() },
    { kind: 'relay' }
  );
  const rooms = zones.reduce(
    (options, k) => options.flatMap((r) => Object.keys(furniture[k]).map((v) => ({ ...r, [k]: v }))),
    [lakeside]
  );
  expect(rooms).toHaveLength(1080);
  for (const room of rooms) {
    expect(layout(room)).toEqual(room);
    expect(routines(room)[0].spot).toEqual(5);
  }
  const room = rooms.at(-1)!;
  const decorated = restyle(hero, { kind: 'decorate', room });
  expect(decorated).toEqual({ ...hero, locker: { ...hero.locker, retreat: room } });
  const save = newSave('player', decorated, date);
  expect(sanitizeSave(JSON.parse(JSON.stringify(save)), date).save).toEqual(save);
  expect(layout({ ...room, Sky: 'constructor' })).toBeUndefined();
  expect(layout(null)).toBeUndefined();
  const broken = sanitizeSave(
    { ...save, hero: { ...decorated, locker: { ...decorated.locker, retreat: {} } } },
    date
  );
  expect(broken.save?.hero).toEqual(hero);
  expect(broken.repairs.length).toBeGreaterThan(0);
});

it('only awards cleared gates once, hits the lanterns, and resets cleanly on retry', () => {
  const start = returnBird(flightStart);
  const g = gate(0, 0);
  const at = { ...start, y: g.y, distance: g.x - shuttleX };
  expect(fly(at, 0).score).toBe(0);
  expect(fly({ ...at, y: g.y + g.gap - 4 }, 0).phase).toBe('miss');
  const scored = fly({ ...at, distance: at.distance + 12 }, 0);
  expect(fly(scored, 16)).toMatchObject({ score: 1, streak: 1 });
  const miss = fly({ ...scored, y: 160 }, 16);
  expect(fly(miss, 100)).toBe(miss);
  expect(returnBird(miss)).toEqual(start);
  expect(fly(start, 60000)).toEqual(fly(start, 40));
});
