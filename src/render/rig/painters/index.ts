import type { Painter, PaintEnv, PartArgs } from './env';
import { parseProcId, paintItem } from './items';

const registry = new Map<string, Painter>();

/** Register a procedural painter under `proc:<id>` (ids with a known slot prefix are item painters). */
export function registerPainter(id: string, fn: Painter): void {
  registry.set(id, fn);
}

/**
 * Draws `proc:<painterId>`. Resolution order: an explicitly registered painter, then the slot-generic item
 * painter (`<slot>.<itemId>`). Returns false when nothing could draw it.
 */
export function paintProc(spriteId: string, env: PaintEnv, args: PartArgs): boolean {
  const id = spriteId.startsWith('proc:') ? spriteId.slice(5) : spriteId;
  const reg = registry.get(id);
  if (reg) {
    reg(env, args);
    return true;
  }
  const p = parseProcId(id);
  if (!p) return false;
  paintItem(env, args, p.slot, p.itemId);
  return true;
}
