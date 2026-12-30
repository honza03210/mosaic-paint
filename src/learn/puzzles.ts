/* The "Match it" puzzles: a finished picture to copy, from a flag to a small mosaic. Each is drawn here twice:
   the picture itself, and the paper to start on – with some help on it (outlines, dashed sketch lines, dots),
   less of it as they go on. The scoring is in match.ts. */
import { t } from '../shared/i18n.ts';

type X = CanvasRenderingContext2D;
type P = [number, number];
export interface Puzzle {
  id: string;
  title: string;
  /** what to do, in a sentence or two */
  story: string;
  w: number;
  h: number;
  /** the colors that count (all in the default palette, but for grout) */
  colors: string[];
  /** how far off (px) still counts */
  tol: number;
  target: (x: X) => void;
  start: (x: X) => void;
  /** the editor's settings at the start */
  tool: string;
  size?: number;
  sides?: number;
}

const YELLOW = '#fac52b', ORANGE = '#ef6a1f', RED = '#d23c26', PINK = '#e889ac', PURPLE = '#7a3fa0', BLUE = '#1f57c3', SKY = '#6db1ef', GREEN = '#2fa36b', BROWN = '#7b4a22', DARK = '#14224a', GROUT = '#8a93a6';
const fill = (x: X, c: string, a: number, b: number, w: number, h: number) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const paper = (x: X, w: number, h: number) => fill(x, '#ffffff', 0, 0, w, h);
const poly = (x: X, pts: P[]) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); };
const regular = (cx: number, cy: number, r: number, n: number): P[] => Array.from({ length: n }, (_, i) => [cx + r * Math.sin(i * 2 * Math.PI / n), cy - r * Math.cos(i * 2 * Math.PI / n)] as P);
const line = (x: X, [a, b]: P, [c, d]: P, w: number, color: string) => { x.strokeStyle = color; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
/** Pale dashes: "about here". */
const sketch = (x: X, path: () => void) => { x.save(); x.strokeStyle = '#b9bfcc'; x.lineWidth = 2; x.setLineDash([6, 5]); path(); x.stroke(); x.restore(); };
const dot = (x: X, a: number, b: number) => { x.fillStyle = '#b9bfcc'; x.beginPath(); x.arc(a, b, 3.5, 0, 7); x.fill(); };

// ---- the pictures' measures
const flagLines = (x: X) => {
  x.strokeStyle = DARK; x.lineWidth = 5; x.lineJoin = 'round';
  x.strokeRect(2.5, 2.5, 475, 315);
  for (const y of [107, 213]) line(x, [0, y], [480, y], 5, DARK);
  poly(x, [[0, 0], [190, 160], [0, 320]]);
};
const BALLOONS: [number, number, string][] = [[115, 100, RED], [240, 85, YELLOW], [365, 100, BLUE]];
const FLOWER: P[] = regular(240, 160, 94, 6);
const TOADSTOOL = [
  '............',
  '...oooooo...',
  '..orrwwrro..',
  '.orrrwwrrro.',
  '.owwrrrrwwo.',
  'orwwrrrrwwro',
  'orrrrwwrrrro',
  '.oooooooooo.',
  '...oyyyyo...',
  '...oyyyyo...',
  '...oyyyyo...',
  '....oooo....',
];
const pixels = (x: X, colors: Record<string, string>) => TOADSTOOL.forEach((row, b) => [...row].forEach((ch, a) => { if (colors[ch]) fill(x, colors[ch], a, b, 1, 1); }));
const FISH = [
  '........',
  '..ooo..y',
  '.odooo.y',
  'ooooooyy',
  '.ooooo.y',
  '..ooo..y',
];
const tiles = (x: X, colors: Record<string, string>) => {
  fill(x, GROUT, 0, 0, 484, 364);
  FISH.forEach((row, b) => [...row].forEach((ch, a) => fill(x, colors[ch] || '#ffffff', 4 + a * 60, 4 + b * 60, 56, 56)));
};

export const PUZZLES: Puzzle[] = [
  {
    id: 'flag', title: t('Flag'), story: t('Fill each part of the flag with its color.'),
    w: 480, h: 320, tol: 8, tool: 'bucket', colors: [YELLOW, RED, GREEN, BLUE, DARK],
    target: (x) => {
      fill(x, YELLOW, 0, 0, 480, 107); fill(x, RED, 0, 107, 480, 106); fill(x, GREEN, 0, 213, 480, 107);
      flagLines(x); x.fillStyle = BLUE; x.fill(); x.stroke();
    },
    start: (x) => { paper(x, 480, 320); flagLines(x); x.fillStyle = '#ffffff'; x.fill(); x.stroke(); },
  },
  {
    id: 'balloons', title: t('Balloons'), story: t('Draw three balloons with Circles, then a string for each with Line.'),
    w: 480, h: 320, tol: 13, tool: 'ellipse', size: 6, colors: [RED, YELLOW, BLUE, DARK],
    target: (x) => {
      paper(x, 480, 320);
      for (const [a, b, c] of BALLOONS) { line(x, [a, b + 55], [240, 300], 6, DARK); x.fillStyle = c; x.beginPath(); x.ellipse(a, b, 48, 58, 0, 0, 7); x.fill(); }
    },
    start: (x) => {
      paper(x, 480, 320);
      for (const [a, b] of BALLOONS) { sketch(x, () => { x.beginPath(); x.ellipse(a, b, 48, 58, 0, 0, 7); }); sketch(x, () => { x.beginPath(); x.moveTo(a, b + 58); x.lineTo(240, 300); }); }
    },
  },
  {
    id: 'flower', title: t('Flower'), story: t('Make a flower from hexagons with Shapes: start in a dot and drag outwards.'),
    w: 480, h: 320, tol: 13, tool: 'ngon', sides: 3, colors: [PINK, PURPLE],
    target: (x) => {
      paper(x, 480, 320);
      x.fillStyle = PINK; for (const [a, b] of FLOWER) { poly(x, regular(a, b, 50, 6)); x.fill(); }
      x.fillStyle = PURPLE; poly(x, regular(240, 160, 50, 6)); x.fill();
    },
    start: (x) => { paper(x, 480, 320); dot(x, 240, 160); for (const [a, b] of FLOWER) dot(x, a, b); sketch(x, () => poly(x, regular(240, 160, 50, 6))); },
  },
  {
    id: 'boat', title: t('Sailing boat'), story: t('Fill the sky and the sea first. Then add the sun, the sail and the boat.'),
    w: 480, h: 320, tol: 15, tool: 'bucket', size: 30, sides: 3, colors: [SKY, BLUE, YELLOW, ORANGE, BROWN, DARK],
    target: (x) => {
      fill(x, SKY, 0, 0, 480, 220); fill(x, BLUE, 0, 220, 480, 100); line(x, [-5, 220], [485, 220], 5, DARK);
      x.fillStyle = YELLOW; x.beginPath(); x.arc(390, 70, 38, 0, 7); x.fill();
      x.fillStyle = ORANGE; poly(x, regular(210, 145, 80, 3)); x.fill();
      line(x, [130, 200], [290, 200], 30, BROWN);
    },
    start: (x) => { paper(x, 480, 320); line(x, [-5, 220], [485, 220], 5, DARK); },
  },
  {
    id: 'toadstool', title: t('Toadstool'), story: t('Color the toadstool with the Pencil, square by square. The dots stay white.'),
    w: 12, h: 12, tol: 0, tool: 'pencil', size: 1, colors: [RED, YELLOW, DARK],
    target: (x) => { paper(x, 12, 12); pixels(x, { o: DARK, r: RED, y: YELLOW }); },
    start: (x) => { paper(x, 12, 12); pixels(x, { o: DARK }); },
  },
  {
    id: 'fish', title: t('Mosaic fish'), story: t('Lay a fish from tiles: fill them one by one with the Bucket.'),
    w: 484, h: 364, tol: 3, tool: 'bucket', colors: [ORANGE, YELLOW, DARK, SKY, GROUT],
    target: (x) => tiles(x, { o: ORANGE, y: YELLOW, d: DARK, '.': SKY }),
    start: (x) => tiles(x, {}),
  },
];
