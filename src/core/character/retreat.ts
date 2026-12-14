// Each piece has a fixed footprint. Layouts are visual preferences only.
export const furniture = {
  Stay: { canvas: 'Base camp', cedar: 'Cedar lodge', maple: 'Maple inn', villa: 'Sun villa' },
  Lounge: {
    chaise: 'Ivory sofa',
    berry: 'Paw café',
    embers: 'Firepit',
    book: 'Book club',
    tea: 'Tea bar',
    keys: 'Sunset keys',
  },
  Display: { fir: 'Star fir', reef: 'Koi garden', pennant: 'Pennant', case: 'Trophy case', bonsai: 'Bonsai' },
  Sky: { stars: 'Fireflies', bloom: 'Blossom', polar: 'Aurora' },
  Deck: { pier: 'Redwood', slate: 'Bluestone', tatami: 'Woven mat' },
} as const;
export type Zone = keyof typeof furniture;
export type Retreat = { [K in Zone]: keyof (typeof furniture)[K] };
export const zones = Object.keys(furniture) as Zone[];
export const lakeside: Retreat = {
  Stay: 'canvas',
  Lounge: 'embers',
  Display: 'pennant',
  Sky: 'stars',
  Deck: 'pier',
};
export function layout(value: unknown): Retreat | undefined {
  if (!value || typeof value !== 'object') return;
  const raw = value as Record<string, unknown>;
  if (zones.some((k) => typeof raw[k] !== 'string' || !Object.hasOwn(furniture[k], raw[k] as string))) return;
  return Object.fromEntries(zones.map((k) => [k, raw[k]])) as Retreat;
}
export const loungeActions = {
  chaise: 'read',
  berry: 'sip',
  embers: 'sit',
  book: 'read',
  tea: 'sip',
  keys: 'playKeys',
} as const;
export function routines(room: Retreat) {
  const lounge = { spot: 5, to: room.Lounge === 'embers' ? 47 : 74, move: loungeActions[room.Lounge] };
  const display =
    room.Display === 'reef' || room.Display === 'fir'
      ? { spot: 6, to: 44, move: 'wave' as const }
      : room.Display === 'bonsai'
        ? { spot: 6, to: 44, move: 'tend' as const }
        : { spot: 6, to: 45, move: 'proud' as const };
  return [
    lounge,
    { spot: 9, to: -33, move: 'stretch' },
    { spot: 2, to: -67, move: 'curl' },
    { spot: 0, to: 0, move: 'smile' },
    { spot: 3, to: -75, move: 'drink' },
    { spot: 1, to: -72, move: 'sleep' },
    display,
    { spot: 9, to: -4, move: 'tree' },
  ] as const;
}
