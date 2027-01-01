/**
 * El suelo de cerca de la batalla diminuta: dónde va cada piedrecita y cada brizna (lo que se ve, en src/combat/tiny-floor.ts). En plancha
 * miras el suelo a dos palmos y era una mancha lisa y borrosa. Lo de alrededor de los bichos les da su tamaño: para ellos, una piedra es
 * una peña y un trébol, un árbol. Nada debajo de tus manos ni de tu cara, ni en una trampilla, ni donde va el marcador, y lo que levanta
 * más de un dedo, fuera de donde corren. Lógica pura (tests/unit/tiny-puts.test.ts).
 */
import type { GatePlace } from '../env/gate-look.js';
import { FLOORB, RIM } from './hatch.js';

/** Una cosa del suelo: dónde (m, respecto a debajo de tu cabeza; delante es −Z), su tamaño (m), su giro y cuál es. */
export interface TinyPut {
  x: number;
  z: number;
  size: number;
  yaw: number;
  kind: number;
}
/** Los colores de un sitio: los tres de las piedrecitas y la arenilla (claro, medio y oscuro) y lo que crece (de qué kit, qué modelo, lo
 * alto que se ve, m, y cuántos). */
export interface TinyLook {
  colors: [number, number, number];
  kit: 'nature' | 'island' | 'cemetery' | null;
  grows: { name: string; h: number; n: number }[];
}
export const TINY_LOOK: Record<GatePlace, TinyLook> = {
  arena: { colors: [0xe6cfa2, 0xb98a5c, 0x7a5a40], kit: null, grows: [] },
  nature: { colors: [0xc9c2b2, 0x8a6a48, 0x54402c], kit: 'nature', grows: [{ name: 'Clover_1', h: 0.05, n: 9 }, { name: 'Mushroom_Common', h: 0.075, n: 5 }, { name: 'Grass_Common_Short', h: 0.09, n: 9 }] },
  village: { colors: [0xcfc6b4, 0x93714c, 0x5c4630], kit: 'nature', grows: [{ name: 'Clover_1', h: 0.045, n: 7 }, { name: 'Grass_Common_Short', h: 0.085, n: 8 }] },
  sky: { colors: [0xe2d3bb, 0xb08a68, 0x6d5644], kit: 'nature', grows: [{ name: 'Flower_3_Group', h: 0.085, n: 6 }, { name: 'Clover_1', h: 0.05, n: 8 }] },
  cliff: { colors: [0xc4beb2, 0x8b857c, 0x565250], kit: 'nature', grows: [{ name: 'Grass_Wispy_Short', h: 0.08, n: 8 }] },
  island: { colors: [0xfaf0dc, 0xdba98a, 0x9a7a58], kit: 'island', grows: [{ name: 'Skull', h: 0.045, n: 2 }, { name: 'Bottle_1', h: 0.055, n: 2 }] },
  cemetery: { colors: [0xb9b2a2, 0x7c4f2c, 0x352b28], kit: 'cemetery', grows: [{ name: 'bone_A', h: 0.03, n: 4 }, { name: 'skull', h: 0.045, n: 2 }, { name: 'pumpkin_orange_small', h: 0.07, n: 3 }] },
};

/** Las piedrecitas (las últimas, las más gordas, lejos de todo) y hasta dónde llegan (m). */
export const PEBBLES = 60, TINY_R = 1.75;

const rng = (a: number) => (): number => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** ¿Cabe ahí algo de `r` m de radio y `h` m de alto? */
export function tinyFree(x: number, z: number, r: number, h: number, hatches: readonly [number, number][]): boolean {
  if (Math.abs(x) < FLOORB.hw + 0.05 + r && z > FLOORB.z0 - 0.05 - r && z < FLOORB.z1 + 0.04 + r) return false; // (el marcador)
  for (const [hx, hz] of hatches) if (Math.hypot(x - hx, z - hz) < RIM + 0.04 + r) return false;
  if (Math.abs(x) < 0.5 && z > -0.34) return false; // (tus manos y tu cuerpo)
  if (Math.hypot(x, z + 0.42) < 0.17 + r) return false; // (la bola)
  // (donde corren y pelean, solo lo que pueden pisar)
  return h < 0.02 || Math.hypot(x, z) > 1.02;
}

/** Reparte las cosas de un sitio: las piedrecitas (kind 0) y lo que crece (kind 1…, por el orden de `grows`). */
export function tinyPuts(look: TinyLook, hatches: readonly [number, number][], seed: number): TinyPut[] {
  const R = rng(seed * 977 + 5), out: TinyPut[] = [];
  const drop = (size: number, h: number, kind: number, near: number, wide = 2.05): void => {
    for (let i = 0; i < 40; i++) {
      // (por delante y a los lados, que es lo que se ve; más cuanto más cerca)
      const a = (R() * 2 - 1) * wide, d = near + (TINY_R - near) * Math.pow(R(), 0.8), x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (!tinyFree(x, z, size / 2, h, hatches) || out.some((o) => o.kind > 0 && kind > 0 && Math.hypot(o.x - x, o.z - z) < 0.12)) continue;
      out.push({ x, z, size, yaw: R() * 6.283, kind });
      return;
    }
  };
  for (let i = 0; i < PEBBLES; i++) {
    const big = i > PEBBLES * 0.82, size = big ? 0.03 + 0.03 * R() : 0.008 + 0.015 * R() * R();
    drop(size, big ? size * 0.6 : Math.min(0.018, size * 0.6), 0, big ? 1.05 : 0.3);
  }
  look.grows.forEach((g, k) => {
    for (let i = 0; i < g.n; i++) drop(g.h * (0.75 + 0.5 * R()), g.h, k + 1, 1.05, 1.25); // (a la vista: a los lados, pero por delante)
  });
  return out;
}
