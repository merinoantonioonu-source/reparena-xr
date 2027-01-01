/**
 * El aro de la perfecta (RepArena XR): lo que enseña en cada momento de la bajada. Hasta ahora una perfecta se adivinaba: se sabía al
 * acabar, y no qué había faltado. Aquí sale, del mismo detector que la cuenta (`VertDetector`: no cambia cómo se cuenta nada):
 *  - cuánto has bajado (`depth`: 1, lo que pide la perfecta) y cuánto llevas (`time`: 1, ya puedes subir: el resto del tiempo se va en la
 *    subida);
 *  - `ready`, las dos cosas a la vez: arriba, que es perfecta;
 *  - si sigues abajo, lo que falta para la carga siguiente (`hold`, hacia ×2, ×3 y ×4);
 *  - y, al acabar, lo que le ha faltado (`lackText`): «1 cm más», «un poco más despacio».
 * Lógica pura, con pruebas en tests/unit/tempo.test.ts.
 */
import type { VertConfig, VertDetector } from './vertical.js';

/** Lo que pide de más la perfecta (m) y lo que se tarda, como poco, en volver arriba aunque se suba con todas las ganas (s). */
export const PERFECT_OVER = 0.03, RISE_MIN = 0.17;
/** Las perfectas seguidas que hacen falta para el terremoto de las flexiones. */
export const QUAKE_RUN = 3;

export interface Tempo {
  /** ¿Estás bajando o abajo? */
  down: boolean;
  /** Lo que has bajado: de 0 (arriba) a 1 (lo de la perfecta) y más; y lo más que has bajado en esta. */
  depth: number;
  deepest: number;
  /** Lo que llevas: de 0 a 1 (ya puedes subir). */
  time: number;
  ready: boolean;
  /** La carga que llevas (1 a 4) y lo que llevas de la siguiente (0 a 1). */
  pow: number;
  hold: number;
}
export const tempo = (): Tempo => ({ down: false, depth: 0, deepest: 0, time: 0, ready: false, pow: 1, hold: 0 });

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Lo que llevas de la carga siguiente tras aguantar `h` segundos (0 a 1; con la ×4, 1). */
export function holdK(h: number, powHold: number, powHoldInc: number): number {
  let need = powHold, acc = 0;
  for (let p = 1; p < 4; p++) {
    if (h < acc + need) return clamp01((h - acc) / need);
    acc += need;
    need += powHoldInc;
  }
  return 1;
}

/** Mira el detector en este momento (`y`: a qué altura está la cabeza; `t`, el reloj) y lo apunta en `out`. */
export function readTempo(d: VertDetector, c: VertConfig, y: number, t: number, out: Tempo): Tempo {
  const want = Math.max(0.01, c.req + PERFECT_OVER);
  out.down = d.state === 'down';
  out.depth = Math.max(0, (d.ref - y) / want);
  if (!out.down) {
    out.deepest = out.time = out.hold = 0;
    out.pow = 1;
    out.ready = false;
    return out;
  }
  out.deepest = Math.max(0, (d.ref - d.low) / want);
  // (lo que queda de subida también cuenta: nunca se sube en menos de RISE_MIN; ya subiendo, lo que quede)
  const top = d.upAt(c), left = clamp01((top - y) / Math.max(0.01, top - d.low)), need = c.perfectDur - RISE_MIN * left;
  out.time = need > 0 ? clamp01((t - d.since) / need) : 1;
  out.ready = d.charged && d.ref - d.low >= c.req + PERFECT_OVER && out.time >= 1; // (lo mismo que mira el detector al acabar)
  out.pow = d.pow;
  out.hold = c.power && d.charged ? holdK(d.held, c.powHold, c.powHoldInc) : 0;
  return out;
}

/** Lo que le ha faltado a una repetición para ser perfecta: cm de hondo y segundos. */
export interface Lack {
  cm: number;
  s: number;
}

/** Cómo se dice (vacío, si no ha sido por poco). Nunca las dos cosas a la vez: una que arreglar en la siguiente. */
export function lackText(l: Lack | undefined): string {
  if (!l) return '';
  const cm = Math.ceil(l.cm - 0.05), slow = l.s > 0.02; // (menos de medio milímetro no es que falte)
  if (cm > 0 && !slow) return `${cm} cm más y perfecta`;
  if (slow && cm <= 0) return 'Un poco más despacio';
  return '';
}

/** Las perfectas seguidas: a la tercera (`need`), la bajada siguiente es un terremoto. */
export class PerfectRun {
  /** Las que llevas (0 a 3) y si el terremoto está listo. */
  n = 0;
  armed = false;
  need = QUAKE_RUN;
  reset(): void {
    this.n = 0;
    this.armed = false;
  }
  /** Una repetición. Devuelve si con ella se arma. */
  rep(perfect: boolean): boolean {
    if (this.armed) return false; // (armado, ya no se pierde: falta soltarlo)
    this.n = perfect ? this.n + 1 : 0;
    if (this.n < this.need) return false;
    this.armed = true;
    return true;
  }
  /** Abajo del todo: ¿toca? (y vuelve a empezar) */
  fire(): boolean {
    if (!this.armed) return false;
    this.reset();
    return true;
  }
}
