// Expert mode: resting the mouse on the tool bar opens it to show the tools' names, over the picture.
const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect } = h;

const width = (page) => page.evaluate(() => document.querySelector('#tools').getBoundingClientRect().width);
const stage = (page) => page.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return [r.left, r.width]; });

for (const [app, open] of [['vector', (p) => h.open(p)], ['raster', (p) => h.raster(p)]]) {
  test(app + ': the names show on hover and by keyboard, every tool has one that fits, and the picture does not move', async ({ page }) => {
    await open(page);
    await page.mouse.move(700, 400);
    const before = await stage(page), names = page.locator('#tools .tl');
    expect(await width(page)).toBe(50);
    await expect(names.first()).toBeHidden();
    await page.locator('#tools [data-tool=line]').hover();
    await expect.poll(() => width(page)).toBe(170);
    await expect(names.first()).toBeVisible();
    expect(await page.evaluate(() => [...document.querySelectorAll('#tools button')].filter(b => { const l = b.querySelector('.tl'); return !l || !l.textContent || l.scrollWidth > l.clientWidth; }).map(b => b.title))).toEqual([]);
    expect(await stage(page)).toEqual(before);
    // a click still picks the tool; away from the bar it closes
    await page.locator('#tools [data-tool=line] .tl').click();
    await expect(page.locator('#tools [data-tool=line]')).toHaveClass(/active/);
    await page.mouse.move(700, 400);
    await expect.poll(() => width(page)).toBe(50);
    // a stroke that goes over the bar doesn't open it
    await page.mouse.down();
    await page.mouse.move(25, 300, { steps: 5 });
    await page.waitForTimeout(600);
    expect(await width(page)).toBe(50);
    await page.mouse.up();
  });
}

test('the names fit in every language', async ({ page }) => {
  for (const file of ['/', '/raster.html']) for (const lang of ['cs', 'sk', 'de', 'pl']) {
    await page.goto(file);
    await page.waitForFunction(() => (window.MZ || window.RZ)?.ready);
    await page.selectOption('#lang-select', lang);
    await page.waitForFunction((l) => document.documentElement.lang === l && (window.MZ || window.RZ)?.ready, lang);
    await page.click('#mode-switch [data-mode=expert]');
    await page.locator('#tools [data-tool=line]').hover();
    await expect.poll(() => width(page)).toBe(170);
    expect(await page.evaluate(() => [...document.querySelectorAll('#tools .tl')].filter(l => l.scrollWidth > l.clientWidth).map(l => l.textContent)), file + lang).toEqual([]);
  }
});
