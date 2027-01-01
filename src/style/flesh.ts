/**
 * El cuerpo vivo de los enemigos (pedido del usuario: «dieras más realismo a los enemigos, tanto en aspecto como en movimiento. Ahora
 * parecen todos muñecos articulados muy simples»). Encima de sus animaciones, cada fotograma:
 *  - te miran: la cabeza (y el tronco) se giran hacia tus ojos, con su límite, y los ojos hacen el resto, a saltitos, como los de verdad;
 *  - pesan: se inclinan al arrancar, al frenar y al girar; lo que cuelga (orejas, antenas, rabo, tentáculos) va detrás, con su muelle;
 *  - pisan: el pie que toca el suelo se queda donde pisó (src/style/feet.ts), y los heridos cojean;
 *  - respiran, más deprisa cuanto más furiosos; parpadean; y, con rabia, tiemblan y entornan los ojos, que se encienden;
 *  - encajan: el disparo les echa el cuerpo hacia donde iba, les cierra los ojos y les deja la carne quemada justo donde les dio;
 *  - los robots, en vez de respirar, vibran con su motor; giran la cabeza a velocidad fija y se paran en seco; y sus luces, que se avivan
 *    con la rabia, parpadean al recibir y al apagarse;
 *  - de cerca se ve su versión entera y, de lejos, la ligera (los que más cerca están, `NEAR_MAX`).
 *
 * Se engancha solo: el cómic (src/style/comic.ts), al preparar un modelo esculpido (`piel:…`), llama a `embody`. Lo que cambia de uno a
 * otro (furia, heridas, mirada) viaja en un hueso de más de su esqueleto (`estado`): todos los de una especie comparten material y nada
 * se compila ni se copia en plena partida. Quien los mueve puede decirles cosas (`fleshOf(modelo)`): `rage`, `roar`, `hit`…; sin decirles
 * nada, lo demás funciona igual. Aquí no hay nada de IWSDK: el sistema que los hace vivir es src/style/flesh-system.ts.
 */
import { AdditiveBlending, Bone, MathUtils, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';
import type { Material, Mesh, Object3D, SkinnedMesh } from 'three';
import { Feet, legsOf } from './feet.js';
import { HIDES, hideBones } from './hide.js';

const clamp = MathUtils.clamp, TAU = Math.PI * 2;
/** A cuántos metros se ve el modelo entero (y a cuántos vuelve al ligero) y cuántos a la vez, como mucho. */
export const NEAR_IN = 3.8, NEAR_OUT = 4.6, NEAR_MAX = 5;

/** Un hueso que se retoca encima de la animación: se guarda cómo lo dejó ella, para no sumar retoque sobre retoque. */
class Joint {
  private readonly q0 = new Quaternion();
  private readonly q1 = new Quaternion();
  private readonly p0 = new Vector3();
  private readonly p1 = new Vector3();
  private fresh = true;
  constructor(readonly b: Object3D) {}
  /** Lo devuelve a como lo dejó la animación (si esta no lo ha movido desde la última vez, quita el retoque). */
  begin(): void {
    const { quaternion: q, position: p } = this.b;
    if (this.fresh || !(q.x === this.q1.x && q.y === this.q1.y && q.z === this.q1.z && q.w === this.q1.w)) this.q0.copy(q);
    else q.copy(this.q0);
    if (this.fresh || !p.equals(this.p1)) this.p0.copy(p);
    else p.copy(this.p0);
    this.fresh = false;
  }
  end(): void {
    this.q1.copy(this.b.quaternion);
    this.p1.copy(this.b.position);
  }
}

const _q = new Quaternion(), _p = new Quaternion(), _r = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _m = new Matrix4(), _e = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };

/** Un muelle: llega a donde se le pide pasándose un poco (w, lo rápido; z, lo que se frena: 1, sin pasarse). */
class Spring {
  x = 0;
  v = 0;
  step(to: number, w: number, z: number, dt: number): number {
    this.v += (w * w * (to - this.x) - 2 * z * w * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
  /** Un motor (los robots): quieto hasta que se le desvía `gap`; entonces, a velocidad fija hasta dar con ello, y se para en seco. */
  drive(to: number, speed: number, gap: number, dt: number): number {
    const d = to - this.x, s = speed * dt;
    if (Math.abs(d) > gap) this.v = 1;
    if (this.v) {
      if (Math.abs(d) <= s) this.v = 0;
      this.x = Math.abs(d) <= s ? to : this.x + Math.sign(d) * s;
    }
    return this.x;
  }
}

/** Hasta dónde se deja llevar lo que cuelga (rad en su primer hueso: hacia atrás o arriba, hacia delante o abajo, y a los lados): sin
 * tope, al frenar en seco los tentáculos se metían en su propia boca y el rabo, en la espalda. */
export const SWAY = {
  tail: [0.16, 0.4, 0.22], // (el rabo)
  neck: [0.4, 0.06, 0.3], // (las vértebras que le cuelgan a la calavera: hacia delante están las mandíbulas)
  ear: [0.3, 0.3, 0.3],
  ant: [0.6, 0.6, 0.6],
  ten: [0.05, 0.5, 0.14], // (los tentáculos: hacia atrás está la barriga)
} as const;
/** Un tope blando: sigue a x y, cuanto más se acerca al tope, menos (nunca lo pasa). */
export const ease = (x: number, up: number, down: number): number => (x > 0 ? (x * up) / (x + up) : (x * down) / (down - x));

/** Los huesos de cada familia de modelos, por lo que son (nombres tal como los deja Three al cargarlos: sin puntos). */
const RIG = {
  spine: [/^(Abdomen|spine|spine_01|Spine)$/, /^(Torso|chest|spine_02|Spine1|Torso)$/, /^(spine_03|Spine2|Shoulders)$/], neck: /^(Neck|neck|neck_01)$/, head: /^(Head|head)$/,
};

/** Lo grande que es cada especie (m, en su modelo: lo más largo de su caja). */
const SPAN = new Map<string, number>();
function spanOf(kind: string, m: SkinnedMesh): number {
  let s = SPAN.get(kind);
  if (s === undefined) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!;
    SPAN.set(kind, (s = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)));
  }
  return s;
}
/** Lo que sobresale la cara por delante del hueso de la cabeza, de cada especie (m, en su modelo). */
const SNOUT = new Map<string, number>();
function snoutOf(kind: string, m: SkinnedMesh, fz: number): number {
  const have = SNOUT.get(kind);
  if (have !== undefined) return have;
  const { position: P, skinIndex: I, skinWeight: W } = m.geometry.attributes, B = m.skeleton.bones, at = B.findIndex((b) => RIG.head.test(b.name)), on = B.map((b) => /^(Head[23]?|head|Jaw|jaw|Mouth)$/.test(b.name));
  let out = 0;
  if (at >= 0 && P && I && W) {
    const z0 = _m.copy(m.skeleton.boneInverses[at]).invert().elements[14] * fz;
    for (let i = 0; i < P.count; i++) if (on[I.getX(i)] && W.getX(i) > 0.5) out = Math.max(out, _v.fromBufferAttribute(P, i).applyMatrix4(m.bindMatrix).z * fz - z0);
  }
  SNOUT.set(kind, out);
  return out;
}

export type Act = '' | 'run' | 'windup' | 'strike' | 'roar' | 'stagger' | 'dizzy' | 'dead';

export class Flesh {
  /** Lo que se le dice: furia (0 a 1), lo herido que está (0 a 1), lo que hace, y la velocidad del suelo que pisa, si se mueve (m/s, en
   * el mundo: en la Travesía el sendero viene hacia ti y él solo anda lo suyo). */
  rage = 0;
  wounds = 0;
  act: Act = '';
  /** Lo que le brillan los ojos (0,35 de serie; más de 1, encendidos en la oscuridad). */
  glow = 0.35;
  readonly ground = new Vector3();
  /** Puede clavar los pies en el suelo (no, en plena voltereta); y lo que cojea ahora (se vence a un lado: + a su izquierda). */
  grip = true;
  limp = 0;
  /** Sus piernas (null, si no tiene). */
  readonly feet: Feet | null = null;
  /** No mira a nadie (muerto, o si quien lo mueve lo lleva a su aire). */
  blind = false;
  /** Acaba de plantar un pie: hacia dónde estaba (para el polvo y el golpe en el suelo). */
  seen = 0;
  dist = 99;
  near = false;
  /** Su cabeza y lo que le sobresale la cara por delante de ella (m, en su modelo): para no meterse en la tuya al golpear. */
  readonly head: Object3D | null;
  readonly snout: number;
  /** Lo grande que es (m, en su modelo): un jefe se ve entero desde más lejos. */
  readonly span: number;

  /** Lo que le asoma el morro por delante del hueso de la boca (m, en su modelo). */
  private lip = 0;
  /** Sus manos (la izquierda y la derecha), si las tiene. */
  private readonly palms: Object3D[] = [];
  /** Las manos (y los codos de las máquinas), para no metértelas en los ojos al pegar (src/combat/enemies.ts: room). */
  readonly arms: Object3D[] = [];
  private readonly data: Bone;
  private readonly joints: Joint[] = [];
  private readonly by = new Map<string, Joint>();
  private readonly lids: { j: Joint; k: number }[] = [];
  private readonly bend: { j: Joint; k: number }[] = [];
  private readonly chest: Joint | null;
  private readonly headJ: Joint | null;
  private readonly mouth: Joint | null;
  private readonly shutQ = new Quaternion();
  private readonly chains: { j: Joint[]; soft: number; ph: number; sway: readonly [number, number, number]; skirt: number }[] = [];
  private readonly mob: boolean;
  /** Una máquina (los robots) y los huesos de los halos de sus luces; lo que lleva apagándose (s). */
  private readonly machine: boolean;
  private readonly lamps: Bone[] = [];
  private off = 0;
  /** 1 si su modelo mira a +z, −1 si a −z. */
  private readonly fz: number;
  private eyeY: number;
  private readonly id = Math.random();
  // lo que se mueve: la mirada, el peso, los muelles, el golpe
  private readonly yaw = new Spring();
  private readonly pitch = new Spring();
  private readonly leanX = new Spring();
  private readonly leanZ = new Spring();
  private readonly hitX = new Spring();
  private readonly hitZ = new Spring();
  private readonly hitY = new Spring();
  private readonly lagX = new Spring();
  private readonly lagY = new Spring();
  private readonly pos = new Vector3(NaN, 0, 0);
  private readonly vel = new Vector3();
  private readonly acc = new Vector3();
  private head0 = NaN;
  private turn = 0;
  private t: number;
  private blinkT: number;
  private blink = 0;
  private gazeT = 0;
  private readonly gaze = { x: 0, y: 0, dx: 0, dy: 0 };
  private roarT = 0;
  private roarD = 1;
  private burn = 0;
  private hurt = 0;
  private rage_ = 0;
  private wounds_ = 0;
  /** Dónde se quemó por última vez (en el cuerpo en reposo) y lo que hace. */
  private readonly scar = new Vector3(0, -9, 0);

  constructor(readonly root: Object3D, readonly big: SkinnedMesh, readonly small: SkinnedMesh | null, readonly kind: string) {
    this.fz = HIDES[kind]?.back ? -1 : 1;
    // un esqueleto para las dos versiones, con el hueso de su estado al final
    const sk = big.skeleton, last = sk.bones[sk.bones.length - 1];
    if (last && last.name === 'estado') this.data = last as Bone;
    else {
      const d = (this.data = new Bone());
      d.name = 'estado';
      d.matrixAutoUpdate = d.matrixWorldAutoUpdate = false;
      root.add(d);
      const all = new Skeleton([...sk.bones, d], [...sk.boneInverses, new Matrix4()]);
      big.skeleton = all;
      if (small) small.skeleton = all;
    }
    for (const m of [big, small]) if (m) {
      for (const c of m.children) if (c.userData.isOutline) (c as SkinnedMesh).skeleton = m.skeleton;
      const before = m.onBeforeRender;
      m.onBeforeRender = (...a) => {
        before.apply(m, a);
        wake(this);
      };
    }
    this.near = !small;
    this.show();
    this.t = this.id * 40;
    this.blinkT = 1 + this.id * 3;
    const J = (n: string): Joint | null => {
      const have = this.by.get(n);
      if (have) return have;
      const b = big.skeleton.bones.find((x) => x.name === n);
      if (!b) return null;
      const j = new Joint(b);
      this.by.set(n, j);
      this.joints.push(j);
      return j;
    }, find = (re: RegExp): string => big.skeleton.bones.find((b) => re.test(b.name))?.name ?? '';
    this.mob = big.skeleton.bones.some((b) => b.name === 'Head2');
    this.machine = HIDES[kind]?.machine !== undefined;
    for (const b of big.skeleton.bones) if (/^Luz\d/.test(b.name)) this.lamps.push(b);
    if (this.mob) {
      // los monstruitos: su cabeza es medio cuerpo, repartida en tres huesos
      for (const [n, k] of [['Head', 0.5], ['Head2', 0.3], ['Head3', 0.2]] as const) {
        const j = J(n);
        if (j) this.bend.push({ j, k });
      }
      this.chest = J('Body');
      this.headJ = J('Head');
      this.mouth = J('Mouth');
    } else {
      this.chest = null;
      for (const re of RIG.spine) {
        const n = find(re), j = n ? J(n) : null;
        if (j && !this.bend.some((q) => q.j === j)) this.bend.push({ j, k: 0.16 });
      }
      const nk = J(find(RIG.neck)), hd = J(find(RIG.head));
      if (nk) this.bend.push({ j: nk, k: 0.25 });
      if (hd) this.bend.push({ j: hd, k: 0.4 });
      this.headJ = hd ?? nk;
      this.mouth = J(find(/^(Mouth|Jaw|jaw)$/));
      const s = this.bend.reduce((a, q) => a + q.k, 0) || 1;
      for (const q of this.bend) q.k /= s;
    }
    this.head = this.headJ?.b ?? null;
    for (const re of [/^(HandL|Middle1L|hand_l|haL|clawL)$/, /^(HandR|Middle1R|hand_r|haR|gunR)$/]) {
      const b = big.skeleton.bones.find((x) => re.test(x.name));
      if (b) this.palms.push(b);
    }
    // (lo que puede pasarte por delante de la cara al pegar: sus manos y, en las máquinas, los codos, que abultan)
    for (const b of big.skeleton.bones) if (/^(Hand[LR]|Middle1[LR]|hand_[lr]|(Left|Right)HandIndex[23]|handslot[lr]|ha[LR]|clawL|gunR|el[LR])$/.test(b.name)) this.arms.push(b);
    this.snout = snoutOf(kind, small ?? big, this.fz);
    this.span = spanOf(kind, small ?? big);
    if (this.mouth) this.shutQ.copy(this.mouth.b.quaternion).invert();
    for (const b of big.skeleton.bones) if (/^(Lid|Eyelid)/.test(b.name)) this.lids.push({ j: J(b.name)!, k: 1 });
    const chain = (names: string[], soft: number, sway: readonly [number, number, number], skirt = 0): void => {
      const j = names.map(J).filter((q): q is Joint => !!q);
      if (j.length) this.chains.push({ j, soft, ph: this.chains.length * 1.7, sway, skirt });
    };
    chain(['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5'], 1, kind === 'skull' ? SWAY.neck : SWAY.tail);
    for (const s of ['L', 'R']) {
      chain(['Ear' + s], 0.9, SWAY.ear);
      chain([`Ant${s}1`, `Ant${s}2`], 1.3, SWAY.ant);
    }
    for (let i = 1; i <= 10; i++) chain([1, 2, 3].map((q) => `Ten${i}_${q}`), 1.1, SWAY.ten, 0.5);
    const legs = legsOf(big.skeleton.bones);
    if (legs) {
      this.feet = new Feet(root, legs);
      for (const l of legs) for (const b of [l.up, l.low, l.foot]) if (b) J(b.name);
    }
    // (a qué altura tiene los ojos, para saber cuánto levantar la cabeza)
    root.updateMatrixWorld(true);
    this.eyeY = this.headJ ? root.worldToLocal(this.headJ.b.getWorldPosition(new Vector3())).y + (this.mob ? 0.35 : 0) : 1;
    if (this.headJ) {
      const z = (j: Joint): number => root.worldToLocal(j.b.getWorldPosition(new Vector3())).z * this.fz;
      this.lip = this.mouth ? Math.max(0, z(this.headJ) + this.snout - z(this.mouth)) : this.snout;
    }
    this.write();
  }

  private show(): void {
    if (!this.small) return;
    this.big.visible = this.near;
    this.small.visible = !this.near;
  }
  /** La versión que toca (la de cerca o la ligera). */
  setNear(on: boolean): void {
    if (this.near === on || !this.small) return;
    this.near = on;
    this.show();
  }

  /** Dónde tiene las manos (en el mundo; `both`, entre las dos; si no, la derecha), para lo que lanza; false si no tiene. */
  hands(out: Vector3, both = true): boolean {
    const [l, r] = this.palms;
    if (!l || !r) return false;
    r.getWorldPosition(out);
    if (both) out.add(l.getWorldPosition(_v)).multiplyScalar(0.5);
    return true;
  }

  /** Dónde tiene la boca (en el mundo), para lo que escupe; false si no tiene cabeza. */
  muzzle(out: Vector3): boolean {
    const j = this.mouth ?? this.headJ;
    if (!j) return false;
    j.b.getWorldPosition(out);
    const e = this.root.matrixWorld.elements, k = this.lip * this.fz;
    out.x += e[8] * k;
    out.y += e[9] * k;
    out.z += e[10] * k;
    return true;
  }

  /** Ruge: la boca de par en par, el cuerpo tiembla y los ojos se encienden, durante `dur` segundos. */
  roar(dur = 0.9): void {
    this.roarT = this.roarD = dur;
  }
  /** Le dan: `dir`, hacia dónde iba (en el mundo); `power`, la fuerza (1 a 4); `at`, dónde (en el mundo), para la quemadura. */
  hit(dir: Vector3, power = 1, at: Vector3 | null = null): void {
    const l = _v.copy(dir);
    this.root.getWorldQuaternion(_q);
    l.applyQuaternion(_q.invert());
    const n = (Math.hypot(l.x, l.z) || 1) * this.fz, k = 1.6 + 1.5 * Math.min(4, power);
    this.hitX.v += (l.z / n) * k;
    this.hitZ.v += (-l.x / n) * k;
    this.hitY.v += (Math.random() < 0.5 ? -1 : 1) * k * 0.7;
    this.hurt = 0.32;
    this.burn = 1;
    this.blink = 1;
    if (at) this.scar.copy(this.toRest(at));
  }
  /** Un punto del mundo, en el cuerpo en reposo (por el hueso que lleva el tronco). */
  private toRest(at: Vector3): Vector3 {
    const bones = this.big.skeleton.bones, inv = this.big.skeleton.boneInverses, i = Math.max(0, bones.findIndex((b) => (this.mob ? b.name === (at.y > 0 ? 'Head' : 'Body') : RIG.spine[1].test(b.name))));
    bones[i].updateWorldMatrix(true, false);
    _m.multiplyMatrices(bones[i].matrixWorld, inv[i]).invert();
    return _w.copy(at).applyMatrix4(_m);
  }

  // gira un hueso alrededor de los ejes del modelo (no de los suyos): vale para cualquier esqueleto (rx, cabecea; rz, se ladea)
  private spin(b: Object3D, rx: number, ry: number, rz: number): void {
    rx *= this.fz;
    rz *= this.fz;
    _p.identity();
    for (let o = b.parent; o && o !== this.root; o = o.parent) _p.premultiply(o.quaternion);
    _r.setFromAxisAngle(_e.y, ry);
    if (rx) _r.multiply(_q.setFromAxisAngle(_e.x, rx));
    if (rz) _r.multiply(_q.setFromAxisAngle(_e.z, rz));
    _q.copy(_p).invert().multiply(_r).multiply(_p);
    b.quaternion.premultiply(_q);
  }

  /** Un fotograma: `head`, tus ojos (en el mundo); dt 0, en pausa (se queda como está). */
  step(dt: number, head: Vector3): void {
    const root = this.root;
    if (dt <= 0) return;
    this.t += dt;
    const t = this.t, dead = this.act === 'dead';
    // cómo se mueve de verdad (lo que ha avanzado, sin lo que se mueve su suelo), en sus ejes: adelante, z; a su izquierda, x
    root.getWorldPosition(_v);
    root.getWorldQuaternion(_q);
    _w.set(0, 0, this.fz).applyQuaternion(_q);
    const face = Math.atan2(_w.x, _w.z);
    if (Number.isNaN(this.pos.x) || _v.distanceToSquared(this.pos) > 2) {
      this.feet?.reset();
      this.vel.set(0, 0, 0);
      this.acc.set(0, 0, 0);
      this.head0 = face;
    } else {
      const k = Math.min(1, dt * 10), px = this.vel.x, pz = this.vel.z, py = this.vel.y;
      _w.copy(_v).sub(this.pos).divideScalar(dt).sub(this.ground);
      this.vel.lerp(_w, k);
      _w.set((this.vel.x - px) / dt, (this.vel.y - py) / dt, (this.vel.z - pz) / dt);
      this.acc.lerp(_w, Math.min(1, dt * 8));
      let d = face - this.head0;
      d -= TAU * Math.round(d / TAU);
      this.turn += (d / dt - this.turn) * Math.min(1, dt * 8);
      this.head0 = face;
    }
    this.pos.copy(_v);
    const c = Math.cos(face), s = Math.sin(face), az = this.acc.x * s + this.acc.z * c, ax = this.acc.x * c - this.acc.z * s, vz = this.vel.x * s + this.vel.z * c;
    // el ánimo
    this.roarT = Math.max(0, this.roarT - dt);
    this.burn = Math.max(0, this.burn - dt / 1.4);
    this.hurt = Math.max(0, this.hurt - dt);
    const ro = this.roarT > 0 ? Math.min(1, (this.roarD - this.roarT) / 0.16, this.roarT / 0.25) : 0;
    this.rage_ += (clamp(Math.max(this.rage, ro, this.act === 'strike' || this.act === 'windup' ? 0.85 : 0), 0, 1) * (dead ? 0 : 1) - this.rage_) * Math.min(1, dt * (dead ? 2.5 : 7));
    this.wounds_ += (this.wounds - this.wounds_) * Math.min(1, dt * 6);
    // la mirada: de la cabeza a tus ojos (en los ejes del modelo)
    if (this.machine && this.headJ) this.eyeY = root.worldToLocal(this.headJ.b.getWorldPosition(_w)).y; // (el Segador va encogido: sus ojos, donde los lleve)
    root.worldToLocal(_w.copy(head));
    _w.x *= this.fz;
    _w.z *= this.fz;
    const hz = Math.hypot(_w.x, _w.z), far = Math.abs(Math.atan2(_w.x, _w.z)) > 2, see = !this.blind && !dead && !far;
    // (mareado, la cabeza y los ojos le dan vueltas)
    const dz = this.act === 'dizzy', wy = dz ? 0.6 * Math.sin(t * 2.7) : see ? Math.atan2(_w.x, _w.z) : 0, wx = dz ? 0.35 * Math.cos(t * 2.7) : see ? -Math.atan2(_w.y - this.eyeY, Math.max(0.3, hz)) : 0;
    const lim = this.act === 'strike' ? 0.25 : 0.75, ty = clamp(wy, -lim, lim), tx = clamp(wx, -0.75, 0.35) * (this.mob ? 0.75 : 1);
    const iron = this.machine, stiff = iron ? 0.5 : 1;
    if (iron) {
      this.yaw.drive(ty, 2.6, 0.09, dt);
      this.pitch.drive(tx, 2, 0.07, dt);
    } else {
      this.yaw.step(ty * 0.8, 9, 0.62, dt);
      this.pitch.step(tx, 9, 0.62, dt);
    }
    // el peso: arranca echado adelante, frena echado atrás, y se vence hacia dentro en las curvas
    this.leanX.step(dead ? 0 : stiff * clamp(az * 0.035 + vz * 0.03, -0.3, 0.32), 8, 0.6, dt);
    this.leanZ.step(dead ? 0 : stiff * clamp(-ax * 0.03 - this.turn * Math.abs(vz) * 0.05, -0.28, 0.28), 8, 0.6, dt);
    // (la chapa, más tiesa: un temblor corto y rápido)
    const hw = iron ? 26 : 15, hq = iron ? 0.2 : 0.34;
    this.hitX.step(0, hw, hq, dt);
    this.hitZ.step(0, hw, hq, dt);
    this.hitY.step(0, hw * 0.87, hq * 1.18, dt);
    // lo que cuelga va detrás del cuerpo
    this.lagX.step(clamp(-az * 0.05 - this.vel.y * 0.12 - this.hitX.v * 0.05, -0.9, 0.9), 11, 0.26, dt);
    this.lagY.step(clamp(ax * 0.05 - this.turn * 0.16 - this.hitY.v * 0.05, -0.9, 0.9), 11, 0.26, dt);
    // la respiración y el temblor de la rabia
    const fr = 0.32 + 0.75 * this.rage_ + 0.35 * this.wounds_, br = dead || iron ? 0 : Math.sin(t * fr * TAU) * (0.018 + 0.016 * this.rage_ + 0.02 * this.wounds_);
    // (la máquina no respira: el motor la hace vibrar, y herida, a tirones)
    const sh = iron ? (dead ? 0 : (0.0022 + 0.004 * this.rage_ + 0.012 * ro + 0.01 * this.wounds_ * Math.max(0, Math.sin(t * 5.3 + this.id * 20) - 0.6)) * Math.sin(t * 118 + this.id * 9)) : this.rage_ * this.rage_ * (0.006 + 0.014 * ro) * Math.sin(t * 67 + this.id * 9);
    for (const j of this.joints) j.begin();
    const rx = this.leanX.x + this.hitX.x + br + sh + 0.12 * Math.abs(this.limp), rz = this.leanZ.x + this.hitZ.x + sh * 0.7 - 0.24 * this.limp, ry = this.hitY.x;
    for (const { j, k } of this.bend) this.spin(j.b, rx * k * 0.8 + this.pitch.x * k, ry * k + this.yaw.x * k, rz * k * 0.8);
    if (this.chest) this.spin(this.chest.b, rx * 0.3, 0, rz * 0.3);
    if (this.mouth && !dead) {
      // la boca: jadea y, rugiendo o al dolerle, se abre más
      // (contando con lo que ya la abre su animación: de par en par, pero sin desencajarse)
      const open = 2 * Math.acos(Math.min(1, Math.abs(_q.copy(this.shutQ).multiply(this.mouth.b.quaternion).w)));
      const o = Math.min(0.05 * Math.max(0, -br * 30) * (0.4 + this.rage_) + 0.55 * ro + 0.35 * Math.min(1, this.hurt * 5), Math.max(0, 1 - open / 0.42));
      if (this.mob) this.mouth.b.position.y -= 0.12 * o;
      this.spin(this.mouth.b, 0.3 * o, 0, 0);
    }
    // (cayendo, los tentáculos se abren como una falda en vez de irse hacia atrás con lo demás)
    const fall = clamp(-this.vel.y * 0.12, 0, 0.7);
    for (const { j, soft, ph, sway, skirt } of this.chains) {
      const n = j.length, x = ease(skirt ? this.lagX.x - fall * (1 + skirt) : this.lagX.x, sway[0], sway[1]), y = ease(this.lagY.x, sway[2], sway[2]);
      for (let i = 0; i < n; i++) {
        const k = (soft * (0.6 + 0.4 * i)) / Math.sqrt(n), w = dead ? 0 : 0.05 * Math.sin(t * (1.7 + ph * 0.13) - i * 0.9 + ph);
        this.spin(j[i].b, x * k + w, y * k + w * 0.7, 0);
      }
    }
    // los párpados: parpadea de vez en cuando; al dolerle, los aprieta; muerto, a medio cerrar
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 1;
      this.blinkT = 1.6 + Math.random() * 3.6;
    }
    this.blink = this.hurt > 0 ? 1 : Math.max(0, this.blink - dt * 7);
    const shut = dead ? 0.62 : dz ? 0.35 + 0.15 * Math.sin(t * 1.9) : clamp(this.blink * 1.15 + 0.16 * this.rage_ - 0.1 * ro - (this.act === 'strike' ? 0.2 : 0), -0.15, 1); // (al lanzarse, los ojos de par en par)
    for (const { j } of this.lids) this.spin(j.b, shut * 0.95, 0, 0);
    // los pies, donde pisan (de cerca y de media distancia, que es donde se nota)
    if (this.feet && !dead && this.dist < 13) this.feet.step(dt, this.ground, Math.hypot(this.vel.x, this.vel.z), this.grip && Math.abs(this.vel.y) < 0.6);
    for (const j of this.joints) j.end();
    // los ojos: lo que a la cabeza le falta por girar, y pequeños saltos de aquí allá
    this.gazeT -= dt;
    if (this.gazeT <= 0) {
      this.gazeT = 0.25 + Math.random() * 1.1;
      this.gaze.dx = (Math.random() - 0.5) * 0.09 * (1 - 0.7 * this.rage_);
      this.gaze.dy = (Math.random() - 0.5) * 0.06 * (1 - 0.7 * this.rage_);
    }
    const gx = dz ? 0.24 * Math.cos(t * 7) : clamp((wy - this.yaw.x) / (Math.PI / 2) + this.gaze.dx, -0.3, 0.3), gy = dead ? 0.3 : dz ? 0.2 * Math.sin(t * 7) : clamp(-(wx - this.pitch.x) / (Math.PI / 2) + this.gaze.dy, -0.24, 0.24), ge = Math.min(1, dt * 22);
    this.gaze.x += (gx - this.gaze.x) * ge;
    this.gaze.y += (gy - this.gaze.y) * ge;
    this.write();
    if (iron) this.light(dt, dead, ro);
  }

  // las luces de una máquina: se avivan con la rabia, fallan al recibir (y a ratos, muy herida) y, al morir, parpadean y se apagan
  private light(dt: number, dead: boolean, ro: number): void {
    this.off = dead ? this.off + dt : 0;
    const t = this.t, w = Math.sin(t * 61 + this.id * 40) * Math.sin(t * 23.7), bad = this.burn > 0.35 || (this.wounds_ > 0.6 && Math.sin(t * 1.9 + this.id * 9) > 0.75), on = dead ? this.off < 0.75 && w > 0.1 + this.off * 0.5 : !bad || w > -0.12;
    const e = this.data.matrixWorld.elements;
    if (!on) e[6] *= 0.15;
    if (dead) e[3] = on ? 0 : 1;
    const k = on ? (0.72 + 0.4 * this.rage_ + 0.5 * ro) * (this.glow > 1 ? 1.3 : 1) : 0.001;
    for (const b of this.lamps) b.scale.setScalar(k);
  }

  // lo que lee el sombreador (src/style/hide.ts), en el hueso de su estado
  private write(): void {
    const e = this.data.matrixWorld.elements, dead = this.act === 'dead';
    e[0] = this.rage_;
    e[1] = this.wounds_;
    e[2] = this.burn;
    e[3] = dead ? 1 : 0;
    e[4] = this.gaze.x;
    e[5] = this.gaze.y;
    e[6] = dead ? 0.02 : this.glow;
    e[7] = this.id;
    e[8] = this.scar.x;
    e[9] = this.scar.y;
    e[10] = this.scar.z;
    e[11] = this.scar.y > -8 ? 1 : 0;
  }

  /** Lo que ha cambiado de golpe (sale de una reserva y se vuelve a usar): como nuevo. */
  reset(): void {
    this.rage = this.wounds = this.rage_ = this.wounds_ = this.burn = this.hurt = this.roarT = this.off = 0;
    this.act = '';
    this.glow = 0.35;
    this.blind = false;
    this.grip = true;
    this.limp = 0;
    this.pos.x = NaN;
    this.scar.set(0, -9, 0);
    for (const s of [this.yaw, this.pitch, this.leanX, this.leanZ, this.hitX, this.hitZ, this.hitY, this.lagX, this.lagY]) s.x = s.v = 0;
    this.write();
  }
}

/* ---------- Quién está vivo ---------- */

/** Los que se han pintado hace nada (se apuntan ellos solos al pintarse: lo que no se ve no cuesta nada, y no hay que darlos de baja). */
export const LIVE = new Set<Flesh>();
let frame = 0;
function wake(f: Flesh): void {
  f.seen = frame;
  LIVE.add(f);
}
const ALL = new WeakMap<Object3D, Flesh>();

/** Da cuerpo a un modelo esculpido (una vez): lo llama el cómic con cada malla con piel que prepara. */
export function embody(mesh: Mesh): Flesh | null {
  const sm = mesh as SkinnedMesh, root = sm.parent, mat = sm.material as Material;
  if (!sm.isSkinnedMesh || !root || Array.isArray(mat) || !mat.name.startsWith('piel:')) return null;
  const have = ALL.get(root);
  if (have) return have;
  const kids = root.children as SkinnedMesh[], big = kids.find((c) => c.name.startsWith('cerca')) ?? sm, small = kids.find((c) => c.name.startsWith('lejos')) ?? null, kind = mat.name.slice(5);
  if (!HIDES[kind]) return null;
  const f = new Flesh(root, big, small, kind), halo = kids.find((c) => c.name.startsWith('halo'));
  if (halo) {
    // (los halos de sus luces: con el mismo esqueleto, y suman luz encima de lo que haya detrás)
    const h = halo.material as Material;
    h.blending = AdditiveBlending;
    h.depthWrite = false;
    halo.skeleton = big.skeleton;
    halo.userData.noInk = true;
  }
  hideBones(mat, big.skeleton.bones.length - 1);
  ALL.set(root, f);
  LIVE.add(f);
  f.seen = frame;
  return f;
}
/** El cuerpo de un modelo recién sacado (o null si no es de los esculpidos). */
export function fleshOf(model: Object3D): Flesh | null {
  let out: Flesh | null = null;
  model.traverse((o) => {
    if (!out && (o as Mesh).isMesh && !o.userData.isOutline) out = embody(o as Mesh);
  });
  return out;
}

/** Al quitar un cuerpo para siempre: suelta la tabla de sus huesos, que Three guarda como una imagen más en la tarjeta gráfica (sin
 * esto se quedaba una por cada enemigo que había salido). Lo demás —malla, piel, dibujos— es de todos los de su especie. */
export function freeBones(model: Object3D): void {
  model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) (o as SkinnedMesh).skeleton.dispose();
  });
}

const order: Flesh[] = [], nearest = (a: Flesh, b: Flesh): number => a.dist - b.dist;
/** Un fotograma de todos: quién se ve de cerca y su cuerpo. */
export function stepFlesh(dt: number, head: Vector3): void {
  frame++;
  order.length = 0;
  for (const f of LIVE) {
    if (frame - f.seen > 3) {
      LIVE.delete(f);
      continue;
    }
    f.root.getWorldPosition(_v);
    // (lo cerca que se ve: un jefe de 4 m a 7, como uno corriente a 3,5; y con margen, que no vaya y venga)
    // (y los bichos de las trampillas, de un palmo: a partir de un metro se ven como uno corriente a catorce)
    const e = f.root.matrixWorld.elements, big = (f.span * Math.hypot(e[4], e[5], e[6])) / 2.2;
    f.dist = _v.distanceTo(head) / (big < 0.35 ? 0.27 : clamp(big, 1, 3)) - (f.near ? NEAR_OUT - NEAR_IN : 0);
    order.push(f);
  }
  order.sort(nearest);
  for (let i = 0; i < order.length; i++) {
    const f = order[i];
    f.setNear(i < NEAR_MAX && f.dist < NEAR_IN);
    f.step(dt, head);
  }
}
