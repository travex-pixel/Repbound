// Public workout fields only. Never return HTML, profiles, private notes or cookies.
import { publicId } from './hevy';
function instant(x: unknown) {
  if (typeof x === 'number' && Number.isSafeInteger(x) && x > 0 && x < 4102444800)
    return new Date(x * 1000).toISOString();
  if (typeof x === 'string' && x.length <= 40) return x;
  throw Error('Missing date');
}
function plain(s: unknown) {
  if (typeof s !== 'string' || !s.trim() || s.length > 150 || /[\r\n]/.test(s)) throw Error('Missing name');
  return s;
}
function decimal(x: unknown) {
  if (x == null) return '';
  if (typeof x !== 'number' || !Number.isFinite(x)) throw Error('Invalid number');
  return String(x);
}
export function publicCsv(html: string, id: string) {
  const blob = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([^<]+)<\/script>/i.exec(html)?.[1];
  if (!blob) throw Error('No public data');
  const p = JSON.parse(blob)?.props?.pageProps;
  const w = p?.workout;
  if (
    !w ||
    String(w.short_id ?? w.shortId ?? w.id) !== id ||
    w.is_private ||
    w.isPrivate ||
    !Array.isArray(w.exercises)
  )
    throw Error('No public workout');
  const a = instant(w.start_time ?? w.startTime),
    b = instant(w.end_time ?? w.endTime);
  const rows = [
    'title,start_time,end_time,exercise_title,reps,weight_kg,set_type,duration_seconds,distance_meters',
  ];
  for (const ex of w.exercises) {
    if (!Array.isArray(ex?.sets)) throw Error('Unknown exercise');
    for (const s of ex.sets) {
      if (!Object.hasOwn(s, 'weight_kg') && !Object.hasOwn(s, 'weightKg')) throw Error('Unknown unit');
      const cols = [
        plain(w.title),
        a,
        b,
        plain(ex.title),
        decimal(s.reps),
        decimal(s.weight_kg ?? s.weightKg),
        plain(s.type ?? 'normal'),
        decimal(s.duration_seconds ?? s.durationSeconds),
        decimal(s.distance_meters ?? s.distanceMeters),
      ];
      rows.push(cols.map((x) => '"' + x.replaceAll('"', '""') + '"').join(','));
      if (rows.length > 301) throw Error('Too many sets');
    }
  }
  return rows.join('\n');
}
export async function publicPage(id: string) {
  if (publicId('https://hevy.com/workout/' + id) !== id) throw Error('Invalid link');
  const signal = AbortSignal.timeout(6000);
  let url = 'https://hevy.com/workout/' + id;
  let response = await fetch(url, { signal, redirect: 'manual', cache: 'no-store', credentials: 'omit' });
  if (response.status >= 300 && response.status < 400) {
    url = response.headers.get('location') ?? '';
    if (url !== 'https://www.hevy.com/workout/' + id) throw Error('Not a public workout');
    response = await fetch(url, { signal, redirect: 'error', cache: 'no-store', credentials: 'omit' });
  }
  if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/html'))
    throw Error('Unavailable');
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let html = '',
    size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 1500000) throw Error('Page too large');
      html += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  return publicCsv(html + decoder.decode(), id);
}
