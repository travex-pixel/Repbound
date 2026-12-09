export const TICK = 20; // SIM_TICK_HZ
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
export const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
