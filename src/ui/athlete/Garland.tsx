import { edition } from '../../render/athlete/seasons';

export function Garland({ month }: { month: number }) {
  const t = edition(month);
  return (
    <svg className="lake-garland" aria-hidden="true" viewBox="0 0 240 33" shapeRendering="crispEdges">
      <path d="M0 0 Q120 32 240 0" stroke="#161933" fill="none" />
      {Array.from({ length: 13 }, (_, i) => {
        const x = 12 + i * 18;
        const y = Math.round((x * (240 - x)) / 900);
        const hue = i % 2 ? t.light : t.trim;
        const shape = month % 4;
        return (
          <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
            <path fill="#141b36" d="M-1 0h2v4h-2z" />
            <circle cy="7" r="7" opacity=".23" fill={hue} />
            {shape === 0 ? (
              <>
                <path fill={t.shadow} d="M-2 1h4v3h4v4H3v4H1v-2h-2v2h-2V8h-3V4h4Z" />
                <path fill={hue} d="M-1 2h2v3h4v2H2v3l-2-2-2 2V7h-3V5h4Z" />
              </>
            ) : shape === 1 ? (
              <>
                <path fill={t.shadow} d="M-5 1h10v7l-5 6-5-6z" />
                <path fill={hue} d="M-4 2h8v4l-4 5-4-5z" />
              </>
            ) : shape === 2 ? (
              <>
                <path fill={t.shadow} d="M-2 1h4v3h3v5H2v3h-4V9h-3V4h3z" />
                <path fill={hue} d="M-1 2h2v3h3v3H1v3h-2V8h-3V5h3z" />
              </>
            ) : (
              <>
                <path fill={t.shadow} d="M-3 2h6v2h2v6H3v2h-6v-2h-2V4h2z" />
                <path fill={hue} d="M-3 4h6v6h-6zM-1 12h2v3h-2z" />
              </>
            )}
            <path fill="#fffbe6" d="M-1 5h2v2h-2z" />
          </g>
        );
      })}
    </svg>
  );
}
