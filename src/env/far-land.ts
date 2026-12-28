/**
 * La lejanía de los entornos de día (pedido del usuario: «aún más realismo… en los paisajes, que querría que fueran más
 * inmersivos»): el campo acababa en una raya contra el cielo vacío. Ahora, detrás, varias capas de relieve, cada una más
 * azulada y más clara que la de delante (la perspectiva del aire): montañas, colinas con bosque y la línea de árboles.
 * En el risco y en las islas del cielo, picos nevados que asoman del mar de nubes; en la isla pirata, otras islas en el horizonte.
 *
 * Aquí, la forma (cada capa, lo alta que se ve en cada dirección: la tangente del ángulo sobre el horizonte), sin IWSDK: se
 * prueba en tests/unit/far-land.test.ts. Cómo se pinta, `far-land-look.ts`.
 */
import type { SceneKind } from './scenery.js';

/** De qué es cada capa: roca con nieve, colinas (con sus prados o su bosque), la línea de árboles o islotes. */
export const LAND = { peak: 0, hill: 1, wood: 2, isle: 3 } as const;

export interface Ridge {
  k: number;
  /** Lo que se ve de alta: lo más bajo y lo que puede subir (tangente del ángulo). */
  lo: number;
  up: number;
  /** Cuántas ondas da la forma alrededor (más: más picuda). */
  n: number;
  /** Lo que se la come la neblina (0 a 1). */
  air: number;
  /** Sus colores: al sol y a la sombra (en pantalla). */
  sun: number;
  shade: number;
}

/** Las capas de cada sitio, de la más lejana a la más cercana. */
export const RIDGES: Record<SceneKind, Ridge[]> = {
  nature: [
    { k: LAND.peak, lo: 0.07, up: 0.27, n: 6, air: 0.4, sun: 0x9aa7b4, shade: 0x5c6c86 },
    { k: LAND.hill, lo: 0.025, up: 0.12, n: 5, air: 0.24, sun: 0x86a55e, shade: 0x45693f },
    { k: LAND.wood, lo: 0.012, up: 0.036, n: 6, air: 0.1, sun: 0x5f8a3e, shade: 0x2c4f2c },
  ],
  village: [
    { k: LAND.peak, lo: 0.05, up: 0.21, n: 5, air: 0.46, sun: 0xa4aebb, shade: 0x67778f },
    { k: LAND.hill, lo: 0.02, up: 0.1, n: 5, air: 0.25, sun: 0xa9b566, shade: 0x5f7f45 },
    { k: LAND.wood, lo: 0.006, up: 0.034, n: 8, air: 0.11, sun: 0x64893f, shade: 0x30522e },
  ],
  cemetery: [
    { k: LAND.hill, lo: 0.04, up: 0.09, n: 6, air: 0.4, sun: 0x5b6470, shade: 0x343c4a },
    { k: LAND.wood, lo: 0.014, up: 0.034, n: 7, air: 0.2, sun: 0x3d4650, shade: 0x1f262f },
  ],
  cliff: [
    { k: LAND.peak, lo: 0.04, up: 0.34, n: 6, air: 0.44, sun: 0xa9b2bd, shade: 0x61708b },
    { k: LAND.peak, lo: -0.07, up: 0.3, n: 8, air: 0.22, sun: 0x9a9a98, shade: 0x55607a },
  ],
  sky: [
    { k: LAND.peak, lo: 0.0, up: 0.26, n: 6, air: 0.5, sun: 0xaab4c2, shade: 0x6b7b98 },
    { k: LAND.peak, lo: -0.1, up: 0.25, n: 9, air: 0.28, sun: 0x9da1a4, shade: 0x5d6a86 },
  ],
  island: [
    { k: LAND.isle, lo: -0.1, up: 0.23, n: 5, air: 0.4, sun: 0x9fb07a, shade: 0x56758a },
    { k: LAND.isle, lo: -0.115, up: 0.2, n: 7, air: 0.22, sun: 0x8fab5e, shade: 0x4a6f63 },
  ],
};

/** Los puntos de cada capa alrededor (el triple que los árboles de su línea: cada copa, su pico y sus dos lados). */
export const RIDGE_N = 720;

const hash = (i: number, s: number): number => {
  const h = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
/** Ondas suaves alrededor (`n` por vuelta: sin costura), de 0 a 1. */
function wave(a: number, n: number, s: number): number {
  const x = (a / (Math.PI * 2)) * n, i = Math.floor(x), f = x - i, m = (j: number): number => hash(((j % n) + n) % n, s), t = f * f * (3 - 2 * f);
  return m(i) + (m(i + 1) - m(i)) * t;
}

/** Lo alta que se ve la capa `L` en la dirección `i` de `RIDGE_N` (la tangente del ángulo), con la semilla `seed`. */
export function crest(L: Ridge, i: number, seed: number): number {
  const a = (i / RIDGE_N) * Math.PI * 2, s = (seed % 97) + L.n * 3.1;
  if (L.k === LAND.peak) {
    // (picos: las ondas, dobladas por la mitad, hacen aristas; cada vez más pequeñas)
    let v = 0, w = 0.62;
    for (let o = 0, n = L.n; o < 4; o++, n = Math.round(n * 2.3), w *= 0.45) {
      const t = 1 - Math.abs(2 * wave(a, n, s + o * 7.7) - 1);
      v += w * t * t;
    }
    // (unas sierras más altas que otras, y collados entre ellas)
    return L.lo + L.up * v * (0.45 + 0.55 * wave(a, 4, s + 31));
  }
  const soft = 0.6 * wave(a, L.n, s) + 0.28 * wave(a, L.n * 3, s + 5) + 0.12 * wave(a, L.n * 8, s + 9);
  if (L.k !== LAND.wood) return L.lo + L.up * soft;
  // (la línea de árboles: cada tres puntos, una copa; unas más altas que otras y algún claro)
  const tree = Math.floor(i / 3), tip = i % 3 === 1, tall = 0.35 + 0.65 * hash(tree, s + 2);
  return L.lo + L.up * soft * 0.75 + (tip ? L.up * 0.5 * tall * (wave(a, L.n * 4, s + 13) > 0.22 ? 1 : 0.15) : 0);
}
