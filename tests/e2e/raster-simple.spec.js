// The raster app's Simple mode: eight tools with words, the colors under the picture, Make a mosaic.
const { test } = require('@playwright/test');
const path = require('path');
const fs = require('fs');
const h = require('./helpers');
const { expect } = h;

const open = async (page) => {
  await page.goto('raster.html');
  await page.waitForFunction(() => window.RZ && RZ.ready);
};
const tools = (page) => page.evaluate(() => [...document.querySelectorAll('#tools button')].filter(b => b.offsetParent).map(b => b.dataset.tool));

test('only the basics; hidden tools have no keys; Expert has everything', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => RZ.state.mode)).toBe('simple');
  expect((await tools(page)).sort()).toEqual(['brush', 'bucket', 'ellipse', 'eraser', 'line', 'ngon', 'pencil', 'select']);
  await expect(page.locator('[data-tool=brush] .tl')).toBeVisible();
  for (const id of ['#menu-file .menu-btn', '#btn-mosaic-top', '#btn-undo', '#kid-colors']) await expect(page.locator(id)).toBeVisible();
  for (const id of ['#menu-export', '#btn-adjust-top', '#btn-copy', '#pal-select', '#palette', '#layers-section', '#btn-resize', '#addons', '#opt-opacity']) await expect(page.locator(id)).toBeHidden();
  await page.keyboard.press('s'); // Clone
  expect(await page.evaluate(() => RZ.state.tool)).toBe('brush');
  // a color from the row, then paint
  await page.locator('#kid-colors .kc').nth(7).click();
  const want = await page.evaluate(() => RZ.state.palette[6]), p = await page.evaluate(() => RZ.screen(400, 300));
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 40, p.y, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => RZ.colorAt(400, 300))).toBe(want);
  // Expert, a tool of its own – and back: a tool that is there
  await page.click('#mode-switch [data-mode=expert]');
  expect(await tools(page)).toHaveLength(18);
  await page.click('[data-tool=clone]');
  await page.evaluate(() => { RZ.state.selShape = 'wand'; });
  await page.click('#mode-switch [data-mode=simple]');
  expect(await page.evaluate(() => [RZ.state.tool, RZ.state.selShape])).toEqual(['brush', 'rect']);
});

test('Make a mosaic: an empty page asks for a photo; then three sizes to choose from', async ({ page }) => {
  await open(page);
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#d23c26'; x.fillRect(0, 0, 200, 200); x.fillStyle = '#1f57c3'; x.fillRect(200, 0, 200, 200); return c.toDataURL().split(',')[1]; });
  const file = path.join(test.info().outputPath(), 'photo.png');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(png, 'base64'));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#btn-mosaic-top')]);
  await chooser.setFiles(file);
  await expect(page.locator('#dlg-mosaic')).toBeVisible();
  await expect(page.locator('#mo-tile')).toBeHidden();
  await page.click('#mo-sizes [data-across="20"]');
  await expect(page.locator('#mo-estimate')).toContainText('800'); // 40 × 20 tiles
  await page.click('#mo-go');
  await expect(page.locator('#st-msg')).toContainText('Made 800 tiles');
  // with a picture there, straight to the dialog
  await page.click('#btn-mosaic-top');
  await expect(page.locator('#dlg-mosaic')).toBeVisible();
});

test('a picture with several layers keeps its list of layers', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { RZ.setMode('expert'); document.querySelector('#btn-layer-add').click(); RZ.setMode('simple'); });
  await expect(page.locator('#layers-section')).toBeVisible();
});

test('nothing sticks out of the side panel', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mz-lang', 'cs'));
  await open(page);
  for (const tool of await tools(page)) {
    await page.click(`[data-tool=${tool}]`);
    expect(await page.evaluate(() => { const p = document.querySelector('#panel'), r = p.getBoundingClientRect().right - 10; return [...p.querySelectorAll('input, button, select, p')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > r).map(e => e.id || e.textContent); }), tool).toEqual([]);
    // the words fit their tiles
    expect(await page.evaluate(() => [...document.querySelectorAll('#tools button')].filter(b => b.offsetParent && b.querySelector('.tl').getBoundingClientRect().width > b.clientWidth - 2).map(b => b.dataset.tool))).toEqual([]);
  }
});

test('a lesson shows the simple editor with the tool it teaches', async ({ page }) => {
  await page.goto('learn.html');
  await page.locator('.card:not(.puzzle)').last().click();
  const ed = page.frameLocator('#editor');
  await expect(ed.locator('[data-tool=twist]')).toBeVisible();
  await expect(ed.locator('[data-tool=twist] .tl')).toHaveText('Twist');
  await expect(ed.locator('[data-tool=clone]')).toBeHidden();
  await expect(ed.locator('#layers-section')).toBeHidden();
});

test('the color row follows the palette: the color chosen is marked, added ones appear', async ({ page }) => {
  await open(page);
  const kc = page.locator('#kid-colors .kc');
  await kc.nth(7).click();
  await expect(kc.nth(7)).toHaveClass(/active/);
  await expect(page.locator('#kid-colors .kc.active')).toHaveCount(1);
  const n = await kc.count();
  await page.locator('[data-pal-setup]:visible').click();
  await page.locator('#dlg-palsetup .ps-text').fill('#010203');
  await page.locator('#dlg-palsetup .ps-ok').click();
  await expect(kc).toHaveCount(n + 1);
});

test('going to the vector app right after a stroke keeps the stroke', async ({ page }) => {
  await page.goto('/raster.html');
  await page.waitForFunction(() => window.RZ && RZ.ready);
  await page.click('#tools [data-tool=brush]');
  const b = await page.locator('#stage').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  const painted = () => page.evaluate(() => {
    const c = RZ.flat(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) < 250) n++;
    return n;
  });
  const n = await painted();
  expect(n).toBeGreaterThan(50);
  await page.click('.app-switch [data-app=vector]');
  await page.waitForFunction(() => window.MZ && MZ.ready);
  await page.click('.app-switch [data-app=raster]');
  await page.waitForFunction(() => window.RZ && RZ.ready);
  await expect.poll(painted).toBe(n);
});
