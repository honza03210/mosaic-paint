const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect } = h;

test('save and reopen keeps lines, painted areas, palette, unit and background', async ({ page }) => {
  await h.open(page, { doc: h.blank(300, 300, 'mm') });
  await h.key(page, 'l');
  await h.drag(page, { x: 150, y: 0 }, { x: 150, y: 300 });
  await h.key(page, 'b');
  await h.setState(page, { fill: '#e76f51' });
  await h.click(page, { x: 75, y: 75 });
  const svg = await page.evaluate(() => MZ.buildSVGString());
  expect(svg).toContain('width="300mm"');
  await page.evaluate((s) => MZ.loadSVGText(s), svg);
  await h.expectFills(page, [['#e76f51', 45000]]);
  expect(await page.evaluate(() => MZ.state.doc.unit)).toBe('mm');
});

test('foreign SVG: scripts are removed, straight paths become editable polygons, CSS fills are overridden', async ({ page }) => {
  await h.open(page);
  const ext = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300" fill="none" stroke="#000">
    <style>.t{fill:#ff0000}</style>
    <g transform="translate(50 20)"><path class="t" d="M0 0 H100 V100 H0 Z"/></g>
    <circle cx="300" cy="150" r="60" fill="#00ff00"/><script>window.hacked = 1</script></svg>`;
  await page.evaluate((s) => MZ.loadSVGText(s), ext);
  expect(await h.count(page, '#mz-doc script')).toBe(0);
  expect(await h.count(page, '#mz-shapes polygon')).toBe(1);
  await h.key(page, 'b');
  await h.setState(page, { fill: '#457b9d' });
  await h.click(page, { x: 100, y: 70 });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#mz-shapes polygon')).fill)).toBe('rgb(69, 123, 157)');
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});

test('the drawing survives a reload (autosave)', async ({ page }) => {
  await h.open(page);
  await h.key(page, 'l');
  await h.drag(page, { x: 500, y: 0 }, { x: 500, y: 1000 });
  await page.waitForTimeout(1200); // autosave runs shortly after a change
  await page.reload();
  await page.waitForFunction(() => window.MZ && window.MZ.ready);
  expect(await h.count(page, '#mz-shapes line')).toBe(1);
});

test('an autosave and settings from the first version are migrated', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('mz-autosave', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><metadata id="mosaic-palette">["#264653","#ff0000"]</metadata><g id="mosaic-fills"><path class="mz-fill" d="M0 0L500 0L500 1000L0 1000Z" data-area="500000" fill="#ff0000"/></g><g id="mosaic-shapes"><line x1="500" y1="0" x2="500" y2="1000" stroke="#222"/></g></svg>');
    localStorage.setItem('mz-prefs', JSON.stringify({ palette: ['#264653', '#ff0000'], ngonFill: true, sides: 5 }));
  });
  await page.goto('/');
  await page.waitForFunction(() => window.MZ && window.MZ.ready);
  const s = await page.evaluate(() => ({ palettes: MZ.state.palettes, newFill: MZ.state.newFill, sides: MZ.state.sides, unit: MZ.state.doc.unit }));
  expect(s).toEqual({ palettes: { 'My palette': ['#264653', '#ff0000'] }, newFill: true, sides: 5, unit: 'px' });
  expect(await h.fills(page)).toEqual(['#ff0000 500000']);
});

test('history keeps versions that can be restored', async ({ page }) => {
  await h.open(page);
  await h.key(page, 'l');
  await h.drag(page, { x: 500, y: 0 }, { x: 500, y: 1000 });
  await h.menu(page, '#btn-history');
  await page.click('#hist-save');
  await expect(page.locator('#hist-list .hist-row')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.evaluate(() => MZ.loadSVGText('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"></svg>', { restore: true }));
  expect(await h.count(page, '#mz-shapes line')).toBe(0);
  await h.menu(page, '#btn-history');
  await page.locator('#hist-list .hist-row button', { hasText: 'Restore' }).first().click();
  await expect.poll(() => h.count(page, '#mz-shapes line')).toBe(1);
});

test('history: each version shows its size and colors, can be named and pinned; pinned ones are never cleared', async ({ page }) => {
  await h.open(page, { doc: h.blank(300, 200, 'mm') });
  await h.menu(page, '#btn-examples');
  await page.click('[data-example=coaster]');
  await expect.poll(() => page.evaluate(() => MZ.allShapes().length)).toBe(100);
  await h.menu(page, '#btn-history');
  await page.click('#hist-save');
  const row = page.locator('#hist-list .hist-row').first();
  // the coaster: 100 × 100 mm, five ring colors
  await expect(row).toContainText('100 × 100 mm');
  await expect(row).toContainText('5 colors');
  await row.locator('button[title="Name this version"]').click();
  await h.answer(page, 'Before the big change');
  await expect(row.locator('b')).toHaveText('Before the big change');
  await row.locator('.hist-pin').click();
  await expect(row).toHaveClass(/pinned/);
  await expect(row.locator('b')).toHaveText('★ Before the big change');
  // 45 newer versions: old ones are cleared down to 40, the pinned one stays
  await page.evaluate(async () => {
    for (let i = 0; i < 45; i++) await Store.addVersion({ time: Date.now() + 1000 + i, name: 'x.svg', note: 'test', svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', tiles: 0 });
    await Store.trimVersions(40);
  });
  const left = await page.evaluate(async () => (await Store.listVersions('vector')).map(v => v.title || ''));
  expect(left.length).toBe(41);
  expect(left).toContain('Before the big change');
});

test('print template: real size split over overlapping A4 sheets, with numbers and a legend (Expert)', async ({ page, context, browserName }) => {
  await h.open(page, { mode: 'expert', doc: h.blank(300, 300, 'mm') });
  await h.key(page, 'l');
  await h.drag(page, { x: 150, y: 0 }, { x: 150, y: 300 });
  await h.key(page, 'b');
  await h.setState(page, { fill: '#e76f51' });
  await h.click(page, { x: 75, y: 75 });
  await h.menu(page, '#btn-print');
  await page.selectOption('#print-paper', 'a4');
  await page.check('input[name=print-style][value=both]');
  await page.check('input[name=print-size][value=real]');
  await expect(page.locator('#print-info')).toContainText('4 A4 sheets');
  const [popup] = await Promise.all([context.waitForEvent('page'), page.click('#print-go')]);
  await popup.waitForLoadState();
  const info = await popup.evaluate(() => ({
    sheets: document.querySelectorAll('section.sheet').length,
    labels: document.querySelectorAll('#art text').length,
    legend: document.querySelectorAll('.legend tr').length,
    firstSheetWidth: getComputedStyle(document.querySelectorAll('section.sheet svg')[1]).width,
  }));
  expect(info).toMatchObject({ sheets: 6, labels: 1, legend: 1 }); // overview + 4 sheets + legend
  expect(parseFloat(info.firstSheetWidth)).toBeCloseTo(190 / 25.4 * 96, 0); // a full A4 width (190 mm printable)
  if (browserName === 'chromium') {
    // the real thing: render to PDF and check the paper size and page count
    const pdf = (await popup.pdf({ preferCSSPageSize: true })).toString('latin1');
    expect((pdf.match(/\/Type\s*\/Page\b(?!s)/g) || []).length).toBe(6);
    const [w, hgt] = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/.exec(pdf).slice(1).map(Number);
    expect(Math.round(Math.min(w, hgt) / 72 * 25.4)).toBe(210);
    expect(Math.round(Math.max(w, hgt) / 72 * 25.4)).toBe(297);
  }
});

test('fit-to-sheet printing makes a single page', async ({ page, context }) => {
  await h.open(page, { mode: 'expert', doc: h.blank(1000, 600, 'mm') });
  await h.menu(page, '#btn-print');
  await page.check('input[name=print-size][value=fit]');
  await page.uncheck('#print-legend');
  await expect(page.locator('#print-info')).toContainText('One A4 sheet (landscape)');
  const [popup] = await Promise.all([context.waitForEvent('page'), page.click('#print-go')]);
  await popup.waitForLoadState();
  expect(await popup.evaluate(() => document.querySelectorAll('section.sheet').length)).toBe(1);
});

test('laying plan: numbered panels, each at real size, with tiles per panel (Expert)', async ({ page, context, browserName }) => {
  await h.open(page, { mode: 'expert', doc: h.blank(400, 300, 'mm') });
  await h.setState(page, { pattern: { type: 'square', size: 50, angle: 0 } });
  await h.key(page, 't');
  await page.click('#btn-pat-page');
  await h.key(page, 'b');
  for (const [x, c] of [[25, '#1f57c3'], [75, '#d23c26'], [375, '#1f57c3']]) {
    await h.setState(page, { fill: c });
    await h.click(page, { x, y: 25 });
  }
  await h.menu(page, '#btn-layplan');
  await page.fill('#lp-w', '200');
  await page.fill('#lp-h', '150');
  await page.locator('#lp-h').dispatchEvent('change');
  await page.selectOption('#lp-paper', 'a4');
  await expect(page.locator('#lp-info')).toContainText('4 panels (2 × 2)');
  expect(await h.count(page, '#mz-panels .panel-rect')).toBe(4); // preview on the drawing
  const [popup] = await Promise.all([context.waitForEvent('page'), page.click('#lp-go')]);
  await popup.waitForLoadState();
  expect(await h.count(page, '#mz-panels .panel-rect')).toBe(0); // preview gone with the dialog
  const info = await popup.evaluate(() => ({
    sections: document.querySelectorAll('section.sheet').length,
    labels: [...document.querySelectorAll('.label')].map(l => l.textContent),
    counts: [...document.querySelectorAll('.counts tr')].map(tr => [...tr.cells].map(c => c.textContent.trim())),
  }));
  // overview + 4 panels (200 × 150 mm fits one A4 sheet each) + counts + legend
  expect(info.sections).toBe(7);
  expect(info.labels[1]).toContain('Panel 1');
  // columns in palette order (red, blue): panel 1 (top left) has one of each, panel 2 (top right) one blue
  expect(info.counts[1]).toEqual(['1', '1', '1']);
  expect(info.counts[2]).toEqual(['2', '', '1']);
  if (browserName === 'chromium') {
    const pdf = (await popup.pdf({ preferCSSPageSize: true })).toString('latin1');
    expect((pdf.match(/\/Type\s*\/Page\b(?!s)/g) || []).length).toBe(7);
  }
});
