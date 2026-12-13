import { Insignia } from './Insignia';
const tabs = [
  ['home', 'Hearth', 'Camp'],
  ['log', 'Train', 'Strength'],
  ['mirror', 'Me', 'Athlete'],
  ['history', 'Journey', 'Trophy'],
  ['settings', 'Profile', 'Tuning'],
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
      {tabs.map(([tab, label, icon]) => (
        <button
          key={tab}
          aria-current={active === tab ? 'page' : undefined}
          disabled={locked}
          onClick={() => change(tab)}
        >
          <Insignia name={icon} />
          {label}
        </button>
      ))}
    </nav>
  );
}
