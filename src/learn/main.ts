/* The lessons page (learn.html): the course – every raster tool, a small task each, in five units – and the
   lesson itself: the editor in a frame (raster.html?lesson=…, a world of its own: lesson-mode.ts) with the
   spotlight guiding each step (engine.ts). After them the "Match it" puzzles: a picture to copy, with nobody
   guiding – a hint shows where it differs most, up to three stars say how close it is (match.ts). Stars are
   kept in this browser. */
import '../shared/i18n-start.ts';
import { t, lang, LANGS, setLang } from '../shared/i18n.ts';
import { lsGet, lsSet } from '../shared/ui.ts';
import { TASKS, UNITS } from './tasks.ts';
import { spotlight, reveal, type Spotlight } from './engine.ts';
import { setCheck, setValue } from './helpers.ts';
import { PUZZLES, type Puzzle } from './puzzles.ts';
import { compare, type Compared } from './match.ts';
import type { Ctx, Task } from './types.ts';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s);
/** The tools' own icons, from the editor's page – the picture on a card is the button to look for. */
const icons = fetch('raster.html').then(r => r.text()).then((html) => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  return (tool: string) => page.querySelector(`#tools [data-tool="${tool}"] svg`)?.cloneNode(true) as Node | undefined;
}).catch(() => () => undefined);
const KEY = 'mz-learn';
const done = (): Set<string> => { try { return new Set(JSON.parse(lsGet(KEY) || '[]')); } catch { return new Set(); } };
function markDone(id: string): void { const s = done(); s.add(id); lsSet(KEY, JSON.stringify([...s])); }

// ---- the course --------------------------------------------------------------------------------------------
function renderCourse(): void {
  const have = done(), list = $('#course');
  list.innerHTML = '';
  const next = TASKS.find(k => !have.has(k.id));
  UNITS.forEach((name, i) => {
    const sec = document.createElement('section');
    sec.className = 'unit u' + (i + 1);
    sec.innerHTML = `<h2>${name}</h2><div class="cards"></div>`;
    for (const task of TASKS.filter(k => k.unit === i + 1)) {
      const b = document.createElement('button');
      b.className = 'card' + (have.has(task.id) ? ' done' : '') + (task === next ? ' next' : '');
      b.innerHTML = `<span class="card-icon" aria-hidden="true"></span><span class="card-title"></span><span class="card-star" aria-hidden="true">${have.has(task.id) ? '★' : ''}</span>`;
      b.querySelector('.card-title').textContent = task.title;
      void icons.then((of) => { const svg = of(task.tool); if (svg) b.querySelector('.card-icon').replaceChildren(svg); });
      b.setAttribute('aria-label', task.title + (have.has(task.id) ? ' – ' + t('done') : ''));
      b.onclick = () => start(task);
      sec.querySelector('.cards').append(b);
    }
    list.append(sec);
  });
  renderPuzzles(list);
  const n = have.size;
  $('#progress').textContent = t('{n} of {m} tasks done', { n, m: TASKS.length });
  // one little tile per task, in its unit's color once it is done
  $('#progress-tiles').innerHTML = TASKS.map(k => `<i class="u${k.unit}${have.has(k.id) ? ' on' : ''}"></i>`).join('');
}

// ---- the puzzles on the course page -----------------------------------------------------------------------------
const MATCH_KEY = 'mz-match';
const matched = (): Record<string, number> => { try { return JSON.parse(lsGet(MATCH_KEY) || '{}') || {}; } catch { return {}; } };
const starsText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
/** One of a puzzle's pictures, drawn. */
function picture(p: Puzzle, which: 'target' | 'start'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  copyTo(c, p, (x) => p[which](x));
  return c;
}
function copyTo(c: HTMLCanvasElement, p: Puzzle, draw: (x: CanvasRenderingContext2D) => void): void {
  c.width = p.w;
  c.height = p.h;
  c.classList.toggle('pixels', p.w < 60);
  draw(c.getContext('2d'));
}
function renderPuzzles(list: HTMLElement): void {
  const have = matched(), sec = document.createElement('section');
  sec.className = 'unit u6';
  sec.id = 'puzzles';
  sec.innerHTML = '<h2></h2><p></p><div class="cards"></div>';
  sec.querySelector('h2').textContent = t('Match it');
  sec.querySelector('p').textContent = t('Copy the picture as well as you can. Any tool will do.');
  for (const p of PUZZLES) {
    const b = document.createElement('button'), n = have[p.id] || 0, pic = picture(p, 'target');
    b.className = 'card puzzle';
    pic.classList.add('card-pic');
    b.innerHTML = '<span class="card-row"><span class="card-title"></span><span class="stars" aria-hidden="true"></span></span>';
    b.prepend(pic);
    b.querySelector('.card-title').textContent = p.title;
    b.querySelector('.stars').textContent = starsText(n);
    b.setAttribute('aria-label', p.title + ' – ' + t('{n} of 3 stars', { n }));
    b.onclick = () => startPuzzle(p);
    sec.querySelector('.cards').append(b);
  }
  list.append(sec);
}

// ---- a lesson ------------------------------------------------------------------------------------------------
let light: Spotlight | null = null, running: Task | null = null, run = 0;
function stopLesson(): void {
  if (puzzle && ed) drawings.set(puzzle.id, drawing());
  light?.stop();
  light = null;
  running = null;
  puzzle = null;
  ed = null;
  run++;
  document.body.classList.remove('in-match');
}
/** A fresh editor in the frame; null when something else was started meanwhile. */
async function openEditor(id: string): Promise<Ctx | null> {
  const me = run;
  // a new frame for every lesson (and every new start): a frame being emptied or reloaded may drop the next
  // address (WebKit)
  const frame = newFrame();
  const token = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  frame.src = `raster.html?lesson=${encodeURIComponent(id)}&_=${token}`;
  // the frame's page as it is now, each time: the page from before (a blank one, or the same task before Start
  // again) may still be there for a moment
  const editorReady = () => { const fw = frame.contentWindow as Ctx['w'] | null; try { return fw?.location.href.includes('_=' + token) && fw.RZ?.ready ? fw : null; } catch { return null; } };
  const w = await new Promise<Ctx['w'] | null>((res) => { const wait = () => { if (me !== run) { res(null); return; } const fw = editorReady(); if (fw) res(fw); else setTimeout(wait, 50); }; wait(); });
  return w && { w, d: frame.contentDocument, RZ: w.RZ, mem: {} };
}

async function start(task: Task): Promise<void> {
  stopLesson();
  const me = run;
  running = task;
  document.body.classList.add('in-lesson');
  $('#finish').hidden = true;
  $('#lesson-title').textContent = task.title;
  $('#lesson-story').textContent = task.story;
  const dots = $('#dots');
  dots.innerHTML = task.steps.map(() => '<span class="dot"></span>').join('');
  const c = await openEditor(task.id);
  if (!c) return;
  task.setup(c);
  for (const s of task.steps) try { reveal(typeof s.at === 'string' ? c.d.querySelector(s.at) : s.at?.(c) || null); } catch { /* it isn't there yet: when its step comes */ }
  await new Promise(r => setTimeout(r, 150));
  if (me !== run) return;
  light = spotlight(c);
  for (let i = 0; i < task.steps.length; i++) {
    if (me !== run) return;
    dots.children[i].classList.add('now');
    await light.run(task.steps[i]);
    if (me !== run) return;
    dots.children[i].classList.replace('now', 'ok');
  }
  light.stop();
  light = null;
  markDone(task.id);
  finish(task);
}

function finish(task: Task): void {
  const next = TASKS[TASKS.indexOf(task) + 1];
  for (const s of ['#finish-stars', '#finish-pics', '#btn-keep']) $(s).hidden = true;
  $('#finish .big').style.display = '';
  $('#finish-title').textContent = t('Well done!');
  $('#finish-learned').textContent = task.learned;
  const b = $<HTMLButtonElement>('#btn-next');
  // after the last lesson: the puzzles
  b.hidden = false;
  b.textContent = t('Next: {title}', { title: (next || PUZZLES[0]).title });
  b.onclick = () => { if (next) start(next); else startPuzzle(PUZZLES[0]); };
  $('#finish').hidden = false;
  $('#btn-next').focus();
}

// ---- a puzzle --------------------------------------------------------------------------------------------------
let puzzle: Puzzle | null = null, ed: Ctx | null = null;
/** Unfinished drawings, while the page is open: going back to the puzzles loses nothing. */
const drawings = new Map<string, HTMLCanvasElement>();

async function startPuzzle(p: Puzzle, afresh = false): Promise<void> {
  stopLesson();
  if (afresh) drawings.delete(p.id);
  puzzle = p;
  document.body.classList.add('in-lesson', 'in-match');
  $('#finish').hidden = true;
  $('#lesson-title').textContent = p.title;
  $('#lesson-story').textContent = p.story;
  $('#dots').innerHTML = '';
  $('#match-msg').textContent = p.story;
  $('#match-ring').hidden = true;
  copyTo($('#match-pic canvas') as unknown as HTMLCanvasElement, p, x => p.target(x));
  const c = await openEditor('match-' + p.id);
  if (!c) return;
  c.RZ.loadPicture(drawings.get(p.id) || picture(p, 'start'));
  c.RZ.setMode('simple');
  setCheck(c, '#opt-ngon-fill', true);
  setCheck(c, '#opt-ngon-outline', false);
  if (p.size) setValue(c, '#opt-size-range', p.size);
  if (p.sides) c.d.querySelector<HTMLElement>(`#quick-sides [data-sides="${p.sides}"]`)?.click();
  c.RZ.setTool(p.tool);
  ed = c;
}
/** The drawing as it is now, at the puzzle's size. */
function drawing(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  // a piece being moved is put down first
  if (ed.RZ.state.floating) { const k = ed.RZ.state.tool; ed.RZ.setTool('brush'); ed.RZ.setTool(k); }
  copyTo(c, puzzle, x => x.drawImage(ed.RZ.flat(), 0, 0, puzzle.w, puzzle.h));
  return c;
}
function judge(): Compared {
  const p = puzzle, px = (c: HTMLCanvasElement) => c.getContext('2d').getImageData(0, 0, p.w, p.h).data;
  return compare(px(picture(p, 'target')), px(picture(p, 'start')), px(drawing()), p.w, p.h, p.colors, p.tol);
}
const WORDS = () => ({ missing: t('Look here: something is missing.'), extra: t('Look here: this isn’t in the picture.'), color: t('Look here: another color belongs here.') });
$('#btn-hint').onclick = () => {
  if (!ed) return;
  const { worst: b } = judge(), ring = $('#match-ring'), p = puzzle, c = ed;
  c.d.querySelector('#match-here')?.remove();
  ring.hidden = !b;
  $('#match-msg').textContent = b ? WORDS()[b.kind] : t('It matches! Tap “I’m done”.');
  if (!b) return;
  Object.assign(ring.style, { left: 100 * b.x / p.w + '%', top: 100 * b.y / p.h + '%', width: 100 * b.w / p.w + '%', height: 100 * b.h / p.h + '%' });
  // the same place in the drawing, until it is touched
  c.d.body.classList.remove('panel-open');
  c.RZ.fitView();
  const here = c.d.createElement('div');
  here.id = 'match-here';
  c.d.body.append(here);
  const place = () => {
    if (!here.isConnected) return;
    const o = c.RZ.screen(b.x, b.y), q = c.RZ.screen(b.x + b.w, b.y + b.h);
    here.style.cssText = `position:fixed;box-sizing:border-box;pointer-events:none;z-index:50;border:4px solid #fac52b;border-radius:9px;box-shadow:0 0 0 3px #14224a;left:${o.x}px;top:${o.y}px;width:${q.x - o.x}px;height:${q.y - o.y}px`;
    c.w.requestAnimationFrame(place);
  };
  place();
  c.d.querySelector('#view').addEventListener('pointerdown', () => { here.remove(); ring.hidden = true; }, { once: true });
};
$('#btn-match-done').onclick = () => {
  if (!ed) return;
  const p = puzzle, { stars } = judge(), have = matched();
  if (stars > (have[p.id] || 0)) lsSet(MATCH_KEY, JSON.stringify({ ...have, [p.id]: stars }));
  $('#finish .big').style.display = 'none';
  const row = $('#finish-stars');
  row.hidden = false;
  row.innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('');
  row.setAttribute('aria-label', t('{n} of 3 stars', { n: stars }));
  $('#finish-title').textContent = [t('A good start!'), t('Nice!'), t('Very close!'), t('It matches!')][stars];
  $('#finish-learned').textContent = stars === 3 ? t('Your picture looks just like it.') : t('Want to get closer? Keep painting – a hint shows you where.');
  $('#finish-pics').hidden = false;
  const [a, b] = document.querySelectorAll<HTMLCanvasElement>('#finish-pics canvas'), mine = drawing();
  copyTo(a, p, x => p.target(x));
  copyTo(b, p, x => x.drawImage(mine, 0, 0));
  const next = PUZZLES[PUZZLES.indexOf(p) + 1], go = $('#btn-next'), keep = $('#btn-keep');
  go.hidden = !next || !stars;
  if (next) { go.textContent = t('Next: {title}', { title: next.title }); go.onclick = () => startPuzzle(next); }
  keep.hidden = stars === 3;
  $('#finish').hidden = false;
  (go.hidden ? keep.hidden ? $('#btn-done-back') : keep : go).focus();
};
$('#btn-keep').onclick = () => { $('#finish').hidden = true; $('#editor').focus(); };
$('#match-pic').onclick = () => {
  const d = $<HTMLDialogElement>('#match-big');
  copyTo(d.querySelector('canvas'), puzzle, x => puzzle.target(x));
  d.showModal();
};
$('#match-big').onclick = () => $<HTMLDialogElement>('#match-big').close();

/** A new, empty frame for the editor in place of the one there was. */
function newFrame(): HTMLIFrameElement {
  const old = $<HTMLIFrameElement>('#editor'), f = document.createElement('iframe');
  f.id = 'editor';
  f.title = old.title;
  old.replaceWith(f);
  return f;
}

function backToCourse(): void {
  stopLesson();
  $('#finish').hidden = true;
  document.body.classList.remove('in-lesson');
  newFrame();
  renderCourse();
}

// ---- controls -------------------------------------------------------------------------------------------------
$('#btn-back').onclick = backToCourse;
$('#btn-done-back').onclick = backToCourse;
$('#btn-again').onclick = () => { if (puzzle) startPuzzle(puzzle, true); else if (running) start(running); };
$('#btn-speak').onclick = () => {
  const say = light?.text() || running?.story;
  if (!say || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(say);
  u.lang = lang;
  u.rate = 0.95;
  speechSynthesis.speak(u);
};
$('#btn-speak').hidden = !('speechSynthesis' in window);
const ls = $<HTMLSelectElement>('#lang-select');
for (const [code, name] of LANGS) ls.add(new Option(name, code));
ls.value = lang;
ls.onchange = () => setLang(ls.value as typeof lang);
renderCourse();
// (for the tests)
(window as any).LEARN = { TASKS, start, done, PUZZLES, judge };
