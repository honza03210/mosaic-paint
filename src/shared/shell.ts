/* The app shell shared by both apps: the phone / tablet layout, dialogs, installing the app and offline support. */
import { $, toast } from './ui.ts';
import { t, lang, LANGS, setLang } from './i18n.ts';

/** save: finishes saving the drawing; leaving the page (for the other app, or to change the language) waits
    for it, 3 seconds at most, so the last stroke isn't lost. */
export function initShell(stage: HTMLElement, save: () => Promise<void>): void {
  const saved = (then: () => void) => { Promise.race([save(), new Promise((r) => setTimeout(r, 3000))]).then(then, then); };
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.app-switch a')) {
    a.addEventListener('click', (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // (a new tab or window)
      e.preventDefault();
      saved(() => { location.href = a.href; });
    });
  }

  // ---- language ---------------------------------------------------------------------------------
  const ls = $('#lang-select');
  for (const [code, name] of LANGS) { const o = document.createElement('option'); o.value = code; o.textContent = name; ls.append(o); }
  ls.value = lang;
  ls.onchange = () => saved(() => setLang(ls.value));

  // ---- the File and Export menus -----------------------------------------------------------------
  const menus = [...document.querySelectorAll<HTMLElement>('.menu')];
  const openMenu = (m: HTMLElement | null) => {
    for (const x of menus) {
      x.classList.toggle('open', x === m);
      x.querySelector('.menu-btn').setAttribute('aria-expanded', String(x === m));
    }
    if (!m) return;
    // under its button (fixed: the bar it is in scrolls), inside the window
    const r = m.querySelector('.menu-btn').getBoundingClientRect(), pop = m.querySelector<HTMLElement>('.menu-pop');
    pop.style.top = r.bottom + 4 + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
  };
  for (const m of menus) {
    const b = m.querySelector<HTMLElement>('.menu-btn'), items = () => [...m.querySelectorAll<HTMLElement>('.menu-pop button')].filter(x => x.getClientRects().length);
    // (Safari doesn't focus a clicked button: the arrow keys and Escape need it)
    b.onclick = () => { openMenu(m.classList.contains('open') ? null : m); b.focus(); };
    m.querySelector('.menu-pop').addEventListener('click', () => openMenu(null));
    m.addEventListener('keydown', (e) => {
      if (!m.classList.contains('open') && e.key !== 'ArrowDown') return;
      if (e.key === 'Escape') { openMenu(null); b.focus(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!m.classList.contains('open')) openMenu(m);
        const l = items(), i = l.indexOf(document.activeElement as HTMLElement);
        l[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + l.length) % l.length]?.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }
  document.addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest?.('.menu')) openMenu(null); }, true);
  addEventListener('resize', () => openMenu(null));

  // ---- phone / tablet layout ------------------------------------------------------------------
  $('#btn-panel').onclick = () => document.body.classList.toggle('panel-open');
  // the slide-in panel starts below the top bar, so ☰ stays reachable to close it
  new ResizeObserver(([e]) => document.documentElement.style.setProperty('--topbar-h', (e.target as HTMLElement).offsetHeight + 'px')).observe($('#topbar'));
  stage.addEventListener('pointerdown', () => document.body.classList.remove('panel-open'));
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // click on the backdrop closes
  }

  // ---- install & offline ----------------------------------------------------------------------
  let installEvent: any = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvent = e;
    $('#btn-install').hidden = false;
  });
  $('#btn-install').onclick = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    $('#btn-install').hidden = true;
  };
  window.addEventListener('appinstalled', () => { $('#btn-install').hidden = true; toast(t('Installed – Mosaic Paint now works offline too.')); });
  // offline support – not inside Discord, where the Activity is always online
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !location.hostname.endsWith('discordsays.com')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }
}
