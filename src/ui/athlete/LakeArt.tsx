import { edition } from '../../render/athlete/seasons';
// Original 18px designs, shared by the shelf, invitation and the little trail companion.
// Each palette runs from deep shadow through body, highlight and blush.
const sprites = [
  [
    '#be4931 #f87928 #ffb443 #ff8070',
    `
..##..........##
..#b#........#b#
..#bh#......#hb#
..#bp########pb#
..#pbbohhhhobbp#
..#bbbhbbbbbbbb#
.#obbbbbbbbbbbbo#
.#bb###bbbb###bb#
#bbbw##bbbbw##bbb#
#oPPW##bwwbW##PPo#
.#wwwbbwwwwbbwww#
..#wwwww##wwwww#
...##wwwwwwww##.##
....#obbwwbbo#.#h#
....#bbwWWwbb##bb#
....#owbWWbwo#bo#
....#pp#oo#pp###
.....##.##.##
`,
  ],
  [
    '#187365 #66cc66 #c0f476 #ff8687',
    `
...####....####
..#hhhh#..#hhhh#
.#hhbbbh##hbbbhh#
.#bw##bbbbbbw##b#
.#b###bbbbbb###b#
.#bb#bbbbbbbb#bb#
#hbbbbbbbbbbbbbbh#
#bPPbb#bbbb#bbPPb#
#obbbbb####bbbbbo#
.#obwwwwwwwwwwbo#
..##wwwwwwwwww##
...#bbhwwwwhbb#
..#obb#wwww#bbo#
.#hbb#bwwwwb#bbh#
.#boo#bboobb#oob#
..###o##oo##o###
....##......##
`,
  ],
  [
    '#c45289 #ff94b1 #ffd4d0 #f55583',
    `
.......#..#
.##...#h##h#...##
.#b####hhhh####b#
..#ohhhbbbbhhho#
##.#hhbbbbbbbh#.##
#b#hhbbbbbbbbbh#b#
.#bhbw##bb##wbhb#
##bhb###bb###bhb##
#b#bb###bb###bb#b#
.#obPPbb##bbPPbo#
..#obbwwwwwwbbo#
...##bwwwwwwb##.#
....#obwwwwbo###h#
....#hb#ww#bh#bb#
.....#bbwwbb#bo#
.....#o#oo#o###
......#.##.#
`,
  ],
  [
    '#334fac #48aeff #90eaff #ffb343',
    `
........##.##
.......#hh#h#
.....###hhh###
....#hhbbbbbbb#
...#hhbbbbbbbbh#
...#hbw##bb##wb#
..#bb###wwww###b#
..#obwwwPPPPwwwb#
.##obwwwwPPwwwwb##
#hhobwwwwwwwwwwboh#
#bboowwwwwwwwwwobb#
.##bowwwwwwwwwwob#
...#bowwwwwwwwob#
....##obwwwwbo##
......########
.....#PP#..#PP#
......##....##
`,
  ],
  [
    '#282454 #50467a #8977b4 #ffa0b1',
    `
..####......####
.#hhbb#....#bbhh#
.#bbob######bobb#
.#bo#wwWWWWww#ob#
..##wwwwwwwwww##
..#wwbbbwwbbbww#
.#wwbW##ww##Wbww#
.#wwb###ww###bww#
.#wwPbbwwwwbbPww#
.#wwwww####wwwww#
..#WWwww##wwwWW#
...##WWwwwwWW##
....#bb####bb#
...#hbb#ww#bbh#
...#boo#ww#oob#
....#bb#WW#bb#
....#oo####oo#
.....##....##
`,
  ],
  [
    '#493568 #956bdb #e2bfff #ff84b1',
    `
....##......##
....#h#....#h#
....#bP####Pb#
...#hhhbbbbhhb#
...#hbbbbbbbbb#
..#bbw##bb##wbb#
..#ob###bb###bo#
.##obPPbbbbPPbo##
#hb#obbw##wbbo#bh#
#bbbo#bbbbbb#obbb#
#obo#obbhhbboboob#
#o##.#obhhbo#.##o#
.#...#bbwwbb#...#
......#boob#
......#o##o#
.......#..#
`,
  ],
  [
    '#da5b15 #ffad17 #ffe477 #ff8653',
    `
.......#####
....###hhhh###
..##hhhbWWbhhh##
..#hbbbbbbbbbbh#
.#hb#hhhbbhhh#bh#
.#bbhWWWWWWWWhbb#
#hbhWW##WW##WWhbh#
#bbhWw##WW##wWhbb#
#obhPPWWWWWWPPhbo#
.#obWWww##wwWWbo#
.#obbWWwwwwWWbbo#
..##obbWWWWbbo##
....#obbbbbbo#..##
....#hb#WW#bh#.#hh#
....#hb#WW#bh##bb#
.....#bbWWbb#oo##
.....#o#oo#o###
......#.##.#
`,
  ],
  [
    '#c35526 #fb8441 #ffc357 #7bf0d3',
    `
....###....###
...#hbb#..#bbh#
...#hbbo##obbh#
....##hb##bh##
..##############
.#hhbbbbPPbbbbbh#
.#bbboooPPoooobb#
.##############o#
..#hbbbbPPbbbb##
..#hbbbbPPbbbo#
..#hbbbbPPbbbo#
..#hbbbbPPbbbo#
..#obbbbPPbbbo#
..#oooooPPoooo#
...###########
`,
  ],
] as const;

// Batch same-colour runs into paths once, keeping tiny renders cheap.
const art = sprites.map(([ramp, bitmap]) => {
  const colours = ['#11162e', '#fff8d8', '#ffe3b1', '#382743', ...ramp.split(' ')];
  const paths = colours.map(() => '');
  bitmap
    .trim()
    .split('\n')
    .forEach((row, y) => {
      for (const run of row.matchAll(/([^.])\1*/g)) {
        const i = '#wWpobhP'.indexOf(run[1]);
        paths[i] += 'M' + run.index + ' ' + y + 'h' + run[0].length + 'v1h-' + run[0].length + 'z';
      }
    });
  return { paths, colours };
});
export function LakeArt({ id, coat }: { id: number; coat?: number }) {
  const { paths, colours } = art[id];
  const t = coat && edition(coat);
  const palette = t ? [...colours.slice(0, 4), t.shadow, t.main, t.light, t.trim] : colours;
  return (
    <svg aria-hidden="true" className="lake-art" viewBox="0 0 19 18" shapeRendering="crispEdges">
      {paths.map((d, i) => d && <path key={i} fill={palette[i]} d={d} />)}
      {t && <path fill={t.trim} d="M16 0h1v4h-1zM15 1h3v2h-3zM1 12h1v3H1zM0 13h3v1H0z" />}
    </svg>
  );
}
