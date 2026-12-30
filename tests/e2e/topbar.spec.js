// The top bar: nothing cut off on a laptop; undo, redo and zoom in reach in any window; the File and Export menus.
const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect } = h;

const open = async (page, url, mode) => {
  await page.goto(url);
  await page.waitForFunction(() => (window.MZ && MZ.ready) || (window.RZ && RZ.ready));
  await page.evaluate((m) => (window.MZ || window.RZ).setMode(m), mode);
};
/** The bar's controls that reach out of the window. */
const cutOff = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(e => e.id || e.textContent), sel);

for (const url of ['index.html', 'raster.html']) for (const mode of ['simple', 'expert']) {
  test(`${url}, ${mode}: everything fits on a 1366 px laptop; undo stays in reach at 800 px`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mz-lang', 'cs')); // (longer words than English)
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page, url, mode);
    expect(await cutOff(page, '#topbar button, #topbar select, #topbar a')).toEqual([]);
    // hidden by the scrolling part's edge?
    expect(await page.evaluate(() => { const m = document.querySelector('.tb-main'); return m.scrollWidth - m.clientWidth; })).toBeLessThanOrEqual(1);
    // Simple mode on smaller laptops, too
    for (const width of mode === 'simple' ? [1280, 1024] : []) {
      await page.setViewportSize({ width, height: 700 });
      expect(await page.evaluate(() => { const m = document.querySelector('.tb-main'); return m.scrollWidth - m.clientWidth; }), String(width)).toBeLessThanOrEqual(1);
    }
    await page.setViewportSize({ width: 800, height: 700 });
    expect(await cutOff(page, '.tb-keep button')).toEqual([]);
    await expect(page.locator('#btn-undo')).toBeVisible();
  });
}

test('the menus: open on a click, a command closes them, Escape and a click elsewhere too; the arrow keys move', async ({ page }) => {
  await open(page, 'raster.html', 'expert');
  const file = page.locator('#menu-file .menu-btn'), list = page.locator('#menu-file .menu-pop');
  await expect(list).toBeHidden();
  await file.click();
  await expect(list).toBeVisible();
  await expect(file).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#btn-new')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(file).toBeFocused();
  await file.click();
  await page.locator('#menu-export .menu-btn').click();
  await expect(list).toBeHidden();
  await page.click('#btn-report');
  await expect(page.locator('#menu-export .menu-pop')).toBeHidden();
  await expect(page.locator('#dlg-report')).toBeVisible();
});
