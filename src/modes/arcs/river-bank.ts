/**
 * Las orillas del río de los abdominales (pedido del usuario: «el río no puede tener las orillas como líneas rectas
 * perfectas, sino que tendría que ser irregular, como todos los ríos»): dónde está la orilla de cada lado a lo largo del río.
 * Se repite cada `RIVER.tile` m (el trozo de bosque que corre y se recoloca): así no hay costuras. Cada lado, la suya (no
 * son un espejo). La misma cuenta la hace el agua en su sombreador (river-water.ts: `bankX`). Sin IWSDK: se prueba sola.
 */

/** El río: su ancho medio (m), a qué altura van el agua y las orillas (m: tú, tumbado, en el suelo de la sala) y el trozo
 * que se repite (m). */
export const RIVER = { w: 9.2, water: -0.14, bank: -0.06, tile: 40 } as const;

/** Lo que se aparta la orilla del centro: lo de siempre y tres ondas (la grande, una media y una corta), cada una con su
 * desfase en cada lado. */
export const BANK = { amp: [0.9, 0.45, 0.25], k: [1, 2, 5], ph: [[0, 1.3, 2.6], [2.1, 4.0, 0.7]] } as const;

/** Lo que se aparta del centro la orilla del lado `sd` (1, derecha; −1, izquierda) en `z` (m, a lo largo del trozo). */
export function bankX(z: number, sd: number): number {
  const a = (2 * Math.PI * z) / RIVER.tile, P = BANK.ph[sd > 0 ? 0 : 1];
  let x = RIVER.w / 2;
  for (let i = 0; i < 3; i++) x += BANK.amp[i] * Math.sin(BANK.k[i] * a + P[i]);
  return x;
}

/** Lo que sube el terreno (m, sobre `RIVER.bank`) a `out` m del agua: el ribazo, la hierba llana y, detrás, las lomas del bosque, que
 * suben y bajan a lo largo (también se repiten con el trozo). Lo que crece se apoya en él (nada flota). */
export function bankY(z: number, sd: number, out: number): number {
  const a = (2 * Math.PI * z) / RIVER.tile, P = BANK.ph[sd > 0 ? 0 : 1], k = Math.max(0, Math.min(1, (out - 3) / 42));
  return 0.06 * Math.max(0, Math.min(1, out / 2.2)) + 7.5 * k ** 1.5 * (0.78 + 0.22 * Math.sin(a + P[2]) + 0.14 * Math.sin(3 * a + P[1]));
}

/** Lo más cerca y lo más lejos que llega la orilla (m). */
export const BANK_MIN = RIVER.w / 2 - BANK.amp[0] - BANK.amp[1] - BANK.amp[2];
export const BANK_MAX = RIVER.w / 2 + BANK.amp[0] + BANK.amp[1] + BANK.amp[2];
