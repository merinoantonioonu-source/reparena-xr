/**
 * Lo que da realismo al cielo del parapente (sin IWSDK: con sus pruebas): **la sombra de cada isla** en el mar de nubes (con el
 * sol de la tarde, bajo: alargada hacia el lado contrario al sol y más difusa y más clara cuanto más alta va la isla) y **cuál
 * de los dibujos** lleva cada nube suelta (de su sitio: no cambia al volar).
 */

/** Las sombras de las islas: cuántas caben (todas las islas), lo que mide la losa (× su tamaño), lo que se aparta del sol (× su
 * altura sobre el mar), lo que se alarga (1 + altura / `long`) y lo oscura que es (de `dark` pegada al mar a nada a `fade` m). */
export const ISLE_SHADE = { n: 23, r: 2.6, off: 0.9, long: 30, dark: 0.55, fade: 90 } as const;

/** Lo que necesita el sombreador de cada isla: dónde está (x, −z del cielo), su radio y su altura sobre el mar. */
export interface ShadeIsle {
  x: number;
  y: number;
  z: number;
  s: number;
}

/**
 * Las sombras de las islas en `out` (4 números por isla: x, −z, radio y altura sobre el mar `seaY`; las que faltan, con radio
 * 0: no oscurecen nada). Devuelve cuántas hay.
 */
export function isleShades(list: readonly ShadeIsle[], seaY: number, out: Float32Array): number {
  const n = Math.min(list.length, ISLE_SHADE.n, Math.floor(out.length / 4));
  out.fill(0);
  for (let i = 0; i < n; i++) {
    const I = list[i];
    out[i * 4] = I.x;
    out[i * 4 + 1] = -I.z;
    out[i * 4 + 2] = I.s * ISLE_SHADE.r;
    out[i * 4 + 3] = Math.max(0, I.y - seaY);
  }
  return n;
}

/** Lo oscura que deja la sombra de una isla a `h` m sobre el mar (en su centro). */
export function shadeDark(h: number): number {
  return ISLE_SHADE.dark * Math.max(0, 1 - h / ISLE_SHADE.fade);
}

/** Cuántos dibujos de nube hay (en una lámina de 2 × 2). */
export const PUFF_KINDS = 4;

/** Qué dibujo lleva la nube de (x, z) y si va del revés (de izquierda a derecha). */
export function puffKind(x: number, z: number): { kind: number; flip: boolean } {
  const h = fract(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
  return { kind: Math.min(PUFF_KINDS - 1, Math.floor(h * PUFF_KINDS)), flip: fract(h * 7) > 0.5 };
}

/** El dibujo, guardado en la escala vertical de su instancia (que el sombreador no usa para el tamaño): 1 + dibujo (+ 4, del revés). */
export function puffCode(x: number, z: number): number {
  const { kind, flip } = puffKind(x, z);
  return 1 + kind + (flip ? PUFF_KINDS : 0);
}

function fract(v: number): number {
  return v - Math.floor(v);
}
