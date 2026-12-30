// On a phone: undo, redo, fit and the panel button are always on the screen – in both apps and modes.
const { test } = require('@playwright/test');
const { expect } = require('./helpers');

for (const url of ['index.html', 'raster.html']) for (const mode of ['simple', 'expert']) {
  test(`${url}, ${mode}: undo, redo, fit and the panel button are in reach`, async ({ page }) => {
    await page.goto(url);
    await page.waitForFunction(() => (window.MZ && MZ.ready) || (window.RZ && RZ.ready));
    await page.evaluate((m) => (window.MZ || window.RZ).setMode(m), mode);
    const w = page.viewportSize().width;
    for (const id of ['#btn-undo', '#btn-redo', '#btn-fit', '#btn-panel']) {
      const b = await page.locator(id).boundingBox();
      expect(b.x, id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, id).toBeLessThanOrEqual(w);
    }
    await page.locator('#btn-panel').tap();
    await expect(page.locator('body')).toHaveClass(/panel-open/);
  });
}

test('the lessons page and the quick menu keep inside a phone screen', async ({ page }) => {
  const out = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className || e.textContent), sel);
  await page.goto('learn.html');
  await expect(page.locator('.card').first()).toBeVisible();
  expect(await out('body *')).toEqual([]);
  await page.goto('raster.html');
  await page.waitForFunction(() => window.RZ && RZ.ready);
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(220, 400);
  await expect(page.locator('.qm-card')).toBeVisible();
  await expect.poll(() => page.evaluate(() => { const c = document.querySelector('.qm-card').getBoundingClientRect(); return [...document.querySelectorAll('.qm-swatch')].filter(e => e.getBoundingClientRect().right > c.right - 4).length; })).toBe(0);
});
