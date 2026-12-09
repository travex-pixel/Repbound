// Vertical framing of the world under the DOM dock. Pure apart from a one-off safe-area probe; no Pixi import.

let safeBottom: number | null = null;
/** The bottom safe-area inset in CSS px (home indicator), measured once with a probe element. */
function safeBottomCss(): number {
  if (safeBottom !== null) return safeBottom;
  if (typeof document === 'undefined' || !document.body) return 0;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-bottom:env(safe-area-inset-bottom,0px)';
  document.body.appendChild(probe);
  safeBottom = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
  probe.remove();
  return safeBottom;
}

/**
 * The y (internal px) where a docked tab's floor line should sit: FLOOR_GAP CSS px above the top edge
 * of the dock. Mirrors src/styles/app.css: the dock is 46dvh tall (50dvh at heights ≤ 700 px) and sits
 * on the nav bar (64 px) plus the bottom safe area.
 */
export const DOCK_FLOOR_GAP = 14;
export function dockedFloorY(height: number, scale: number, insetBottom = safeBottomCss()): number {
  const cssH = height * scale;
  const dockTop = cssH - 64 - insetBottom - (cssH <= 700 ? 0.5 : 0.46) * cssH;
  return Math.floor((dockTop - DOCK_FLOOR_GAP) / scale);
}

/**
 * Where the world sits vertically. 'full': as painted. 'docked': the floor line is raised to sit just
 * above the UI dock that covers the lower part of the screen (Train, Arena, Friends tabs).
 */
export function frameOffset(mode: 'full' | 'docked', floorY: number, height: number, scale = 2): number {
  if (mode === 'full') return 0;
  return Math.round(Math.min(0, dockedFloorY(height, scale) - floorY));
}
