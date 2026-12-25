/**
 * La luz de cada hora y de cada tiempo en todo lo dibujado (pedido del usuario: «la hora y el tiempo se notan en todo lo
 * dibujado, y los enemigos, los obstáculos y los avisos se leen tan bien como de día»). El estilo Cómic no usa las luces de la
 * escena: pinta cada cosa con su color, al sol o a la sombra. Aquí se dice de qué color son ese sol y esa sombra a cada hora
 * (por cuánto se multiplica cada canal, en lineal; el mediodía es el de siempre: 1, 1, 1), en dos juegos:
 *  - **el paisaje** (`land`: árboles, hierba, suelo, rocas, compuertas): cambia del todo, de dorado a azul de luna;
 *  - **las figuras** (`fig`: enemigos, obstáculos, armas, manos): toman el tono de la hora pero casi no pierden luz, y de noche
 *    llevan un filo frío de luna (`rim`) que las separa de lo oscuro.
 * Qué material es paisaje lo dice `asLand`; los demás son figuras. Lo pone EnvSystem en cada fotograma (`COMIC.land` y `COMIC.fig`,
 * src/style/comic.ts): solo cambian uniformes, así que pasar de una hora a otra no recompila nada.
 * Lógica pura, sin IWSDK: se prueba en tests/unit/daylight.test.ts.
 */
import type { Phase, Weather } from '../env/sky-plan.js';

export type RGB = [number, number, number];

export interface Daylight {
  /** El paisaje: al sol y a la sombra. */
  land: RGB;
  landDark: RGB;
  /** Las figuras: al sol, a la sombra y el filo de luna. */
  fig: RGB;
  figDark: RGB;
  rim: RGB;
  /** Cuánto es de noche (0 a 1): las luciérnagas, los búhos, los faroles. */
  night: number;
  /** Lo vivos que van los colores del paisaje: de día, 1,3 (el cómic); a la luz de la luna o de una tormenta, apagados (la hierba y las
   * calabazas chillaban en plena noche). Las figuras, siempre igual. */
  sat: number;
}

/** Lo vivos que son los colores del cómic. */
const SAT = 1.3;
const D = (land: RGB, landDark: RGB, fig: RGB, figDark: RGB, rim: RGB = [0, 0, 0], night = 0, sat = SAT): Daylight => ({ land, landDark, fig, figDark, rim, night, sat });

/** El mediodía: como se veía todo antes de que hubiera horas (la sombra, violácea). */
export const NOON: Daylight = D([1, 1, 1], [0.6, 0.56, 0.86], [1, 1, 1], [0.6, 0.56, 0.86]);

/** Cada hora, con el cielo despejado. */
const HOURS: Record<Phase, Daylight> = {
  dia: NOON,
  tarde: D([1.07, 0.97, 0.79], [0.56, 0.5, 0.74], [1.04, 0.99, 0.89], [0.59, 0.54, 0.8]),
  ocaso: D([1.04, 0.73, 0.55], [0.38, 0.32, 0.55], [1.06, 0.9, 0.78], [0.58, 0.49, 0.74], [0.08, 0.04, 0.03], 0.15),
  noche: D([0.17, 0.27, 0.54], [0.07, 0.1, 0.27], [0.8, 0.9, 1.1], [0.42, 0.47, 0.8], [0.055, 0.1, 0.21], 1, 0.72),
  alba: D([1.02, 0.83, 0.72], [0.46, 0.43, 0.68], [1.04, 0.94, 0.87], [0.58, 0.54, 0.82], [0.04, 0.03, 0.04], 0.1),
};

/** Lo que cambia el tiempo: por cuánto se multiplica el paisaje y cuánto se parecen la luz y la sombra (nublado, no hay sol que
 * corta; 0: como despejado). Las figuras lo notan un tercio. */
const SKIES: Record<Weather, { k: RGB; flat: number; dull: number }> = {
  claro: { k: [1, 1, 1], flat: 0, dull: 0 },
  niebla: { k: [0.9, 0.93, 0.97], flat: 0.45, dull: 0.2 },
  lluvia: { k: [0.68, 0.74, 0.82], flat: 0.5, dull: 0.2 },
  nieve: { k: [0.9, 0.95, 1.03], flat: 0.35, dull: 0.15 },
  tormenta: { k: [0.42, 0.48, 0.6], flat: 0.55, dull: 0.35 },
};

/** Con un fondo realista, la foto manda: lo dibujado, con la luz de cada una (el césped de delante casa con el suyo). */
const PHOTOS: Record<string, Daylight> = {
  aldea: D([1, 0.99, 0.95], [0.58, 0.56, 0.82], [1, 1, 0.98], [0.6, 0.56, 0.86]),
  bosque: D([1.02, 0.99, 0.9], [0.55, 0.55, 0.78], [1.01, 1, 0.96], [0.6, 0.56, 0.84]),
  montana: D([1.05, 0.98, 0.88], [0.56, 0.53, 0.78], [1.02, 1, 0.95], [0.6, 0.56, 0.84]),
  cumbre: D([1.04, 0.97, 0.89], [0.5, 0.5, 0.76], [1.02, 0.99, 0.95], [0.58, 0.55, 0.83]),
  lago: D([1.02, 1, 0.96], [0.56, 0.55, 0.82], [1.01, 1, 0.98], [0.6, 0.56, 0.85]),
  atardecer: D([1.08, 0.86, 0.6], [0.46, 0.39, 0.56], [1.06, 0.94, 0.8], [0.58, 0.5, 0.74], [0.06, 0.03, 0.01]),
  ocaso: D([1.1, 0.78, 0.55], [0.43, 0.36, 0.56], [1.07, 0.91, 0.78], [0.58, 0.49, 0.74], [0.08, 0.04, 0.02], 0.1),
};

/** El bosque de noche de Barras (colgado) y del taichí: luz de luna entre las copas, algo verdosa, y todo lo demás en una penumbra
 * azulada donde los troncos de cerca se recortan contra la bruma. */
export const GROVE_LIGHT: Daylight = D([0.3, 0.43, 0.55], [0.05, 0.085, 0.13], [0.8, 0.9, 1.1], [0.42, 0.47, 0.8], [0.055, 0.1, 0.21], 1, 0.6);
/** De dónde viene esa luz (mirando a −Z): la luna, delante y algo a la izquierda; más de lado que ella, para que los troncos tengan su
 * filo de luz y no solo su silueta. */
export const GROVE_DIR: Readonly<RGB> = [-0.5, 0.75, -0.42];

const SETS = ['land', 'landDark', 'fig', 'figDark', 'rim'] as const;

/** Copia `a` en `out`. */
export function setLight(out: Daylight, a: Daylight): Daylight {
  for (const s of SETS) for (let i = 0; i < 3; i++) out[s][i] = a[s][i];
  out.night = a.night;
  out.sat = a.sat;
  return out;
}
/** Una luz nueva (la del mediodía). */
export const newLight = (): Daylight => setLight(D([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]), NOON);

/** Lo que hace el tiempo con la luz `out` (`by`: cuánto se nota, 0 a 1). */
function weathered(out: Daylight, weather: Weather, by: number): Daylight {
  const S = SKIES[weather];
  out.sat *= 1 - S.dull * by;
  for (let i = 0; i < 3; i++) {
    const k = 1 + (S.k[i] - 1) * by, f = 1 + (S.k[i] - 1) * by * 0.33;
    out.land[i] *= k;
    out.landDark[i] *= k;
    out.fig[i] *= f;
    out.figDark[i] *= f;
    // (nublado: la sombra se acerca a la luz, y el sol pierde algo)
    const m = out.land[i] * 0.7;
    out.landDark[i] += (m - out.landDark[i]) * S.flat * by;
  }
  return out;
}

/** La luz de la hora `phase` con el tiempo `weather` (en `out`). De noche, el tiempo oscurece la mitad: ya está oscuro. */
export function lightFor(phase: Phase, weather: Weather, out: Daylight = newLight()): Daylight {
  return weathered(setLight(out, HOURS[phase]), weather, phase === 'noche' ? 0.5 : 1);
}

/** La luz de lo dibujado delante de la foto `pano` (el tiempo, la mitad: la foto no cambia con él). Sin foto conocida, mediodía. */
export function photoLight(pano: string, weather: Weather, out: Daylight = newLight()): Daylight {
  return weathered(setLight(out, PHOTOS[pano] ?? NOON), weather, 0.5);
}

/** Acerca `cur` a `to` (k de 0 a 1 de lo que falta). */
export function lerpLight(cur: Daylight, to: Daylight, k: number): Daylight {
  let far = Math.max(Math.abs(to.night - cur.night), Math.abs(to.sat - cur.sat));
  for (const s of SETS) for (let i = 0; i < 3; i++) far = Math.max(far, Math.abs(to[s][i] - cur[s][i]));
  if (far < 0.002) return setLight(cur, to); // (a menos de lo que se distingue, ya ha llegado: así deja de cambiar)
  for (const s of SETS) for (let i = 0; i < 3; i++) cur[s][i] += (to[s][i] - cur[s][i]) * k;
  cur.night += (to.night - cur.night) * k;
  cur.sat += (to.sat - cur.sat) * k;
  return cur;
}

/**
 * Lo que se ve al final, con lo demás que tiñe lo dibujado (en `out`): en la tormenta roja de Arcos (`storm`, 0 a 1) y en el
 * eclipse (`eclipse`) la hora casi se olvida —ya oscurecen o enrojecen ellos (`COMIC.uTint`, `COMIC.uK`): los dos tintes a la vez
 * lo dejaban todo negro— y el relámpago (`flash`) lo aclara todo un instante, con luz blanca azulada.
 */
export function finalLight(L: Daylight, storm: number, eclipse: number, flash: number, out: Daylight): Daylight {
  const back = 1 - (1 - 0.7 * clamp01(storm)) * (1 - 0.9 * clamp01(eclipse)), f = clamp01(flash);
  setLight(out, L);
  lerpLight(out, NOON, back);
  out.night = L.night;
  if (f > 0)
    for (let i = 0; i < 3; i++) {
      const w = [0.95, 1.02, 1.2][i];
      out.land[i] += Math.max(0, w - out.land[i]) * f;
      out.landDark[i] += Math.max(0, w * 0.42 - out.landDark[i]) * f; // (sombras duras: la luz viene de un punto)
      out.fig[i] += Math.max(0, w - out.fig[i]) * f;
    }
  return out;
}
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** El fogonazo de tus disparos («Los rayos iluminan»): cuánto aclara ahora lo que hay alrededor (como el `flash` de `finalLight`,
 * bastante más flojo que un relámpago: sale uno por repetición). Lo encienden los rayos (src/combat/bolt.ts); lo apaga EnvSystem. */
export const SHOT_FLASH = { k: 0 };
/** Sale un rayo de intensidad `L` (0, normal; 1, perfecto; 2 a 4, con carga). */
export const shotFlash = (L: number): void => void (SHOT_FLASH.k = Math.max(SHOT_FLASH.k, 0.26 + 0.07 * Math.max(0, Math.min(4, L))));
/** Se apaga en dos décimas. */
export const shotFade = (dt: number): void => void (SHOT_FLASH.k = SHOT_FLASH.k < 0.01 ? 0 : SHOT_FLASH.k * Math.exp(-dt * 9));

/** Cuánto se alargan las sombras de los que están de pie (1, redondas): con el sol bajo, más; sin sol a la vista, casi nada. */
const LONG: Record<Phase, number> = { dia: 1.3, tarde: 1.65, ocaso: 2.3, noche: 1.35, alba: 2.1 };
export const shadeLen = (phase: Phase, weather: Weather): number => 1 + (LONG[phase] - 1) * (weather === 'claro' ? 1 : 0.2);
/** La de cada foto de fondo (las del sol bajo, largas). */
export const photoLen = (pano: string): number => (pano === 'ocaso' ? 2.3 : pano === 'atardecer' ? 1.9 : 1.35);

/** De dónde viene la luz del paisaje con el sol girado `yaw` rad (0: por detrás y a la izquierda, el de siempre): sigue al sol,
 * pero sin pasar nunca al frente (a más de 72° de tu espalda las compuertas quedaban a contraluz, planas y oscuras). Unitario. */
export function landDir(yaw: number, out: { x: number; y: number; z: number }): void {
  // (de dónde viene de siempre, desde +z —tu espalda—: −48°)
  const A = Math.atan2(-0.45, 0.4), lim = (72 * Math.PI) / 180;
  let a = A + yaw;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  a = Math.max(-lim, Math.min(lim, a));
  const y = 0.8, h = Math.sqrt(1 - y * y);
  out.x = Math.sin(a) * h;
  out.y = y;
  out.z = Math.cos(a) * h;
}

/** Sin el brillo duro del cómic —una mancha clara de borde neto, buena para el metal—: en las hojas parecía nieve y en el suelo, un
 * redondel blanco que te seguía a los pies. `shine`, lo que le queda (0,3, el de siempre). */
export function matte<T extends { defines?: Record<string, unknown> }>(m: T, shine = 0): T {
  m.defines = { ...m.defines, ...(shine > 0 ? { COMIC_SHINE: shine.toFixed(2) } : { COMIC_MATE: '' }) };
  return m;
}

/** Marca un material como paisaje: con la luz de la hora entera (los demás son figuras y se leen siempre bien). */
export function asLand<T extends { userData: Record<string, unknown> }>(m: T): T {
  m.userData.comicLand = true;
  return m;
}
