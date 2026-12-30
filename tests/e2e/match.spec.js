// The "Match it" puzzles of the lessons page: every one can be done with the simple editor's tools, a careful
// copy gets three stars, a careless one fewer; the hint points at what is wrong; drawings are kept.
const { test } = require('@playwright/test');
const { expect } = require('./helpers');

const frame = (page) => page.frames().find(f => f.url().includes('raster.html'));
const ed = (page) => page.frameLocator('#editor');
async function stroke(page, pts) {
  await frame(page).evaluate((pts) => {
    const v = document.querySelector('#view'), at = pts.map(([x, y]) => RZ.screen(x, y));
    const ev = (k, p) => v.dispatchEvent(new PointerEvent(k, { bubbles: true, pointerId: 5, pointerType: 'mouse', isPrimary: true, clientX: p.x, clientY: p.y, button: k === 'pointermove' ? -1 : 0, buttons: k === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', at[0]);
    for (const p of at.slice(1)) ev('pointermove', p);
    ev('pointerup', at[at.length - 1]);
  }, pts);
}
const drag = (page, a, b) => stroke(page, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]);
const color = (page, hex) => ed(page).locator(`#kid-colors .kc[data-color="${hex}"]`).click();
const tool = (page, id) => ed(page).locator(`#tools [data-tool="${id}"]`).click();
const sides = (page, n) => ed(page).locator(`#quick-sides [data-sides="${n}"]`).click();
async function open(page, i) {
  await page.locator('.card.puzzle').nth(i).click();
  await expect.poll(() => frame(page)?.evaluate(() => !!window.RZ && RZ.ready && RZ.doc.width).catch(() => 0)).toBeTruthy();
  // (the puzzle's own picture is in)
  await expect.poll(() => page.evaluate(() => { try { return typeof window.LEARN.judge().score; } catch { return ''; } })).toBe('number');
}
const judge = (page) => page.evaluate(() => window.LEARN.judge());
const hex = (cx, cy, r, i) => [cx + r * Math.sin(i * Math.PI / 3), cy - r * Math.cos(i * Math.PI / 3)];
const TOADSTOOL = ['............', '...oooooo...', '..orrwwrro..', '.orrrwwrrro.', '.owwrrrrwwo.', 'orwwrrrrwwro', 'orrrrwwrrrro', '.oooooooooo.', '...oyyyyo...', '...oyyyyo...', '...oyyyyo...', '....oooo....'];
const FISH = ['........', '..ooo..y', '.odooo.y', 'ooooooyy', '.ooooo.y', '..ooo..y'];

/** How each is done; e: how far off the hand is (px). */
const PLAY = {
  async flag(page) {
    for (const [c, x, y] of [['#fac52b', 400, 50], ['#d23c26', 400, 160], ['#2fa36b', 400, 270], ['#1f57c3', 60, 160]]) { await color(page, c); await stroke(page, [[x, y]]); }
  },
  async balloons(page, e) {
    for (const [c, x, y] of [['#d23c26', 115, 100], ['#fac52b', 240, 85], ['#1f57c3', 365, 100]]) { await color(page, c); await drag(page, [x - 48 + e, y - 58 - e], [x + 48 + e, y + 58 + e]); }
    await tool(page, 'line');
    await color(page, '#14224a');
    for (const [x, y] of [[115, 158], [240, 143], [365, 158]]) await drag(page, [x + e, y], [240, 300 - e]);
  },
  async flower(page, e) {
    await sides(page, 6);
    await color(page, '#e889ac');
    for (let i = 0; i < 6; i++) { const [x, y] = hex(240, 160, 94, i); await drag(page, [x + e, y - e], [x + e + 50, y - e]); }
    await color(page, '#7a3fa0');
    await drag(page, [240, 160], [240, 110 - e]);
  },
  async boat(page, e) {
    await color(page, '#6db1ef'); await stroke(page, [[30, 30]]);
    await color(page, '#1f57c3'); await stroke(page, [[30, 300]]);
    await tool(page, 'ellipse'); await color(page, '#fac52b'); await drag(page, [352 + e, 32 + e], [428 + e, 108 + e]);
    await tool(page, 'ngon'); await color(page, '#ef6a1f'); await drag(page, [210 - e, 145], [210 - e, 65]);
    await tool(page, 'line'); await color(page, '#7b4a22'); await drag(page, [130 + e, 200 + e], [290 + e, 200 + e]);
  },
  async toadstool(page) {
    for (const [ch, c] of [['r', '#d23c26'], ['y', '#fac52b']]) {
      await color(page, c);
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (TOADSTOOL[y][x] === ch) await stroke(page, [[x + 0.5, y + 0.5]]);
    }
  },
  async fish(page) {
    for (const [ch, c] of [['o', '#ef6a1f'], ['y', '#fac52b'], ['d', '#14224a'], ['.', '#6db1ef']]) {
      await color(page, c);
      for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) if (FISH[y][x] === ch) await stroke(page, [[32 + x * 60, 32 + y * 60]]);
    }
  },
};
const IDS = Object.keys(PLAY);

for (const id of IDS) test(`${id}: a careful copy gets three stars`, async ({ page }) => {
  await page.goto('learn.html');
  expect(await page.evaluate(() => window.LEARN.PUZZLES.map(p => p.id))).toEqual(IDS);
  await open(page, IDS.indexOf(id));
  // untouched: nothing yet, and a hint to start with
  let s = await judge(page);
  expect(s.score).toBe(0);
  expect(s.worst).not.toBeNull();
  await PLAY[id](page, 4);
  s = await judge(page);
  if (process.env.MATCH_LOG) console.log(id, 'careful', s);
  expect(s.stars).toBe(3);
  if (process.env.MATCH_SHOTS) await page.screenshot({ path: `${process.env.MATCH_SHOTS}/p-${id}.png` });
  await page.click('#btn-match-done');
  await expect(page.locator('#finish-stars')).toHaveAttribute('aria-label', '3 of 3 stars');
  await expect(page.locator('#btn-keep')).toBeHidden();
  await page.click('#btn-done-back');
  await expect(page.locator('.card.puzzle .stars').nth(IDS.indexOf(id))).toHaveText('★★★');
});

for (const id of ['balloons', 'flower', 'boat']) test(`${id}: a careless copy gets one or two stars`, async ({ page }) => {
  await page.goto('learn.html');
  await open(page, IDS.indexOf(id));
  await PLAY[id](page, 26);
  const s = await judge(page);
  if (process.env.MATCH_LOG) console.log(id, 'careless', s);
  expect([1, 2]).toContain(s.stars);
  expect(s.worst).not.toBeNull();
});

test('the hint: a frame on both pictures and what is wrong; touching the drawing takes it away', async ({ page }) => {
  await page.goto('learn.html');
  await open(page, 0);
  await page.click('#btn-hint');
  await expect(page.locator('#match-msg')).toHaveText('Look here: something is missing.');
  await expect(page.locator('#match-ring')).toBeVisible();
  await expect(ed(page).locator('#match-here')).toBeVisible();
  await color(page, '#7a3fa0');
  await stroke(page, [[400, 50]]);
  await expect(ed(page).locator('#match-here')).toHaveCount(0);
  await PLAY.flag(page);
  await page.click('#btn-hint');
  await expect(page.locator('#match-msg')).toHaveText('It matches! Tap “I’m done”.');
  // one part in a wrong color
  await color(page, '#7a3fa0');
  await stroke(page, [[400, 50]]);
  await page.click('#btn-hint');
  await expect(page.locator('#match-msg')).toHaveText('Look here: another color belongs here.');
});

test('done too early: no stars, just a good start; keep painting; the drawing waits; Start again clears it; the best stars stay', async ({ page }) => {
  await page.goto('learn.html');
  await open(page, 0);
  await page.click('#btn-match-done');
  await expect(page.locator('#finish-title')).toHaveText('A good start!');
  await expect(page.locator('#btn-next')).toBeHidden();
  await page.click('#btn-keep');
  await expect(page.locator('#finish')).toBeHidden();
  await PLAY.flag(page);
  await page.click('#btn-back');
  await open(page, 0);
  expect((await judge(page)).stars).toBe(3);
  await page.click('#btn-match-done');
  await expect(page.locator('#btn-next')).toHaveText('Next: Balloons');
  await page.click('#btn-done-back');
  await open(page, 0);
  await page.click('#btn-again');
  await expect.poll(() => page.evaluate(() => { try { return window.LEARN.judge().score; } catch { return -1; } })).toBe(0);
  await page.click('#btn-match-done');
  await page.click('#btn-done-back');
  await expect(page.locator('.card.puzzle .stars').first()).toHaveText('★★★');
  // the puzzles aren't counted among the lessons
  await expect(page.locator('#progress')).toHaveText('0 of 20 tasks done');
});

test('a lesson’s editor is calm: tools, colors, undo and zoom – nothing to wander off to', async ({ page }) => {
  await page.goto('learn.html');
  await open(page, 0);
  await expect(page.locator('.learn-bar')).toBeHidden();
  for (const s of ['#btn-undo', '#btn-zoomin', '#tools [data-tool=brush]', '#kid-colors']) await expect(ed(page).locator(s)).toBeVisible();
  for (const s of ['#mode-switch', '.app-switch', '#menu-file .menu-btn', '#btn-mosaic-top', '#btn-guide', '#lang-select', '#btn-kid-add', '#btn-kid-clear']) await expect(ed(page).locator(s)).toBeHidden();
  // hidden tools have no keys here either
  await ed(page).locator('#stage').press('s').catch(() => {});
  await frame(page).evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true })));
  expect(await frame(page).evaluate(() => RZ.state.tool)).toBe('bucket');
});
