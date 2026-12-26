/**
 * Los robots que lanzan las armas de Arcos (los Destructores), tal como se ven: caen del cielo con el arma a la espalda y la garra ya en
 * su puño, se clavan en el suelo a un lado del fondo de la pista (el golpe, el polvo, las rodillas dobladas), la desenvainan, la lanzan
 * con todo el cuerpo, se agachan y saltan hasta perderse en el cielo. Lo pidió el usuario: antes esperaban a los lados y, por el
 * paisaje, corrían de espaldas; y el lanzamiento, al principio, era muy poco realista. Cuándo hace cada cosa,
 * src/modes/arcs/thrower-drop.ts; a qué hora sale cada arma y por dónde va, ArcsSystem (blades.ts).
 *
 * Son unos pocos, hechos en el menú, que se turnan: en la ronda no se crea nada. Cada arma se lanza de una forma (el machete, por
 * encima del hombro; el sable, de revés; el ancla, agachado y a ras de suelo): sus gestos van en su modelo
 * (tests/enemigos/robots-gestos.mjs) y aquí se mezclan. Por el paisaje, el suelo corre hacia ti y ellos con él, plantados en la
 * hierba: caen más lejos, lo que haga falta para lanzar desde su sitio.
 */
import { AnimationMixer, AssetManager, BufferAttribute, DoubleSide, LoopOnce, Mesh, MeshBasicMaterial, BufferGeometry, Quaternion, Vector3 } from '@iwsdk/core';
import type { AnimationAction, Object3D } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { comicScan } from '../../style/comic.js';
import { footShadow } from '../../style/foot-shadow.js';
import { PAL, vfx } from '../../style/vfx.js';
import { warmKeep } from '../../style/warm.js';
import { bladesReady, giveBladeLook, stockBladeLooks, takeBladeLook, type BladeLook } from './blade-look.js';
import { BLADE_KINDS, type BladeKind } from './blades.js';
import { CLIPS, DROP, HELD, PALM, ThrowerDrop, type DropPose } from './thrower-drop.js';

/** Cuántos hay (una ráfaga son tres armas como mucho y cada uno tarda unos 3 s en irse) y su tamaño. */
const N = 3, SIZE = 1.1;
/** Por el paisaje, lo que se aparta de ti y hacia fuera al saltar (m/s: el suelo lo traía hacia ti). */
const AWAY = { z: 2.6, x: 1.4 };
type Act = keyof typeof CLIPS;

/** Las rayas de velocidad que deja al caer y al saltar: tiras finas que se apagan hacia arriba (hacia atrás). */
function streakGeometry(): BufferGeometry {
  const P: number[] = [], C: number[] = [], I: number[] = [], L = 9;
  for (let i = 0; i < L; i++) {
    const x = ((i + 0.5) / L - 0.5) * 1.35 + 0.05 * Math.sin(i * 7.3), z = 0.32 * Math.sin(i * 2.4), w = 0.012 + 0.012 * Math.abs(Math.sin(i * 4.1)), y0 = 0.35 + 0.7 * Math.abs(Math.sin(i * 1.7)), y1 = y0 + 2 + 1.8 * Math.abs(Math.sin(i * 3.1));
    const n = P.length / 3;
    P.push(x - w, y0, z, x + w, y0, z, x + w * 0.3, y1, z, x - w * 0.3, y1, z);
    for (const a of [0.85, 0.85, 0, 0]) C.push(1, 1, 1, a);
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(C), 4));
  g.setIndex(I);
  return g;
}

/** Un robot: su cuerpo, sus gestos y lo que lleva en la garra. */
export class Thrower {
  readonly drop = new ThrowerDrop();
  side: -1 | 1 = 1;
  kind: BladeKind = 'spin';
  /** Dónde está (m), hacia dónde mira (rad: 0, hacia +z) y, saltando por el paisaje, lo deprisa que se aparta. */
  x = 0;
  z = 0;
  yaw = 0;
  /** Lo que falta para que suelte el arma (s; lo pone ArcsSystem en cada fotograma, hasta que sale). */
  rel = 0;
  /** El arma que lleva (null: aún nada o ya lanzada) y dónde y cómo está (en la arena), para cuando salga volando. */
  look: BladeLook | null = null;
  readonly at = new Vector3();
  readonly turn = new Quaternion();
  constructor(
    readonly root: Object3D,
    readonly mixer: AnimationMixer,
    readonly acts: Record<Act, AnimationAction>,
    readonly hand: Object3D,
    readonly streak: Mesh,
  ) {}
}

export class Throwers {
  readonly list: Thrower[] = [];
  private readonly pose: DropPose = { fall: 0, toss: 0, crouch: 0, leap: 0 };
  /** Dónde está cada arma al soltarla, en lo del robot (m): se mira en su gesto al hacerlo. */
  private readonly out: Record<BladeKind, Vector3> = { spin: new Vector3(), wheel: new Vector3(), sweep: new Vector3() };
  private readonly v = new Vector3();
  private readonly s = new Vector3();
  private streakGeo: BufferGeometry | null = null;
  // (blancas, como las de un cómic; se ven contra el cielo y contra el suelo)
  private readonly streakMat = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false });

  /** `root`: donde se ponen (la raíz de Arcos, en el origen de la arena). */
  constructor(private readonly root: Object3D) {}

  /** Hace el siguiente que falte (uno por llamada: en el menú, sin parar la imagen); ¿están todos? */
  build(): boolean {
    if (this.list.length >= N) return true;
    const g = bladesReady() ? AssetManager.getGLTF('foe-destructor') : null;
    if (!g) return false;
    stockBladeLooks(2);
    const root = g.scene, mixer = new AnimationMixer(root), hand = root.getObjectByName('clawL'), acts = {} as Record<Act, AnimationAction>;
    if (!hand) return false;
    for (const k in CLIPS) {
      const c = g.animations.find((x) => x.name === CLIPS[k as Act]);
      if (!c) return false;
      const a = (acts[k as Act] = mixer.clipAction(c));
      a.setLoop(LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play().setEffectiveWeight(0);
    }
    root.name = 'robot-lanzador';
    root.visible = false;
    this.streakGeo ??= streakGeometry();
    const streak = new Mesh(this.streakGeo, this.streakMat);
    streak.userData.noInk = true;
    streak.visible = false;
    comicScan(root, () => false);
    const T = new Thrower(root, mixer, acts, hand, streak);
    if (!this.list.length) {
      warmKeep(new Mesh(this.streakGeo, this.streakMat));
      this.measure(T);
    }
    this.root.add(root, streak);
    this.list.push(T);
    return this.list.length >= N;
  }

  // dónde queda cada arma en el instante de soltarla (sin mover a nadie: el robot, en el origen y mirando a +z)
  private measure(T: Thrower): void {
    T.root.scale.setScalar(SIZE);
    for (const k of BLADE_KINDS) {
      const look = takeBladeLook(k);
      if (!look) continue;
      T.look = look;
      T.acts[k].setEffectiveWeight(1).setEffectiveTimeScale(0).time = DROP.toss;
      T.mixer.update(0);
      this.hold(T);
      this.out[k].copy(T.at);
      T.acts[k].setEffectiveWeight(0);
      giveBladeLook(look);
    }
    T.look = null;
  }

  /** ¿Hay alguno libre? */
  get free(): boolean {
    for (const T of this.list) if (!T.drop.busy) return true;
    return false;
  }
  /** Hacia dónde mira un robot en (x, z): hacia ti. */
  static yawTo(x: number, z: number, to: { x: number; z: number }): number {
    return Math.atan2(to.x - x, to.z - z);
  }
  /** Dónde soltará el arma (`o`) un robot plantado en (x, z), que mira hacia ti; `floor`: a qué altura está su suelo (m). */
  hand(kind: BladeKind, x: number, z: number, to: { x: number; z: number }, floor: number, o: Vector3): Vector3 {
    return o.copy(this.out[kind]).applyAxisAngle(UP, Throwers.yawTo(x, z, to)).add(this.s.set(x, floor, z));
  }

  /** Que caiga uno con ese arma, para soltarla dentro de `rel` s plantado en (x, z), mirando hacia ti (`to`). `belt`: lo que corre el
   * suelo hacia ti (m/s). Null si no hay ninguno libre (o aún no están hechos). */
  call(kind: BladeKind, side: -1 | 1, rel: number, x: number, z: number, to: { x: number; z: number }, belt: number): Thrower | null {
    for (const T of this.list) {
      if (T.drop.busy || !T.drop.call(rel)) continue;
      const look = takeBladeLook(kind);
      if (!look) {
        T.drop.reset();
        return null;
      }
      T.side = side;
      T.kind = kind;
      T.rel = rel;
      T.x = x;
      T.z = z - belt * rel; // (el suelo lo trae: cae más allá)
      T.yaw = Throwers.yawTo(x, z, to);
      T.look = look;
      this.root.add(look.grp);
      SND.whoosh(this.near(T, 1), 'throw');
      return T;
    }
    return null;
  }

  /** Todos fuera (al acabar la ronda, al salir de Arcos). */
  clear(): void {
    for (const T of this.list) {
      T.drop.reset();
      T.root.visible = T.streak.visible = false;
      if (T.look) giveBladeLook(T.look);
      T.look = null;
    }
  }

  /** Un fotograma. `belt`: lo que corre el suelo hacia ti (m/s; 0, quieto); `floor`: a qué altura está (m). */
  step(dt: number, belt: number, floor: number): void {
    for (const T of this.list) {
      const D = T.drop;
      if (!D.busy) continue;
      const ev = D.step(dt, T.look ? T.rel : undefined), air = D.st === 'leap';
      // (con el suelo, plantado en él; al saltar, se aparta)
      T.z += (air ? -AWAY.z : belt) * dt;
      if (air) T.x += T.side * AWAY.x * dt;
      this.event(T, ev, floor);
      const show = (T.root.visible = D.busy);
      T.streak.visible = show && (D.st === 'fall' || air);
      if (!show) continue;
      const u = D.st === 'fall' ? D.y / DROP.high : 0, gone = air ? Math.max(0.01, 1 - Math.max(0, D.t / DROP.up - 0.82) / 0.18) : Math.min(1, (1 - u) * 14 + 0.05);
      T.root.position.set(T.x, floor + D.y, T.z);
      T.root.rotation.set(0.22 * u - (air ? 0.12 : 0), T.yaw + T.side * 0.6 * u, 0);
      T.root.scale.setScalar(SIZE * gone); // (en lo alto, tan lejos que aparece y desaparece sin que se note)
      if (T.streak.visible) {
        T.streak.position.set(T.x, floor + D.y + (air ? 1.4 : 0.4), T.z);
        T.streak.scale.set(1, air ? -Math.min(1, D.t * 5) : Math.min(1, D.y / 3), 1); // (detrás: al caer, por encima; al saltar, por debajo)
      }
      const W = D.pose(this.pose), A = T.acts, fall: Act = T.kind === 'sweep' ? 'fallSweep' : 'fall';
      for (const k in A) A[k as Act].setEffectiveWeight(k === T.kind ? W.toss : k === fall ? W.fall : k === 'crouch' ? W.crouch : k === 'leap' ? W.leap : 0);
      // (el gesto de lanzar no va a su reloj: al que marca el arma)
      A[T.kind].setEffectiveTimeScale(0).time = Math.min(D.toss, A[T.kind].getClip().duration);
      T.mixer.update(dt);
      if (T.look) this.hold(T);
      footShadow(T.x, floor, T.z + 0.08, 0.8 + 0.05 * D.y, 0.95 * D.shade);
    }
  }

  // el arma, en la garra: el puño en la palma y el filo hacia donde apunta
  private hold(T: Thrower): void {
    const L = T.look as BladeLook;
    T.hand.updateWorldMatrix(true, false);
    T.hand.matrixWorld.decompose(T.at, T.turn, this.s);
    T.at.add(this.v.set(0, -PALM * this.s.y, 0).applyQuaternion(T.turn));
    T.turn.multiply(HELD[T.kind]);
    const k = Math.min(1, this.s.y / SIZE);
    T.at.sub(this.v.copy(L.grip).multiplyScalar(k).applyQuaternion(T.turn));
    L.grp.position.copy(T.at);
    L.grp.quaternion.copy(T.turn);
    L.grp.scale.setScalar(Math.max(0.01, k));
  }

  // lo que pasa: el golpe contra el suelo, el arma que sale de su espalda y el salto
  private event(T: Thrower, ev: string, floor: number): void {
    if (!ev || ev === 'gone' || ev === 'throw') return;
    const at = this.v.set(T.x, floor + 0.05, T.z), fx = vfx();
    fx.floor = floor;
    if (ev === 'land') {
      // (se clava: un anillo de polvo que se abre, la tierra que salta y una polvareda que se queda un momento)
      fx.shockRing(at, 0.95, PAL.dust, 24);
      fx.puffs(at, 7, 0.34, 1.3, PAL.dust, 0.9, 0.5, 3.2, 0.5);
      fx.bits(at, 14, 0.07, 4.2, 0.9, PAL.debris);
      SND.stomp(this.near(T, 0.4), true);
      SND.roar(this.near(T, 1.8), 0.6, 'robot');
    } else if (ev === 'draw') SND.unsheathe(this.near(T, 1.9), T.kind === 'sweep');
    else if (ev === 'leap') {
      fx.shockRing(at, 0.6, PAL.dust, 16);
      fx.puffs(at, 5, 0.26, 1, PAL.dust, 0.5, 0.9, 3, 0.5);
      SND.step(this.near(T, 0.4), true);
      SND.superJump(this.near(T, 1.8));
    }
    fx.floor = 0;
  }
  // (los golpes y los silbidos se oyen de cerca: suenan desde su lado, pero a unos metros de ti)
  private readonly ear = new Vector3();
  private near(T: Thrower, y: number): Vector3 {
    const d = Math.hypot(T.x, T.z) || 1, k = Math.min(1, 4 / d);
    return this.ear.set(T.x * k, y, T.z * k);
  }
}
const UP = new Vector3(0, 1, 0);
