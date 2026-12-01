/**
 * Las paradas en las azoteas del vuelo de pie sobre el mapa (elegidas por el usuario con la propuesta recomendada: «el
 * combustible se gasta despacio; de vez en cuando se marca una azotea con un helipuerto de luz; aterrizas en ella y haces una
 * tanda corta —flexiones, burpees o sentadillas con salto— para repostar; despegas con un salto»). Así se alterna el vuelo
 * (sentadillas: cardio) con fuerza en el suelo.
 *
 * - **El combustible** se gasta volando (`ROOF.drain`); por debajo de `padAt`, sale un **helipuerto** por delante (su altura
 *   la mide quien pinta el mapa: lo más alto que haya debajo, una azotea o el suelo). Vacío, los aletazos suben la mitad (nunca
 *   te caes).
 * - **Aterrizar**: pasar por encima, cerca y bajo (`padR`, `padH`): te posas en él y el vuelo se para.
 * - **La tanda**, por turnos: `push` (flexiones: al suelo, cada bajada y subida de la cabeza), `burpee` (al suelo y otra vez de
 *   pie) y `jsquat` (sentadilla y salto). Hecha, el depósito se llena y unos puntos; **un salto, y despegas**.
 * - Un helipuerto que se queda muy atrás (o tras `padLife` s sin llegar) sale otra vez por delante.
 *
 * Lógica pura (sin IWSDK): la cabeza (su altura en la sala) y dónde va el vuelo (m, en el marco del mapa: x oeste, z norte).
 */

export type RoofKind = 'push' | 'burpee' | 'jsquat';

/** Los números de las paradas. */
export const ROOF = {
  /** El combustible: lo que se gasta por segundo volando (lleno, en `1 / drain` s), cuándo sale el helipuerto y con cuánto
   * los aletazos suben a medias. */
  drain: 1 / 240, padAt: 0.35, empty: 0.02,
  /** El helipuerto: a cuánto sale por delante (s de vuelo, entre estos m), lo que se tuerce (rad), su radio para posarse
   * (m), lo alto que puedes ir sobre él para posarte (m), a cuánto se da por perdido (m) y en cuánto (s); la altura de los
   * ojos posado (m sobre él) y lo que tarda en posarte (s). */
  padAheadT: 25, padAhead: [450, 1600] as const, padBend: 0.35, padR: 35, padH: 70, padLost: 2500, padLife: 240, eye: 3, landT: 1.5,
  /** Las tandas: cuántas de cada una y sus puntos al acabar. */
  sets: { push: 10, burpee: 5, jsquat: 10 } as Record<RoofKind, number>,
  order: ['push', 'burpee', 'jsquat'] as RoofKind[],
  pts: 300,
  /** Al suelo: por debajo de esto (m sobre el suelo de la sala); de pie, a menos de `upTol` de tu altura de pie; la flexión,
   * lo que baja y sube la cabeza (m); el salto, lo que sube sobre tu altura de pie (m) y lo deprisa (m/s). */
  lowY: 0.7, upTol: 0.15, pushNeed: 0.08, jumpH: 0.06, jumpV: 0.6,
} as const;

/** Lo que ha pasado en este fotograma (para avisos y sonido). */
export interface RoofEv {
  /** Ha salido un helipuerto, te has posado, una más de la tanda, tanda hecha, has despegado. */
  pad: boolean;
  landed: boolean;
  count: boolean;
  done: boolean;
  takeoff: boolean;
}

export class RoofStop {
  fuel = 1;
  /** El helipuerto (m: x, z; y, su altura —NaN sin medir—; `on`, si hay). */
  readonly pad = { x: 0, z: 0, y: NaN, on: false };
  /** En qué va: volando, posándose, la tanda, esperando el salto para despegar. */
  phase: 'fly' | 'land' | 'set' | 'go' = 'fly';
  /** La tanda de ahora: cuál, cuántas llevas y cuántas son. */
  kind: RoofKind = 'push';
  n = 0;
  of = 0;
  /** Cuántas paradas llevas (la siguiente, la otra tanda). */
  stops = 0;
  readonly ev: RoofEv = { pad: false, landed: false, count: false, done: false, takeoff: false };
  private padT = 0;
  private landT = 0;
  /** De dónde te posas (para posarte suave). */
  private readonly from = { x: 0, z: 0, alt: 0 };
  // la cabeza: echado, abajo en la flexión, lo más alto en plancha, de cuclillas; su velocidad hacia arriba
  private low = false;
  private pushDown = false;
  private top = 0;
  private bottom = 0;
  private squat = false;
  private lastY = NaN;
  private vy = 0;

  constructor(private readonly rnd: () => number = Math.random) {}

  reset(): void {
    this.fuel = 1;
    this.pad.on = false;
    this.pad.y = NaN;
    this.phase = 'fly';
    this.n = this.of = this.stops = 0;
    this.kind = ROOF.order[0];
    this.lastY = NaN;
    this.vy = 0;
    this.low = this.pushDown = this.squat = false;
  }

  /** ¿Posado (el vuelo, quieto en el helipuerto)? */
  get grounded(): boolean {
    return this.phase !== 'fly';
  }
  /** Lo que suben los aletazos (vacío, la mitad). */
  get power(): number {
    return this.fuel > ROOF.empty ? 1 : 0.5;
  }

  /**
   * Un fotograma: `live` (jugando), dónde va el vuelo (`f`: x, z, alt, heading, speed; posado, este lo mueve a su sitio), la
   * cabeza (m sobre el suelo de la sala), tu altura de pie y lo que baja la sentadilla honda (m).
   */
  step(dt: number, live: boolean, f: { x: number; z: number; alt: number; heading: number; speed: number }, hy: number, ref: number, deep: number): RoofEv {
    const E = this.ev, P = this.pad;
    E.pad = E.landed = E.count = E.done = E.takeoff = false;
    if (!Number.isNaN(this.lastY) && dt > 0) this.vy += ((hy - this.lastY) / dt - this.vy) * Math.min(1, dt / 0.05);
    this.lastY = hy;
    if (!live) return E;
    if (this.phase === 'fly') {
      this.fuel = Math.max(0, this.fuel - ROOF.drain * dt);
      // el helipuerto: sale por delante cuando queda poco; si se queda muy atrás (o tardas mucho), sale otro
      this.padT += dt;
      const d = P.on ? Math.hypot(P.x - f.x, P.z - f.z) : 0;
      if (this.fuel < ROOF.padAt && (!P.on || d > ROOF.padLost || this.padT > ROOF.padLife)) this.place(f);
      // posarse: encima, cerca y bajo
      if (P.on && !Number.isNaN(P.y) && d < ROOF.padR && f.alt - P.y < ROOF.padH && f.alt >= P.y - 2) {
        this.phase = 'land';
        this.landT = 0;
        this.from.x = f.x;
        this.from.z = f.z;
        this.from.alt = f.alt;
        E.landed = true;
      }
      return E;
    }
    if (this.phase === 'land') {
      // posándote, suave, hasta el centro del helipuerto (a la altura de tus ojos)
      this.landT += dt;
      const k = Math.min(1, this.landT / ROOF.landT), e = k * k * (3 - 2 * k);
      f.x = this.from.x + (P.x - this.from.x) * e;
      f.z = this.from.z + (P.z - this.from.z) * e;
      f.alt = this.from.alt + (P.y + ROOF.eye - this.from.alt) * e;
      f.speed = 0;
      if (k >= 1) {
        this.phase = 'set';
        this.kind = ROOF.order[this.stops % ROOF.order.length];
        this.n = 0;
        this.of = ROOF.sets[this.kind];
        this.low = this.pushDown = this.squat = false;
        this.top = hy;
      }
      return E;
    }
    f.speed = 0;
    if (this.phase === 'set') {
      if (this.counts(hy, ref, deep)) {
        this.n++;
        E.count = true;
        if (this.n >= this.of) {
          this.phase = 'go';
          this.fuel = 1;
          this.stops++;
          P.on = false;
          E.done = true;
        }
      }
      return E;
    }
    // esperando el salto para despegar (de pie y saltando)
    if (hy - ref > ROOF.jumpH && this.vy > ROOF.jumpV) {
      this.phase = 'fly';
      this.padT = 0;
      E.takeoff = true;
    }
    return E;
  }

  // ¿una más de la tanda? (flexiones: en el suelo, la cabeza baja y vuelve a subir; burpees: al suelo y de pie; sentadillas
  // con salto: abajo y un salto)
  private counts(hy: number, ref: number, deep: number): boolean {
    const K = ROOF;
    if (this.kind === 'push') {
      // (en el suelo: cada vez que la cabeza baja `pushNeed` desde lo más alto y vuelve a subir otro tanto desde lo más bajo)
      if (hy > K.lowY) {
        this.low = false;
        return false;
      }
      if (!this.low) {
        this.low = true;
        this.pushDown = false;
        this.top = hy;
      }
      if (!this.pushDown) {
        this.top = Math.max(this.top, hy);
        if (hy < this.top - K.pushNeed) {
          this.pushDown = true;
          this.bottom = hy;
        }
        return false;
      }
      this.bottom = Math.min(this.bottom, hy);
      if (hy > this.bottom + K.pushNeed) {
        this.pushDown = false;
        this.top = hy;
        return true;
      }
      return false;
    }
    if (this.kind === 'burpee') {
      if (hy < K.lowY) this.low = true;
      else if (this.low && hy > ref - K.upTol) {
        this.low = false;
        return true;
      }
      return false;
    }
    // sentadilla con salto
    if (ref - hy > deep * 0.6) this.squat = true;
    else if (this.squat && hy - ref > K.jumpH && this.vy > K.jumpV) {
      this.squat = false;
      return true;
    }
    return false;
  }

  // el helipuerto, por delante (algo a un lado), a la espera de que se mida su altura
  private place(f: { x: number; z: number; heading: number; speed: number }): void {
    const P = this.pad, d = Math.min(ROOF.padAhead[1], Math.max(ROOF.padAhead[0], f.speed * ROOF.padAheadT)), a = f.heading + (this.rnd() * 2 - 1) * ROOF.padBend;
    P.x = f.x - Math.sin(a) * d;
    P.z = f.z - Math.cos(a) * d;
    P.y = NaN;
    P.on = true;
    this.padT = 0;
    this.ev.pad = true;
  }

  /** Al volver a anclar el mapa (`MapFlight.reanchor`): el helipuerto, respecto al ancla nueva. */
  shift(dx: number, dz: number): void {
    this.pad.x -= dx;
    this.pad.z -= dz;
    this.pad.y = NaN;
  }
}
