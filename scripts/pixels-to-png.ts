// Turn a text pixel grid (.pxl) into a PNG.  Usage: vite-node scripts/pixels-to-png.ts <in.pxl> <out.png>
//
// Format: palette lines "<char> = #rrggbb" (or #rrggbbaa, or "transparent"), then a blank line or the
// first line that is not a palette line begins the grid; every grid row must be the same length.
// Lines starting with "//" or "#" followed by a space are comments.
import { readFileSync, writeFileSync } from 'node:fs';
import { writePng } from './png';

export function parsePxl(text: string): { width: number; height: number; rgba: Uint8Array } {
  const palette = new Map<string, [number, number, number, number]>();
  const rows: string[] = [];
  for (const [i, line0] of text.split(/\r?\n/).entries()) {
    const line = line0.replace(/\s+$/, '');
    if (!line || line.startsWith('//') || /^#\s/.test(line)) continue;
    const m = /^(\S)\s*=\s*(transparent|#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)$/.exec(line.trim());
    if (m && rows.length === 0) {
      const v = m[2];
      palette.set(m[1], v === 'transparent' ? [0, 0, 0, 0]
        : [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), v.length === 9 ? parseInt(v.slice(7, 9), 16) : 255]);
    } else {
      if (palette.size === 0) throw new Error(`line ${i + 1}: palette block must come first ("a = #3b2a1e")`);
      rows.push(line);
    }
  }
  if (!palette.has('.')) palette.set('.', [0, 0, 0, 0]);
  if (rows.length === 0) throw new Error('no pixel rows found');
  const width = rows[0].length;
  const rgba = new Uint8Array(width * rows.length * 4);
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`row ${y + 1} has ${row.length} pixels, expected ${width}`);
    [...row].forEach((ch, x) => {
      const c = palette.get(ch);
      if (!c) throw new Error(`row ${y + 1}, column ${x + 1}: character "${ch}" is not in the palette`);
      rgba.set(c, (y * width + x) * 4);
    });
  });
  return { width, height: rows.length, rgba };
}

export function pxlToPng(text: string): Buffer {
  const { width, height, rgba } = parsePxl(text);
  return writePng(width, height, rgba);
}

if (!process.env.VITEST) {
  const [inp, out] = process.argv.slice(2);
  if (!inp || !out) { console.error('Usage: vite-node scripts/pixels-to-png.ts <in.pxl> <out.png>'); process.exit(2); }
  try {
    const { width, height, rgba } = parsePxl(readFileSync(inp, 'utf8'));
    writeFileSync(out, writePng(width, height, rgba));
    console.log(`${out}: ${width}x${height}`);
  } catch (e) { console.error(`${inp}: ${(e as Error).message}`); process.exit(1); }
}
