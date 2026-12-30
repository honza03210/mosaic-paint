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
