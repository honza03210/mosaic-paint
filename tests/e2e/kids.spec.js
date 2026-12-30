// The vector app's Simple mode, for children: only the basic tools and the colors.
const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect } = h;

test('Simple shows only the basic tools (with words), the colors and the essentials; Expert brings everything back', async ({ page }) => {
  const { errors } = await h.open(page, { mode: 'simple' });
  const visibleTools = () => page.evaluate(() => [...document.querySelectorAll('#tools button[data-tool]')].filter(b => b.offsetParent).map(b => b.dataset.tool));
  expect(await visibleTools()).toEqual(['select', 'line', 'ngon', 'ellipse', 'pattern', 'bucket']);
  await expect(page.locator('[data-tool=line] .tl')).toHaveText('Line');
  // the top bar: the essentials only
  for (const id of ['#btn-new', '#btn-save', '#btn-png', '#btn-undo', '#btn-redo', '#btn-fit', '#mode-switch', '.app-switch']) await expect(page.locator(id)).toBeVisible();
  for (const id of ['#btn-open', '#btn-examples', '#btn-3d', '#btn-report', '#btn-share', '#btn-history', '#btn-copy-img', '#view-filter']) await expect(page.locator(id)).toBeHidden();
  // the panel: the colors; no palette management, no outline color, no other sections
  await expect(page.locator('#kid-colors .kc').first()).toBeVisible();
  await expect(page.locator('#palette')).toBeHidden(); // (the row under the drawing instead)
  for (const id of ['#pal-select', '#ac-stroke', '#stroke-width', '#color-input', '#btn-pal-import', '#grout-on', '#motif-list', '#opt-snap', '#doc-w', '#page-add']) await expect(page.locator(id)).toBeHidden();
  // a key for a hidden tool does nothing
  await h.key(page, 'p');
  expect(await page.evaluate(() => MZ.state.tool)).not.toBe('free');
  // Expert: all of it again
  await page.click('#mode-switch [data-mode=expert]');
  expect((await visibleTools()).length).toBeGreaterThan(8);
  await page.click('#menu-export .menu-btn');
  await expect(page.locator('#btn-report')).toBeVisible();
  await expect(page.locator('#pal-select')).toBeVisible();
  await expect(page.locator('[data-tool=line] .tl')).toBeHidden();
  expect(errors).toEqual([]);
});

test('the tools keep only their simplest choices: corners for Shapes, kind and size for Tiles', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  await page.click('[data-tool=ngon]');
  await expect(page.locator('#quick-sides')).toBeVisible();
  await expect(page.locator('#opt-sides')).toBeHidden();
  expect((await page.locator('section.tool-opts[data-for=ngon] h3').innerText()).toLowerCase()).toBe('shapes'); // (the Expert title is hidden)
  await expect(page.locator('#st-hint')).toContainText('Drag from the middle');
  await page.click('[data-tool=pattern]');
  await expect(page.locator('#pat-type')).toBeVisible();
  await expect(page.locator('#pat-size')).toBeHidden();
  // Big tiles: 6 across the page's shorter side
  await page.click('#pat-sizes [data-tiles="6"]');
  const { size, side } = await page.evaluate(() => ({ size: MZ.state.pattern.size, side: Math.min(MZ.state.doc.w, MZ.state.doc.h) }));
  expect(Math.abs(size - side / 6)).toBeLessThan(side / 600); // (rounded to 3 figures)
  await expect(page.locator('#pat-sizes [data-tiles="6"]')).toHaveClass(/active/);
  // the bucket has none: mixing is in the color row
  await page.click('[data-tool=bucket]');
  await expect(page.locator('section.tool-opts[data-for=bucket]')).toBeHidden();
  await expect(page.locator('#btn-kid-mix')).toBeVisible();
});

test('a whole mosaic the simple way: big tiles over the page, then paint one', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  await page.click('[data-tool=pattern]');
  await page.click('#pat-sizes [data-tiles="6"]');
  await page.click('#btn-pat-page');
  expect(await h.count(page, '#mz-shapes line, #mz-shapes polyline, #mz-shapes path')).toBeGreaterThan(5);
  await page.click('[data-tool=bucket]');
  // a color, then a tile
  await page.locator('#kid-colors .kc').nth(3).click();
  const s = await h.scr(page, { x: 500, y: 500 });
  await page.mouse.click(s.x, s.y);
  expect(await h.count(page, '.mz-fill')).toBe(1);
});

test('the guide in Simple mode talks only about what children see', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  await page.click('#btn-guide');
  const card = page.locator('#guide');
  await expect(card.locator('.guide-count')).toHaveText('1 of 3');
  await card.locator('.guide-next').click();
  await expect(card.locator('.guide-text')).toContainText('Tiles fills an area');
  await card.locator('.guide-next').click();
  await card.locator('.guide-next').click();
  await expect(card).toBeHidden();
  // Expert: the full guide
  await page.click('#mode-switch [data-mode=expert]');
  await page.click('#btn-guide');
  await expect(card.locator('.guide-count')).toHaveText('1 of 5');
});

test('Simple mode: Mix, then tap the colors – every tile gets one of them; Mix again: one color', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  const mix = page.locator('#btn-kid-mix'), kc = page.locator('#kid-colors .kc'), pal = await page.evaluate(() => MZ.state.palette);
  await kc.nth(2).click();
  await expect(mix).toHaveAttribute('aria-pressed', 'false');
  await mix.click();
  await expect(mix).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => MZ.state.tool)).toBe('bucket');
  // the color it was painting with is the first; two more join, one leaves again
  await expect(kc.nth(2)).toHaveClass(/in-mix/);
  for (const i of [4, 7, 9]) await kc.nth(i).click();
  await kc.nth(9).click();
  await expect(page.locator('#kid-colors .kc.in-mix')).toHaveCount(3);
  // a page of tiles, painted across: only those three, more than one of them
  await page.click('[data-tool=pattern]');
  await page.click('#pat-sizes [data-tiles="6"]');
  await page.click('#btn-pat-page');
  await page.click('[data-tool=bucket]');
  for (let i = 0; i < 6; i++) await h.drag(page, { x: 60, y: 83 + 166 * i }, { x: 940, y: 83 + 166 * i }, { steps: 20 });
  const used = await page.evaluate(() => [...new Set([...document.querySelectorAll('.mz-fill')].map(e => e.getAttribute('fill')))]);
  expect(used.length).toBeGreaterThan(1);
  for (const c of used) expect([pal[1], pal[3], pal[6]]).toContain(c);
  // one color again
  await mix.click();
  await kc.nth(5).click();
  const s = await h.scr(page, { x: 500, y: 500 });
  await page.mouse.click(s.x, s.y);
  expect(await h.colorAt(page, { x: 500, y: 500 })).toBe(pal[4]);
  // the ∅ tile ends the mixing, too (it erases)
  await mix.click();
  await kc.nth(0).click();
  await expect(mix).toHaveAttribute('aria-pressed', 'false');
});

test('Simple mode: add a color and clear the palette', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  await expect(page.locator('#btn-kid-add')).toBeVisible();
  await page.click('#btn-kid-clear');
  await h.answer(page);
  await expect(page.locator('#kid-colors .kc')).toHaveCount(1); // only "no color"
  await page.click('#btn-kid-add');
  const d = page.locator('#dlg-color');
  await expect(d.locator('.cp-hex')).toBeVisible();
  await d.locator('.cp-hex').fill('#123456');
  await d.locator('button[value=ok]').click();
  await expect.poll(() => page.evaluate(() => MZ.state.palette)).toEqual(['#123456']);
  // Expert: the buttons it has had all along
  await page.click('#mode-switch [data-mode=expert]');
  await expect(page.locator('#btn-kid-add')).toBeHidden();
  await expect(page.locator('#btn-pal-clear')).toBeVisible();
});

test('nothing sticks out of the side panel in Simple mode', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  for (const tool of ['select', 'line', 'ngon', 'ellipse', 'pattern', 'bucket']) {
    await page.click(`[data-tool=${tool}]`);
    expect(await page.evaluate(() => { const p = document.querySelector('#panel'), r = p.getBoundingClientRect().right - 10; return [...p.querySelectorAll('input, button, select, p')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > r).map(e => e.id || e.textContent); }), tool).toEqual([]);
  }
});

test('Vector | Raster works both ways in Simple mode, and what was drawn just before is kept', async ({ page }) => {
  await h.open(page, { mode: 'simple' });
  await page.click('[data-tool=ngon]');
  const b = await page.locator('#stage').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  const drawn = await h.count(page, '#mz-shapes *');
  expect(drawn).toBeGreaterThan(0);
  await page.click('.app-switch [data-app=raster]');
  await page.waitForFunction(() => window.RZ && RZ.ready);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'simple');
  await page.click('.app-switch [data-app=vector]');
  await page.waitForFunction(() => window.MZ && MZ.ready);
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'simple');
  await expect(page.locator('.app-switch [data-app=raster]')).toBeVisible();
  await expect.poll(() => h.count(page, '#mz-shapes *')).toBe(drawn);
});
