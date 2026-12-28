/**
 * La hierba de alrededor (pedido del usuario: paisajes «más inmersivos»): el suelo era una alfombra lisa con una mata cada par de
 * metros. Ahora, matas bajas de hierba a corros —donde la tierra está más fresca—, más ralas en lo pisado y hacia lo lejos. Dónde
 * va cada una, aquí, sin IWSDK (tests/unit/far-land.test.ts); se pinta en `scenery.ts` en una sola malla de instancias.
 */
import { noise } from './desert.js';
import { hillH, rng, type Gate } from './placement.js';
import type { SceneKind } from './scenery.js';

/** Cada sitio: cuántas matas, hasta dónde (m), lo altas que son (m) y su color (abajo, el del suelo; arriba, el de la punta). */
export const MEADOW: Partial<Record<SceneKind, { n: number; r: number; h: number; foot: number; tip: number }>> = {
  nature: { n: 2000, r: 17, h: 0.19, foot: 0x48702a, tip: 0x86a544 },
  village: { n: 1700, r: 18, h: 0.15, foot: 0x4d742c, tip: 0x90a749 },
  sky: { n: 1600, r: 15.5, h: 0.16, foot: 0x4a722b, tip: 0x8eae4a },
  cemetery: { n: 900, r: 17, h: 0.17, foot: 0x323f28, tip: 0x74824a },
};

/** Lo pisado: la distancia de (x, z) al sendero más cercano (de cada compuerta a donde estás tú), m. */
export function trailD(x: number, z: number, gates: readonly Gate[]): number {
  let m = Math.hypot(x, z);
  for (const g of gates) {
    const l = g.x * g.x + g.z * g.z, t = l > 0 ? Math.max(0, Math.min(1, (x * g.x + z * g.z) / l)) : 0;
    m = Math.min(m, Math.hypot(x - g.x * t, z - g.z * t));
  }
  return m;
}

/** Las matas: x, altura del suelo, z, tamaño (×) y giro de cada una, seguidos. */
export function meadowPuts(kind: SceneKind, gates: readonly Gate[], seed: number): Float32Array {
  const K = MEADOW[kind];
  if (!K) return new Float32Array(0);
  const R = rng(4111 + seed * 31), out = new Float32Array(K.n * 5), hilly = kind === 'nature' || kind === 'village', plaza = kind === 'village' ? 5.2 : 1.9;
  let n = 0;
  for (let i = 0; i < K.n * 14 && n < K.n; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * K.r, x = Math.sin(a) * r, z = -Math.cos(a) * r;
    if (r < 1.9 || gates.some((g) => Math.hypot(g.x - x, g.z - z) < 1.9)) continue;
    // (a corros; ralas cerca del borde y en lo pisado)
    const lush = noise(x * 0.32 + seed * 0.013, z * 0.32) * 0.65 + noise(x * 0.9, z * 0.9 + 7) * 0.35, worn = Math.min(1, Math.max(0, (trailD(x, z, gates) - (r < plaza + 1 ? plaza * 0.7 : 0.5)) / 0.9));
    if (R() > Math.max(0, (lush - 0.28) * 2.1) * (0.12 + 0.88 * worn) * (1.15 - r / K.r)) continue;
    out.set([x, hilly ? hillH(x, z, seed) : 0, z, (0.65 + 0.7 * lush) * (0.8 + 0.4 * R()), R() * Math.PI * 2], n++ * 5);
  }
  return out.slice(0, n * 5);
}

/** Las de la Travesía: el dibujo de una baldosa de `tile` m, `n` matas a corros, repetido `reach` baldosas a cada lado (el corro casa
 * con el de la baldosa de al lado). */
export function tiledPuts(tile: number, reach: number, n: number): Float32Array {
  const R = rng(5209), one: number[][] = [], w = (Math.PI * 2) / tile;
  for (let i = 0; i < n * 30 && one.length < n; i++) {
    const x = R() * tile, z = R() * tile, lush = 0.5 + 0.28 * Math.sin(x * w + 1.3 * Math.cos(z * w)) + 0.22 * Math.sin((x + 2 * z) * w + 2);
    if (R() < lush * lush) one.push([x, z, (0.65 + 0.7 * lush) * (0.8 + 0.4 * R()), R() * Math.PI * 2]);
  }
  const out: number[] = [];
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const [x, z, s, r] of one) out.push((i - 0.5) * tile + x, 0, (j - 0.5) * tile + z, s, r);
  return new Float32Array(out);
}

/** Una mata: cinco briznas anchas que se abren y se doblan, de una sola cara de triángulos (15). Puntos y, de cada uno, lo alto que
 * queda (0, el pie; 1, la punta), a escala 1 m. */
export function tuft(): { pos: number[]; k: number[]; idx: number[] } {
  const pos: number[] = [], k: number[] = [], idx: number[] = [], R = rng(77);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + R() * 0.8, o = 0.25 + R() * 0.35, h = 0.7 + R() * 0.4, lean = 0.25 + R() * 0.35, w = 0.09 + R() * 0.03, sx = Math.sin(a), cx = Math.cos(a), v = pos.length / 3;
    const at = (out: number, y: number, side: number): void => void (pos.push(sx * out + cx * side, y, cx * out - sx * side), k.push(Math.min(1, y)));
    at(o, -0.05, -w);
    at(o, -0.05, w);
    at(o + lean * 0.35, h * 0.55, -w * 0.75);
    at(o + lean * 0.35, h * 0.55, w * 0.75);
    at(o + lean, h, 0);
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4);
  }
  return { pos, k, idx };
}
