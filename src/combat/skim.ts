/**
 * Que nada se te meta en la cara: lo que se lanza a por ti se ve pasar rozándote o plantarse delante de tus ojos, nunca atravesarte la
 * cabeza (en las gafas, un bicho por dentro es una mancha y un sobresalto feo). Solo cambia dónde se ve: si te da o no, lo dice la partida.
 * Lógica pura, con pruebas (tests/unit/skim.test.ts).
 */
import { Vector3 } from 'three';

const U = new Vector3(), C = new Vector3(), W = new Vector3();
const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Desde dónde empieza a apartarse el que pasa de largo y dónde ha vuelto a su línea (m, antes y después de ti). */
const BEFORE = 6, AFTER = 4.5;

/**
 * El que se lanza y pasa de largo: `p`, dónde va (se cambia), con velocidad `v`; `eye`, tus ojos; `r`, lo cerca que puede pasar (m). Sube
 * poco a poco según llega y te pasa por encima —o por el lado por donde ya iba— a `r` m, y vuelve a su línea.
 */
export function skim(p: Vector3, eye: Vector3, v: Vector3, r: number): Vector3 {
  const m = v.length();
  if (m < 1e-3) return p;
  U.copy(v).divideScalar(m);
  const left = W.copy(eye).sub(p).dot(U); // lo que le falta para estar a tu altura (m)
  if (left > BEFORE || left < -AFTER) return p;
  C.copy(U).multiplyScalar(left).add(p).sub(eye); // por dónde pasaría, visto desde ti
  const d = C.length();
  if (d >= r) return p;
  // (hacia el lado por donde ya va, y siempre algo hacia arriba: si viene derecho, por encima)
  W.set(0, 1, 0).addScaledVector(U, -U.y);
  const to = W.multiplyScalar(1 - d / r).addScaledVector(C, 1 / r);
  if (to.lengthSq() < 1e-6) return p;
  to.normalize().multiplyScalar(r).sub(C);
  return p.addScaledVector(to, left > 0 ? smooth(1 - left / BEFORE) : smooth(1 + left / AFTER));
}

/** El que llega, muerde y se vuelve por donde vino: `p` (se cambia) no pasa de `r` m de tus ojos; frena suave desde el doble. */
export function standOff(p: Vector3, eye: Vector3, r: number): Vector3 {
  C.copy(p).sub(eye);
  const d = C.length();
  if (d >= 2 * r) return p;
  if (d < 1e-4) return p.set(eye.x, eye.y, eye.z - r);
  return p.copy(eye).addScaledVector(C, (r + (d * d) / (4 * r)) / d);
}
