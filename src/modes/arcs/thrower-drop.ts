/**
 * El robot que lanza una cuchilla, de la caída al salto (pedido del usuario: «que caigan del cielo hasta el suelo justo antes de
 * lanzar sus armas, y que luego den un salto y desaparezcan en el cielo»; antes esperaban a los lados de la pista y, por el
 * paisaje, corrían de espaldas).
 *
 * Todo se cuenta desde que suelta la cuchilla (`rel`, lo que falta), que no lo decide él: la cuchilla sale cuando tiene que salir
 * para llegarte a su hora (al compás, con música). Se le llama `DROP_LEAD` s antes: cae, amortigua con las rodillas, coge impulso
 * con el brazo y, justo en `rel` = 0, la mano la suelta; luego acaba el gesto, se agacha y salta hasta perderse en el cielo.
 * Lógica pura, sin IWSDK (tests/unit/arcs-thrower.test.ts); los robots, src/modes/arcs/throwers.ts.
 */

export const DROP = {
  /** De qué altura cae (m) y lo que tarda (s); con prisa (dos cuchillas muy seguidas), no menos de `fallMin`. */
  high: 16,
  fall: 0.8,
  fallMin: 0.4,
  /** Lo que tarda en levantarse tras caer, con las rodillas dobladas (s). */
  land: 0.34,
  /** Lo que coge impulso con el brazo, como mucho (s). */
  wind: 0.6,
  /** Ya lanzada: lo que acaba el gesto, lo que se agacha para saltar y lo que tarda en perderse de vista (s). */
  after: 0.34,
  crouch: 0.24,
  up: 0.9,
  /** Hasta dónde salta (m). */
  top: 22,
} as const;
/** Con cuánto tiempo, antes de soltar la cuchilla, se le llama (s). */
export const DROP_LEAD = DROP.fall + DROP.land + DROP.wind;
/** A los cuántos segundos del gesto de lanzar (`OverhandThrow`) la mano va más deprisa hacia delante: ahí la suelta. Y lo deprisa
 * que va el gesto después. */
export const TOSS_AT = 0.33;
const TOSS_OUT = 1.5;
/** El salto: sale así de deprisa y la gravedad le frena esto (m/s y m/s²: arriba del todo, a los `up` s). */
const LEAP_G = 18, LEAP_V = DROP.top / DROP.up + (LEAP_G * DROP.up) / 2;

export type DropState = 'away' | 'fall' | 'ground' | 'crouch' | 'leap';
export type DropEvent = '' | 'land' | 'throw' | 'leap' | 'gone';
/** Cuánto pesa cada postura (0 a 1): cayendo, al amortiguar, lanzando, agachado para saltar, saltando y de pie. */
export interface DropPose {
  fall: number;
  land: number;
  toss: number;
  crouch: number;
  leap: number;
  idle: number;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ramp = (x: number, a: number, b: number): number => clamp((x - a) / (b - a), 0, 1);

export class ThrowerDrop {
  st: DropState = 'away';
  /** Lo que lleva en ese estado (s) y lo que le falta para soltar la cuchilla (s; negativo, ya suelta). */
  t = 0;
  rel = 0;
  /** A qué altura va, desde el suelo (m). */
  y = 0;
  /** Por dónde va el gesto de lanzar (s de su animación). */
  toss = 0;
  /** Lo que tarda esta caída (s). */
  private fallT: number = DROP.fall;
  /** Lo que duraba el impulso al empezarlo (s; 0, aún no). */
  private windT = 0;

  get busy(): boolean {
    return this.st !== 'away';
  }

  /** Que caiga ya, para soltar la cuchilla dentro de `rel` s; falso si está ocupado o no le da tiempo ni con prisa. */
  call(rel: number): boolean {
    if (this.busy || rel < DROP.fallMin + 0.2) return false;
    this.st = 'fall';
    this.t = this.toss = this.windT = 0;
    this.rel = rel;
    this.y = DROP.high;
    this.fallT = clamp(rel - DROP.land - DROP.wind, DROP.fallMin, DROP.fall);
    return true;
  }

  reset(): void {
    this.st = 'away';
    this.t = this.y = this.toss = this.windT = 0;
  }

  /** Un fotograma. `rel`: lo que falta para soltar la cuchilla (se recalcula en cada uno: el compás manda); ya suelta, nada. */
  step(dt: number, rel?: number): DropEvent {
    if (!this.busy) return '';
    const was = this.rel;
    this.rel = rel !== undefined && was > 0 ? Math.max(0, rel) : was - dt;
    this.t += dt;
    this.swing(dt);
    if (this.st === 'fall') {
      // (viene ya deprisa de lo alto y aún coge más)
      const u = this.t / this.fallT;
      this.y = DROP.high * Math.max(0, 1 - u * (0.7 + 0.3 * u));
      if (u < 1) return '';
      this.go('ground', 0);
      return 'land';
    }
    if (this.st === 'ground') {
      if (was > 0 && this.rel <= 0) return 'throw';
      if (this.rel <= -DROP.after) this.go('crouch', 0);
      return '';
    }
    if (this.st === 'crouch') {
      if (this.t < DROP.crouch) return '';
      this.go('leap', 0);
      return 'leap';
    }
    this.y = LEAP_V * this.t - (LEAP_G * this.t * this.t) / 2;
    if (this.t < DROP.up) return '';
    this.reset();
    return 'gone';
  }

  private go(st: DropState, y: number): void {
    this.st = st;
    this.t = 0;
    this.y = y;
  }

  // el brazo: coge impulso para llegar a TOSS_AT justo al soltarla (nunca hacia atrás: si la cuchilla se retrasa, aguanta el
  // gesto) y, suelta, lo acaba
  private swing(dt: number): void {
    if (this.rel <= 0) this.toss = Math.max(this.toss, TOSS_AT) + TOSS_OUT * dt;
    else if (this.rel <= DROP.wind) {
      this.windT ||= Math.max(0.15, this.rel);
      this.toss = Math.max(this.toss, TOSS_AT * (1 - this.rel / this.windT));
    }
  }

  /** Cuánto pesa cada postura ahora (en `out`). */
  pose(out: DropPose): DropPose {
    const g = this.st === 'ground', c = this.st === 'crouch', l = this.st === 'leap';
    out.fall = this.st === 'fall' ? 1 : g ? 1 - ramp(this.t, 0, 0.07) : 0;
    out.land = g ? Math.min(ramp(this.t, 0, 0.07), 1 - ramp(this.t, 0.12, DROP.land)) : 0;
    out.toss = this.windT && !l ? (c ? 1 - ramp(this.t, 0, 0.12) : this.st === 'fall' ? 0 : ramp(this.windT - this.rel, 0, 0.16)) : 0;
    out.crouch = c ? ramp(this.t, 0, 0.12) : l ? 1 - ramp(this.t, 0, 0.09) : 0;
    out.leap = l ? ramp(this.t, 0, 0.1) : 0;
    out.idle = Math.max(0, 1 - out.fall - out.land - out.toss - out.crouch - out.leap);
    return out;
  }

  /** Lo que se nota su sombra en el suelo (0 a 1) y lo que se ensancha: crece y se oscurece según cae, y al revés al irse. */
  get shade(): number {
    return this.busy ? Math.max(0, 1 - this.y / 13) ** 2 : 0;
  }
}

/** El lado del que cae el siguiente (−1, izquierda; 1, derecha): si el de antes fue hace poco (`ago`, s), el otro, que no caigan
 * uno encima de otro; si no, al azar. */
export const dropSide = (last: -1 | 0 | 1, ago: number, rnd: () => number): -1 | 1 => (last && ago < 3.2 ? (last > 0 ? -1 : 1) : rnd() < 0.5 ? -1 : 1);
