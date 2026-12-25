/**
 * Qué llevas en cada mano: la mano desnuda o el mando (pedido del usuario: «al entrar en Flow y coger los mandos, la app ha dejado de
 * detectar que los he cogido»). Las gafas siguen las manos y los mandos a la vez y el navegador puede decirlo de varias maneras:
 *  - lo de siempre: al coger un mando, quita la mano de `inputSources` y pone el mando;
 *  - deja la mano en `inputSources` y pone el mando en `trackedSources` (lo que se ve pero no manda), donde el juego no miraba;
 *  - pone los dos en `inputSources`: IWSDK se queda con el último de la lista, que puede ser la mano;
 *  - da el mando con su mano dentro (`hand`: los dedos calculados con los botones), y parecía una mano desnuda.
 * Aquí se mira en las dos listas, se distingue un mando de una mano por lo que es (`kindOf`) y, si hay de los dos en un lado, manda el
 * mando cuando de verdad lo llevas: se mueve contigo, junto a tu muñeca, o tocas un botón (`SidePick`). Uno que se quedó en la mesa está
 * quieto y lejos de tu mano: no cuenta.
 *
 * Solo dice de dónde se lee: la lectura de las manos (suavizado, filtros…) no cambia. Lógica pura, sin IWSDK
 * (tests/unit/source-pick.test.ts); la enchufa src/input/sources.ts.
 */

export type Kind = 'hand' | 'pad';

/** Lo que se mira de una fuente de WebXR. */
export interface SrcLike {
  handedness: string;
  profiles?: readonly string[];
  hand?: unknown;
  gamepad?: { buttons: readonly { pressed: boolean; touched: boolean; value: number }[]; axes: readonly number[] } | null;
}

/** ¿Es una mano o un mando? Las manos se llaman «…-hand…»; un mando tiene agarre y palanca, aunque traiga también los dedos. */
export function kindOf(s: SrcLike): Kind {
  if (!s.hand) return 'pad';
  const first = s.profiles?.[0] ?? '';
  if (first.includes('hand')) return 'hand';
  if (/touch|controller|squeeze|thumbstick/.test(first)) return 'pad';
  return (s.gamepad?.axes.length ?? 0) >= 2 && (s.gamepad?.buttons.length ?? 0) >= 2 ? 'pad' : 'hand';
}

/** ¿Se toca algún botón o la palanca de ese mando? */
export function padUsed(s: SrcLike): boolean {
  const g = s.gamepad;
  if (!g) return false;
  for (let i = 0; i < g.buttons.length; i++) {
    const b = g.buttons[i];
    if (b.pressed || b.touched || b.value > 0.05) return true;
  }
  for (let i = 0; i < g.axes.length; i++) if (Math.abs(g.axes[i]) > 0.15) return true;
  return false;
}

/** Dónde se ve algo en este fotograma (o que no se ve). */
export interface Spot {
  seen: boolean;
  x: number;
  y: number;
  z: number;
}

/**
 * step: lo que tiene que moverse el mando para contarlo (m: menos es el temblor de verlo quieto) y lo más que cuenta de una vez (un salto
 * del seguimiento no es moverlo); mem, lo que dura en la cuenta (s); near y alone, lo que tiene que haberse movido (m) junto a la mano
 * que se ve o sin verla; reach y far, a cuánto de la muñeca lo lleva la mano y a cuánto ya no (m); drop, blind y still, lo que se
 * tarda en darlo por soltado: lejos de la mano, sin verse o, si no se ve ninguna mano, quieto del todo (s).
 */
export const PICK = { step: 0.01, jump: 0.03, mem: 1, near: 0.015, alone: 0.05, reach: 0.22, far: 0.3, drop: 0.5, blind: 1.2, still: 6 };

/** Lo que llevas en un lado, de fotograma en fotograma. */
export class SidePick {
  kind: Kind | null = null;
  private known = false;
  private ax = 0;
  private ay = 0;
  private az = 0;
  /** Lo que se ha movido el mando hace poco (m), lo que lleva sin verse y lo que lleva pareciendo soltado (s). */
  private path = 0;
  private lostT = 0;
  private dropT = 0;

  reset(): void {
    this.kind = null;
    this.known = false;
    this.path = this.lostT = this.dropT = 0;
  }

  /**
   * Un paso. `hand` y `pad`, si las gafas dan una mano y un mando para este lado (null, si no lo dan); `used`, si se toca algo del
   * mando; `says`, lo que dice el navegador que manda (null: los dos o ninguno).
   */
  step(dt: number, hand: Spot | null, pad: Spot | null, used: boolean, says: Kind | null): Kind | null {
    this.path *= Math.exp(-dt / PICK.mem);
    if (pad?.seen) {
      const d = this.known ? Math.hypot(pad.x - this.ax, pad.y - this.ay, pad.z - this.az) : 1;
      if (d > PICK.step) {
        if (this.known) this.path += Math.min(d, PICK.jump);
        this.ax = pad.x;
        this.ay = pad.y;
        this.az = pad.z;
        this.known = true;
      }
      this.lostT = 0;
    } else if ((this.lostT += dt) > 1) this.known = false;
    // (el navegador dice que manda el mando, o solo hay mano: eso)
    if (!pad || says === 'pad') {
      this.dropT = 0;
      return (this.kind = pad ? 'pad' : hand ? 'hand' : null);
    }
    if (!hand) {
      // (solo hay un mando, y no manda: con las manos desnudas y perdidas un momento, puede ser el que está en la mesa. Cuenta si se
      // mueve —lo llevas— y deja de contar si se queda quieto del todo)
      if (this.kind === 'pad') this.dropT = this.path < PICK.step / 2 ? this.dropT + dt : 0;
      else this.dropT = 0;
      if (this.kind !== 'pad') this.kind = pad.seen && (this.path > PICK.alone || (used && this.path > PICK.near)) ? 'pad' : null;
      else if (this.dropT > PICK.still) this.kind = null;
      return this.kind;
    }
    const away = hand.seen && pad.seen ? Math.hypot(pad.x - hand.x, pad.y - hand.y, pad.z - hand.z) : -1;
    if (this.kind === 'pad') {
      // soltado: lejos de la mano que se ve, o sin verse un rato mientras la mano sí se ve
      this.dropT = hand.seen && (away > PICK.far || this.lostT > PICK.blind) ? this.dropT + dt : 0;
      if (this.dropT > PICK.drop) this.kind = 'hand';
    } else {
      this.dropT = 0;
      const mine = pad.seen && (away < 0 ? this.path > PICK.alone : away < PICK.reach ? this.path > PICK.near || (used && this.path > 0) : used && away < PICK.far && this.path > PICK.near);
      this.kind = mine ? 'pad' : 'hand';
    }
    return this.kind;
  }
}
