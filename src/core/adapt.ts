/**
 * Retos que se adaptan a ti (RepArena XR; «Retos que se adaptan a ti», Arcos y Travesía). Sin IWSDK: se prueba con Vitest.
 *
 * - `MoveLog` mira la cabeza y apunta cuándo te moviste de verdad de lado (más de `ADAPT.side` desde donde estabas), cuándo
 *   bajaste hondo (`ADAPT.deep` por debajo de tu altura de pie) y cuándo saltaste (`ADAPT.jump` por encima). `need()` dice
 *   qué llevas más rato sin hacer, pasado su umbral: lo que el juego debería pedirte ahora.
 * - `paceK` ajusta el ritmo de salida de una oleada a la siguiente (nunca dentro de una: la dificultad sube de oleada en
 *   oleada): si te dan mucho o el pulso pasa del 90 % del máximo, un poco más despacio; si vas sobrado, un poco más deprisa.
 */

/** Los umbrales (m y s). */
export const ADAPT = {
  /** Lo que hay que apartarse de donde estabas para que cuente como un paso de lado (m). */
  side: 0.3,
  /** Lo que hay que bajar por debajo de tu altura de pie (m) y subir por encima (salto) para que cuente. */
  deep: 0.3,
  jump: 0.06,
  /** Pasado este rato sin hacerlo (s), se te pide. */
  sideT: 12,
  deepT: 15,
  jumpT: 25,
  /** Tras pedir algo, otro tanto sin pedir nada (s); y lo pedido vuelve a pedirse, si no lo haces, a la mitad de su umbral. */
  cool: 6,
  /** El ritmo: entre estos dos (veces el intervalo de salida: más, más despacio). */
  kMin: 0.9,
  kMax: 1.1,
};

export type MoveNeed = 'side' | 'deep' | 'jump';
export const MOVE_NEEDS: readonly MoveNeed[] = ['side', 'deep', 'jump'];

export class MoveLog {
  /** Cuándo (s) te moviste de lado, bajaste hondo y saltaste por última vez. */
  sideAt = 0;
  deepAt = 0;
  jumpAt = 0;
  /** Desde dónde se mide el siguiente paso de lado (x de la cabeza, m). */
  ax = 0;
  t = 0;
  /** Hasta cuándo no se pide nada (s). */
  coolT = 0;

  /** Al empezar: como si lo acabaras de hacer todo (nada se pide hasta pasado su umbral). */
  reset(t: number, x: number): void {
    this.t = this.sideAt = this.deepAt = this.jumpAt = t;
    this.ax = x;
    this.coolT = t;
  }

  /** Cada fotograma: la cabeza (x de lado, y de alto) y tu altura de pie calibrada. */
  update(t: number, x: number, y: number, ref: number): void {
    this.t = t;
    if (Math.abs(x - this.ax) > ADAPT.side) {
      this.sideAt = t;
      this.ax = x;
    }
    if (y < ref - ADAPT.deep) this.deepAt = t;
    if (y > ref + ADAPT.jump) this.jumpAt = t;
  }

  /** Cuánto llevas sin hacerlo, en veces su umbral (1 o más: ya toca). */
  due(k: MoveNeed): number {
    return k === 'side' ? (this.t - this.sideAt) / ADAPT.sideT : k === 'deep' ? (this.t - this.deepAt) / ADAPT.deepT : (this.t - this.jumpAt) / ADAPT.jumpT;
  }

  /** Lo que toca pedir ahora (lo que más se ha pasado de su umbral, entre los que valen), o null. */
  need(ok: (k: MoveNeed) => boolean = () => true): MoveNeed | null {
    if (this.t < this.coolT) return null;
    let best: MoveNeed | null = null, bd = 1;
    for (const k of MOVE_NEEDS) {
      const d = this.due(k);
      if (d >= bd && ok(k)) {
        best = k;
        bd = d;
      }
    }
    return best;
  }

  /** Todo lo que ya toca, de lo más atrasado a lo menos (la Travesía monta el tramo siguiente con ello). */
  needs(ok: (k: MoveNeed) => boolean = () => true): MoveNeed[] {
    return MOVE_NEEDS.filter((k) => this.due(k) >= 1 && ok(k)).sort((a, b) => this.due(b) - this.due(a));
  }

  /** Se ha pedido `k`: un rato sin pedir nada y, si no lo haces, se vuelve a pedir a la mitad de su umbral. */
  served(k: MoveNeed): void {
    this.coolT = this.t + ADAPT.cool;
    const half = this.t - 0.5 * (k === 'side' ? ADAPT.sideT : k === 'deep' ? ADAPT.deepT : ADAPT.jumpT);
    if (k === 'side') this.sideAt = Math.max(this.sideAt, half);
    else if (k === 'deep') this.deepAt = Math.max(this.deepAt, half);
    else this.jumpAt = Math.max(this.jumpAt, half);
  }
}

/** Cómo fue la oleada: retos que llegaron (`n`), los que te dieron (`hits`) y el pulso (0 sin pulsómetro) con tu máximo. */
export interface WaveFeel {
  n: number;
  hits: number;
  hr: number;
  hrMax: number;
}

/**
 * El ritmo de la oleada siguiente (veces el intervalo de salida; más de 1, más despacio), desde el de esta (`prev`): con
 * más de un 30 % de golpes o el pulso por encima del 90 % del máximo, un 5 % más despacio; con menos de un 10 % de golpes y
 * el pulso tranquilo (menos del 80 %, o sin pulsómetro), un 3 % más deprisa; si no, vuelve poco a poco a 1. Con menos de tres
 * retos no se sabe: se queda como estaba.
 */
export function paceK(prev: number, f: WaveFeel): number {
  if (f.n < 3) return prev;
  const miss = f.hits / f.n, pct = f.hr > 0 && f.hrMax > 0 ? f.hr / f.hrMax : 0;
  let k = prev;
  if (miss > 0.3 || pct > 0.9) k += 0.05;
  else if (miss < 0.1 && pct < 0.8) k -= 0.03;
  else k += Math.sign(1 - k) * Math.min(0.02, Math.abs(1 - k));
  return Math.min(ADAPT.kMax, Math.max(ADAPT.kMin, k));
}
