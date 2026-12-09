'use client';
// Small shared building blocks: sheet, dock grab handle, bars, ring, stepper, UI context.
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { IconClose, IconMinus, IconPlus } from './icons';
import { clamp, pct } from './format';

// ───────── UI context ─────────
export interface UiApi {
  reduced: boolean;
  toast(msg: string): void;
  openSettings(): void;
  openCharacter(): void;
}
export const UiCtx = createContext<UiApi>({ reduced: false, toast() {}, openSettings() {}, openCharacter() {} });
export const useUi = () => useContext(UiCtx);

// ───────── drag handle ─────────
interface DragOpts { onSwipeDown(): void; onSwipeUp(): void; onTap?(): void; threshold?: number }

/** Pointer drag on a grab area. Returns bind props and the live vertical offset (px, clamped). */
export function useGrab(o: DragOpts) {
  const start = useRef<number | null>(null);
  const [dy, setDy] = useState(0);
  const optsRef = useRef(o);
  useEffect(() => { optsRef.current = o; });
  const down = useCallback((e: RPointerEvent) => {
    start.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }, []);
  const move = useCallback((e: RPointerEvent) => {
    if (start.current === null) return;
    setDy(clamp(e.clientY - start.current, -60, 600));
  }, []);
  const up = useCallback((e: RPointerEvent) => {
    if (start.current === null) return;
    const d = e.clientY - start.current;
    start.current = null;
    setDy(0);
    const t = optsRef.current.threshold ?? 48;
    if (Math.abs(d) < 8) optsRef.current.onTap?.();
    else if (d > t) optsRef.current.onSwipeDown();
    else if (d < -t) optsRef.current.onSwipeUp();
  }, []);
  return { dy, dragging: dy !== 0, bind: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up } };
}

// ───────── sheet ─────────
interface SheetProps {
  open: boolean; onClose(): void; title?: ReactNode; initial?: 'peek' | 'full'; testid?: string;
  children: ReactNode; footer?: ReactNode; tabs?: ReactNode;
  /** No dimming scrim: the scene behind the sheet stays bright (the Character sheet shows the hero there). */
  clear?: boolean;
}
/** Mounts only while open, so its snap state starts fresh each time. */
export function Sheet(props: SheetProps) {
  return props.open ? <SheetInner {...props} /> : null;
}

function SheetInner(props: SheetProps) {
  const { onClose, title, initial = 'peek', testid, children, footer, tabs, clear } = props;
  const [snap, setSnap] = useState<'peek' | 'full'>(initial);
  const grab = useGrab({
    onSwipeDown: () => (snap === 'full' ? setSnap('peek') : onClose()),
    onSwipeUp: () => setSnap('full'),
    onTap: () => setSnap((s) => (s === 'peek' ? 'full' : 'peek')),
  });
  const panel = useRef<HTMLElement>(null);
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const sheet = panel.current;
    if (!sheet) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const controls = () => Array.from(sheet.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex]',
    )).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0);
    const isTopSheet = () => Array.from(document.querySelectorAll('.sheet')).at(-1) === sheet;
    const focusFirst = () => (controls()[0] ?? sheet).focus({ preventScroll: true });
    focusFirst();
    const onFocus = (event: FocusEvent) => {
      if (isTopSheet() && event.target instanceof Node && !sheet.contains(event.target)) focusFirst();
    };
    const onKey = (event: KeyboardEvent) => {
      if (!isTopSheet() || event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Tab') {
        const list = controls();
        const edge = event.shiftKey ? list[0] : list.at(-1);
        if (!edge || edge === document.activeElement) {
          event.preventDefault();
          (event.shiftKey ? list.at(-1) : list[0])?.focus();
        }
      }
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <>
      <div className={`backdrop ${clear ? 'clear' : ''}`} data-testid={testid ? `${testid}-backdrop` : undefined} onClick={onClose} />
      <section
        className={`sheet ${snap === 'full' ? 'full' : ''} ${grab.dragging ? 'dragging' : ''}`}
        style={grab.dy > 0 ? { transform: `translateY(${grab.dy}px)` } : undefined}
        ref={panel} tabIndex={-1} role="dialog" aria-modal="true" data-testid={testid}
      >
        <div className="sheet-head" {...grab.bind}>
          <div className="grab" aria-hidden="true" />
          <div className="sheet-title">
            <h2 className="screen-title">{title}</h2>
            <button className="icon-btn" aria-label="Close" data-testid={testid ? `${testid}-close` : undefined}
              onPointerDown={(e) => e.stopPropagation()} onClick={onClose}><IconClose /></button>
          </div>
        </div>
        {tabs}
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </section>
    </>
  );
}

// ───────── bars ─────────
export function Bar(props: { value: number; max?: number; className?: string; label?: string }) {
  const { value, max = 100, className = '', label } = props;
  return (
    <div className={`bar ${className}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemax={max}>
      <i style={{ width: `${pct(value, max)}%` }} />
    </div>
  );
}

export function Ring({ progress, children, size = 44 }: { progress: number; children: ReactNode; size?: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="lvl-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#3a2c22" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8b75a" strokeWidth="4" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - clamp(progress, 0, 1))} />
      </svg>
      <b>{children}</b>
    </div>
  );
}

export function Stepper(props: { value: number; min: number; max: number; step?: number; unit: string; onChange(v: number): void; testid?: string }) {
  const { value, min, max, step = 5, unit, onChange, testid } = props;
  return (
    <div className="stepper">
      <button className="btn" aria-label={`Less ${unit}`} data-testid={testid ? `${testid}-minus` : undefined}
        onClick={() => onChange(clamp(value - step, min, max))}><IconMinus width={20} height={20} /></button>
      <span className="val" data-testid={testid ? `${testid}-value` : undefined}>{value}<small className="muted"> {unit}</small></span>
      <button className="btn" aria-label={`More ${unit}`} data-testid={testid ? `${testid}-plus` : undefined}
        onClick={() => onChange(clamp(value + step, min, max))}><IconPlus width={20} height={20} /></button>
    </div>
  );
}

/** Dock panel: the persistent bottom panel of a tab. Handle toggles tall/short; swipe works too. */
export function Dock(props: { children: ReactNode; title: ReactNode; right?: ReactNode; testid: string; startTall?: boolean }) {
  const [tall, setTall] = useState(!!props.startTall);
  const grab = useGrab({ onSwipeDown: () => setTall(false), onSwipeUp: () => setTall(true), onTap: () => setTall((t) => !t) });
  return (
    <section className={`dock ${tall ? 'tall' : ''}`} data-testid={props.testid}>
      <div className="dock-head" {...grab.bind}>
        <div className="grab" aria-label={tall ? 'Shrink panel' : 'Expand panel'} aria-expanded={tall} role="button" tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTall((t) => !t); } }} />
        <div className="row between" onPointerDown={(e) => e.stopPropagation()}>
          <h2 className="screen-title">{props.title}</h2>
          {props.right}
        </div>
      </div>
      <div className="dock-body">{props.children}</div>
    </section>
  );
}

export function Item({ rarity }: { rarity: string }) {
  return <span className={`tag ${rarity}`}>{rarity}</span>;
}
