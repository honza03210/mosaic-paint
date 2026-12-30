/* Mosaic Paint – color mix: tiles get a random color from a few palette colors, so big
   backgrounds don't look flat. Optionally avoids putting the same color next to itself. */
import { MZ } from '../core/api.ts';
import { t } from '../shared/i18n.ts';
import { $, loadSettings, saveSettings } from '../shared/ui.ts';

const { state } = MZ;
const mix = { on: false, colors: [], avoid: true };
loadSettings('mz-mix', mix);
const save = () => saveSettings('mz-mix', mix);
const active = () => mix.on && mix.colors.length >= 2;

function pick(reg) {
  let options = mix.colors;
  if (mix.avoid && reg) {
    const taken = MZ.neighbourColors(reg), free = options.filter(c => !taken.has(c));
    if (free.length) options = free;
  }
  return options[Math.floor(Math.random() * options.length)];
}
/** The bucket asks this for every tile it paints. */
const chooser = (q, face, ctx) => pick(face ? ctx.ix.region(face) : null);

/** Simple mode: "Mix" at the end of the color row. While it is on, tapping a color puts it into the mix or takes
    it out (no Shift needed – there is none on a tablet); tap Mix again to paint with one color. */
const kidButton = document.createElement('button');
kidButton.id = 'btn-kid-mix';
kidButton.className = 'icon-text';
kidButton.title = t('Mix colors: tap the colors you want, and every tile gets one of them at random');
kidButton.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="7" height="7" rx="1.5" fill="#fac52b"/><rect x="11" y="2" width="7" height="7" rx="1.5" fill="#d23c26"/><rect x="2" y="11" width="7" height="7" rx="1.5" fill="#2fa36b"/><rect x="11" y="11" width="7" height="7" rx="1.5" fill="#1f57c3"/></svg><span></span>';
kidButton.querySelector('span').textContent = t('Mix');
$('#btn-kid-add').before(kidButton);
const tapMixes = () => state.mode === 'simple' && mix.on;
kidButton.onclick = () => {
  mix.on = !mix.on;
  if (mix.on) {
    // only colors that are in the row (others couldn't be taken out); the one being painted with is the first
    mix.colors = mix.colors.filter(c => state.palette.includes(c));
    if (!mix.colors.length && state.fill && state.palette.includes(state.fill)) mix.colors.push(state.fill);
    MZ.setTool('bucket');
  }
  render();
  MZ.toast(mix.on ? t('Tap the colors to mix. Tap Mix again to stop.') : t('Mixing off – painting with one color.'));
};

function render() {
  MZ.setFillChooser(active() ? chooser : null);
  $('#mix-on').checked = mix.on;
  $('#mix-avoid').checked = mix.avoid;
  const box = $('#mix-colors');
  box.innerHTML = '';
  for (const c of mix.colors) {
    const chip = document.createElement('span');
    chip.className = 'mix-chip';
    chip.style.background = c;
    chip.title = t('{c} – click to remove from the mix', { c });
    chip.onclick = () => toggle(c);
    box.append(chip);
  }
  $('#mix-hint').textContent = mix.colors.length < 2
    ? t('Shift+click two or more swatches to put them in the mix.')
    : !mix.on ? t('Off: every tile gets the one color you picked. Turn it on to give each tile one of these {n} colors at random.', { n: mix.colors.length })
    : t('Each tile gets one of these {n} colors at random. Shift+click swatches to change the mix.', { n: mix.colors.length });
  $('#btn-mix-sel').hidden = mix.colors.length < 2;
  kidButton.setAttribute('aria-pressed', String(mix.on));
  $('#kid-colors').classList.toggle('mixing', mix.on);
  markSwatches();
  save();
}
function markSwatches() {
  for (const sel of ['#palette .swatch', '#kid-colors .kc']) {
    const sw = document.querySelectorAll(sel);
    [null, ...state.palette].forEach((c, i) => sw[i]?.classList.toggle('in-mix', !!c && mix.colors.includes(c) && (active() || (mix.on && sel.startsWith('#kid')))));
  }
}
function toggle(c) {
  const i = mix.colors.indexOf(c);
  if (i >= 0) mix.colors.splice(i, 1); else mix.colors.push(c);
  if (mix.colors.length >= 2 && i < 0) mix.on = true;
  render();
}

/** Recolors the selected painted areas with random mix colors. */
function mixSelection() {
  if (!active()) { MZ.toast(t('Put at least two colors in the mix first (Shift+click swatches).')); return; }
  const ix = MZ.regionIndex();
  let n = 0;
  for (const el of state.selection) {
    if (!MZ.fillOf(el)) continue;
    const g = MZ.geomOf(el), p = MZ.gridSample(g.bbox, (q) => MZ.insideEl(el, q), 1)[0], f = p && ix.locate(p);
    MZ.paintFill(el, pick(f ? ix.region(f) : null));
    n++;
  }
  if (n) MZ.commit(true);
  MZ.toast(n ? t('Mixed the colors of {n} {n|area|areas}.', { n }) : t('Select painted areas first.'));
}

MZ.on('swatch-shift', (c) => { if (c) toggle(c); });
// picking one color (a swatch clicked without Shift – in the panel, along the bottom or in the quick menu)
// means painting with that color: the mix stops
document.addEventListener('click', (e) => {
  const kid = (e.target as Element)?.closest?.<HTMLElement>('#kid-colors .kc');
  if (kid && !e.shiftKey && tapMixes() && kid.dataset.color !== 'null') {
    e.stopPropagation();
    toggle(kid.dataset.color);
    return;
  }
  const el = (e.target as Element)?.closest?.('#palette .swatch, #kid-colors .kc, .qm-swatch');
  if (!el || e.shiftKey || (e.target as Element).closest('.del') || !(active() || (kid && mix.on))) return;
  mix.on = false;
  render();
  MZ.toast(t('Mixing off – painting with one color. (Mix colors in the Paint options turns it on again.)'));
}, true);
MZ.on('palette', markSwatches);
$('#mix-on').onchange = (e) => {
  mix.on = e.target.checked;
  if (mix.on && mix.colors.length < 2) MZ.toast(t('Shift+click two or more swatches to put them in the mix.'));
  render();
};
$('#mix-avoid').onchange = (e) => { mix.avoid = e.target.checked; render(); };
$('#btn-mix-sel').onclick = mixSelection;
render();
