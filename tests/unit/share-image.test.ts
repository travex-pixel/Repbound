import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it.each([
  ['public/og-image.png', 1200, 630],
  ['public/icons/apple-touch-icon.png', 180, 180],
] as const)('%s has the expected PNG dimensions and size', (path, width, height) => {
  const png = readFileSync(path);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.toString('ascii', 12, 16)).toBe('IHDR');
  expect(png.readUInt32BE(16)).toBe(width);
  expect(png.readUInt32BE(20)).toBe(height);
  expect(png.length).toBeLessThan(300_000);
});
