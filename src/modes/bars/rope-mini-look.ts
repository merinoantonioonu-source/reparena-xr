/**
 * Lo que se ve de los jefes de cada zona de la cuerda (src/modes/bars/rope-boss.ts: el demonio, el cíclope y el yeti): de pie en
 * el cable, por delante de ti (hacia tus pies: tumbado, a la vista), de cara a ti. Llegan de un salto desde lo alto, se echan
 * atrás y lanzan lo suyo (el demonio, fuego; el cíclope, piedras; el yeti, bolas de nieve: las bolas de los jefes de la Travesía,
 * src/style/missile-fx.ts) a tu cara o rasante por encima de ti; mareados, se tambalean con estrellas; al darles, se encogen; y
 * derrotados, caen del cable. Los monstruitos del catálogo, hechos una vez y reutilizados: en plena ronda no se crea nada.
 */
import { Group, Vector3, type Object3D } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Mob } from '../../combat/mob.js';
import { Missile, type MissileKind } from '../../style/missile-fx.js';
import { PAL, vfx } from '../../style/vfx.js';
import { BOSS, type BossKind, type BossState, type RopeBoss } from './rope-boss.js';
import type { RopeCourse } from './rope.js';
import type { LookFrame } from './rope-trials-look.js';

/** Cada jefe del cable: su modelo, su tamaño (m) y lo que lanza. */
const KINDS: Record<Exclude<BossKind, 'dragon'>, { asset: string; nat: number; h: number; ball: MissileKind; size: number }> = {
  demon: { asset: 'foe-demon', nat: 1.62, h: 1.5, ball: 'fire', size: 0.16 },
  cyclops: { asset: 'foe-cyclops', nat: 1.67, h: 1.6, ball: 'meteor', size: 0.16 },
  yeti: { asset: 'foe-yeti', nat: 1.67, h: 1.6, ball: 'snow', size: 0.18 },
};
/** Dónde está: lo que se adelanta por el cable desde donde te para (m). Lo que tarda en caer de su salto al llegar y desde qué alto. */
const AHEAD = 3.5, LAND = 0.7, HIGH = 9;

interface Mini {
  g: Group;
  m: Mob;
  ball: Missile;
  /** De dónde sale lo que lanza (sus manos, al soltarlo). */
  from: Vector3;
}

export class RopeMiniLook {
  readonly root = new Group();
  private minis: Partial<Record<BossKind, Mini>> = {};
  /** El momento de la pelea que ya ha empezado a hacer (para hacer cada gesto una vez). */
  private st: BossState | 'land' = 'off';
  private hitsSeen = -1;
  private last: RopeBoss | null = null;
  private starT = 0;
  /** Lo que se encorva hacia ti (rad). */
  private bow = 0;
  private readonly v = new Vector3();
  private readonly a = new Vector3();
  private readonly aim = new Vector3();

  constructor(parent: Object3D, private readonly track: Object3D, private readonly sparks: (p: Vector3, n: number, c: number) => void, private readonly shake: (k: number) => void = () => {}) {
    parent.add(this.root);
  }

  private mini(k: Exclude<BossKind, 'dragon'>): Mini | null {
    const have = this.minis[k];
    if (have) return have;
    const K = KINDS[k], m = Mob.make(K.asset, K.h / K.nat);
    if (!m) return null;
    const g = new Group(), ball = new Missile({ kind: K.ball, size: K.size });
    g.add(m.model);
    g.visible = false;
    this.track.add(g);
    this.root.add(ball.group);
    return (this.minis[k] = { g, m, ball, from: new Vector3() });
  }

  /** Cada fotograma: el jefe del cable (B; null o el dragón: ninguno), en el recorrido C, con tu cabeza y sus ejes (F), los cables
   * (laneY) y lo que pide la subida (req: la rasante pasa a la altura de tu cabeza arriba). */
  update(dt: number, show: boolean, B: RopeBoss | null, C: RopeCourse | null, F: LookFrame, laneY: number, req: number): void {
    for (const k of Object.keys(this.minis) as BossKind[]) {
      const M = this.minis[k]!;
      if (!show || !B || B.kind !== k || B.st === 'off' || !C) {
        M.g.visible = false;
        M.ball.stop();
      }
    }
    if (!show || !B || B.kind === 'dragon' || B.st === 'off' || !C) return;
    const M = this.mini(B.kind);
    if (!M) return;
    const k = B.t, s = B.at + AHEAD, m = M.m;
    if (B !== this.last) {
      this.last = B;
      this.hitsSeen = B.hits;
      this.st = 'off';
      m.reset();
      m.go('Idle');
    }
    m.update(dt);
    M.ball.update(dt);
    // dónde: en el cable, por delante; al llegar, cae de lo alto y el cable da un bote; derrotado, cae al vacío
    let y = C.y(s) + laneY + 0.02;
    if (B.st === 'intro' && k < LAND) y += HIGH * (1 - (k / LAND) ** 2);
    else if (B.st === 'down') {
      y -= Math.max(0, k - 0.75) ** 2 * 7;
      if (k > 3) {
        M.g.visible = false;
        return;
      }
    }
    M.g.position.set(0, y, -C.h(s));
    M.g.visible = true;
    // de cara a ti (de pie: solo gira a lo ancho), tambaleándose si está mareado y de espaldas al vacío al caer
    M.g.updateMatrixWorld();
    const p = M.g.getWorldPosition(this.v);
    M.g.lookAt(this.a.set(F.head.x, p.y, F.head.z));
    // (encorvado hacia ti, agazapado sobre el cable: derecho, desde abajo solo se le veía la barriga; al armar el golpe se yergue)
    const bow = B.st === 'intro' && k < LAND ? 0 : B.st === 'wind' ? 0.12 : B.st === 'dizzy' || B.st === 'down' ? 0.2 : 0.42;
    this.bow += (bow - this.bow) * Math.min(1, dt * (B.st === 'fly' ? 16 : 5));
    M.g.rotateX(this.bow);
    if (B.st === 'dizzy') {
      M.g.rotateZ(Math.sin(k * 3) * 0.18);
      M.g.rotateX(Math.sin(k * 2.1) * 0.08);
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.45;
        this.sparks(this.a.copy(p).addScaledVector(F.up, 1.8), 6, 0xfff27a);
      }
    } else if (B.st === 'down') M.g.rotateX(-Math.min(1.4, Math.max(0, k - 0.6) * 2.2));
    // lo que hace en cada momento, una vez: cae en el cable y ruge; se echa atrás y lanza (a la cara, con una garra; la rasante, con
    // los dos puños); entre bola y bola, amenaza; y encaja los golpes
    const st = B.st === 'intro' && k >= LAND ? 'land' : B.st;
    if (st !== this.st) {
      this.st = st;
      if (st === 'intro') m.play('Jump', 0.9);
      else if (st === 'land') {
        m.roar(BOSS.intro - LAND - 0.15, true);
        this.shake(1);
        this.a.copy(p);
        vfx().puffs(this.a, 10, 0.4, 0.9, B.kind === 'yeti' ? PAL.snow : PAL.dust, 0.9, 0.5, 2, 0.6);
        SND.stomp(this.a);
        SND.cry(this.a, B.kind, 0.72);
      } else if (st === 'wind') m.strike(B.shot === 'ball' ? 'Attack' : 'Smash', BOSS.wind);
      else if (st === 'fly') SND.whoosh(M.from, 'throw');
      else if (st === 'dizzy') m.go('Idle', 0.55);
      else if (st === 'rest') m.go('Idle', 1.2);
      else if (st === 'down') {
        m.hurt(this.a.copy(F.fwd), 4);
        m.play('Death', 1.1, true);
        this.shake(0.8);
      }
    }
    if (B.hits !== this.hitsSeen) {
      if (this.hitsSeen >= 0 && B.hits > this.hitsSeen && B.st !== 'down') {
        m.hurt(this.a.copy(F.fwd), 3);
        this.shake(0.6);
        SND.cry(p, B.kind, 1.1);
      }
      this.hitsSeen = B.hits;
    }
    const wounds = B.hits / Math.max(1, B.nHits);
    m.feel(0.6 + 0.4 * wounds, B.st === 'wind' ? (k < BOSS.wind - 0.12 ? 'windup' : 'strike') : B.st === 'fly' && k < 0.25 ? 'strike' : B.st === 'dizzy' ? 'dizzy' : B.st === 'down' && k > 0.35 ? 'dead' : '', wounds * 0.85);
    // su bola: crece en sus manos al echarse atrás, vuela a tu cara (o rasante por encima de ti) y sigue de largo
    if (B.st === 'wind') {
      if (!m.body?.hands(M.from, B.shot !== 'ball')) M.from.copy(p).addScaledVector(F.up, 1.2);
      M.from.addScaledVector(F.up, 0.16).lerp(F.head, 0.05);
      M.ball.charge(M.from, k / BOSS.wind);
      this.aim.copy(F.head).addScaledVector(F.up, B.shot === 'ball' ? 0.2 : req + 0.12);
    } else if (B.st === 'fly') {
      const e = Math.min(1.25, k / BOSS.fly);
      this.v.copy(M.from).lerp(this.aim, e);
      if (B.shot === 'sweep' && e > 1) this.v.addScaledVector(F.fwd, -(e - 1) * 10);
      M.ball.fly(this.v, dt, F.head);
    }
  }

  /** La bola ha pasado sin darte (sigue de largo y se apaga) o te ha dado (estalla delante de ti, a más de un metro). */
  dodged(B: RopeBoss): void {
    if (B.kind !== 'dragon') this.minis[B.kind]?.ball.coast(0.4);
  }
  burned(B: RopeBoss, F: LookFrame): void {
    if (B.kind !== 'dragon') this.minis[B.kind]?.ball.hit(this.v.copy(F.head).addScaledVector(F.up, 1.1), true);
  }
  /** Al empezar la ronda: nada a la vista. */
  reset(): void {
    for (const M of Object.values(this.minis)) {
      M!.g.visible = false;
      M!.ball.stop();
    }
    this.hitsSeen = -1;
    this.last = null;
    this.st = 'off';
  }
}
