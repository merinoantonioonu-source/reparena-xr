/**
 * Dónde va el marcador en los ejercicios de suelo (docs/ERGONOMIA.md), con tu cabeza en el centro de la arena y tu cuerpo mirando a
 * −Z: donde cae la vista en cada postura y sin tapar lo que viene.
 *  - boca abajo o de lado: en el suelo, por delante, como un atril de cara a ti y con el borde de arriba levantado a 45° (elegido por
 *    el usuario: tumbado, los avisos del suelo lo tapaban);
 *  - boca arriba: en el techo, sobre la cara; y con los voladores bajando del cielo (el press de pecho), hacia los pies, que su camino
 *    quede libre (pedido del usuario).
 * Los demás sitios (a un lado, sobre las compuertas, en la Travesía), en `placeBoard` (src/combat/game.ts). Lógica pura (sin IWSDK).
 */

/** Lo que mide el panel a escala 1 (m) y su proporción. */
export const BOARD_W = 0.64, BOARD_AR = 0.445;

export interface FloorBoard {
  x: number;
  y: number;
  z: number;
  /** Su inclinación (rad). */
  rx: number;
  /** Su ancho (m). */
  w: number;
}

const TILT = Math.PI / 4, FP_EL = (40 * Math.PI) / 180;

/** El atril: `w` m de ancho y su borde de abajo a `near` m por delante. */
function easel(w: number, near: number, out: FloorBoard): FloorBoard {
  const h = ((w * BOARD_AR) / 2) * Math.SQRT1_2;
  out.x = 0;
  out.y = 0.01 + h;
  out.z = -near - h;
  out.rx = -TILT;
  out.w = w;
  return out;
}

/** Lo que hay delante de ti en el suelo: la batalla diminuta (las trampillas, ante tus manos), los objetivos de Toques, los voladores
 * bajos del superman, las compuertas (la plancha lateral), los voladores que bajan del cielo o, boca arriba, los de Toques. */
export type FloorScene = 'tiny' | 'touch' | 'superman' | 'splank' | 'sky' | 'supine';

/** El sitio del marcador en `scene`. */
export function floorBoard(scene: FloorScene, out: FloorBoard): FloorBoard {
  if (scene === 'tiny') return easel(0.76, 0.781, out); // (sólido para los bichos: lo rodean)
  if (scene === 'superman') return easel(0.9, 1.25, out); // (pasadas las manos)
  if (scene === 'splank' || scene === 'touch') return easel(0.9, 1.05, out); // (bajo: por debajo de lo que llega)
  out.x = 0;
  if (scene === 'sky') {
    out.y = 0.22 + 2 * Math.sin(FP_EL);
    out.z = -2 * Math.cos(FP_EL);
    out.rx = FP_EL;
    out.w = 1.4;
  } else {
    out.y = 1.55;
    out.z = -0.15;
    out.rx = Math.PI / 2;
    out.w = 1.5;
  }
  return out;
}
