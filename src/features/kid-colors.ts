/* Simple mode (for children): the palette's colors as a row of big glazed tiles under the drawing – always in
   reach, on a phone too (the side panel is tucked away there). Tap one to paint with it; "Add a color" is at the
   end. (Shown by style.css only in the vector app's Simple mode.) */
import { state, on, emit } from '../core/env.ts';
import { setFill } from '../core/palette.ts';
import { t } from '../shared/i18n.ts';

const bar = document.createElement('div');
bar.id = 'kid-colors';
bar.setAttribute('role', 'toolbar');
bar.setAttribute('aria-label', t('Colors'));
const row = document.createElement('div');
row.className = 'kc-row';
bar.append(row, document.querySelector('#btn-kid-add'));
document.querySelector('#main').after(bar);

function render(): void {
  const colors = [null, ...state.palette];
  if (row.childElementCount !== colors.length || colors.some((c, i) => (row.children[i] as HTMLElement).dataset.color !== String(c))) {
    row.innerHTML = '';
    for (const c of colors) {
      const b = document.createElement('button');
      b.className = 'kc' + (c ? '' : ' none');
      b.dataset.color = String(c);
      if (c) b.style.background = c;
      b.setAttribute('aria-label', c || t('No color – the bucket erases with it'));
      b.onclick = (e) => { if (e.shiftKey) emit('swatch-shift', c); else setFill(c, true); };
      row.append(b);
    }
  }
  for (const b of row.children as HTMLCollectionOf<HTMLElement>) {
    const on = b.dataset.color === String(state.fill);
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  }
}
// the palette is drawn again whenever its colors or the paint color change
on('palette', render);
render();
