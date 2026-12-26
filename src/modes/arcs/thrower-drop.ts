/**
 * El robot que lanza un arma, de la caída al salto (pedido del usuario: «que caigan del cielo hasta el suelo justo antes de
 * lanzar sus armas, y que luego den un salto y desaparezcan en el cielo»; antes esperaban a los lados de la pista y, por el
 * paisaje, corrían de espaldas).
 *
 * Todo se cuenta desde que suelta el arma (`rel`, lo que falta), que no lo decide él: el arma sale cuando tiene que salir para llegarte
 * a su hora (al compás, con música). Se le llama `DROP_LEAD` s antes: cae con la garra ya en el puño del arma, que lleva a la espalda;
 * se clava, la desenvaina por encima del hombro y la alza (se ve qué arma es), coge impulso con todo el cuerpo y, justo en `rel` = 0, la
 * suelta (un solo gesto, de la caída al lanzamiento: `lanzar_*`, tests/enemigos/robots-gestos.mjs); lo acaba, se agacha y salta hasta
 * perderse en el cielo.
 * Lógica pura, sin IWSDK (tests/unit/arcs-thrower.test.ts); los robots, src/modes/arcs/throwers.ts.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import type { BladeKind } from './blades.js';

export const DROP = {
  /** De qué altura cae (m) y lo que tarda (s); con prisa (dos armas muy seguidas), no menos de `fallMin`. */
  high: 16,
  fall: 0.8,
  fallMin: 0.4,
  /** Del golpe contra el suelo a soltarla (s; es también el momento de la animación en que la suelta), y con prisa, no menos de `quick`. */
  toss: 0.98,
  quick: 0.62,
  /** A cuánto de caer tira del arma para desenvainarla (s). */
  draw: 0.06,
  /** Ya lanzada: lo que acaba el gesto, lo que se agacha para saltar y lo que tarda en perderse de vista (s). */
  out: 0.34,
  crouch: 0.24,
  up: 0.9,
  /** Hasta dónde salta (m). */
  top: 22,
} as const;
/** Con cuánto tiempo, antes de soltar el arma, se le llama (s). */
export const DROP_LEAD = DROP.fall + DROP.toss;
/** Cómo va cada arma en la garra: lo del taller, del revés (`HOLD` y `PALM`, tests/enemigos/robots-gestos.mjs): el puño, a lo ancho de los
 * dedos; una espada, con el filo hacia donde apunta la garra; el ancla, con su plano de través. Y a cuánto de la muñeca (m). */
export const PALM = 0.145;
const BLADE_HELD = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, -1), new Vector3(0, -1, 0)));
export const HELD: Record<BladeKind, Quaternion> = { spin: BLADE_HELD, wheel: BLADE_HELD, sweep: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI) };
/** Los gestos de su modelo: cada arma, el suyo, de la caída al lanzamiento (y cómo cae con ella a la espalda). */
export const CLIPS = { spin: 'lanzar_helice', wheel: 'lanzar_rueda', sweep: 'lanzar_rasante', fall: 'caer', fallSweep: 'caer_ancla', crouch: 'agacharse', leap: 'saltar' } as const;
/** El salto: sale así de deprisa y la gravedad le frena esto (m/s y m/s²: arriba del todo, a los `up` s). */
const LEAP_G = 18, LEAP_V = DROP.top / DROP.up + (LEAP_G * DROP.up) / 2;

export type DropState = 'away' | 'fall' | 'ground' | 'crouch' | 'leap';
export type DropEvent = '' | 'land' | 'draw' | 'throw' | 'leap' | 'gone';
/** Cuánto pesa cada postura (0 a 1; juntas, siempre 1): cayendo, lanzando, agachado para saltar y saltando. */
export interface DropPose {
  fall: number;
  toss: number;
  crouch: number;
  leap: number;
}

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ramp = (x: number, a: number, b: number): number => clamp((x - a) / (b - a), 0, 1);

export class ThrowerDrop {
  st: DropState = 'away';
  /** Lo que lleva en ese estado (s) y lo que le falta para soltar el arma (s; negativo, ya suelta). */
  t = 0;
  rel = 0;
  /** A qué altura va, desde el suelo (m). */
  y = 0;
  /** Por dónde va el gesto de lanzar (s de su animación: 0, cae; `DROP.toss`, la suelta). */
  toss = 0;
  /** Lo que tarda esta caída (s). */
  private fallT: number = DROP.fall;

  get busy(): boolean {
    return this.st !== 'away';
  }

  /** Lo que tarda como poco en soltarla desde donde va (s): lo que le queda de caída y el gesto, con prisa. */
  get least(): number {
    return !this.busy || this.rel <= 0 ? 0 : (this.st === 'fall' ? this.fallT - this.t : 0) + DROP.quick * (1 - this.toss / DROP.toss);
  }

  /** Que caiga ya, para soltar el arma dentro de `rel` s; falso si está ocupado o no le da tiempo ni con prisa. */
  call(rel: number): boolean {
    if (this.busy || rel < DROP.fallMin + DROP.quick) return false;
    this.st = 'fall';
    this.t = this.toss = 0;
    this.rel = rel;
    this.y = DROP.high;
    this.fallT = clamp(rel - DROP.toss, DROP.fallMin, DROP.fall);
    return true;
  }

  reset(): void {
    this.st = 'away';
    this.t = this.y = this.toss = 0;
  }

  /** Un fotograma. `rel`: lo que falta para soltar el arma (se recalcula en cada uno: el compás manda); ya suelta, nada. */
  step(dt: number, rel?: number): DropEvent {
    if (!this.busy) return '';
    const was = this.rel;
    this.rel = rel !== undefined && was > 0 ? Math.max(0, rel) : was - dt;
    this.t += dt;
    if (this.st === 'fall') {
      // (viene ya deprisa de lo alto y aún coge más)
      const u = this.t / this.fallT;
      this.y = DROP.high * Math.max(0, 1 - u * (0.7 + 0.3 * u));
      if (u < 1) return '';
      this.go('ground', 0);
      return 'land';
    }
    if (this.st === 'ground') {
      const at = this.toss;
      // (el gesto va a llegar a `toss` justo al soltarla —si el arma se retrasa, más despacio; nunca hacia atrás—; suelta, a su paso)
      if (this.rel > 0) this.toss += (DROP.toss - this.toss) * Math.min(1, dt / (this.rel + dt));
      else this.toss = was > 0 ? DROP.toss : this.toss + dt;
      if (was > 0 && this.rel <= 0) return 'throw';
      if (at < DROP.draw && this.toss >= DROP.draw) return 'draw';
      if (this.toss >= DROP.toss + DROP.out) this.go('crouch', 0);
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

  /** Cuánto pesa cada postura ahora (en `out`). */
  pose(out: DropPose): DropPose {
    const t = this.t;
    out.fall = this.st === 'fall' ? 1 : this.st === 'ground' ? 1 - ramp(t, 0, 0.07) : 0;
    out.crouch = this.st === 'crouch' ? ramp(t, 0, 0.13) : this.st === 'leap' ? 1 - ramp(t, 0, 0.1) : 0;
    out.leap = this.st === 'leap' ? ramp(t, 0, 0.1) : 0;
    out.toss = Math.max(0, 1 - out.fall - out.crouch - out.leap);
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
