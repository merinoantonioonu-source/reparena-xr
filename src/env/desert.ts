/**
 * El desierto de la fortaleza (sin IWSDK: con sus pruebas, tests/unit/desert.test.ts). Pedido del usuario: «mejora el realismo
 * de los escenarios de Arcos» (y es también el sitio de serie de Combate): el suelo era un disco liso de un solo color con
 * grietas negras repetidas cada 14 m. Ahora, donde se juega, llano; y más allá, dunas bajas que el viento peina en su dirección
 * (`WIND`), con la cara del viento tendida y la otra empinada.
 */

/** De dónde viene el viento (unitario, en el suelo: x, z): las dunas y las ondas de la arena, atravesadas a él. */
export const WIND = { x: 0.8, z: 0.6 } as const;
/** Hasta dónde es llano (m: donde se juega y salen los enemigos) y desde dónde las dunas son enteras. */
export const FLAT_R = 15, DUNE_R = 27;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// (azar fijo: el editor y el juego sacan el mismo desierto)
const hash = (x: number, y: number): number => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** La altura de la arena en (x, z), en m: 0 donde se juega y nunca por debajo (lo que se apoya en el suelo se hunde un poco en
 * las dunas, no flota). */
export function duneH(x: number, z: number): number {
  const r = Math.hypot(x, z), k = smooth(FLAT_R, DUNE_R, r);
  if (k <= 0) return 0;
  const u = x * WIND.x + z * WIND.z, v = -x * WIND.z + z * WIND.x;
  // (crestas que serpentean: la fase, torcida con manchas grandes)
  const ph = u / 10.5 + 1.5 * noise(v * 0.055 + 4, u * 0.03 + 9), f = ph - Math.floor(ph);
  const crest = f < 0.7 ? smooth(0, 0.7, f) : 1 - smooth(0.7, 1, f);
  return k * (0.3 + 1.25 * noise(x * 0.05 + 3, z * 0.05 + 8)) * crest;
}
