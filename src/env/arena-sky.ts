/**
 * El cielo de la fortaleza a cada hora y con cada tiempo («Hora y tiempo con las oleadas»). Era el único sitio donde siempre
 * eran las doce: su cielo es un degradado (el `DomeGradient` de IWSDK) con las nubes de dibujo delante
 * (src/scene-assets/comic-sky.scene-asset.ts), no el cielo de los entornos. Aquí se dice de qué color es cada cosa: el degradado, la
 * neblina, las nubes (arriba, la panza y la tinta), el sol o la luna y las estrellas. La luz de lo dibujado, en
 * src/style/daylight.ts; cuándo toca cada hora, en sky-plan.ts. Lo aplica EnvSystem.
 * Lógica pura, sin IWSDK: se prueba en tests/unit/arena-sky.test.ts.
 */
import type { Phase, Weather } from './sky-plan.js';

type RGB = [number, number, number];

/** Los colores, los de la pantalla (0 a 1). */
export interface ArenaSky {
  /** El degradado: hacia donde mira su eje, a su alrededor y al otro lado; y lo que se levanta el eje (grados: 0, al frente —el
   * de día de siempre, azul delante—; 90, arriba, con `eq` en el horizonte y `gr` debajo: con él se funde la arena lejana). */
  sky: RGB;
  eq: RGB;
  gr: RGB;
  el: number;
  /** La neblina y por cuánto se multiplica su densidad. */
  fog: RGB;
  fogK: number;
  /** Las nubes: lo alto, la panza, el borde de tinta y cuánto cubren (0: las de siempre; 1: el cielo entero). */
  top: RGB;
  belly: RGB;
  ink: RGB;
  cover: number;
  /** El sol (su color y cuánto se ve: de día, nada, como siempre), la luna y las estrellas (0 a 1). */
  sun: RGB;
  sunK: number;
  moon: number;
  stars: number;
  /** Por cuánto se multiplica el color de las sierras del fondo (en lineal): se pierden en la calima, así que van con el horizonte. */
  far: RGB;
}

const HOURS: Record<Phase, ArenaSky> = {
  // (el de siempre, tal cual está en la escena: `public/scenes`)
  dia: { sky: [0.5, 0.71, 1], eq: [1, 0.85, 0.72], gr: [0.88, 0.75, 0.62], el: 0, fog: [246 / 255, 223 / 255, 228 / 255], fogK: 1, top: [1, 1, 1], belly: [0.82, 0.78, 0.97], ink: [0.2, 0.13, 0.25], cover: 0, sun: [1, 0.95, 0.84], sunK: 0, moon: 0, stars: 0, far: [1, 1, 1] },
  tarde: { sky: [0.52, 0.68, 0.94], eq: [1, 0.8, 0.56], gr: [0.86, 0.7, 0.52], el: 0, fog: [0.94, 0.81, 0.69], fogK: 1, top: [1, 0.96, 0.88], belly: [0.9, 0.74, 0.74], ink: [0.24, 0.13, 0.2], cover: 0.05, sun: [1, 0.9, 0.66], sunK: 0.5, moon: 0, stars: 0, far: [1.05, 0.9, 0.76] },
  ocaso: { sky: [0.33, 0.29, 0.58], eq: [1, 0.62, 0.4], gr: [0.62, 0.38, 0.33], el: 90, fog: [0.86, 0.53, 0.4], fogK: 1.1, top: [1, 0.8, 0.64], belly: [0.7, 0.42, 0.55], ink: [0.2, 0.08, 0.18], cover: 0.1, sun: [1, 0.72, 0.4], sunK: 1, moon: 0, stars: 0.12, far: [0.74, 0.36, 0.34] },
  noche: { sky: [0.02, 0.035, 0.105], eq: [0.13, 0.18, 0.35], gr: [0.075, 0.1, 0.2], el: 90, fog: [0.1, 0.135, 0.265], fogK: 1.1, top: [0.31, 0.37, 0.57], belly: [0.14, 0.18, 0.33], ink: [0.03, 0.035, 0.09], cover: -0.12, sun: [0.75, 0.82, 1], sunK: 0, moon: 1, stars: 1, far: [0.03, 0.05, 0.12] },
  alba: { sky: [0.43, 0.52, 0.8], eq: [1, 0.76, 0.64], gr: [0.7, 0.56, 0.5], el: 90, fog: [0.9, 0.73, 0.66], fogK: 1.1, top: [1, 0.92, 0.88], belly: [0.82, 0.66, 0.8], ink: [0.2, 0.12, 0.24], cover: 0.04, sun: [1, 0.86, 0.66], sunK: 0.8, moon: 0, stars: 0.05, far: [0.92, 0.66, 0.66] },
};

/** El mediodía despejado (con él se comparan los demás: lo que refleja el río). */
export const ARENA_DAY: Readonly<ArenaSky> = HOURS.dia;

const COLORS = ['sky', 'eq', 'gr', 'fog', 'top', 'belly', 'ink', 'sun', 'far'] as const;
const NUMS = ['el', 'fogK', 'cover', 'sunK', 'moon', 'stars'] as const;

/** Uno nuevo (a cero: `arenaSky` lo rellena). */
export const newArenaSky = (): ArenaSky => ({ sky: [0, 0, 0], eq: [0, 0, 0], gr: [0, 0, 0], el: 0, fog: [0, 0, 0], fogK: 1, top: [0, 0, 0], belly: [0, 0, 0], ink: [0, 0, 0], cover: 0, sun: [0, 0, 0], sunK: 0, moon: 0, stars: 0, far: [1, 1, 1] });

/** Copia `a` en `out`. */
function copy(out: ArenaSky, a: ArenaSky): ArenaSky {
  for (const c of COLORS) for (let i = 0; i < 3; i++) out[c][i] = a[c][i];
  for (const n of NUMS) out[n] = a[n];
  return out;
}
const mix = (c: RGB, to: RGB, k: number): void => {
  for (let i = 0; i < 3; i++) c[i] += (to[i] - c[i]) * k;
};

/** El cielo de la fortaleza a la hora `phase` con el tiempo `weather`; `ev`, el suceso de la oleada ('eclipse' o 'fog': la
 * niebla cerrada). En `out`. */
export function arenaSky(phase: Phase, weather: Weather, ev = '', out: ArenaSky = newArenaSky()): ArenaSky {
  copy(out, HOURS[phase]);
  const night = phase === 'noche';
  if (weather === 'niebla') {
    // (el horizonte se pierde en la neblina, y el sol, tras ella)
    out.fogK *= 2.4;
    for (const c of ['sky', 'eq', 'gr'] as const) mix(out[c], out.fog, 0.55);
    out.cover += 0.3;
    out.sunK *= 0.35;
    out.moon *= 0.6;
    out.stars *= 0.35;
    mix(out.far, night ? [0.03, 0.045, 0.09] : [0.82, 0.8, 0.8], 0.6);
  } else if (weather !== 'claro') {
    const storm = weather === 'tormenta', grey: RGB = storm ? [0.2, 0.225, 0.28] : night ? [0.1, 0.125, 0.19] : [0.52, 0.56, 0.62], k = storm ? 0.82 : 0.66;
    for (const c of ['sky', 'eq', 'gr', 'fog'] as const) mix(out[c], grey, k);
    // (lo alto, más oscuro que el horizonte: las nubes tapan el sol)
    for (let i = 0; i < 3; i++) out.sky[i] *= 0.86;
    const cloud: RGB = storm ? [0.34, 0.37, 0.44] : night ? [0.17, 0.2, 0.29] : [0.74, 0.77, 0.82], belly: RGB = storm ? [0.13, 0.145, 0.19] : night ? [0.075, 0.09, 0.15] : [0.44, 0.47, 0.55];
    mix(out.top, cloud, 0.85);
    mix(out.belly, belly, 0.85);
    out.fogK *= storm ? 1.5 : 1.6;
    out.cover = 1;
    out.sunK = 0;
    out.moon *= 0.15;
    out.stars = 0;
    mix(out.far, storm ? [0.05, 0.065, 0.085] : night ? [0.016, 0.024, 0.045] : [0.3, 0.36, 0.42], 0.9);
  }
  if (ev === 'eclipse') {
    // (todo a oscuras, con estrellas y un resto de brasa en el horizonte)
    const dark: Record<string, RGB> = { sky: [0.012, 0.014, 0.035], eq: [0.13, 0.062, 0.075], gr: [0.045, 0.03, 0.045], fog: [0.03, 0.026, 0.045], top: [0.16, 0.13, 0.19], belly: [0.06, 0.045, 0.08], ink: [0.01, 0.008, 0.02], far: [0.022, 0.014, 0.02] };
    for (const [c, v] of Object.entries(dark)) mix(out[c as 'sky'], v, 1);
    out.el = 90;
    out.fogK *= 2.2;
    out.cover = -0.1;
    out.stars = 1;
    out.sunK = out.moon = 0;
  } else if (ev === 'fog') {
    const pale: RGB = night ? [0.2, 0.23, 0.3] : [0.56, 0.59, 0.63];
    for (const c of ['sky', 'eq', 'gr', 'fog'] as const) mix(out[c], pale, 0.75);
    out.fogK *= 4.5;
    mix(out.far, night ? [0.04, 0.055, 0.09] : [0.4, 0.44, 0.46], 0.8);
    out.cover += 0.5;
    out.sunK *= 0.2;
    out.moon *= 0.3;
    out.stars = 0;
  }
  return out;
}

/** Acerca `cur` a `to` (k de 0 a 1 de lo que falta). */
export function lerpArena(cur: ArenaSky, to: ArenaSky, k: number): ArenaSky {
  let far = 0;
  for (const c of COLORS) for (let i = 0; i < 3; i++) far = Math.max(far, Math.abs(to[c][i] - cur[c][i]));
  for (const n of NUMS) far = Math.max(far, Math.abs(to[n] - cur[n]) * (n === 'el' ? 0.02 : 1));
  // (a menos de lo que se distingue, ya ha llegado: así deja de cambiar)
  if (far < 0.002) return copy(cur, to);
  for (const c of COLORS) mix(cur[c], to[c], k);
  for (const n of NUMS) cur[n] += (to[n] - cur[n]) * k;
  return cur;
}
