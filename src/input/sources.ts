/**
 * De dónde lee el juego cada mano (src/input/source-pick.ts): antes de que IWSDK reparta las fuentes de WebXR en cada fotograma, se
 * juntan las de sus dos listas (`inputSources` y `trackedSources`), se elige una por lado —la mano o el mando que de verdad llevas— y a
 * IWSDK se le da esa como la principal. Así todo lo demás (los rayos, la mano que se pinta, los botones, la vibración) va con ella.
 *
 * IWSDK no lo trae: se queda con la última de `inputSources` y no usa las de `trackedSources` (MIGRACION.md › Fallos de IWSDK). Si una
 * versión suya cambia por dentro y esto ya no encaja, se queda como lo hace IWSDK.
 */
import { diagEvent } from '../core/diag.js';
import { kindOf, padUsed, SidePick, type Kind, type Spot } from './source-pick.js';

type Side = 'left' | 'right';
interface Lists {
  inputSources: Iterable<XRInputSource>;
  trackedSources?: Iterable<XRInputSource> | null;
}
interface Manager {
  updateActiveInputSources?: (session: Lists) => void;
}
/** Lo que se ve de un lado en este fotograma: la mano y el mando que da el navegador, y si alguno está entre los que mandan. */
interface Slot {
  hand: XRInputSource | null;
  pad: XRInputSource | null;
  handFirst: boolean;
  padFirst: boolean;
}

const SIDES = ['left', 'right'] as const;
const mkSpot = (): Spot => ({ seen: false, x: 0, y: 0, z: 0 });
const NAME: Record<Kind, string> = { hand: 'mano', pad: 'mando' };

/** Un mando que trae también los dedos (`hand`), sin ellos: para IWSDK, todo lo que tiene `hand` es una mano desnuda. */
const bare = new WeakMap<XRInputSource, XRInputSource>();
function noFingers(src: XRInputSource): XRInputSource {
  if (!src.hand) return src;
  let b = bare.get(src);
  if (!b) {
    b = new Proxy(src, { get: (o, k) => (k === 'hand' ? null : (Reflect.get(o, k, o) as unknown)) });
    bare.set(src, b);
  }
  return b;
}

/** Las listas de ahora, dichas en corto (para el diagnóstico): «I mano, D mano · además D mando meta-quest-touch-plus». */
export function sourcesText(s: Lists): string {
  const say = (l: Iterable<XRInputSource> | null | undefined): string => [...(l ?? [])].map((x) => `${x.handedness === 'left' ? 'I' : x.handedness === 'right' ? 'D' : '?'} ${NAME[kindOf(x)]}${x.hand && kindOf(x) === 'pad' ? ' con dedos' : ''} ${x.profiles?.[0] ?? '?'}`).join(', ') || 'nada';
  const also = [...(s.trackedSources ?? [])].filter((x) => ![...s.inputSources].includes(x));
  return `${say(s.inputSources)}${also.length ? ` · además ${say(also)}` : ''}`;
}

/** Enchufa la elección a la entrada de IWSDK. `at`, dónde está un espacio de WebXR ahora (false, si no se ve). */
export function pickSources(manager: unknown, at: (space: XRSpace, out: Spot) => boolean): void {
  const M = manager as Manager, own = M.updateActiveInputSources;
  if (typeof own !== 'function') return;
  const slot = (): Slot => ({ hand: null, pad: null, handFirst: false, padFirst: false });
  const S: Record<Side, Slot> = { left: slot(), right: slot() }, P: Record<Side, SidePick> = { left: new SidePick(), right: new SidePick() };
  const view = { inputSources: [] as XRInputSource[], trackedSources: [] as XRInputSource[] };
  const hs = mkSpot(), ps = mkSpot(), tip = mkSpot();
  let last = 0, count = -1, said: XRInputSource[] = [];
  const put = (src: XRInputSource, first: boolean): void => {
    const o = S[src.handedness as Side];
    if (!o) return;
    const k = kindOf(src), f = k === 'hand' ? 'handFirst' : 'padFirst';
    // (la misma mano puede venir en las dos listas, con otro objeto: vale la de las que mandan)
    if (o[k] && !(first && !o[f])) return;
    o[k] = src;
    o[f] = first;
  };
  /** ¿Se ve esa mano? (la muñeca; aplastada en un punto —el navegador de las Quest, al perderla—, no) */
  const seeHand = (src: XRInputSource): void => {
    const w = src.hand?.get('wrist' as XRHandJoint), i = src.hand?.get('middle-finger-tip' as XRHandJoint);
    hs.seen = !!w && at(w, hs) && (!i || !at(i, tip) || Math.hypot(tip.x - hs.x, tip.y - hs.y, tip.z - hs.z) > 0.03);
  };
  M.updateActiveInputSources = function (this: unknown, session: Lists): void {
    const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - last));
    last = now;
    for (const s of SIDES) {
      const o = S[s];
      o.hand = o.pad = null;
      o.handFirst = o.padFirst = false;
    }
    let n = 0, same = true;
    for (const src of session.inputSources) {
      put(src, true);
      if (said[n++] !== src) same = false;
    }
    if (session.trackedSources) for (const src of session.trackedSources) {
      put(src, false);
      if (said[n++] !== src) same = false;
    }
    if (!same || n !== count) {
      said = [...session.inputSources, ...(session.trackedSources ?? [])];
      count = n;
      diagEvent(`entrada: ${sourcesText(session)}`);
    }
    view.inputSources.length = view.trackedSources.length = 0;
    for (const s of SIDES) {
      const o = S[s], was = P[s].kind, doubt = !!o.pad && (!!o.hand || !o.padFirst); // (¿hay que mirar si lo llevas?)
      hs.seen = ps.seen = false;
      if (doubt) {
        if (o.hand) seeHand(o.hand);
        ps.seen = at((o.pad as XRInputSource).gripSpace ?? (o.pad as XRInputSource).targetRaySpace, ps);
      }
      const k = P[s].step(dt, o.hand ? hs : null, o.pad ? ps : null, !!o.pad && padUsed(o.pad), o.padFirst && !o.handFirst ? 'pad' : o.handFirst && !o.padFirst ? 'hand' : null);
      if (k !== was && doubt) diagEvent(`${s === 'left' ? 'I' : 'D'} ${k === 'pad' ? 'coge el mando' : 'deja el mando'} (el navegador da ${o.hand ? 'la mano y el mando a la vez' : 'solo el mando'}${o.padFirst ? '' : '; el mando, aparte'})`);
      const main = k === 'pad' ? o.pad : k === 'hand' ? o.hand : null, other = k === 'pad' ? o.hand : k === 'hand' ? o.pad : null;
      if (main) view.inputSources.push(k === 'pad' ? noFingers(main) : main);
      if (other) view.trackedSources.push(k === 'hand' ? noFingers(other) : other);
    }
    own.call(this, view);
  };
}
