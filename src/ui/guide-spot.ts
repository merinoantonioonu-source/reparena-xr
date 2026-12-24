/**
 * Dónde va el panel de indicaciones (RepArena XR; pedido del usuario: las indicaciones de lo que hay que hacer, en un panel
 * grande y fijo, no en mensajes que no da tiempo a leer). Va donde cae la mirada natural de cada postura (docs/PLAN-
 * ERGONOMIA-Y-CUESTAS.md, apartado 4.1):
 *  - de pie, con compuertas (Combate, Toques, Arcos): encima de la compuerta del centro, grande e inclinado hacia ti, por
 *    encima de su baliza (no tapa lo que sale de ella). Con el marcador puesto en «Compuertas» ese sitio es suyo: las
 *    indicaciones van a su hueco de mensajes (null);
 *  - en la Travesía, de pie o en zancada: un letrero sobre el sendero, alto y lejos, por encima de lo que viene (y del jefe);
 *  - tumbado, en plancha o boca arriba: null (el aviso breve de la vista, que ya sale en el suelo bajo la cara o en el techo);
 *  - con la vista en las manos o en el suelo (los curls, la elevación frontal, los antebrazos, el swing y el peso muerto):
 *    null, el aviso breve, justo bajo la mirada (en el panel alto había que apartar la vista de la pesa; docs/ERGONOMIA.md);
 *  - sentado (los fondos en silla): más bajo, a unos 14° sobre los ojos sentados, y por delante de la compuerta (detrás de ella, el
 *    dintel y la baliza lo cortaban): tapa solo eso, no la boca.
 * Lógica pura (sin IWSDK).
 */

export interface GuideSpot {
  x: number;
  y: number;
  z: number;
  /** Su inclinación hacia ti (rad). */
  rx: number;
  /** Su ancho (m). */
  w: number;
}

/** El tamaño del panel (m): ancho y alto. */
export const GUIDE_W = 6, GUIDE_H = 1.4;
/** La compuerta del centro: a cuánto está (m), lo alto de su baliza y tus ojos. */
const GATE_D = 11, BEACON_TOP = 4.45, EYE = 1.6;
/** Sentado: tus ojos y lo alto de la boca de la compuerta (m; el panel, por encima). */
const SEAT_EYE = 1.1, GATE_MOUTH = 3.15;
/** Lo que asoma la compuerta hacia ti desde su plano (m: el dintel llega a 0,93). */
const GATE_FRONT = 1.1;
/** Los ejercicios con la vista en la pesa o en el suelo: sus indicaciones, al aviso breve. */
export const GUIDE_TOAST_EX = ['curl', 'curl2', 'fraise', 'twist', 'swing', 'dlrow'];
/** Los que se hacen sentados. */
const SEATED_EX = ['dips'];
/** En la Travesía: a cuánto va el letrero y su altura (m), y su ancho; y lo que se queda por delante del muro de nubes de un
 * portal (m; pedido del usuario: al llegar al cofre, el letrero quedaba detrás de las nubes y no se leía) y lo más cerca. */
const TREK_D = 8.5, TREK_Y = 3.6, TREK_W = 3.4, TREK_WALL = 1.2, TREK_MIN = 3;

/** Dónde va con el modo `mode`, tumbado o no (`lying`), con el marcador en `board` y la compuerta del centro a `gateZ`; en la
 * Travesía, `wall`: a cuánto queda el muro de nubes de un portal (m; si está más cerca que el letrero, el letrero se acerca,
 * más bajo y más pequeño: se ve igual de grande). */
export function guideSpot(mode: string, lying: boolean, board: string, gateZ = -GATE_D, out: GuideSpot, ex = '', wall = Infinity): GuideSpot | null {
  if (lying) return null;
  if (mode !== 'trek' && GUIDE_TOAST_EX.includes(ex)) return null;
  if (mode === 'trek') {
    const d = Math.max(TREK_MIN, Math.min(TREK_D, wall - TREK_WALL)), k = d / TREK_D, y = EYE + (TREK_Y - EYE) * k;
    out.x = 0;
    out.y = y;
    out.z = -d;
    out.rx = Math.atan((y - EYE) / d) * 0.8;
    out.w = TREK_W * k;
    return out;
  }
  if (mode !== 'combat' && mode !== 'touch' && mode !== 'arcs') return null;
  if (board === 'gate') return null;
  const seat = SEATED_EX.includes(ex), d = Math.abs(gateZ) + 0.2, y = seat ? GATE_MOUTH + GUIDE_H / 2 + 0.15 : BEACON_TOP + GUIDE_H / 2 + 0.15;
  // (sentado, el mismo sitio a la vista, acercado por la línea de tus ojos hasta quedar delante del dintel: se ve igual de grande)
  const eye = seat ? SEAT_EYE : EYE, k = seat ? (Math.abs(gateZ) - GATE_FRONT) / d : 1;
  out.x = 0;
  out.y = eye + (y - eye) * k;
  out.z = -d * k;
  out.rx = Math.atan((y - eye) / d) * 0.8;
  out.w = GUIDE_W * k;
  return out;
}
