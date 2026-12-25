/**
 * Lo que has elegido para cada sonido en la página («Sonidos: escuchar y cambiar»), sin IWSDK (se prueba en tests/unit/sound.test.ts):
 *  - si suena o está apagado (`reparena3-sndoff`: la lista de los apagados, la de siempre);
 *  - cuál suena (`reparenaxr-sndpick`: solo los que has cambiado). Sin elegir nada, el tuyo de sounds/ si lo hay y, si no, el de serie.
 */
import { store } from '../core/settings.js';
import { DEFAULT, OWN, SOUNDS, soundId, soundUrls } from './catalog.js';

export const OFF_KEY = 'reparena3-sndoff';
export const PICK_KEY = 'reparenaxr-sndpick';

/** Un archivo: el nombre con que lo carga IWSDK y dónde está. */
export interface SoundFile {
  id: string;
  url: string;
}
/** De dónde sale lo que suena: tuyo, de serie u otro sonido del juego (`of`, el nombre del que es). */
export interface Picked {
  from: 'own' | 'def' | 'other';
  of: string;
  files: SoundFile[];
}
/**
 * Lo elegido, como se guarda: '' (lo de siempre), 'mio' o 'serie' (todas sus versiones, por turnos), 'mio-2' o 'serie-2' (solo esa
 * versión) o '=nombre' (otro sonido del juego).
 */
export type Pick = string;

const OFF = new Set<string>();
let picks: Record<string, Pick> = {};

/** Lee lo guardado (al arrancar). */
export function loadPicks(): void {
  const off = store<unknown>(OFF_KEY), p = store<unknown>(PICK_KEY);
  OFF.clear();
  if (Array.isArray(off)) for (const n of off) OFF.add(String(n));
  picks = {};
  if (p && typeof p === 'object' && !Array.isArray(p)) for (const [n, v] of Object.entries(p)) if (typeof v === 'string' && valid(n, v)) picks[n] = v;
}

const changed: ((n: string) => void)[] = [];
/** Para enterarse de que ha cambiado cuál suena (n). */
export const onPick = (h: (n: string) => void): number => changed.push(h);

export const soundOff = (n: string): boolean => OFF.has(n);
export function setSoundOff(n: string, off: boolean): void {
  if (off) OFF.add(n);
  else OFF.delete(n);
  store(OFF_KEY, [...OFF]);
}
export const offCount = (): number => Object.keys(SOUNDS).filter((n) => OFF.has(n)).length;

export const pickOf = (n: string): Pick => picks[n] ?? '';
export const pickCount = (): number => Object.keys(picks).length;
export function setPick(n: string, v: Pick): void {
  if (v && valid(n, v)) picks[n] = v;
  else delete picks[n];
  store(PICK_KEY, picks);
  for (const h of changed) h(n);
}

/** Los archivos tuyos y los de serie de un sonido, cada uno con su nombre para IWSDK (los de serie que tapa uno tuyo, aparte). */
export const ownFiles = (n: string): SoundFile[] => soundUrls(n, OWN, {}).map((url, k) => ({ id: soundId(n, k), url }));
export const defFiles = (n: string): SoundFile[] => soundUrls(n, {}, DEFAULT).map((url, k) => ({ id: soundId(n, k) + (n in OWN ? '~serie' : ''), url }));

// sin el suyo tuyo, vale el tuyo de otro: el de la espada normal para la láser, y el de la compuerta para las demás
const heir = (n: string): string | null => {
  if (n in OWN) return n;
  const o = n.endsWith('-laser') ? n.slice(0, -6) : n.startsWith('compuerta-') ? 'compuerta' : '';
  return o && o in OWN ? o : null;
};

/** Lo que suena con esa elección (con una que ya no vale, lo de siempre). */
export function resolve(n: string, v: Pick = pickOf(n)): Picked {
  if (v.startsWith('=')) {
    const o = v.slice(1), files = ownFiles(o).length ? ownFiles(o) : defFiles(o);
    if (files.length) return { from: 'other', of: o, files };
  }
  const m = /^(mio|serie)(?:-(\d))?$/.exec(v), mine = heir(n);
  const from = m ? (m[1] === 'mio' ? 'own' : 'def') : mine ? 'own' : 'def';
  if (from === 'own' && mine) {
    const all = ownFiles(mine), one = m?.[2] ? all[+m[2] - 1] : null;
    return { from, of: mine, files: one ? [one] : all };
  }
  const all = defFiles(n), one = from === 'def' && m?.[2] ? all[+m[2] - 1] : null;
  return { from: 'def', of: n, files: one ? [one] : all };
}

/** ¿Vale esa elección para ese sonido? (Uno continuo no se cambia por uno suelto, ni al revés.) */
export function valid(n: string, v: Pick): boolean {
  const s = SOUNDS[n];
  if (!s) return false;
  if (v.startsWith('=')) {
    const o = SOUNDS[v.slice(1)];
    return !!o && v.slice(1) !== n && !!o.loop === !!s.loop;
  }
  const m = /^(mio|serie)(?:-(\d))?$/.exec(v);
  if (!m) return false;
  const all = m[1] === 'mio' ? (heir(n) ? ownFiles(heir(n)!) : []) : defFiles(n);
  return m[2] ? +m[2] >= 1 && +m[2] <= all.length : all.length > 0;
}

/** Suena tal cual está grabado: el tuyo, u otro que has elegido (los cambios de tono según el momento son para el de serie suyo). */
export const asIs = (n: string): boolean => resolve(n).from !== 'def';

// ---------------------------------------------------------------- la lista de la página (sale de sounds/LEEME.md)

export interface SoundRow {
  n: string;
  what: string;
}
export interface SoundGroup {
  title: string;
  rows: SoundRow[];
}
/** Los apartados del LEEME con sus sonidos y cuándo suena cada uno; los de la espada láser, detrás del suyo. */
export function soundGroups(md: string): SoundGroup[] {
  const out: SoundGroup[] = [];
  let g: SoundGroup | null = null, title = '';
  for (const line of md.split('\n')) {
    const h = /^#{2,3} (.+)$/.exec(line), r = /^\| `([^`]+)` \| (.+) \|\s*$/.exec(line);
    if (h) {
      title = h[1].trim();
      g = null;
    }
    if (!r || !SOUNDS[r[1]]) continue;
    if (!g) out.push((g = { title, rows: [] }));
    const what = r[2].replace(/`/g, '');
    g.rows.push({ n: r[1], what });
    if (SOUNDS[r[1] + '-laser']) g.rows.push({ n: r[1] + '-laser', what: what.replace(/\.$/, '') + ', con la espada láser.' });
  }
  return out;
}
