/**
 * Lo que se ve del jefe de la cuerda (src/modes/bars/rope-boss.ts): el dragón del catálogo (el jefe de los voladores), que llega
 * volando desde lo alto, se queda delante y por encima de ti, se echa atrás y escupe bolas de fuego (las de los jefes de la
 * Travesía: src/style/missile-fx.ts), se marea bajando hasta encima de ti y, derrotado, se va volando. Hecho al empezar y
 * reutilizado: en plena pelea no se crea nada.
 */
import { Group, Vector3, type Object3D } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { FOE_DEF } from '../../combat/foes.js';
import { Mob } from '../../combat/mob.js';
import { Missile } from '../../style/missile-fx.js';
import { PAL, vfx } from '../../style/vfx.js';
import { BOSS, type BossState, type RopeBoss } from './rope-boss.js';
import type { LookFrame } from './rope-trials-look.js';

/** Dónde se queda (respecto a tu cabeza: hacia donde subes y hacia arriba, m) y su tamaño. */
const HOVER = { fwd: 2.5, up: 7 }, DIZZY = { fwd: 1.05, up: 2.7 }, SCALE = 3.2; // (por encima del cable, que sube hacia los pies, y a la vista)

export class RopeBossLook {
  readonly root = new Group();
  private dragon: Group | null = null;
  private m: Mob | null = null;
  private ball: Missile | null = null;
  private readonly pos = new Vector3();
  private readonly to = new Vector3();
  /** De dónde sale el fuego (su boca, al soltarlo). */
  private readonly mouth = new Vector3();
  private readonly aim = new Vector3();
  private readonly v = new Vector3();
  /** El momento de la pelea que ya ha empezado a hacer (para hacer cada gesto una vez), los golpes que ya ha encajado y lo que se
   * echa atrás (−) o adelante (+) con todo el cuerpo. */
  private st: BossState | 'here' = 'off';
  private hitsSeen = 0;
  private rear = 0;
  private starT = 0;

  constructor(parent: Object3D, private readonly sparks: (p: Vector3, n: number, c: number) => void) {
    parent.add(this.root);
    this.root.visible = false;
  }

  private build(): boolean {
    if (this.m) return true;
    const d = FOE_DEF.dragon, m = d && Mob.make(d.asset, d.k);
    if (!d || !m) return false;
    const g = new Group();
    m.model.position.y = -d.h * d.ctr;
    g.add(m.model);
    g.scale.setScalar(SCALE);
    this.root.add(g);
    this.dragon = g;
    this.m = m;
    this.ball = new Missile({ kind: 'fire', size: 0.22 });
    this.root.add(this.ball.group);
    return true;
  }

  /** Cada fotograma: el dragón y su bola, según la pelea (B); F, tu cabeza y sus ejes; `req`, lo que pide la subida (la rasante
   * pasa a la altura de tu cabeza arriba). */
  update(dt: number, show: boolean, B: RopeBoss | null, F: LookFrame, req: number): void {
    if (!show || !B || B.st === 'off' || !this.build()) {
      this.root.visible = false;
      this.ball?.stop();
      this.st = 'off';
      return;
    }
    const D = this.dragon!, m = this.m!, k = B.t;
    this.root.visible = true;
    m.update(dt);
    this.ball!.update(dt);
    // dónde está: llegando desde lo alto; delante y arriba; mareado, encima de ti; derrotado, se va
    const hover = this.v.copy(F.head).addScaledVector(F.fwd, HOVER.fwd).addScaledVector(F.up, HOVER.up);
    if (B.st === 'intro') {
      const e = Math.min(1, k / (BOSS.intro * 0.72)), s = e * e * (3 - 2 * e);
      this.to.copy(F.head).addScaledVector(F.fwd, 30).addScaledVector(F.up, 22).lerp(hover, s);
    } else if (B.st === 'dizzy') {
      this.to.copy(F.head).addScaledVector(F.fwd, DIZZY.fwd).addScaledVector(F.up, DIZZY.up).addScaledVector(F.right, Math.sin(k * 2.2) * 0.4);
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.45;
        this.sparks(this.pos.copy(D.position).addScaledVector(F.up, 0.9), 6, 0xfff27a); // (las estrellas del mareo)
      }
    } else if (B.st === 'down') {
      // (herido: un tirón hacia arriba, se tambalea y se va, echando humo)
      this.to.copy(hover).addScaledVector(F.up, k * 8).addScaledVector(F.fwd, k * 10).addScaledVector(F.right, Math.sin(k * 5) * 1.2);
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.09;
        vfx().puffs(this.pos.copy(D.position), 1, 0.4, 1, PAL.smoke, 0.5, 0.3, 2, 0.4);
      }
      if (k > 3) this.root.visible = false;
    } else this.to.copy(hover).addScaledVector(F.up, B.st === 'wind' ? 0.8 * Math.sin((k / BOSS.wind) * Math.PI) : 0);
    D.position.lerp(this.to, Math.min(1, dt * (B.st === 'intro' ? 20 : B.st === 'down' ? 6 : 3)));
    // lo que hace en cada momento, una vez: llega y ruge, se encabrita y escupe, se tambalea mareado, encaja y se va
    const st = B.st === 'intro' && k > BOSS.intro * 0.62 ? 'here' : B.st;
    if (st !== this.st) {
      const was = this.st;
      this.st = st;
      if (st === 'intro') {
        m.reset();
        m.flap('dragon', 0.75);
        this.hitsSeen = B.hits;
        this.rear = 0;
      } else if (st === 'here') {
        m.roar(0.95);
        SND.cry(D.position, 'dragon', 0.7);
      } else if (st === 'wind') {
        m.flap('dragon', 0.9);
        m.body?.roar(BOSS.wind + 0.3);
      } else if (st === 'fly') {
        m.play('Bite_Front', 1.3);
        SND.whoosh(this.mouth);
      } else if (st === 'dizzy') m.flap('dragon', 0.4);
      else if (st === 'rest') m.flap('dragon', 0.55);
      else if (st === 'down') {
        m.flap('dragon', 1.1);
        m.hurt(F.up, 4);
        SND.cry(D.position, 'dragon', 1.2);
      }
      if (was === 'off' && st !== 'intro') this.hitsSeen = B.hits;
    }
    if (B.hits > this.hitsSeen) {
      this.hitsSeen = B.hits;
      if (B.st !== 'down') {
        m.hurt(F.up, 3);
        D.position.addScaledVector(F.up, 0.9);
        SND.cry(D.position, 'dragon', 1.1);
      }
    }
    const wounds = B.hits / Math.max(1, B.nHits);
    m.feel(0.6 + 0.4 * wounds, B.st === 'wind' ? 'windup' : B.st === 'fly' && k < 0.3 ? 'strike' : B.st === 'dizzy' ? 'dizzy' : B.st === 'down' ? 'stagger' : '', wounds * 0.85);
    // de cara a ti, encabritándose antes de escupir y echándose encima al soltarlo
    D.lookAt(F.head);
    const lean = B.st === 'wind' ? -0.55 * Math.min(1, k / 0.45) : B.st === 'fly' && k < 0.35 ? 0.35 : B.st === 'dizzy' ? 0.15 * Math.sin(k * 2.7) : 0;
    this.rear += (lean - this.rear) * Math.min(1, dt * (B.st === 'fly' ? 18 : 6));
    D.rotateX(this.rear);
    if (B.st === 'dizzy' || B.st === 'down') D.rotateZ(Math.sin(k * (B.st === 'down' ? 7 : 3.1)) * 0.3);
    // su bola: crece en la boca al echarse atrás, vuela a tu cara (o rasante por encima del cable) y sigue de largo
    if (B.st === 'wind') {
      D.updateMatrixWorld();
      if (!m.body?.muzzle(this.mouth)) this.mouth.copy(D.position).lerp(F.head, 0.08);
      this.ball!.charge(this.mouth, k / BOSS.wind);
      // (adónde va: a tu cara; la rasante, a la altura de tu cabeza arriba)
      this.aim.copy(F.head).addScaledVector(F.up, B.shot === 'ball' ? 0.25 : req + 0.12);
    } else if (B.st === 'fly') {
      const e = Math.min(1.25, k / BOSS.fly);
      this.pos.copy(this.mouth).lerp(this.aim, e);
      // (la rasante sigue de largo, por encima de tu cabeza)
      if (B.shot === 'sweep' && e > 1) this.pos.addScaledVector(F.fwd, -(e - 1) * 12);
      this.ball!.fly(this.pos, dt, F.head);
    }
  }

  /** La bola ha pasado sin darte (sigue de largo y se apaga) o te ha dado (estalla delante de ti, a más de un metro). */
  dodged(): void {
    this.ball?.coast(0.4);
  }
  burned(F: LookFrame): void {
    this.ball?.hit(this.v.copy(F.head).addScaledVector(F.up, 1.1), true);
  }
}
