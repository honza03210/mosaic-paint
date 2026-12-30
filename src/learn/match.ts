/* "Match it" puzzles: how close a drawing is to the picture it copies, and where it differs most.
   Meant for hands of ten-year-olds: a shape a little to the side still counts (tol), every color of the
   picture weighs the same (a small sun is worth as much as the big sky), and what was already there at the
   start brings no points. No DOM here – plain pixel arrays (RGBA) of the same size. */

export interface Compared {
  /** 0 (as at the start) … 1 (the same picture) */
  score: number;
  /** 0 … 3 */
  stars: number;
  /** the part that differs most (px), and how – null when nothing worth mentioning does */
  worst: { x: number; y: number; w: number; h: number; kind: 'missing' | 'extra' | 'color' } | null;
}
type Pixels = ArrayLike<number>;

/** From these scores on: one, two, three stars. */
export const STARS = [0.35, 0.65, 0.88];
const NEAR = 60, NONE = 255;

/** Each pixel's color as a number: 0 the paper (white or see-through), 1… the puzzle's colors, NONE anything else
    (the blended edges and the sketch lines among them). */
function classes(p: Pixels, n: number, colors: string[]): Uint8Array {
  const list = ['#ffffff', ...colors].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const out = new Uint8Array(n);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    if (p[o + 3] < 128) continue; // see-through: paper
    let best = NEAR * NEAR, k = NONE;
    for (let j = 0; j < list.length; j++) {
      const a = p[o] - list[j][0], b = p[o + 1] - list[j][1], c = p[o + 2] - list[j][2], d = a * a + b * b + c * c;
      if (d < best) { best = d; k = j; }
    }
    out[i] = k;
  }
  return out;
}
/** 1 wherever class k is within r pixels (a square neighbourhood: along the rows, then along the columns). */
function near(cls: Uint8Array, w: number, h: number, k: number, r: number): Uint8Array {
  const row = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0, last = -Infinity; x < w; x++) { if (cls[y * w + x] === k) last = x; if (x - last <= r) row[y * w + x] = 1; }
    for (let x = w - 1, last = Infinity; x >= 0; x--) { if (cls[y * w + x] === k) last = x; if (last - x <= r) row[y * w + x] = 1; }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0, last = -Infinity; y < h; y++) { if (row[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 1; }
    for (let y = h - 1, last = Infinity; y >= 0; y--) { if (row[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 1; }
  }
  return out;
}

export function compare(target: Pixels, start: Pixels, drawing: Pixels, w: number, h: number, colors: string[], tol: number): Compared {
  const n = w * h, T = classes(target, n, colors), S = classes(start, n, colors), D = classes(drawing, n, colors);
  const ks = Array.from({ length: colors.length + 1 }, (_, k) => k), size = ks.map(k => T.reduce((s, c) => s + (c === k ? 1 : 0), 0));
  const nearT = ks.map(k => near(T, w, h, k, tol)), nearD = ks.map(k => near(D, w, h, k, tol));
  /** The average over the colors: found where it should be, and nowhere else; the right place in a wrong color counts a little. */
  const mean = (P: Uint8Array, nearP: Uint8Array[]) => {
    let sum = 0, count = 0;
    for (const k of ks) {
      if (!size[k]) continue;
      let found = 0, placed = 0, all = 0, right = 0;
      for (let i = 0; i < n; i++) {
        if (T[i] === k) { if (nearP[k][i]) found++; if (P[i] !== 0 && P[i] !== S[i]) placed++; }
        if (P[i] === k) { all++; if (nearT[k][i]) right++; }
      }
      const recall = found / size[k], precision = all ? right / all : 0;
      sum += Math.max(recall + precision ? 2 * recall * precision / (recall + precision) : 0, k ? 0.4 * placed / size[k] : 0);
      count++;
    }
    return sum / count;
  };
  const before = mean(S, ks.map(k => near(S, w, h, k, tol))), now = mean(D, nearD);
  const score = Math.max(0, Math.min(1, (now - before) / (1 - before)));

  // the worst part: a window a quarter of the picture wide, slid over sums of the errors in small blocks
  const u = Math.max(1, Math.round(w / 40)), bw = Math.ceil(w / u), bh = Math.ceil(h / u);
  const err = { missing: new Float64Array(bw * bh), extra: new Float64Array(bw * bh), color: new Float64Array(bw * bh) };
  for (let i = 0; i < n; i++) {
    const k = T[i];
    if (k === NONE || nearD[k][i]) continue;
    err[k === 0 ? 'extra' : D[i] === 0 || D[i] === S[i] ? 'missing' : 'color'][Math.floor(Math.floor(i / w) / u) * bw + Math.floor((i % w) / u)] += 1 / size[k];
  }
  const ww = Math.min(bw, Math.ceil(bw / 4)), wh = Math.min(bh, ww);
  let worst: Compared['worst'] = null, most = 0.04; // (less than that isn't worth a word)
  for (let y = 0; y + wh <= bh; y++) for (let x = 0; x + ww <= bw; x++) {
    const s = { missing: 0, extra: 0, color: 0 };
    for (const kind of ['missing', 'extra', 'color'] as const) for (let b = y; b < y + wh; b++) for (let a = x; a < x + ww; a++) s[kind] += err[kind][b * bw + a];
    const sum = s.missing + s.extra + s.color;
    if (sum > most + 1e-9) {
      most = sum;
      const kind = s.missing >= s.extra && s.missing >= s.color ? 'missing' : s.extra >= s.color ? 'extra' : 'color';
      worst = { x: x * u, y: y * u, w: Math.min(w - x * u, ww * u), h: Math.min(h - y * u, wh * u), kind };
    }
  }
  return { score, stars: STARS.filter(s => score >= s).length, worst };
}
