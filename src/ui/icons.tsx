'use client';
// Original inline SVG icons (24x24, stroke = currentColor). No emoji, no icon fonts.
import type { ReactNode, SVGProps } from 'react';
import type { ActivityCategory } from '../core/types';

type P = SVGProps<SVGSVGElement>;
function Svg({ children, ...p }: P & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}

/** House with a flame in the doorway. */
export const IconHearth = (p: P) => (
  <Svg {...p}>
    <path d="M3 11.5 12 4l9 7.5" />
    <path d="M5.5 10v10h13V10" />
    <path d="M12 18.2c-2 0-3-1.3-3-2.7 0-1.6 1.4-2.3 1.8-3.8 1.3.8 1.7 1.7 1.7 2.4.5-.3.8-.8.8-1.4 1 .8 1.7 1.6 1.7 2.8 0 1.4-1.1 2.7-3 2.7z" fill="currentColor" stroke="none" />
  </Svg>
);
/** Stepped iron plates and a short handle, on the same 24px grid as the other tab icons. */
export const IconTrain = (p: P) => (
  <Svg {...p}>
    <g fill="currentColor" stroke="none">
      <path d="M2 9h3v6H2zM6 6h4v12H6zM14 6h4v12h-4zM19 9h3v6h-3z" />
      <path d="M4 11h16v2H4z" />
    </g>
  </Svg>
);
/** Crossed swords. */
export const IconArena = (p: P) => (
  <Svg {...p}>
    <path d="M4 4l9 9M20 4l-9 9" />
    <path d="M13 13l-2 2M11 13l2 2" />
    <path d="M6.5 14.5l3 3M17.5 14.5l-3 3M5 19l2.5-2.5M19 19l-2.5-2.5" />
  </Svg>
);
/** Two figures. */
export const IconFriends = (p: P) => (
  <Svg {...p}>
    <circle cx="8.5" cy="8" r="2.8" />
    <circle cx="16.5" cy="9" r="2.3" />
    <path d="M3.5 19c0-3.3 2.2-5.4 5-5.4s5 2.1 5 5.4" />
    <path d="M14.5 14.2c.6-.2 1.3-.3 2-.3 2.4 0 4 1.8 4 4.6" />
  </Svg>
);
export const IconMenu = (p: P) => (<Svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>);
export const IconClose = (p: P) => (<Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>);
export const IconPlus = (p: P) => (<Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>);
export const IconMinus = (p: P) => (<Svg {...p}><path d="M5 12h14" /></Svg>);
export const IconLock = (p: P) => (<Svg {...p}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>);
export const IconCheck = (p: P) => (<Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>);
export const IconHero = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="7.5" r="3.2" />
    <path d="M5.5 20c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5" />
  </Svg>
);
export const IconSearch = (p: P) => (<Svg {...p}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></Svg>);
export const IconTrash = (p: P) => (<Svg {...p}><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></Svg>);
export const IconRepeat = (p: P) => (<Svg {...p}><path d="M4 11V9a3 3 0 0 1 3-3h11l-3-3M20 13v2a3 3 0 0 1-3 3H6l3 3" /></Svg>);

// Category icons
const CATEGORY_ICONS: Record<ActivityCategory, (p: P) => ReactNode> = {
  strength: (p) => <IconTrain {...p} />,
  run: (p) => (<Svg {...p}><circle cx="14.5" cy="4.5" r="1.8" /><path d="M9 20l3-5 3 1.5 2 4.5M12 15l-1-4 4-1.5 2 3M11 11L8 13l-3-1" /></Svg>),
  walk: (p) => (<Svg {...p}><circle cx="12" cy="4.5" r="1.8" /><path d="M12 8v6l-2.5 6M12 14l3 6M9 10l3-2 3 2.5" /></Svg>),
  cycle: (p) => (<Svg {...p}><circle cx="6" cy="16" r="3.6" /><circle cx="18" cy="16" r="3.6" /><path d="M6 16l4-7h5l3 7M10 9l3.5 7M9 7h3" /></Svg>),
  swim: (p) => (<Svg {...p}><circle cx="16" cy="6" r="1.8" /><path d="M5 12l5-3 4 2 3-1.5M3 16c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0M3 20c1.5 1.3 3 1.3 4.5 0s3-1.3 4.5 0 3 1.3 4.5 0 3-1.3 4.5 0" /></Svg>),
  bodyweight: (p) => (<Svg {...p}><circle cx="12" cy="4.5" r="1.8" /><path d="M12 7.5V14M5 9h14M12 14l-3.5 6M12 14l3.5 6" /></Svg>),
  racket: (p) => (<Svg {...p}><ellipse cx="9.5" cy="9.5" rx="5" ry="6" transform="rotate(-40 9.5 9.5)" /><path d="M13.5 14l6 6M7 6.5l5.5 5.5" /></Svg>),
  sport: (p) => (<Svg {...p}><circle cx="12" cy="12" r="8" /><path d="M12 7.5l4 3-1.5 4.5h-5L8 10.5z" /><path d="M12 4v3.5M16 10.5l4-1M14.5 15l2.5 3.5M9.5 15L7 18.5M8 10.5l-4-1" /></Svg>),
  mobility: (p) => (<Svg {...p}><path d="M12 20c-1-4-5-5-8-5 1-4 4-5 8-5 4 0 7 1 8 5-3 0-7 1-8 5z" /><path d="M12 10V4M12 10c-2-1-3-3-3-5M12 10c2-1 3-3 3-5" /></Svg>),
};

export function CategoryIcon({ category, ...p }: P & { category: ActivityCategory }) {
  return <>{CATEGORY_ICONS[category]({ className: 'cat', ...p })}</>;
}
