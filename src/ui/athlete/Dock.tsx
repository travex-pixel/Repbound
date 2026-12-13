const tabs = [
  ['home', 'Hearth', 'M1 8H3V6H5V4H7V2H9V4H11V6H13V8H15V10H13V14H9V10H7V14H3V10H1Z'],
  ['log', 'Train', 'M1 6H2V4H4V12H2V10H1ZM5 3H7V7H9V3H11V13H9V9H7V13H5ZM12 4H14V6H15V10H14V12H12Z'],
  [
    'mirror',
    'Me',
    'M5 1H11V2H13V4H14V10H12V12H9V13H12V15H4V13H7V12H4V10H2V4H3V2H5ZM5 4V5H4V9H5V10H11V9H12V5H11V4ZM8 5H10V7H8V9H6V7H8Z',
  ],
  ['history', 'Journey', 'M1 2H6V3H10V2H15V13H10V14H6V13H1ZM3 4V11H6V12H7V5H6V4ZM9 5V12H10V11H13V4H10V5Z'],
  ['settings', 'Profile', 'M6 1H10V2H12V6H10V8H6V6H4V2H6ZM3 9H6V10H10V9H13V11H15V15H1V11H3Z'],
] as const;
type Tab = (typeof tabs)[number][0];
export function Dock({
  active,
  change,
  locked,
}: {
  active: string;
  change: (tab: Tab) => void;
  locked: boolean;
}) {
  return (
    <nav aria-label="Game" className="rb-dock">
      {tabs.map(([tab, label, path]) => (
        <button
          key={tab}
          aria-current={active === tab ? 'page' : undefined}
          disabled={locked}
          onClick={() => change(tab)}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" width={24} height={24} shapeRendering="crispEdges">
            <path fillRule="evenodd" fill="currentColor" d={path} />
            {tab === 'home' && <path fill="#ff863f" d="M6 14V10H7V8H8V10H10V14Z" />}
            {tab === 'log' && <path fill="#7ddccd" d="M2 4H4V6H2ZM12 4H14V6H12ZM5 3H7V5H5ZM9 3H11V5H9Z" />}
            {tab === 'history' && <path fill="#f2c76e" d="M10 3H13V10L11 8H10Z" />}
            {tab === 'mirror' && <path fill="#76ddc4" d="M5 5H11V6H5ZM6 7H10V10H6Z" />}
            {tab === 'settings' && <path fill="#ff9957" d="M5 9H11V10H5ZM6 10H10V11H6Z" />}
          </svg>
          {label}
        </button>
      ))}
    </nav>
  );
}
