// "Match it": the score of a copied picture (src/learn/match.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare } from '../../src/learn/match.ts';

const W = 60, H = 40, RED = '#d23c26', BLUE = '#1f57c3';
/** A picture from rectangles [color, x, y, w, h] on white. */
function pic(...rects) {
  const p = new Uint8ClampedArray(W * H * 4).fill(255);
  for (const [c, x0, y0, w, h] of rects) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < W && y < H) p.set([1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), (y * W + x) * 4);
  return p;
}
const target = pic([RED, 5, 10, 20, 20], [BLUE, 40, 15, 10, 10]), blank = pic();
const score = (d, start = blank) => compare(target, start, d, W, H, [RED, BLUE], 2);

test('the same picture: 1 and three stars, no hint; the untouched start: 0 and a hint', () => {
  assert.deepEqual(score(target), { score: 1, stars: 3, worst: null });
  const s = score(blank);
  assert.equal(s.score, 0);
  assert.equal(s.stars, 0);
  assert.equal(s.worst.kind, 'missing');
});
test('a little to the side still counts, far off does not', () => {
  assert.equal(score(pic([RED, 7, 11, 20, 20], [BLUE, 39, 13, 10, 10])).stars, 3);
  assert.ok(score(pic([RED, 25, 10, 20, 20], [BLUE, 5, 15, 10, 10])).score < 0.35);
});
test('a small shape weighs as much as a big one; the hint points at what is missing', () => {
  const s = score(pic([RED, 5, 10, 20, 20]));
  assert.ok(s.score > 0.35 && s.score < 0.8, String(s.score));
  assert.equal(s.worst.kind, 'missing');
  assert.ok(s.worst.x < 50 && s.worst.x + s.worst.w > 40);
});
test('a wrong color is told from a missing shape, and counts a little', () => {
  const s = score(pic([RED, 5, 10, 20, 20], ['#2fa36b', 40, 15, 10, 10]));
  assert.equal(s.worst.kind, 'color');
  assert.ok(s.score > score(pic([RED, 5, 10, 20, 20])).score);
});
test('something extra lowers the score, and the hint finds it', () => {
  const s = score(pic([RED, 5, 10, 20, 20], [BLUE, 40, 15, 10, 10], ['#2fa36b', 28, 0, 12, 12]));
  assert.ok(s.score < 1);
  assert.equal(s.worst.kind, 'extra');
});
test('painting everything one color earns no star', () => {
  assert.equal(score(pic([RED, 0, 0, W, H])).stars, 0);
});
test('erased (see-through) is paper', () => {
  const d = new Uint8ClampedArray(target);
  for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 255) d.set([0, 0, 0, 0], i);
  assert.equal(score(d).score, 1);
});
