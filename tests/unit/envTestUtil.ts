// Recording 2D context for node tests: logs every fillRect/clearRect with the current fill style.
export function mockCtx(): { ctx: CanvasRenderingContext2D; log: string[] } {
  const log: string[] = [];
  let fs = '';
  const target: Record<string, unknown> = {
    get fillStyle() { return fs; },
    set fillStyle(v: unknown) { fs = String(v); },
    fillRect: (x: number, y: number, w: number, h: number) => { log.push(`${fs}|${x},${y},${w},${h}`); },
    clearRect: (x: number, y: number, w: number, h: number) => { log.push(`clear|${x},${y},${w},${h}`); },
  };
  const ctx = new Proxy(target, {
    get: (o, k: string) => (k in o ? o[k] : () => undefined),
    set: (o, k: string, v) => { o[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, log };
}
