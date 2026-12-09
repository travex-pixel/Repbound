// Zero-dependency PNG helpers (Node). Read: IHDR + pixels for 8-bit RGBA/RGB/palette/grey. Write: RGBA.
import { deflateSync, inflateSync } from 'node:zlib';

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export type PngColorType = 0 | 2 | 3 | 4 | 6;
export interface PngInfo {
  width: number; height: number; bitDepth: number; colorType: PngColorType;
  /** True if the image can have transparency: alpha channel, or a palette with tRNS. */
  hasAlpha: boolean;
}

export function isPng(buf: Uint8Array): boolean {
  return buf.length >= 8 && SIG.equals(Buffer.from(buf.subarray(0, 8)));
}

interface Chunk { type: string; data: Buffer }
function chunks(buf: Buffer): Chunk[] {
  if (!isPng(buf)) throw new Error('not a PNG file (bad signature)');
  const out: Chunk[] = [];
  let p = 8;
  while (p + 12 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    if (p + 12 + len > buf.length) throw new Error('truncated PNG');
    const data = buf.subarray(p + 8, p + 8 + len);
    if (crc32(buf.subarray(p + 4, p + 8 + len)) !== buf.readUInt32BE(p + 8 + len)) throw new Error(`bad CRC in ${type} chunk`);
    out.push({ type, data });
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}

/** Read header information. Throws Error with a plain message if the data is not a valid PNG. */
export function readPngInfo(buf: Buffer): PngInfo {
  const cs = chunks(buf);
  const ihdr = cs[0];
  if (!ihdr || ihdr.type !== 'IHDR' || ihdr.data.length < 13) throw new Error('missing IHDR');
  const colorType = ihdr.data[9] as PngColorType;
  const hasAlpha = colorType === 4 || colorType === 6 || (colorType === 3 && cs.some((c) => c.type === 'tRNS'));
  return { width: ihdr.data.readUInt32BE(0), height: ihdr.data.readUInt32BE(4), bitDepth: ihdr.data[8], colorType, hasAlpha };
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Encode 8-bit RGBA pixels (length width*height*4) as a PNG. */
export function writePng(width: number, height: number, rgba: Uint8Array): Buffer {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('invalid PNG size');
  if (rgba.length !== width * height * 4) throw new Error(`expected ${width * height * 4} RGBA bytes, got ${rgba.length}`);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height); // filter byte 0 per row
  for (let y = 0; y < height; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Decode a non-interlaced 8-bit PNG (any colour type) to RGBA. Used by tests and tooling. */
export function readPng(buf: Buffer): { width: number; height: number; rgba: Uint8Array } {
  const cs = chunks(buf);
  const info = readPngInfo(buf);
  if (info.bitDepth !== 8) throw new Error(`unsupported bit depth ${info.bitDepth} (use 8)`);
  if (cs[0].data[12] !== 0) throw new Error('interlaced PNG not supported');
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[info.colorType];
  const raw = inflateSync(Buffer.concat(cs.filter((c) => c.type === 'IDAT').map((c) => c.data)));
  const { width, height } = info, stride = width * ch;
  if (raw.length < (stride + 1) * height) throw new Error('truncated image data');
  const px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= ch ? px[y * stride + x - ch] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= ch && y > 0 ? px[(y - 1) * stride + x - ch] : 0;
      let r: number;
      if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + b; else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      else throw new Error(`bad filter type ${f}`);
      px[y * stride + x] = r & 0xff;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  const plte = cs.find((c) => c.type === 'PLTE')?.data, trns = cs.find((c) => c.type === 'tRNS')?.data;
  for (let i = 0; i < width * height; i++) {
    const o = i * 4, s = i * ch;
    if (info.colorType === 6) { rgba.set(px.subarray(s, s + 4), o); }
    else if (info.colorType === 2) { rgba[o] = px[s]; rgba[o + 1] = px[s + 1]; rgba[o + 2] = px[s + 2]; rgba[o + 3] = 255; }
    else if (info.colorType === 0) { rgba[o] = rgba[o + 1] = rgba[o + 2] = px[s]; rgba[o + 3] = 255; }
    else if (info.colorType === 4) { rgba[o] = rgba[o + 1] = rgba[o + 2] = px[s]; rgba[o + 3] = px[s + 1]; }
    else {
      if (!plte) throw new Error('palette PNG without PLTE');
      const k = px[s]; rgba[o] = plte[k * 3]; rgba[o + 1] = plte[k * 3 + 1]; rgba[o + 2] = plte[k * 3 + 2]; rgba[o + 3] = trns && k < trns.length ? trns[k] : 255;
    }
  }
  return { width, height, rgba };
}
