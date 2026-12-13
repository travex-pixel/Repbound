// Dual-tone, 16-unit marks. Always paired with text or an accessible button.
const marks: Record<string, [string, string, string]> = {
  Shirt: ['#79e4d2', 'M0 5L5 2L8 4L11 2L16 5L14 9L12 8V15H4V8L2 9Z', 'M5 3L8 5L11 3V5L8 7L5 5ZM9 8H11V10H9Z'],
  Gear: [
    '#e0ecf5',
    'M6 0H10V2L12 3L14 2L16 5L14 7V9L16 11L14 14L12 13L10 14V16H6V14L4 13L2 14L0 11L2 9V7L0 5L2 2L4 3L6 2ZM5 6V10H6V11H10V10H11V6H10V5H6V6Z',
    'M7 0H9V2H7Z',
  ],
  Reel: [
    '#ffb859',
    'M1 2h14v12H1zM3 3h2v2H3zM7 3h2v2H7zM11 3h2v2h-2zM3 11h2v2H3zM7 11h2v2H7zM11 11h2v2h-2z',
    'M6 5v6l5-3z',
  ],
  Camp: [
    '#fc713b',
    'M1 14v-2h14v2H1zM3 10V6l2 1 2-6 4 4v2l2-2v5l-2 2H5z',
    'M6 10l2-5 2 5-1 2H7zM2 13h3v1H2z',
  ],
  Athlete: [
    '#74decc',
    'M5 1h6v1h1v5l-2 2H6L4 7V2h1zM1 15v-4l4-2 3 2 3-2 4 2v4z',
    'M5 5V3h2V2h3v1H7v2zM3 14v-3h2v3zM11 11h2v3h-2z',
  ],
  Tuning: ['#8cafef', 'M1 3h14v2H1zM1 8h14v2H1zM1 13h14v2H1z', 'M4 2h3v4H4zM10 7h3v4h-3zM5 12h3v4H5z'],
  Strength: [
    '#ff9656',
    'M1 4h2v8H1zM4 2h2v12H4zM10 2h2v12h-2zM13 4h2v8h-2z',
    'M6 7h4v2H6zM1 4h2v2H1zM4 2h2v2H4zM10 2h2v2h-2zM13 4h2v2h-2z',
  ],
  Speed: ['#81dced', 'M7 1h8L9 7h4L2 16l4-7H2z', 'M7 1h7l-2 2H6zM1 5h3v1H1zM0 10h4v1H0z'],
  Endurance: [
    '#ff806d',
    'M1 4h2V2h4v2h2V2h4v2h2v5h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1z',
    'M0 7h5l2-3 2 5 1-2h6v1h-5l-2 4-2-5-1 1H0z',
  ],
  Skill: [
    '#75e2bc',
    'M6 1h4v2h3v3h2v4h-2v3h-3v2H6v-2H3v-3H1V6h2V3h3zM6 4H4v8h8V4z',
    'M7 5h2v2h2v2H9v2H7V9H5V7h2z',
  ],
  Trophy: [
    '#f2c76e',
    'M4 1h8v2h3v4h-2v2h-2v1H9v3h3v2H4v-2h3v-3H5V9H3V7H1V3h3zM3 4v2h1V4zM12 4v2h1V4z',
    'M5 2h6v1H7v4H5zM4 13h7v1H4z',
  ],
};
export function Insignia({ name }: { name: string }) {
  const [fill, base, light] = marks[name] ?? marks.Trophy;
  return (
    <svg
      className="sig-mark"
      width="18"
      height="18"
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill={fill} fillRule="evenodd" d={base} />
      <path fill="#fff3d5" d={light} />
    </svg>
  );
}
