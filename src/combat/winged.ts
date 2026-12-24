/**
 * Un volador suelto en el aire, fuera de las compuertas (el combate en el cielo del parapente, la Travesía volando y el río): cómo se mueve
 * su cuerpo según lo que hace. Dónde está lo dice quien lo saca (`g.position`, su centro); aquí, hacia dónde mira, cómo se ladea en las
 * curvas, cómo se encabrita y ruge antes de atacar, cómo pica con las alas recogidas, cómo encaja un golpe y cómo cae, dando tumbos y
 * echando humo. Antes iban siempre derechos, mirando al frente como en un tiovivo, y al caer giraban como un molinillo.
 *
 * Todo en los ejes del grupo que los lleva (el cielo del parapente gira y se inclina entero); lo que se ve en el aire (humo, chispas), en
 * el mundo.
 */
import { Group, Vector3 } from '@iwsdk/core';
import { PAL, vfx, type Pal } from '../style/vfx.js';
import { FOE_DEF } from './foes.js';
import { Mob } from './mob.js';

/** Lo que hace: llega, espera su turno, se encabrita, se lanza, vuelve a su sitio, cae o se va. */
export type Air = 'in' | 'hold' | 'wind' | 'strike' | 'back' | 'fall' | 'leave';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ease = (x: number): number => x * x * (3 - 2 * x);
const TAU = Math.PI * 2;
/** Lo que se le junta en la boca antes de escupir. */
const SPIT: Record<string, Pal> = { cthulhu: PAL.plasma, dragon: PAL.fire };

export class Winged {
  /** Donde lo pone quien lo saca (su centro) y hacia donde mira (+z). */
  readonly g = new Group();
  /** Lo que se echa atrás, tiembla y retrocede al encajar un golpe (dentro de `g`). */
  private readonly body = new Group();
  private readonly mob: Mob;
  private st: Air | '' = '';
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private fresh = true;
  private bit = false;
  private smokeT = 0;
  /** Los tumbos al caer (rad/s en cada eje) y el retroceso del golpe (m, y su velocidad). */
  private readonly tumble = new Vector3();
  private readonly kick = new Vector3();
  private readonly kickV = new Vector3();
  private readonly last = new Vector3();
  private readonly vel = new Vector3();
  private readonly v = new Vector3();

  private constructor(readonly kind: string, readonly size: number, mob: Mob) {
    this.mob = mob;
    this.body.add(mob.model);
    this.g.add(this.body);
    this.g.rotation.order = 'YXZ';
    this.g.visible = false;
  }

  /** Uno de esta especie, de `size` m de alto (o null si su modelo aún no ha cargado). */
  static make(kind: string, size: number): Winged | null {
    const d = FOE_DEF[kind], mob = Mob.flyer(kind, d.asset, size / (d.h / d.k));
    return mob && new Winged(kind, size, mob);
  }

  /** De dónde sale la diana (sus huesos). */
  get root(): Mob['model'] {
    return this.mob.model;
  }

  /** Sale otra vez: como nuevo. */
  reset(): void {
    this.st = '';
    this.fresh = true;
    this.kick.set(0, 0, 0);
    this.kickV.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.g.scale.setScalar(1);
    this.mob.reset();
    this.mob.flap(this.kind, 0.92 + Math.random() * 0.16);
  }

  /** Le dan: `dir`, hacia dónde iba el golpe (en el mundo), con qué fuerza y dónde. */
  hurt(dir: Vector3, power = 1, at: Vector3 | null = null): void {
    this.mob.hurt(dir, power, at);
    // (retrocede: el cuerpo entero, no solo el gesto)
    this.kickV.z -= this.size * (2.2 + 0.8 * Math.min(4, power));
    this.kickV.y += this.size * 0.6;
  }

  /** Dónde tiene la boca (en el mundo: de donde sale lo que escupe). */
  muzzle(out: Vector3): Vector3 {
    return this.mob.body?.muzzle(out) ? out : this.g.getWorldPosition(out);
  }

  /** Un fotograma. `st`, lo que hace, y `t`, lo que lleva en ello (s); `windT`, lo que dura encabritarse; `to`, hacia dónde estás tú
   * (en los ejes de `g.parent`, sin normalizar); `v`, hacia dónde va si se lanza (null: hacia ti); `spits`, si escupe en vez de lanzarse;
   * `rage`, lo furioso que está; `wounds`, lo herido (0 a 1); `eta`, lo que le falta para llegar a ti (s, lanzado). */
  step(dt: number, st: Air, t: number, windT: number, to: Vector3, dive: Vector3 | null, spits: boolean, rage: number, wounds: number, eta: number): void {
    const G = this.g, B = this.mob.body, was = this.st;
    // a qué velocidad va de lado, en sus ejes (para ladearse)
    if (this.fresh) {
      this.vel.set(0, 0, 0);
      this.last.copy(G.position);
    } else if (dt > 0) {
      this.v.copy(G.position).sub(this.last).divideScalar(dt);
      // (un salto de sitio no es una velocidad)
      if (this.v.lengthSq() < 3600) this.vel.lerp(this.v, Math.min(1, dt * 5));
      this.last.copy(G.position);
    }
    if (st !== was) {
      this.st = st;
      this.bit = false;
      if (st === 'wind') {
        B?.roar(Math.min(1, windT * 0.75));
        this.mob.flap(this.kind, 1.5);
        // (el que escupe, con el cuerpo entero: se echa atrás, aguanta y lo suelta hacia delante)
        if (spits) this.mob.strike('Attack', windT);
      } else if (st === 'strike') this.mob.flap(this.kind, 1.9);
      else if (st === 'fall') {
        this.mob.play('Death', 1.2, true);
        this.tumble.set(3 + Math.random() * 3, (Math.random() - 0.5) * 3, (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3));
        this.smokeT = 0;
      } else if (was === 'wind' || was === 'strike') this.mob.flap(this.kind);
    }
    if (st === 'fall') {
      // derribado: tumbos que se van frenando, humo y las alas muertas
      this.mob.feel(0, 'dead', 0.95);
      G.rotateX(this.tumble.x * dt);
      G.rotateY(this.tumble.y * dt);
      G.rotateZ(this.tumble.z * dt);
      this.smokeT -= dt;
      if (this.smokeT <= 0 && dt > 0) {
        this.smokeT = 0.09;
        vfx().puffs(G.getWorldPosition(this.v), 1, this.size * 0.28, 1, PAL.smoke, this.size * 0.2, 0.2, 2.2, 0.45);
      }
      this.settle(dt, 0, 0);
      this.mob.update(dt);
      return;
    }
    // hacia dónde mira: a ti; lanzado, hacia donde va; yéndose, hacia donde vuela
    const D = st === 'strike' && dive ? dive : st === 'leave' ? this.vel : to, h = Math.hypot(D.x, D.z);
    const wy = h > 1e-3 ? Math.atan2(D.x, D.z) : this.yaw, full = -Math.atan2(D.y, Math.max(0.05, h));
    // (encabritado, el morro arriba; lanzado, de cabeza; esperando, el cuerpo a medias y la cabeza hace el resto)
    const e = st === 'wind' ? ease(clamp(t / (windT * 0.45), 0, 1)) * (1 - ease(clamp((t - windT + 0.16) / 0.16, 0, 1)) * 1.5) : 0;
    const wp = st === 'strike' ? full : full * 0.7 - 0.55 * e;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), side = this.vel.x * c - this.vel.z * s;
    const wr = clamp(-side * 0.055, -0.6, 0.6);
    let dy = wy - this.yaw;
    dy -= TAU * Math.round(dy / TAU);
    if (this.fresh) {
      this.yaw = wy;
      this.pitch = wp;
      this.roll = 0;
      this.fresh = false;
    } else {
      const k = 1 - Math.exp(-dt * (st === 'strike' ? 14 : 6));
      this.yaw += dy * k;
      this.pitch += (wp - this.pitch) * (1 - Math.exp(-dt * (st === 'strike' || st === 'wind' ? 11 : 6)));
      this.roll += (wr - this.roll) * (1 - Math.exp(-dt * 5));
    }
    G.rotation.set(this.pitch, this.yaw, this.roll);
    // el que se lanza: la dentellada, justo al llegar
    if (st === 'strike' && !this.bit && eta < 0.42) {
      this.bit = true;
      this.mob.strike('Bite_Front', Math.max(0.1, eta));
    }
    if (st === 'wind' && spits && dt > 0) {
      // (se le va juntando en la boca lo que va a escupir)
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.05;
        const k = clamp(t / windT, 0, 1);
        vfx().flames(this.muzzle(this.v), 1, this.size * (0.08 + 0.16 * k), 0.22, SPIT[this.kind] ?? PAL.fire, this.size * 0.06, 0, 0.9);
      }
    }
    this.mob.feel(st === 'wind' || st === 'strike' ? 1 : rage, st === 'wind' ? 'windup' : st === 'strike' ? 'strike' : '', wounds);
    this.settle(dt, -0.32 * this.size * e, 0.14 * this.size * e);
    this.mob.update(dt);
  }

  // el cuerpo dentro de su sitio: lo que se echa atrás y arriba, y el retroceso del golpe, que vuelve como un muelle
  private settle(dt: number, back: number, up: number): void {
    const w = 11, K = this.kick, V = this.kickV;
    for (const a of ['y', 'z'] as const) {
      V[a] += (-w * w * K[a] - 2 * 0.45 * w * V[a]) * Math.min(dt, 0.04);
      K[a] += V[a] * Math.min(dt, 0.04);
    }
    this.body.position.set(0, up + K.y, back + K.z);
  }

  /** Reventado en el aire: chispas, humo y trocitos (del color de `pal`). */
  burst(big = 1): void {
    const at = this.g.getWorldPosition(this.v), k = this.size * big;
    vfx().puffs(at, 5, k * 0.45, 0.9, PAL.smoke, k * 0.35, 0.4, 2.4, 0.5);
    vfx().flames(at, 5, k * 0.32, 0.35, PAL.fire, k * 0.3, 0.3, 0.8);
    vfx().bits(at, 12, k * 0.05, k * 3.2, 0.9, PAL.debris, 1, 0.9);
  }
}
