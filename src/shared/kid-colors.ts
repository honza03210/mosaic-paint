/* Simple mode (for children), both apps: the palette's colors as a row of big glazed tiles under the drawing –
   always in reach, on a phone too (the side panel is tucked away there). Tap one to paint with it; "Add a
   color" is at the end. (Shown by style.css only in Simple mode.) */
import { $ } from './ui.ts';
import { t } from './i18n.ts';

export interface KidColorsHost {
  state: { palette: string[]; fill: string | null };
  /** the palette is drawn again whenever its colors or the paint color change */
  on(name: 'palette', fn: () => void): void;
  setFill(c: string | null, apply: boolean): void;
  /** Shift+click (the vector app: into the color mix) */
  shiftClick?(c: string | null): void;
  /** what the ∅ tile does here */
  none: string;
}

export function initKidColors(host: KidColorsHost): void {
  const { state } = host;
  const bar = document.createElement('div');
  bar.id = 'kid-colors';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', t('Colors'));
  const row = document.createElement('div');
  row.className = 'kc-row';
  bar.append(row, $('#btn-kid-add'));
  $('#main').after(bar);
  $('#btn-kid-add').onclick = () => $('#btn-choose-color').click();
  $('#btn-kid-clear').onclick = () => $('#btn-pal-clear').click();

  function render(): void {
    const colors = [null, ...state.palette];
    if (row.childElementCount !== colors.length || colors.some((c, i) => (row.children[i] as HTMLElement).dataset.color !== String(c))) {
      row.innerHTML = '';
      for (const c of colors) {
        const b = document.createElement('button');
        b.className = 'kc' + (c ? '' : ' none');
        b.dataset.color = String(c);
        if (c) b.style.background = c;
        b.setAttribute('aria-label', c || host.none);
        b.onclick = (e) => { if (e.shiftKey && host.shiftClick) host.shiftClick(c); else host.setFill(c, true); };
        row.append(b);
      }
    }
    for (const b of row.children as HTMLCollectionOf<HTMLElement>) {
      const on = b.dataset.color === String(state.fill);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
  }
  host.on('palette', render);
  render();
}
