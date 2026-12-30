// "Match it" on a phone: the picture and its buttons above the editor, everything on the screen.
const { test } = require('@playwright/test');
const { expect } = require('./helpers');

test('the picture stays in sight above the drawing, and opens bigger', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mz-lang', 'cs'));
  await page.goto('learn.html');
  await page.locator('.card.puzzle').nth(1).tap();
  await expect(page.frameLocator('#editor').locator('#tools [data-tool=ellipse]')).toBeVisible();
  const W = page.viewportSize().width, box = (s) => page.locator(s).boundingBox();
  const pic = await box('#match-pic'), frame = await box('#editor');
  expect(pic.y + pic.height).toBeLessThanOrEqual(frame.y + 1);
  expect(frame.height).toBeGreaterThan(page.viewportSize().height * 0.55);
  for (const s of ['#match-pic', '#btn-hint', '#btn-match-done', '#btn-back', '#btn-again']) { const b = await box(s); expect(b.x, s).toBeGreaterThanOrEqual(0); expect(b.x + b.width, s).toBeLessThanOrEqual(W); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('#match-pic').tap();
  await expect(page.locator('#match-big')).toBeVisible();
  await page.locator('#match-big').tap();
  await expect(page.locator('#match-big')).toBeHidden();
});

test('the cards: names and stars stay inside', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mz-lang', 'cs'));
  await page.goto('learn.html');
  await expect(page.locator('.card.puzzle')).toHaveCount(6);
  expect(await page.evaluate(() => [...document.querySelectorAll('.card.puzzle')].filter(c => [...c.querySelectorAll('.stars, .card-title, .card-pic')].some(e => e.getBoundingClientRect().right > c.getBoundingClientRect().right - 8)).map(c => c.textContent))).toEqual([]);
});
