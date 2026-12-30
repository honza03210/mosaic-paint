// The raster app's Simple mode on a phone: Make a mosaic and the colors in reach without opening anything.
const { test } = require('@playwright/test');
const { expect } = require('./helpers');

test('Make a mosaic is on the screen; a color from the row paints', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mz-lang', 'cs'));
  await page.goto('raster.html');
  await page.waitForFunction(() => window.RZ && RZ.ready);
  const b = await page.locator('#btn-mosaic-top').boundingBox(), edge = await page.evaluate(() => document.querySelector('.tb-main').getBoundingClientRect().right);
  expect(b.x + b.width).toBeLessThanOrEqual(edge + 1);
  await page.locator('#kid-colors .kc').nth(3).tap();
  expect(await page.evaluate(() => RZ.state.fill === RZ.state.palette[2])).toBe(true);
});
