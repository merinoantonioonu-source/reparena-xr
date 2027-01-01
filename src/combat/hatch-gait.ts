/**
 * Cómo anda cada bicho de las trampillas (src/combat/hatch.ts). Antes los tres se deslizaban en línea recta a rachas, con las patas a un
 * ritmo fijo que no casaba con lo que avanzaban. Ahora cada uno lleva su paso, y el paso es lo que lo mueve:
 *  - el **cangrejo** corretea de lado, en zigzag, a arranques cortos, sin dejar de mirarte; entre uno y otro se para con las pinzas en alto;
 *  - la **seta** va a saltos: se agacha, salta, cae y se aplasta; entre salto y salto mira alrededor;
 *  - la **calavera** planea: va en curvas, a impulsos, y se ladea al virar.
 * Todos llegan cuando se les pide: `v` es el paso medio que necesitan (lo que les falta entre el tiempo que les queda); con prisa
 * (`hurry`), menos rodeos y menos paradas. Lógica pura (tests/unit/hatch-foe.test.ts), en metros y segundos.
 */
import type { Vector3 } from 'three';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Lo que el paso mueve del bicho. */
export interface Mover {
  readonly pos: Vector3;
  /** Lo grande que es (1; el jefe, 2,4). */
  readonly s: number;
  rnd: () => number;
}

/** Un paso: se le dice adónde y a qué velocidad media, y mueve a su dueño. */
export interface Gait {
  /** La velocidad de ahora por el suelo (m/s). */
  vx: number;
  vz: number;
  /** En el aire (en pleno salto): no se le puede parar ni empujar a medias. */
  air: boolean;
  /** Dónde va el salto (0 a 1: se agacha hasta 0,25; en el aire hasta 0,75; cae) o −1 si no salta. */
  hop: number;
  /** Acaba de caer de un salto (el polvo y el golpecito). */
  landed: boolean;
  /** Un paso hacia (x, z), que está a `d` m, a `v` m/s de media; `v` 0, parado (acaba el salto que lleve). */
  step(dt: number, x: number, z: number, d: number, v: number, hurry: number): void;
  /** Se olvida del paso que llevaba (lo han tirado, empujado…). */
  reset(): void;
}

export class CrabGait implements Gait {
  vx = 0;
  vz = 0;
  air = false;
  hop = -1;
  landed = false;
  private t = 0;
  private going = false;
  private side: number;
  private a = 0;
  private duty = 0.5;
  private run = 0.4;
  private sp = 0;
  constructor(private m: Mover) {
    this.side = m.rnd() < 0.5 ? -1 : 1;
  }
  step(dt: number, x: number, z: number, d: number, v: number, hurry: number): void {
    const { m } = this;
    this.t -= dt;
    if (this.t <= 0 || (v > 0 && !this.going && hurry > 0.95)) {
      this.going = !this.going && v > 0;
      if (this.going) {
        // (al otro lado casi siempre: así va en zigzag; cuanta más prisa, más de frente)
        if (m.rnd() < 0.8) this.side = -this.side;
        this.a = this.side * lerp(1.1, 0.4, hurry) * (0.82 + 0.3 * m.rnd());
        this.duty = lerp(0.52, 0.95, hurry);
        this.t = this.run = lerp(0.3, 0.62, m.rnd());
      } else this.t = this.run * (1 / this.duty - 1) * (0.7 + 0.6 * m.rnd());
    }
    // (ya encima de su sitio, derecho a él)
    const a = this.a * clamp((d - 0.05) / 0.14, 0, 1), want = this.going && v > 0 ? v / (Math.cos(a) * this.duty) : 0;
    this.sp += (want - this.sp) * Math.min(1, dt * (want > this.sp ? 16 : 24)); // (arranca y se clava en seco)
    const dx = (x - m.pos.x) / (d || 1), dz = (z - m.pos.z) / (d || 1), c = Math.cos(a), s = Math.sin(a), sp = Math.min(this.sp, d / Math.max(dt, 1e-3));
    this.vx = (dx * c + dz * s) * sp;
    this.vz = (dz * c - dx * s) * sp;
    m.pos.x += this.vx * dt;
    m.pos.z += this.vz * dt;
  }
  reset(): void {
    this.sp = this.vx = this.vz = 0;
    this.going = false;
    this.t = 0.15;
  }
}

/** Lo que dura cada parte del salto de la seta (s). */
export const HOP = { crouch: 0.15, air: 0.28, land: 0.14 } as const;

export class HopGait implements Gait {
  vx = 0;
  vz = 0;
  air = false;
  hop = -1;
  landed = false;
  private ph: 'rest' | 'crouch' | 'air' | 'land' = 'rest';
  private t = 0;
  private x0 = 0;
  private z0 = 0;
  private x1 = 0;
  private z1 = 0;
  private h = 0;
  private rest = 0.3;
  constructor(private m: Mover) {}
  step(dt: number, x: number, z: number, d: number, v: number, hurry: number): void {
    const { m } = this, q = Math.sqrt(m.s), C = HOP.crouch * q, A = HOP.air * q, L = HOP.land * q;
    this.landed = false;
    this.t += dt;
    if (this.ph === 'rest') {
      this.vx = this.vz = 0;
      this.hop = -1;
      if (!(v > 0) || this.t < this.rest || d < 0.02) return;
      // (el salto siguiente: más largo cuanto más deprisa va; un poco torcido, que no va en fila)
      const len = Math.min(d, clamp(0.09 + 0.36 * v, 0.1, 0.27) * q), off = (m.rnd() - 0.5) * lerp(0.9, 0.3, hurry) * clamp((d - len) / 0.2, 0, 1), dx = (x - m.pos.x) / d, dz = (z - m.pos.z) / d, c = Math.cos(off), s = Math.sin(off);
      this.x1 = m.pos.x + (dx * c + dz * s) * len;
      this.z1 = m.pos.z + (dz * c - dx * s) * len;
      this.h = (0.03 + 0.28 * len) * (0.85 + 0.3 * m.rnd());
      this.rest = Math.max(0.02, len / v - C - A - L) * (0.75 + 0.5 * m.rnd());
      this.ph = 'crouch';
      this.t = 0;
    }
    if (this.ph === 'crouch') {
      this.hop = 0.25 * Math.min(1, this.t / C);
      if (this.t < C) return;
      this.ph = 'air';
      this.air = true;
      this.t -= C;
      this.x0 = m.pos.x;
      this.z0 = m.pos.z;
    }
    if (this.ph === 'air') {
      const u = Math.min(1, this.t / A);
      this.hop = 0.25 + 0.5 * u;
      this.vx = (this.x1 - this.x0) / A;
      this.vz = (this.z1 - this.z0) / A;
      m.pos.x = lerp(this.x0, this.x1, u);
      m.pos.z = lerp(this.z0, this.z1, u);
      m.pos.y = 4 * this.h * u * (1 - u);
      if (u < 1) return;
      this.ph = 'land';
      this.air = false;
      this.landed = true;
      this.t = 0;
      m.pos.y = 0;
    }
    // (cae y se aplasta)
    this.vx = this.vz = 0;
    this.hop = 0.75 + 0.25 * Math.min(1, this.t / L);
    if (this.t < L) return;
    this.ph = 'rest';
    this.t = 0;
  }
  reset(): void {
    this.ph = 'rest';
    this.t = 0;
    this.rest = 0.25;
    this.air = false;
    this.hop = -1;
    this.vx = this.vz = 0;
  }
}

/** A qué altura flota la calavera (m, sobre lo que ya la levanta su gesto). */
export const SKULL_Y = 0.015;

export class GlideGait implements Gait {
  vx = 0;
  vz = 0;
  air = false;
  hop = -1;
  landed = false;
  private t: number;
  private sp = 0;
  private a = 0;
  constructor(private m: Mover) {
    this.t = m.rnd() * 10;
  }
  step(dt: number, x: number, z: number, d: number, v: number, hurry: number): void {
    const { m } = this;
    this.t += dt;
    // (en eses amplias, a impulsos: cada uno, un tirón y se deja ir)
    const near = clamp((d - 0.04) / 0.22, 0, 1), want = Math.sin(this.t * 2.5) * lerp(1.0, 0.45, hurry) * near, pulse = Math.max(0, Math.sin(this.t * 3.7)) ** 2;
    this.a += (want - this.a) * Math.min(1, dt * 6);
    const sp = v > 0 ? (v / Math.max(0.55, Math.cos(this.a) * 0.9)) * (0.55 + 0.9 * pulse) : 0;
    this.sp += (sp - this.sp) * Math.min(1, dt * 7);
    const dx = (x - m.pos.x) / (d || 1), dz = (z - m.pos.z) / (d || 1), c = Math.cos(this.a), s = Math.sin(this.a), q = Math.min(this.sp, d / Math.max(dt, 1e-3));
    this.vx = (dx * c + dz * s) * q;
    this.vz = (dz * c - dx * s) * q;
    m.pos.x += this.vx * dt;
    m.pos.z += this.vz * dt;
    m.pos.y = SKULL_Y * (1 + 0.8 * Math.sin(this.t * 2.9)) * m.s;
  }
  reset(): void {
    this.sp = this.vx = this.vz = 0;
  }
}

/** El paso de cada uno. */
export const gaitOf = (beast: string, m: Mover): Gait => (beast === 'mushroom' ? new HopGait(m) : beast === 'skull' ? new GlideGait(m) : new CrabGait(m));
