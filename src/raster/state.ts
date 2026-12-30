/* The raster app's settings, state and events. The palettes are shared with the vector app. */
import type { Pt } from '../lib/geometry.ts';
import type { Box } from '../lib/raster.ts';
import type { SplineType } from '../lib/curves.ts';
import { lsGet, lsSet } from '../shared/ui.ts';
import { DEFAULT_PALETTE, loadSharedPalettes, saveSharedPalettes } from '../shared/palette-ui.ts';
import { t } from '../shared/i18n.ts';

/** Pixels lifted off the image (moved selection) or pasted, not yet placed. */
/** Pixels being moved or pasted; mask: the shape they were lifted with (kept as the selection when placed). */
export interface Floating {
  canvas: HTMLCanvasElement; x: number; y: number; mask?: Uint8Array; /** text that can still be edited (text.ts) */ text?: unknown;
  /** scaled or turned (two fingers): the pixels as lifted, how big and how turned they are now, and where their
   *  centre is in canvas – each new size is made from the original, so it doesn't blur more with every gesture */
  xf?: { src: HTMLCanvasElement; mask?: Uint8Array; s: number; r: number; ox: number; oy: number };
  /** during the gesture: drawn straight from xf.src (centre cx, cy in image px) */
  live?: { s: number; r: number; cx: number; cy: number };
}
/** The selection: its box, and for shapes other than a rectangle how much of each of its pixels is selected
    (0…255, w × h) – with its outline, worked out once for drawing. */
export type Selection = Box & { mask?: Uint8Array; edges?: number[] };

export const state = {
  mode: 'simple',
  /** the mode was chosen with the switch (it isn't just the one the app started with) */
  modeChosen: false,
  tool: 'brush',
  fill: '#d23c26' as string | null, stroke: '#222222' as string | null,
  palettes: { [t('My palette')]: [...DEFAULT_PALETTE] } as Record<string, string[]>, paletteName: t('My palette'),
  size: 8, opacity: 1, smooth: true,
  /** the brush and eraser tip: round, soft, spray, calligraphy or chalk */
  tip: 'round',
  /** the calligraphy nib's angle, degrees counterclockwise from pointing right */
  nibAngle: 45,
  /** a pen paints thinner the lighter it presses */
  pressure: true,
  /** clone: the source moves along with the brush from stroke to stroke (otherwise every stroke starts from it) */
  cloneAligned: true,
  /** the Blur brush: how soft (px); the Noise brush: how much grain (0–100), colored or not */
  blurRadius: 4, noiseAmount: 20, noiseColor: false,
  /** clone, while the app runs: where the next stroke copies from (src), which brush point that belongs to
      (anchor; none until the first stroke), the next tap sets the source (picking), the point being copied
      during a stroke (live) */
  clone: { src: null as { x: number; y: number } | null, anchor: null as { x: number; y: number } | null, picking: false, live: null as { x: number; y: number } | null },
  sides: 6, ngonFill: true, ngonOutline: false,
  ellipseMode: 'corner', curveType: 'catmull' as SplineType,
  tolerance: 24, contiguous: true,
  grid: true,
  /** the real width of the finished mosaic, mm (report, print, 3D) */
  realWidth: 300,
  mosaic: { tile: 16, grout: 2, groutColor: '#b8b2a7', colors: 'palette', count: 12, shape: 'square', detail: 0 },
  view: { x: 0, y: 0, s: 1 },
  /** the rectangle selection (whole pixels), or null */
  sel: null as Selection | null,
  /** how the Select tool selects: a rectangle, freehand (lasso), along edges (magnetic) or by color (wand) */
  selShape: 'rect',
  /** what a new selection does to the one there is: replaces it, adds to it or takes away from it */
  selOp: 'new' as 'new' | 'add' | 'subtract',
  /** how Remove fills: content-aware (built in) or with the AI add-on */
  removeMethod: 'builtin',
  floating: null as Floating | null,
  /** the gesture in progress */
  action: null as any,
  /** draws a tool's preview over the image, in image coordinates (px = one screen pixel) */
  preview: null as ((ctx: CanvasRenderingContext2D, px: number) => void) | null,
  /** pointer position over the image, for the brush outline */
  cursor: null as Pt | null,
  space: false,
  get palette(): string[] { return this.palettes[this.paletteName] || (this.palettes[this.paletteName] = []); },
  set palette(v: string[]) { this.palettes[this.paletteName] = v; },
};

/** Things tracked while running (not saved as settings). */
export const rt = {
  dirty: false,
  fileName: 'mosaic.png',
  fileHandle: null as any,
};

// ---- remembered settings ---------------------------------------------------------------------------
const KEY = 'mz-raster-prefs';
const PREF_KEYS = ['mode', 'modeChosen', 'tool', 'fill', 'stroke', 'size', 'tip', 'nibAngle', 'opacity', 'smooth', 'pressure', 'cloneAligned', 'blurRadius', 'noiseAmount', 'noiseColor', 'sides', 'ellipseMode', 'curveType', 'ngonFill', 'ngonOutline', 'tolerance', 'contiguous', 'selShape', 'removeMethod', 'grid', 'mosaic', 'realWidth'];
export function savePrefs(): void {
  const o: Record<string, unknown> = {};
  for (const k of PREF_KEYS) o[k] = state[k];
  lsSet(KEY, JSON.stringify(o));
  saveSharedPalettes(state);
}
export function loadPrefs(): void {
  let o: any = {};
  try { o = JSON.parse(lsGet(KEY) || '{}'); } catch { /* ignore */ }
  for (const k of PREF_KEYS) {
    if (!(k in o)) continue;
    if (k === 'mosaic') {
      // settings from before tile shapes: "offset rows" was a checkbox
      if (o.mosaic.bricks && !o.mosaic.shape) o.mosaic.shape = 'offset';
      delete o.mosaic.bricks;
      Object.assign(state.mosaic, o.mosaic);
    } else state[k] = o[k];
  }
  // inside Discord people edit photos: Expert, unless they chose Simple themselves
  if (!state.modeChosen && typeof location !== 'undefined' && (location.hostname.endsWith('discordsays.com') || (globalThis as any).__discordSdk)) state.mode = 'expert';
  loadSharedPalettes(state);
  if (!state.palettes[state.paletteName]) state.paletteName = Object.keys(state.palettes)[0] || t('My palette');
}

// ---- events between modules -------------------------------------------------------------------------
const hooks: Record<string, ((...a: any[]) => void)[]> = {};
export const on = (name: string, fn: (...a: any[]) => void): void => { (hooks[name] || (hooks[name] = [])).push(fn); };
export const emit = (name: string, ...args: any[]): void => (hooks[name] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error(e); } });
