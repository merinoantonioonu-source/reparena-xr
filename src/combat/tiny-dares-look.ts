/**
 * Lo que se ve de los retos de la batalla diminuta (lo que hacen, en src/combat/tiny-dares.ts y hatch.ts): los **cascos** (el cubo del kit
 * de los piratas; en el cementerio, una calabaza), que se abollan y salen volando; la **bomba**, con su mecha encendida y un aro en el suelo
 * que se cierra con lo que le queda; el **corro de setitas**, la misma seta del catálogo en pequeño, en una sola pieza y de un solo dibujo;
 * y la **onda** del pisotón del jefe, un muro bajo de tierra y brasas que corre por el suelo. Todo se hace en el menú (`prepare`) y se
 * precompila: en la ronda no se crea nada.
 */
import { AnimationMixer, AssetManager, Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, LoopOnce, Material, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, SkinnedMesh, Vector3 } from '@iwsdk/core';
import { kitParts } from '../env/scenery.js';
import { NOISE_GLSL } from '../scene-assets/lib/noise.js';
import { asFigure, comicPatch } from '../style/comic.js';
import { hideInto } from '../style/hide.js';
import { foeShadow } from '../style/foot-shadow.js';
import { PAL, vfx } from '../style/vfx.js';
import { warmKeep } from '../style/warm.js';
import { SND } from '../audio/sound.js';
import { lightMat } from './inch-look.js';
import { Bomb, BOMB, Cubs, CUBS, Surge, SURGE } from './tiny-dares.js';
import type { Beast } from './hatch.js';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Lo alto que es un bicho (m) y lo que miden sus modelos (src/combat/hatch-foes.ts). */
const TALL = 0.2, NAT: Record<Beast, number> = { crab: 1.57, mushroom: 2.07, skull: 1.55 };

// ---------------------------------------------------------------- los cascos

export type HelmKind = 'bucket' | 'pumpkin';
/** Cómo le queda a cada uno, en las medidas de su modelo: lo alto que lleva el borde, lo ancho que es y lo que lo echa atrás y lo ladea. */
const FIT: Record<Beast, { y: number; z: number; w: number; tilt: number }> = {
  crab: { y: 0.9, z: -0.06, w: 1.52, tilt: -0.1 },
  mushroom: { y: 1.38, z: 0, w: 1.5, tilt: -0.08 },
  skull: { y: 0.86, z: -0.12, w: 1.5, tilt: -0.13 },
};
interface Helm {
  o: Group;
  kind: Record<HelmKind, Group | null>;
  /** De quién es (su hueso de la cabeza), o suelto por el aire, cayendo. */
  on: Object3D | null;
  fall: number;
  v: Vector3;
  w: Vector3;
  /** El meneo de un golpe (se apaga) y lo abollado que está. */
  shake: number;
  dent: number;
  tilt: number;
  size: number;
}

// ---------------------------------------------------------------- el corro: la seta, en una pieza

/** La seta del catálogo, quieta en su postura de reposo y en una sola malla (la ligera): así el corro entero es un dibujo. */
function cubGeo(): BufferGeometry | null {
  const gltf = AssetManager.getGLTF('foe-mushroom');
  if (!gltf) return null;
  const root = gltf.scene, mixer = new AnimationMixer(root), clip = gltf.animations.find((a) => a.name === 'Idle');
  if (clip) {
    const a = mixer.clipAction(clip);
    a.setLoop(LoopOnce, 1);
    a.play();
    mixer.setTime(0.1);
  }
  root.updateMatrixWorld(true);
  let sm: SkinnedMesh | null = null;
  root.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh && o.name.startsWith('lejos')) sm = o as SkinnedMesh;
  });
  if (!sm) return null;
  const src = sm as SkinnedMesh, g0 = src.geometry, n = g0.attributes.position.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), p = new Vector3(), q = new Vector3(), d = new Vector3();
  src.skeleton.update();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(g0.attributes.position as BufferAttribute, i);
    d.fromBufferAttribute(g0.attributes.normal as BufferAttribute, i).multiplyScalar(0.01).add(p);
    src.applyBoneTransform(i, q.copy(p));
    src.applyBoneTransform(i, d);
    q.toArray(pos, i * 3);
    d.sub(q).normalize().toArray(nor, i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  for (const k of ['uv', 'color', '_hide']) if (g0.attributes[k]) g.setAttribute(k, g0.attributes[k]);
  if (g0.index) g.setIndex(g0.index);
  mixer.stopAllAction();
  return g;
}
/** La piel de la seta para una malla sin huesos: una copia (con huesos y sin ellos, cada vez que se turnaban cambiaba de sombreador). */
function cubMat(): Material | null {
  const gltf = AssetManager.getGLTF('foe-mushroom');
  let src: MeshStandardMaterial | null = null;
  gltf?.scene.traverse((o) => {
    if ((o as Mesh).isMesh && !src) src = (o as Mesh).material as MeshStandardMaterial;
  });
  if (!src) return null;
  const m = (src as MeshStandardMaterial).clone();
  delete m.userData.hide; // (Three no copia el sombreador propio: se le vuelve a poner)
  hideInto(m);
  comicPatch(m);
  m.defines = { ...m.defines, HIDE_K: (CUBS.s * 0.7).toFixed(2) };
  return m;
}

// ---------------------------------------------------------------- los dibujos del suelo

/** El aro de la bomba: hasta dónde llega y, dentro, lo que le queda de mecha, que se cierra. */
function bombRing(U: Record<'uK' | 'uT' | 'uA', { value: number }>): Mesh {
  const N = 48, d: number[] = [], ix: number[] = [];
  for (let i = 0; i <= N; i++) for (const r of [0, 1]) d.push(Math.cos((i / N) * TAU), r, Math.sin((i / N) * TAU));
  for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(d), 3));
  g.setIndex(ix);
  const m = new Mesh(g, lightMat(U, /* glsl */ `
    varying vec2 vP;
    void main() {
      vP = position.xz * position.y * 0.17;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
    }`, /* glsl */ `
    uniform float uK, uT, uA;
    varying vec2 vP;
    float ink(float d) { float e = fwidth(d) * 0.75 + 1e-5; return 1.0 - smoothstep(-e, e, d); }
    void main() {
      float r = length(vP), R = mix(0.07, 0.155, uK), hot = 0.5 + 0.5 * sin(uT * mix(34.0, 9.0, uK));
      float edge = ink(abs(r - 0.16) - 0.0016) * 0.5, ring = ink(abs(r - R) - 0.0042), fill = smoothstep(R, R * 0.35, r) * (0.1 + 0.16 * hot);
      vec3 c = mix(vec3(1.0, 0.13, 0.03), vec3(1.0, 0.62, 0.16), hot * (1.0 - uK));
      float a = max(max(edge, ring), fill) * uA, k = 0.95;`, DoubleSide));
  m.name = 'bomba-aro';
  m.userData.noInk = true;
  m.frustumCulled = false;
  m.renderOrder = -1;
  m.visible = false;
  return m;
}
/** La onda del jefe: un caballón de tierra con brasas que corre por el suelo, y el polvo que levanta. */
function surgeMesh(U: { uR: { value: number }; uT: { value: number }; uA: { value: number }; uDust: { value: Color } }): Mesh {
  const N = 96, rows: [number, number, number][] = [[-0.12, 0, 0], [-0.04, 0.026, 0.55], [0, 0.064, 1], [0.016, 0.036, 0.8], [0.034, 0, 0.25]], d: number[] = [], u: number[] = [], ix: number[] = [];
  for (let j = 0; j < rows.length; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    d.push(Math.cos(a), rows[j][1], Math.sin(a));
    u.push(rows[j][0], rows[j][2], a);
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + N + 1;
    ix.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(d), 3));
  g.setAttribute('aRow', new BufferAttribute(new Float32Array(u), 3));
  g.setIndex(ix);
  const m = new Mesh(g, lightMat(U, /* glsl */ `
    attribute vec3 aRow;
    uniform float uR, uT;
    varying vec3 vR; varying vec2 vP;
    void main() {
      float a = aRow.z, jag = 0.6 + 0.4 * sin(a * 31.0 + floor(uT * 9.0) * 1.7) * sin(a * 17.0 + 2.0);
      float r = max(0.02, uR + aRow.x + 0.006 * sin(a * 23.0));
      vec3 p = vec3(position.x * r, position.y * (0.55 + 0.75 * jag), position.z * r);
      vR = aRow; vP = p.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`, /* glsl */ `
    uniform float uT, uA; uniform vec3 uDust;
    varying vec3 vR; varying vec2 vP;
    ${NOISE_GLSL}
    void main() {
      float n = nz(vec2(vR.z * 22.0, vR.x * 60.0 - uT * 2.0)), n2 = nz(vP * 70.0), hot = smoothstep(0.52, 0.86, vR.y * (0.55 + 0.7 * n));
      // (tierra levantada, oscura, y por dentro la lumbre: del rojo al amarillo, con la cresta casi blanca)
      vec3 c = mix(uDust * (0.34 + 0.42 * n2), mix(vec3(0.95, 0.07, 0.02), vec3(1.0, 0.55, 0.1), smoothstep(0.35, 0.95, hot * (0.4 + 0.75 * n2))), hot);
      float a = smoothstep(0.02, 0.5, vR.y) * (0.55 + 0.45 * n) * uA;
      a = max(a, hot * uA);
      float k = 0.97;`, DoubleSide));
  m.name = 'onda-jefe';
  m.userData.noInk = true;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

// ----------------------------------------------------------------

/** Los dibujos de los retos: los mueve HatchSystem con lo que dice su lógica. */
export class DareLook {
  readonly grp = new Group();
  ready = false;
  private readonly helms: Helm[] = [];
  private bomb: Group | null = null;
  private readonly ringU = { uK: { value: 1 }, uT: { value: 0 }, uA: { value: 0 } };
  private readonly ring = bombRing(this.ringU);
  private cubs: InstancedMesh | null = null;
  private readonly surgeU = { uR: { value: 0.1 }, uT: { value: 0 }, uA: { value: 1 }, uDust: { value: new Color(0xcdb592) } };
  private readonly surge = surgeMesh(this.surgeU);
  private spark = 0;
  private dustT = 0;
  /** La que el jefe tiene en la boca antes de escupirla (en el mundo; `k`, de 0 a 1, lo que asoma). La pide HatchSystem en cada paso. */
  readonly held = { at: new Vector3(), yaw: 0, k: 0 };
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly q = new Quaternion();
  private readonly q2 = new Quaternion();
  private readonly m = new Matrix4();
  private readonly e = new Euler();
  private readonly up = new Vector3(0, 1, 0);
  private readonly ax = new Vector3(1, 0, 0);

  constructor() {
    this.grp.name = 'retos-diminutos';
    this.grp.add(this.ring, this.surge);
    for (const o of [this.ring, this.surge]) {
      const c = o.clone();
      c.visible = true;
      warmKeep(c);
    }
  }

  /** En el menú, en cuanto están los modelos: hace lo que va a hacer falta. */
  prepare(): boolean {
    if (this.ready) return true;
    const isl = kitParts('island'), cem = kitParts('cemetery'), geo = isl && cem && cubGeo(), mat = geo && cubMat();
    if (!isl || !cem || !geo || !mat) return false;
    const box = new Box3(), made = (parts: { geo: BufferGeometry; mat: Material }[], flip: boolean): Group => {
      // (de 1 m de ancho, con el borde en el suelo: el cubo, del revés)
      const g = new Group(), in_ = new Group();
      box.makeEmpty();
      for (const pt of parts) {
        pt.geo.computeBoundingBox();
        box.union(pt.geo.boundingBox!);
        const m = new Mesh(pt.geo, asFigure(pt.mat));
        m.castShadow = false;
        in_.add(m);
      }
      const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), k = 1 / w;
      in_.scale.setScalar(k);
      if (flip) in_.rotation.x = Math.PI;
      in_.position.set((-(box.max.x + box.min.x) / 2) * k, flip ? box.max.y * k : -box.min.y * k, ((box.max.z + box.min.z) / 2) * k * (flip ? 1 : -1));
      g.add(in_);
      return g;
    };
    for (let i = 0; i < 4; i++) {
      const o = new Group(), kind = { bucket: made(isl.Bucket, true), pumpkin: made(cem.pumpkin_orange_small, false) };
      o.add(kind.bucket, kind.pumpkin);
      o.visible = false;
      o.name = 'casco';
      this.grp.add(o);
      this.helms.push({ o, kind, on: null, fall: -1, v: new Vector3(), w: new Vector3(), shake: 0, dent: 0, tilt: 0, size: 1 });
      if (!i) {
        const c = o.clone();
        c.visible = true;
        warmKeep(c);
      }
    }
    this.bomb = new Group();
    for (const pt of isl.Bomb) {
      const m = new Mesh(pt.geo, asFigure(pt.mat));
      m.castShadow = false;
      this.bomb.add(m);
    }
    this.bomb.scale.setScalar(BOMB.r / 0.2135); // (la bola del kit mide 43 cm)
    this.bomb.visible = false;
    this.bomb.name = 'bomba-mecha';
    this.grp.add(this.bomb);
    const c = this.bomb.clone();
    c.visible = true;
    warmKeep(c);
    const mk = (n: number): InstancedMesh => {
      const im = new InstancedMesh(geo, mat, n);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      im.castShadow = false;
      im.name = 'setitas';
      return im;
    };
    this.cubs = mk(CUBS.n);
    this.cubs.visible = false;
    this.grp.add(this.cubs);
    warmKeep(mk(1));
    this.ready = true;
    return true;
  }

  clear(): void {
    for (const h of this.helms) this.drop(h);
    if (this.bomb) this.bomb.visible = false;
    if (this.cubs) this.cubs.visible = false;
    this.ring.visible = this.surge.visible = false;
  }

  // ---------------------------------------------------------------- los cascos

  /** Se lo pone a un bicho (`model`, su modelo); devuelve cuál es (−1: no queda ninguno o aún no están). */
  wear(model: Object3D, beast: Beast, kind: HelmKind): number {
    const i = this.helms.findIndex((h) => !h.o.visible), bone = model.getObjectByName('Head3');
    if (i < 0 || !bone) return -1;
    const h = this.helms[i], F = FIT[beast], w = F.w * (kind === 'pumpkin' ? 0.98 : 1);
    for (const k of ['bucket', 'pumpkin'] as const) h.kind[k]!.visible = k === kind;
    Object.assign(h, { on: bone, fall: -1, shake: 0, dent: 0, tilt: F.tilt, size: w });
    bone.add(h.o);
    h.o.position.set(0, F.y - 1.39, F.z);
    h.o.rotation.set(F.tilt, kind === 'pumpkin' ? 0.3 : 0.6, 0);
    h.o.scale.setScalar(w);
    h.o.visible = true;
    return i;
  }
  /** Un disparo rebota en él: se menea, se ladea y se le hunde un poco. */
  dent(i: number, at: Vector3): void {
    const h = this.helms[i];
    if (!h) return;
    h.shake = 1;
    h.dent++;
    vfx().bits(at, 5, 0.006, 1.6, 0.4, PAL.fire, 1, 0.7);
  }
  /** Fuera: sale volando de `at`, en el mundo (`dx`, `dz`: hacia dónde, lejos de ti). */
  pop(i: number, dx: number, dz: number): void {
    const h = this.helms[i];
    if (!h?.on) return;
    h.o.updateWorldMatrix(true, false);
    h.on.remove(h.o);
    h.o.matrixWorld.decompose(h.o.position, h.o.quaternion, h.o.scale);
    this.grp.add(h.o);
    h.on = null;
    h.fall = 0;
    h.size = h.o.scale.x;
    h.v.set(dx * 0.55 + (Math.random() - 0.5) * 0.3, 1.75, dz * 0.55 + (Math.random() - 0.5) * 0.3);
    h.w.set(5 + 4 * Math.random(), 3 * (Math.random() - 0.5), 6 * (Math.random() - 0.5));
  }
  private drop(h: Helm): void {
    h.on?.remove(h.o);
    h.on = null;
    h.fall = -1;
    h.o.visible = false;
    this.grp.add(h.o);
  }
  /** El bicho se va (se ha quitado): su casco, con él. */
  lose(i: number): void {
    const h = this.helms[i];
    if (h?.on) this.drop(h);
  }
  private stepHelms(dt: number): void {
    for (const h of this.helms) {
      if (!h.o.visible) continue;
      if (h.on) {
        h.shake = Math.max(0, h.shake - dt * 2.6);
        const k = h.shake * h.shake * Math.sin(h.shake * 26);
        h.o.rotation.x = h.tilt + 0.16 * k;
        h.o.rotation.z = (h.dent ? (h.dent % 2 ? 0.2 : -0.24) : 0) * (1 - h.shake) + 0.24 * k;
        h.o.scale.set(h.size, h.size * (1 - 0.09 * h.dent), h.size);
        continue;
      }
      // (por el aire, dando vueltas; bota con su ruido, rueda un poco y se encoge)
      h.fall += dt;
      h.v.y -= 7.5 * dt;
      h.o.position.addScaledVector(h.v, dt);
      const w = h.w.length();
      if (w > 1e-3) h.o.quaternion.premultiply(this.q.setFromAxisAngle(this.p.copy(h.w).divideScalar(w), w * dt));
      const r = h.size * 0.36;
      if (h.o.position.y < r) {
        h.o.position.y = r;
        if (h.v.y < -0.5) {
          SND.clank(h.o.position, clamp(-h.v.y / 2.5, 0.25, 0.8));
          vfx().puffs(this.p.copy(h.o.position).setY(0.02), 2, 0.03, 0.4, PAL.dust, 0.12, 0.06, 2.4, 0.4);
          h.v.y *= -0.42;
          h.w.multiplyScalar(0.6);
        } else h.v.y = 0;
        h.v.x *= 0.7;
        h.v.z *= 0.7;
        if (!h.v.y) h.w.multiplyScalar(Math.exp(-dt * 9));
      }
      const k = 1 - smooth(1.5, 1.85, h.fall);
      h.o.scale.setScalar(h.size * k);
      foeShadow(h.o.position.x, h.o.position.z, h.size * 0.5, h.o.position.y * 4, k);
      if (h.fall > 1.85) this.drop(h);
    }
  }

  // ---------------------------------------------------------------- lo que se mueve con su lógica (en la arena; `o`, su origen en el mundo)

  step(dt: number, time: number, o: Vector3, bomb: Bomb, cubs: Cubs, surge: Surge, dust: number): void {
    if (!this.ready) return;
    this.stepHelms(dt);
    this.stepBomb(dt, time, o, bomb);
    this.stepCubs(o, cubs);
    this.stepSurge(dt, time, o, surge, dust);
  }

  private stepBomb(dt: number, time: number, o: Vector3, B: Bomb): void {
    const g = this.bomb!, H = this.held, mouth = !B.on && H.k > 0.01;
    g.visible = B.on || mouth;
    this.ring.visible = B.state === 'roll';
    if (!g.visible) return;
    if (mouth) {
      g.position.copy(H.at);
      g.quaternion.setFromAxisAngle(this.up, H.yaw - 1.5708);
      g.scale.setScalar((BOMB.r / 0.2135) * H.k);
      H.k = 0;
      this.fuseOf(g, dt, 0.4);
      return;
    }
    g.position.copy(B.pos).add(o);
    // (rueda hacia donde va; ya quieta, con la mecha hacia arriba y temblando cuando está a punto)
    const k = B.fuse / B.fuse0, hot = B.state === 'roll' ? smooth(0.35, 0, k) : 0;
    this.q.setFromAxisAngle(this.up, B.yaw);
    g.quaternion.copy(this.q).multiply(this.q2.setFromAxisAngle(this.ax, B.roll));
    g.scale.setScalar((BOMB.r / 0.2135) * (1 + hot * 0.09 * (0.5 + 0.5 * Math.sin(time * 38))));
    foeShadow(g.position.x, g.position.z, BOMB.r * 1.25, Math.max(0, B.pos.y - BOMB.r) * 5);
    if (this.ring.visible) {
      this.ring.position.set(g.position.x, 0.008, g.position.z);
      this.ringU.uK.value = k;
      this.ringU.uT.value = time;
      this.ringU.uA.value = Math.min(1, (B.fuse0 - B.fuse) / 0.2);
    }
    this.fuseOf(g, dt, hot);
  }
  // la mecha: chispas en su punta, cada vez más
  private fuseOf(g: Group, dt: number, hot: number): void {
    this.spark += dt * (14 + 26 * hot);
    while (this.spark >= 1) {
      this.spark--;
      this.p.set(0.215, 0.464, -0.029).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position);
      vfx().flames(this.p, 1, 0.021, 0.16, PAL.fire, 0.14, 0.14);
      if (Math.random() < 0.5) vfx().bits(this.p, 1, 0.004, 0.6, 0.3, PAL.fire, 1, 0.9);
      if (Math.random() < 0.25) vfx().puffs(this.p, 1, 0.014, 0.5, PAL.smoke, 0.03, 0.14, 2.6, 0.35);
    }
  }

  private stepCubs(o: Vector3, C: Cubs): void {
    const im = this.cubs!;
    let n = 0;
    if (C.on) {
      const S = (TALL / NAT.mushroom) * CUBS.s;
      for (const c of C.list) {
        if (!c.on) continue;
        // (chafada, se hunde en el suelo al final)
        const gone = c.flat > 0 ? smooth(CUBS.flat - 0.22, CUBS.flat, c.flat) : 0, w = (1 - c.k * 0.62) * (1 - gone);
        this.p.set(o.x + c.pos.x, c.pos.y, o.z + c.pos.z);
        im.setMatrixAt(n++, this.m.compose(this.p, this.q.setFromEuler(this.e.set(0, c.yaw, 0)), this.s.set(S * w, S * Math.max(0.04, 1 + c.k), S * w)));
        foeShadow(this.p.x, this.p.z, 0.075 * CUBS.s * 1.45, c.pos.y * 6, 1 - gone);
      }
    }
    im.count = n;
    im.visible = n > 0;
    if (n) im.instanceMatrix.needsUpdate = true;
  }

  private stepSurge(dt: number, time: number, o: Vector3, W: Surge, dust: number): void {
    const m = this.surge;
    m.visible = W.on;
    if (!W.on) return;
    m.position.set(o.x + W.at.x, 0.004, o.z + W.at.z);
    this.surgeU.uR.value = W.r;
    this.surgeU.uT.value = time;
    this.surgeU.uA.value = Math.min(1, W.r / 0.16) * (1 - smooth(SURGE.reach * 0.72, SURGE.reach, W.r));
    this.surgeU.uDust.value.setHex(dust);
    // (la tierra que salta a su paso, sobre todo hacia ti)
    this.dustT += dt * 46;
    while (this.dustT >= 1) {
      this.dustT--;
      const a = Math.random() * TAU;
      this.p.set(m.position.x + Math.cos(a) * W.r, 0.03, m.position.z + Math.sin(a) * W.r);
      if (Math.random() < 0.4) vfx().bits(this.p, 1, 0.008, 0.9, 0.5, PAL.debris, 1, 1.1);
      else vfx().puffs(this.p, 1, 0.028, 0.5, PAL.dust, 0.08, 0.14, 2.6, 0.4);
    }
  }
}
