// The look (Kachlíky): the font comes with the app; every word can be read; an untouched old palette is renewed.
const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect } = h;

/** Visible texts whose contrast with what is behind them is under 4.5 : 1 (3 : 1 for large ones). */
const faint = (page) => page.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
  const lum = (c) => { const f = c.slice(0, 3).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const out = [];
  for (const el of document.querySelectorAll('button, a, label, span, p, h1, h2, h3, summary, select')) {
    if (!el.getClientRects().length || el.closest(':disabled, svg, [aria-hidden=true]') || ![...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
    let b = el; while (b && rgba(getComputedStyle(b).backgroundColor)[3] < 250) b = b.parentElement;
    const cs = getComputedStyle(el), [x, y] = [lum(rgba(cs.color)), b ? lum(rgba(getComputedStyle(b).backgroundColor)) : 1].sort((p, q) => q - p);
    const need = parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700 ? 3 : 4.5, c = (x + 0.05) / (y + 0.05);
    if (c < need) out.push(el.textContent.trim().slice(0, 30) + ' ' + c.toFixed(2));
  }
  return out;
});

for (const [url, mode] of [['index.html', 'simple'], ['index.html', 'expert'], ['raster.html', 'simple'], ['raster.html', 'expert'], ['learn.html', null]]) {
  test(`${url} ${mode || ''}: the texts have enough contrast; the font is the app's own`, async ({ page }) => {
    const outside = [];
    page.on('request', (r) => { if (/^http/.test(r.url()) && new URL(r.url()).hostname !== 'localhost') outside.push(r.url()); });
    await page.goto(url);
    if (mode) {
      await page.waitForFunction(() => (window.MZ && MZ.ready) || (window.RZ && RZ.ready));
      await page.evaluate((m) => (window.MZ || window.RZ).setMode(m), mode);
    }
    expect(await faint(page)).toEqual([]);
    expect(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px "Bricolage Grotesque"') && [...document.fonts].some(f => f.status === 'loaded'); })).toBe(true);
    expect(outside).toEqual([]);
  });
}

test('the old starting palette becomes the new one, unless somebody changed it', async ({ page }) => {
  const old = ['#264653', '#2a9d8f', '#8ab17d', '#e9c46a', '#f4a261', '#e76f51', '#f1faee', '#a8dadc', '#457b9d', '#1d3557'];
  await page.addInitScript((old) => { if (!localStorage.getItem('mz-prefs')) localStorage.setItem('mz-prefs', JSON.stringify({ palettes: { A: old, B: [...old, '#ff0000'] }, paletteName: 'A' })); }, old);
  for (const [url, app] of [['raster.html', 'RZ'], ['index.html', 'MZ']]) {
    await page.goto(url);
    await page.waitForFunction((a) => window[a] && window[a].ready, app);
    const p = await page.evaluate((a) => window[a].state.palettes, app);
    expect(p.A).toHaveLength(13);
    expect(p.B).toEqual([...old, '#ff0000']);
  }
});
