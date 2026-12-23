/**
 * Los robots que lanzan las cuchillas de Arcos (los Destructores), tal como se ven: caen del cielo con la cuchilla en la garra,
 * se clavan en el suelo a un lado del fondo de la pista (el golpe, el polvo, las rodillas dobladas), la lanzan por encima del
 * hombro, se agachan y saltan hasta perderse en el cielo. Lo pidió el usuario: antes esperaban a los lados y, por el paisaje,
 * corrían de espaldas. Cuándo hace cada cosa, src/modes/arcs/thrower-drop.ts; a qué hora sale cada cuchilla, ArcsSystem.
 *
 * Son unos pocos, hechos en el menú, que se turnan: en la ronda no se crea nada. La biblioteca de animaciones no trae caer ni
 * saltar: esas posturas se hacen aquí (`robotPose`) y se mezclan con sus gestos de siempre. Por el paisaje, el suelo corre hacia
 * ti y ellos con él, plantados en la hierba: caen más lejos, lo que haga falta para lanzar desde su sitio.
 */
import { AnimationMixer, AssetManager, BufferAttribute, DoubleSide, LoopOnce, Mesh, MeshBasicMaterial, BufferGeometry, Quaternion, Vector3 } from '@iwsdk/core';
import type { AnimationAction, Object3D } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { LEFTY, robotGltf, robotPose, type RobotPose } from '../../combat/robots.js';
import { comicScan } from '../../style/comic.js';
import { footShadow } from '../../style/foot-shadow.js';
import { PAL, vfx } from '../../style/vfx.js';
import { warmKeep } from '../../style/warm.js';
import { bladesReady, giveBladeLook, stockBladeLooks, takeBladeLook, type BladeLook } from './blade-look.js';
import type { BladeKind } from './blades.js';
import { DROP, ThrowerDrop, type DropPose } from './thrower-drop.js';

/** Cuántos hay (una ráfaga son tres cuchillas como mucho y cada uno tarda unos 3 s en irse), su tamaño y lo que se giran hacia ti. */
const N = 3, SIZE = 1.1, YAW = 0.35;
/** Dónde va la cuchilla en la garra (m, desde su muñeca: a lo largo de los dedos y por delante). */
const GRIP = new Vector3(0, -0.2, 0.26);
/** Por el paisaje, lo que se aparta de ti y hacia fuera al saltar (m/s: el suelo lo traía hacia ti). */
const AWAY = { z: 2.6, x: 1.4 };

/** Las posturas que la biblioteca no trae ([x, y, z] de cada hueso, en rad: x, hacia delante; z, el brazo izquierdo hacia fuera). */
const POSES: Record<'fall' | 'land' | 'crouch' | 'leap', RobotPose> = {
  // cayendo: una rodilla recogida, la otra pierna por delante del suelo, los brazos abiertos y arriba
  fall: { hip: 0, footL: [0.26, 0.4, 0.5], footR: [-0.16, 0.14, 0.7], bones: { hips: [0.12, 0, 0], spine: [0.1, 0, 0], chest: [0.08, 0, 0], head: [0.25, 0, 0], shL: [-0.5, 0, 2.1], elL: [-0.5, 0, 0.3], clawL: [0, 0, 0], shR: [-0.2, 0, -1.5], elR: [-0.3, 0, 0] } },
  // al caer: hondo, un pie delante y el otro detrás, el cañón al suelo y la cuchilla atrás, lista
  land: { hip: 0.5, footL: [0.3, 0, 0], footR: [-0.34, 0.1, 0.75], bones: { hips: [0.35, 0, 0], spine: [0.3, 0, 0], chest: [0.2, 0.2, 0], head: [-0.6, 0, 0], shL: [0.9, 0, 0.9], elL: [-0.5, 0, 0], clawL: [0, 0, 0], shR: [-0.75, 0, -0.25], elR: [-0.1, 0, 0] } },
  // agachado para saltar: los pies juntos y los brazos atrás
  crouch: { hip: 0.42, footL: [0.04, 0, 0], footR: [-0.04, 0, 0], bones: { hips: [0.4, 0, 0], spine: [0.25, 0, 0], chest: [0.15, 0, 0], head: [-0.75, 0, 0], shL: [1.1, 0, 0.35], elL: [-0.3, 0, 0], clawL: [0, 0, 0], shR: [1.1, 0, -0.35], elR: [-0.3, 0, 0] } },
  // saltando: estirado, una rodilla arriba, los pies en punta y los brazos abajo y atrás
  leap: { hip: 0, footL: [0.2, 0.34, 0.7], footR: [-0.14, 0.03, 1], bones: { hips: [-0.05, 0, 0], spine: [-0.08, 0, 0], chest: [-0.1, 0, 0], head: [-0.45, 0, 0], shL: [0.55, 0, 0.45], elL: [-0.15, 0, 0], clawL: [0, 0, 0], shR: [0.55, 0, -0.45], elR: [-0.15, 0, 0] } },
};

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
  /** Dónde está (m) y, saltando por el paisaje, lo deprisa que se aparta. */
  x = 0;
  z = 0;
  /** Lo que falta para que suelte la cuchilla (s; lo pone ArcsSystem en cada fotograma, hasta que sale). */
  rel = 0;
  /** La cuchilla que lleva (null: aún nada o ya lanzada) y dónde está (en la arena), para cuando salga volando. */
  look: BladeLook | null = null;
  readonly at = new Vector3();
  readonly turn = new Quaternion();
  constructor(
    readonly root: Object3D,
    readonly mixer: AnimationMixer,
    readonly acts: Record<keyof DropPose, AnimationAction>,
    readonly hand: Object3D,
    readonly streak: Mesh,
  ) {}
}

// (la hoja va a lo largo de la X de lo suyo —la rueda, de la Y—: en la garra, hacia delante)
const HELD: Record<BladeKind, Quaternion> = {
  spin: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2),
  sweep: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2),
  wheel: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2),
};

export class Throwers {
  readonly list: Thrower[] = [];
  private readonly pose: DropPose = { fall: 0, land: 0, toss: 0, crouch: 0, leap: 0, idle: 0 };
  private readonly v = new Vector3();
  private streakGeo: BufferGeometry | null = null;
  // (blancas, como las de un cómic; se ven contra el cielo y contra el suelo)
  private readonly streakMat = new MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, side: DoubleSide, toneMapped: false, fog: false });

  /** `root`: donde se ponen (la raíz de Arcos, en el origen de la arena). */
  constructor(private readonly root: Object3D) {}

  /** Hace el siguiente que falte (uno por llamada: en el menú, sin parar la imagen); ¿están todos? */
  build(): boolean {
    if (this.list.length >= N) return true;
    const lib = AssetManager.getGLTF('foe-anims') ?? null;
    if (!lib || !bladesReady()) return false;
    const g = robotGltf('destroyer', lib);
    if (!g) return false;
    stockBladeLooks(2);
    const root = g.scene, mixer = new AnimationMixer(root), clip = (n: string): AnimationAction | null => {
      const c = g.animations.find((x) => x.name === n);
      return c ? mixer.clipAction(c) : null;
    };
    const idle = clip('Idle_Loop'), toss = clip('OverhandThrow' + LEFTY); // (con la garra: en el otro brazo lleva el cañón)
    const hand = root.getObjectByName('clawL');
    if (!idle || !toss || !hand) return false;
    const acts = { idle, toss, fall: mixer.clipAction(robotPose('caer', POSES.fall)), land: mixer.clipAction(robotPose('amortiguar', POSES.land)), crouch: mixer.clipAction(robotPose('agacharse', POSES.crouch)), leap: mixer.clipAction(robotPose('saltar', POSES.leap)) };
    toss.setLoop(LoopOnce, 1);
    toss.clampWhenFinished = true;
    for (const k in acts) acts[k as keyof typeof acts].play().setEffectiveWeight(0);
    root.name = 'robot-lanzador';
    root.visible = false;
    this.streakGeo ??= streakGeometry();
    const streak = new Mesh(this.streakGeo, this.streakMat);
    streak.userData.noInk = true;
    streak.visible = false;
    comicScan(root, () => false);
    if (!this.list.length) warmKeep(new Mesh(this.streakGeo, this.streakMat));
    this.root.add(root, streak);
    this.list.push(new Thrower(root, mixer, acts, hand, streak));
    return this.list.length >= N;
  }

  /** Que caiga uno con esa cuchilla, para soltarla en (x, z) dentro de `rel` s. `belt`: lo que corre el suelo hacia ti (m/s).
   * Null si no hay ninguno libre (o aún no están hechos). */
  call(kind: BladeKind, side: -1 | 1, rel: number, x: number, z: number, belt: number): Thrower | null {
    for (const T of this.list) {
      if (T.drop.busy || !T.drop.call(rel)) continue;
      const look = takeBladeLook(kind);
      if (!look) {
        T.drop.reset();
        return null;
      }
      T.side = side;
      T.rel = rel;
      T.x = x;
      T.z = z - belt * rel; // (el suelo lo trae: cae más allá)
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
      T.root.rotation.set(0.22 * u - (air ? 0.12 : 0), -T.side * (YAW - 0.6 * u), 0);
      T.root.scale.setScalar(SIZE * gone); // (en lo alto, tan lejos que aparece y desaparece sin que se note)
      if (T.streak.visible) {
        T.streak.position.set(T.x, floor + D.y + (air ? 1.4 : 0.4), T.z);
        T.streak.scale.set(1, air ? -Math.min(1, D.t * 5) : Math.min(1, D.y / 3), 1); // (detrás: al caer, por encima; al saltar, por debajo)
      }
      const W = D.pose(this.pose);
      for (const k in W) T.acts[k as keyof DropPose].setEffectiveWeight(W[k as keyof DropPose]);
      // (el gesto de lanzar no va a su reloj: al que marca la cuchilla)
      T.acts.toss.setEffectiveTimeScale(0).time = Math.min(D.toss, T.acts.toss.getClip().duration);
      T.mixer.update(dt);
      T.hand.updateWorldMatrix(true, false);
      T.hand.matrixWorld.decompose(T.at, T.turn, this.v);
      T.at.add(this.v.copy(GRIP).applyQuaternion(T.turn).multiplyScalar(SIZE));
      if (T.look) {
        T.look.grp.position.copy(T.at);
        T.look.grp.quaternion.copy(T.turn).multiply(HELD[T.look.kind]);
      }
      footShadow(T.x, floor, T.z + 0.08, 0.8 + 0.05 * D.y, 0.95 * D.shade);
    }
  }

  // lo que pasa: el golpe contra el suelo, el gruñido al lanzar y el salto
  private event(T: Thrower, ev: string, floor: number): void {
    if (!ev || ev === 'gone') return;
    const at = this.v.set(T.x, floor + 0.05, T.z), fx = vfx();
    fx.floor = floor;
    if (ev === 'land') {
      // (se clava: un anillo de polvo que se abre, la tierra que salta y una polvareda que se queda un momento)
      fx.shockRing(at, 0.95, PAL.dust, 24);
      fx.puffs(at, 7, 0.34, 1.3, PAL.dust, 0.9, 0.5, 3.2, 0.5);
      fx.bits(at, 14, 0.07, 4.2, 0.9, PAL.debris);
      SND.stomp(this.near(T, 0.4));
      SND.roar(this.near(T, 1.8), 0.6, 'robot');
    } else if (ev === 'leap') {
      fx.shockRing(at, 0.6, PAL.dust, 16);
      fx.puffs(at, 5, 0.26, 1, PAL.dust, 0.5, 0.9, 3, 0.5);
      SND.step(this.near(T, 0.4), true);
      SND.whoosh(this.near(T, 1.8), 'throw');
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
