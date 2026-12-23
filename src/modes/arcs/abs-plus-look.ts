/**
 * Lo que se ve y se oye de lo nuevo de los abdominales (la lógica, abs-plus.ts):
 *
 * - **la serpiente**: perlas doradas talladas (con caras que atrapan la luz y giran: pedido del usuario, «los orbes tienen que
 *   tener relieve») con su halo, que llegan en fila (se esfuman al cogerlas);
 * - **la onda del abdominal explosivo** contra los bichos (pedido del usuario: «como una explosión de un campo de fuerza
 *   desde el usuario, una esfera cuyo núcleo es el usuario y que se expande reventando a los voladores»): una esfera de panal
 *   turquesa que crece desde tu cabeza y se desvanece;
 * - **los meteoritos**: rocas en llamas (las de los jefes, src/style/missile-fx.ts) y su sombra donde van a dar, que crece y se
 *   oscurece mientras caen, como los meteoritos de Combate;
 * - **el escudo**: bolas de plasma y, con los brazos arriba a media altura, un escudo hexagonal de luz delante de la cara (el
 *   campo de fuerza de los arcos);
 * - **los bichos**: la abeja y el murciélago del catálogo, que se plantan sobre tus piernas, se echan atrás antes de morder y
 *   caen derribados; son blancos del rayo (src/input/throw.ts);
 * - **el jefe**: el cíclope (piedras), el yeti (bolas de nieve) o el demonio verde (fuego verde), por oleadas, al fondo de la
 *   pista, grande; se echa atrás y lanza; mareado, se tambalea con estrellas;
 * (el río, la balsa y los retos con piezas de los kits: river-look.ts)
 *
 * Todo hecho la primera vez que hace falta (o al cargar sus modelos) y reutilizado: en plena ronda no se crea nada.
 */
import { AdditiveBlending, AnimationMixer, AssetManager, CircleGeometry, DataTexture, DoubleSide, Group, IcosahedronGeometry, LinearFilter, LoopOnce, LoopRepeat, Mesh, MeshBasicMaterial, MeshStandardMaterial, RGBAFormat, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, UnsignedByteType, Vector3, type AnimationAction, type Object3D, type SkinnedMesh } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Bolts } from '../../combat/bolt.js';
import { boltColor } from '../../combat/fx.js';
import { FOE_DEF } from '../../combat/foes.js';
import { HOOKS } from '../../core/state.js';
import type { LockTarget } from '../../combat/lockline.js';
import { Missile, type MissileKind } from '../../style/missile-fx.js';
import { warmKeep } from '../../style/warm.js';
import type { AbsBody } from './abs.js';
import { ABOSS, ABSX, type AbsBoss, type AbsBugs, type AbsMeteor, type AbsShield, type AbsSnake } from './abs-plus.js';
import { fieldMaterial, fieldMesh } from './wall-looks.js';

const ease = (k: number): number => 1 - (1 - k) * (1 - k);

/** La onda: hasta dónde llega (m) y lo que tarda (s). */
export const BLAST = { r: 3.4, t: 0.55 } as const;

/** La esfera de la onda: panal de hexágonos turquesa, más viva en el borde (de canto) y en su frente, que se desvanece. */
function blastMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
    fragmentShader: `uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        vec2 p = vec2(atan(vP.z, vP.x) * 3.0, vP.y * 3.0) / 0.32, r = vec2(1.0, 1.732), h = r * 0.5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b;
        float e = max(abs(g.x) * 0.866 + abs(g.y) * 0.5, abs(g.y)), line = smoothstep(0.38, 0.48, e);
        float rim = pow(1.0 - abs(dot(vN, vV)), 2.2), wave = 0.5 + 0.5 * sin(vP.y * 9.0 - uT * 18.0);
        float al = (0.1 + 0.55 * rim + line * (0.25 + 0.35 * wave)) * uA;
        gl_FragColor = vec4(mix(vec3(0.24, 0.94, 0.78), vec3(0.85, 1.0, 1.0), line * 0.7 + rim * 0.3), al);
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    toneMapped: false,
    fog: false,
  });
}

/** Un bicho como blanco del rayo (y de la diana). */
export interface AbsBugTarget extends LockTarget {
  readonly absBug: number;
}

interface Critter {
  kind: 'bee' | 'bat';
  g: Group;
  model: Object3D;
  mixer: AnimationMixer;
  fly: AnimationAction | null;
  bite: AnimationAction | null;
  hit: AnimationAction | null;
  die: AnimationAction | null;
  owner: AbsBugs | null;
  i: number;
  st: string;
  id: number;
}

interface BossLook {
  g: Group;
  mixer: AnimationMixer;
  idle: AnimationAction | null;
  bite: AnimationAction | null;
  hurt: AnimationAction | null;
  die: AnimationAction | null;
  jump: AnimationAction | null;
  ball: MissileKind;
  size: number;
}

/** Los jefes, por oleadas: su modelo, su tamaño (m) y lo que lanza. */
const BOSSES: { foe: string; h: number; ball: MissileKind; size: number }[] = [
  { foe: 'cyclops', h: 2.6, ball: 'meteor', size: 0.17 },
  { foe: 'yeti', h: 2.6, ball: 'snow', size: 0.19 },
  { foe: 'greendemon', h: 2.4, ball: 'greenFire', size: 0.17 },
];

/** Una mancha redonda y blanda (la sombra de los meteoritos y el halo de las perlas). */
function blob(): DataTexture {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([255, 255, 255, Math.round(255 * Math.pow(Math.max(0, 1 - Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2), 0.7))], (y * n + x) * 4);
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class AbsPlusLook {
  readonly root = new Group();
  // la serpiente
  private readonly pearls: { m: Mesh; halo: Sprite; owner: AbsSnake | null; i: number }[] = [];
  // los meteoritos
  private readonly meteors: { fx: Missile; shade: Mesh; owner: AbsMeteor | null; done: boolean; started: boolean }[] = [];
  // el escudo
  private readonly plasma: { fx: Missile; owner: AbsShield | null; i: number; done: boolean }[] = [];
  private shieldDisc!: Mesh;
  // los bichos
  private readonly critters: Critter[] = [];
  readonly targets: AbsBugTarget[] = [];
  private bugsBuilt = false;
  private nextId = 1;
  // el jefe
  private readonly bosses: (BossLook | null)[] = [];
  private bossFx!: Missile;
  private bossK = 0;
  private bossShotSeen = -1;
  private starT = 0;
  private readonly bossFrom = new Vector3();
  private readonly bossTo = new Vector3();
  private built = false;
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private shadeTex!: DataTexture;
  /** La onda: su esfera, cuándo empezó (s; <0, ninguna) y desde dónde. */
  private blastMesh!: Mesh;
  private blastMat!: ShaderMaterial;
  private blastT = -1;
  readonly blastAt = new Vector3();
  /** Los rayos del abdominal explosivo (al jefe mareado). */
  private readonly bolts = new Bolts({ sparks: (p, n, hex) => HOOKS.sparks(p, n, hex), zap: (p) => SND.zap(p) }, 4);

  /** Lo de siempre (sin modelos): perlas, meteoritos, plasma y el escudo. */
  build(): void {
    if (this.built) return;
    this.built = true;
    this.root.name = 'abdominales-mas';
    this.shadeTex = blob();
    // las perlas: talladas (caras planas que atrapan la luz al girar, con su brillo propio para verse de lejos) y su halo (dos
    // filas a la vez como mucho)
    const pg = new IcosahedronGeometry(0.065, 1), pm = new MeshStandardMaterial({ color: 0xffc94a, emissive: 0x7a4a00, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.22, flatShading: true });
    const hm = new SpriteMaterial({ map: this.shadeTex, color: 0xffc23a, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false });
    for (let i = 0; i < ABSX.snakeN * 2; i++) {
      const m = new Mesh(pg, pm), halo = new Sprite(hm);
      m.userData.noInk = true;
      halo.scale.setScalar(0.32);
      m.add(halo);
      m.visible = false;
      this.root.add(m);
      this.pearls.push({ m, halo, owner: null, i: 0 });
    }
    // los meteoritos y su sombra
    const sg = new CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {
      const fx = new Missile({ kind: 'meteor', size: 0.12 }), shade = new Mesh(sg, new MeshBasicMaterial({ color: 0x140c08, map: this.shadeTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
      shade.userData.noInk = true;
      shade.renderOrder = 1;
      shade.visible = false;
      this.root.add(fx.group, shade);
      this.meteors.push({ fx, shade, owner: null, done: false, started: false });
    }
    // el plasma y el escudo (un hexágono de campo de fuerza)
    for (let i = 0; i < ABSX.shieldN * 2; i++) {
      const fx = new Missile({ kind: 'plasma', size: 0.09 });
      this.root.add(fx.group);
      this.plasma.push({ fx, owner: null, i: 0, done: false });
    }
    this.shieldDisc = fieldMesh(new Mesh(new CircleGeometry(0.3, 6), fieldMaterial(false)));
    this.shieldDisc.userData.noInk = true;
    this.shieldDisc.renderOrder = 6;
    this.shieldDisc.visible = false;
    this.root.add(this.shieldDisc);
    this.bossFx = new Missile({ kind: 'meteor', size: 0.17 });
    this.root.add(this.bossFx.group);
    this.root.add(this.bolts.group);
    // la onda
    this.blastMat = blastMaterial();
    this.blastMesh = new Mesh(new SphereGeometry(1, 32, 20), this.blastMat);
    this.blastMesh.userData.noInk = true;
    this.blastMesh.renderOrder = 7;
    this.blastMesh.frustumCulled = false;
    this.blastMesh.visible = false;
    this.root.add(this.blastMesh);
    warmKeep(new Mesh(pg, pm));
  }

  // ---------------------------------------------------------------- la serpiente

  /** ¿Hay perlas libres para una serpiente? Y cógelas. */
  takeSnake(S: AbsSnake): boolean {
    const free = this.pearls.filter((p) => !p.owner);
    if (free.length < S.n) return false;
    for (let i = 0; i < S.n; i++) Object.assign(free[i], { owner: S, i });
    return true;
  }
  stepSnake(S: AbsSnake, t: number): void {
    for (const P of this.pearls) {
      if (P.owner !== S) continue;
      const i = P.i, z = S.pz(i), show = !S.done[i] || (!S.got[i] && z < S.pz(0) + 1);
      P.m.visible = show && !S.got[i];
      if (!P.m.visible) continue;
      P.m.position.set(S.px[i], S.py[i] + 0.015 * Math.sin(t * 5 + i), z);
      P.m.rotation.set(0.6 * Math.sin(t * 0.8 + i), t * 2.2 + i, 0); // (gira: sus caras destellan)
      const grow = Math.min(1, S.t / 0.4) * (S.done[i] ? 0.6 : 1);
      P.m.scale.setScalar(grow * (1 + 0.15 * Math.sin(t * 7 + i * 0.8)));
    }
    if (S.picked >= 0) {
      const at = this.v.set(S.px[S.picked], S.py[S.picked], S.pz(S.picked));
      HOOKS.sparks(at, 12, 0xffd166);
      SND.orb(at, false);
    }
  }

  // ---------------------------------------------------------------- los meteoritos

  takeMeteor(M: AbsMeteor): boolean {
    const s = this.meteors.find((x) => !x.owner);
    if (!s) return false;
    Object.assign(s, { owner: M, done: false, started: false });
    return true;
  }
  stepMeteor(M: AbsMeteor, dt: number, eye: Vector3, hurt: boolean): void {
    const s = this.meteors.find((x) => x.owner === M);
    if (!s || !M.falling) return;
    if (!s.started) {
      // (empieza a caer: su sombra donde va a dar y su silbido)
      s.started = true;
      s.shade.position.set(M.aim.x, 0.012, M.aim.z);
      s.shade.visible = true;
      SND.whoosh(this.v.set(M.from.x, M.from.y, M.from.z), 'throw');
    }
    const k = M.k;
    if (!s.done) {
      s.fx.fly(this.v.set(M.pos.x, M.pos.y, M.pos.z), dt, eye);
      const sm = s.shade.material as MeshBasicMaterial;
      s.shade.scale.setScalar(0.36 * (0.3 + 0.7 * k * k));
      sm.opacity = 0.15 + 0.6 * k;
      if (M.judged) {
        s.done = true;
        s.shade.visible = false;
        // (te da: estalla a un metro, hacia de donde vino; si no, se estrella a tu lado)
        if (hurt) s.fx.hit(this.w.set(M.from.x, M.from.y, M.from.z).sub(eye).setLength(1.1).add(eye), true);
        else {
          s.fx.hit(this.w.set(M.aim.x, 0.08, M.aim.z), true);
          SND.explosion(this.w);
        }
      }
    }
  }

  // ---------------------------------------------------------------- el escudo

  takeShield(S: AbsShield): boolean {
    const free = this.plasma.filter((p) => !p.owner);
    if (free.length < S.n) return false;
    for (let i = 0; i < S.n; i++) Object.assign(free[i], { owner: S, i, done: false });
    return true;
  }
  stepShield(S: AbsShield, dt: number, eye: Vector3, hands: { l: { ok: boolean; x: number; y: number; z: number }; r: { ok: boolean; x: number; y: number; z: number } }): void {
    // (dónde paran: delante de la cara, hacia los pies)
    const to = this.w.set(eye.x, eye.y + 0.05, eye.z - 0.38);
    for (const P of this.plasma) {
      if (P.owner !== S || P.done) continue;
      const k = S.k(P.i), F = S.from[P.i];
      if (k < 0) continue;
      if (S.done[P.i]) {
        P.done = true;
        const blocked = S.blockI === P.i || (S.hitI !== P.i && S.up);
        if (blocked) {
          P.fx.hit(to, false);
          HOOKS.sparks(to, 16, 0x7ff7e0);
          SND.metalHit(to, false);
        } else P.fx.hit(this.v.copy(to).sub(eye).setLength(1).add(eye), true);
        continue;
      }
      if (k < 0.12) P.fx.charge(this.v.set(F.x, F.y, F.z), k / 0.12);
      else P.fx.fly(this.v.set(F.x, F.y, F.z).lerp(to, ease(Math.min(1, k))), dt, eye);
    }
    // el escudo: con los brazos arriba a media altura, entre las manos (o delante de la cara)
    const D = this.shieldDisc;
    D.visible = S.up && !S.judged;
    if (!D.visible) return;
    const L = hands.l, R = hands.r;
    if (L.ok && R.ok) D.position.set((L.x + R.x) / 2, (L.y + R.y) / 2, (L.z + R.z) / 2 - 0.05);
    else D.position.copy(to);
    D.lookAt(eye);
    D.scale.setScalar(1 + 0.05 * Math.sin(S.t * 9));
  }
  hideShield(): void {
    this.shieldDisc.visible = false;
  }

  // ---------------------------------------------------------------- los bichos

  /** Los bichos, en cuanto estén sus modelos (¿ya?). */
  private buildBugs(): boolean {
    if (this.bugsBuilt) return true;
    for (const k of ['bee', 'bat'] as const) if (!AssetManager.getGLTF(FOE_DEF[k].asset, { shared: true })) return false;
    for (const k of ['bee', 'bat', 'bee', 'bat', 'bee', 'bat'] as const) this.critters.push(this.critter(k));
    for (const k of ['bee', 'bat'] as const) warmKeep(AssetManager.getGLTF(FOE_DEF[k].asset)!.scene);
    for (const C of this.critters) {
      const T: AbsBugTarget = {
        get alive(): boolean {
          return !!C.owner && C.owner.live(C.i) && C.g.visible;
        },
        get absBug(): number {
          return C.id;
        },
        radius: 0.25,
        root: C.model,
        lockScale: 0.7,
        center: (out: Vector3): Vector3 => C.g.getWorldPosition(out),
      };
      this.targets.push(T);
    }
    this.bugsBuilt = true;
    return true;
  }

  private critter(kind: 'bee' | 'bat'): Critter {
    const d = FOE_DEF[kind], gltf = AssetManager.getGLTF(d.asset)!, model = gltf.scene, g = new Group(), S = 0.5;
    model.scale.setScalar(S / (d.h / d.k));
    model.position.y = -S * d.ctr;
    model.traverse((o) => {
      const m = o as SkinnedMesh;
      if (m.isSkinnedMesh) m.frustumCulled = false;
    });
    g.add(model);
    g.visible = false;
    this.root.add(g);
    const mixer = new AnimationMixer(model), act = (n: string, loop: boolean): AnimationAction | null => {
      const c = gltf.animations.find((x) => x.name === n);
      if (!c) return null;
      const A = mixer.clipAction(c);
      if (loop) {
        A.setLoop(LoopRepeat, Infinity);
        A.play();
      } else {
        A.setLoop(LoopOnce, 1);
        A.clampWhenFinished = true;
      }
      return A;
    };
    return { kind, g, model, mixer, fly: act(d.clips.walk, true), bite: act(d.clips.attack, false), hit: act(d.clips.hit, false), die: act(d.clips.death, false), owner: null, i: 0, st: '', id: 0 };
  }

  private gesture(C: Critter, A: AnimationAction | null): void {
    if (!A) return;
    A.reset().play();
    if (C.fly) A.crossFadeFrom(C.fly, 0.12, false);
  }

  /** ¿Hay bichos libres para este reto? Y cógelos (mezclando abejas y murciélagos). */
  takeBugs(G: AbsBugs): boolean {
    if (!this.buildBugs()) return false;
    const free = this.critters.filter((c) => !c.owner);
    if (free.length < G.bugs.length) return false;
    G.bugs.forEach((_, i) => {
      const C = free[i];
      Object.assign(C, { owner: G, i, st: '', id: this.nextId++ });
      C.fly?.reset().play();
      C.g.scale.setScalar(1);
    });
    return true;
  }
  stepBugs(G: AbsBugs, dt: number, eye: Vector3, arenaDepth: number): void {
    for (const C of this.critters) {
      if (C.owner !== G) continue;
      const B = G.bugs[C.i], k = G.t - B.st0;
      C.mixer.update(dt);
      if (B.st !== C.st) {
        C.st = B.st;
        const at = C.g.getWorldPosition(this.v);
        if (B.st === 'wind') {
          this.gesture(C, C.bite);
          SND.roar(at, 1, C.kind);
        } else if (B.st === 'bite') SND.whoosh(at, 'flyer');
        else if (B.st === 'down') {
          this.gesture(C, C.die);
          HOOKS.sparks(at, 20, 0xffd166);
        }
      }
      C.g.visible = B.st !== 'gone' && !(B.st === 'down' && k > 1.2);
      if (!C.g.visible) continue;
      const P = C.g.position;
      if (B.st === 'in') {
        // (desde el fondo, de lo alto, frenando al llegar)
        const e = ease(Math.min(1, G.t / ABSX.bugsIn));
        P.set(B.x * 2 + (B.x - B.x * 2) * e, 2.8 + (B.y - 2.8) * e, -arenaDepth + 1 + (B.z + arenaDepth - 1) * e);
      } else if (B.st === 'wait') P.set(B.x + 0.06 * Math.sin(G.t * 1.7 + C.i), B.y + 0.05 * Math.sin(G.t * 2.3 + C.i * 2), B.z);
      else if (B.st === 'wind') P.set(B.x, B.y + 0.15 * ease(Math.min(1, k / 0.8)), B.z - 0.3 * ease(Math.min(1, k / 0.8)));
      else if (B.st === 'bite') {
        // (a tu cara y, tras morder, se va por arriba)
        const e = Math.min(1, k / 0.35);
        if (k < 0.35) P.set(B.x + (eye.x - B.x) * e, B.y + (eye.y + 0.05 - B.y) * e, B.z - 0.3 + (eye.z - 0.25 - B.z + 0.3) * e);
        else P.y += dt * 4;
      } else if (B.st === 'down') {
        P.y = Math.max(0.1, P.y - dt * (1 + k * 6));
        C.g.rotation.z += dt * 6;
      }
      // (a tus ojos, también hacia abajo: tumbado estás más bajo que ellos y, mirando de frente, parecía que miraban al cielo; tras
      // morder, se van como iban)
      if (B.st !== 'down' && !(B.st === 'bite' && k > 0.3)) C.g.lookAt(eye);
    }
  }
  /** El rayo da a un bicho (`absBug`): ¿derribado? */
  hitBug(id: number, dmg: number): boolean {
    const C = this.critters.find((c) => c.id === id && c.owner);
    if (!C || !C.owner) return false;
    const down = C.owner.shoot(C.i, dmg);
    if (!down) this.gesture(C, C.hit);
    return down;
  }

  // ---------------------------------------------------------------- el jefe

  private bossOf(i: number): BossLook | null {
    const have = this.bosses[i];
    if (have) return have;
    const K = BOSSES[i], d = FOE_DEF[K.foe], gltf = AssetManager.getGLTF(d.asset);
    if (!gltf) return null;
    const model = gltf.scene, g = new Group();
    model.scale.setScalar(K.h / (d.h / d.k));
    model.traverse((o) => {
      const m = o as SkinnedMesh;
      if (m.isSkinnedMesh) m.frustumCulled = false;
      if ((m as unknown as Mesh).isMesh) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.side = DoubleSide;
    });
    g.add(model);
    g.visible = false;
    this.root.add(g);
    const mixer = new AnimationMixer(model), act = (n: string, loop: boolean): AnimationAction | null => {
      const c = gltf.animations.find((x) => x.name === n);
      if (!c) return null;
      const A = mixer.clipAction(c);
      A.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      A.clampWhenFinished = !loop;
      return A;
    };
    const B: BossLook = { g, mixer, idle: act('Idle', true), bite: act('Bite_Front', false), hurt: act('HitRecieve', false), die: act('Death', false), jump: act('Jump', false), ball: K.ball, size: K.size };
    B.idle?.play();
    this.bosses[i] = B;
    return B;
  }
  private bossPlay(B: BossLook, a: AnimationAction | null): void {
    if (!a) return;
    a.reset().play();
    if (B.idle && a !== B.idle) a.crossFadeFrom(B.idle, 0.12, false);
  }

  /** Qué jefe sale en la oleada `wave` (1, 2, 3…). */
  bossFor(wave: number): void {
    this.bossK = (Math.max(1, wave) - 1) % BOSSES.length;
    const K = BOSSES[this.bossK];
    this.bossFx.setLook({ kind: K.ball, size: K.size });
  }

  /** Cada fotograma: el jefe (J), tu cabeza y tu cuerpo. */
  stepBoss(J: AbsBoss, dt: number, eye: Vector3, body: AbsBody, standY = 0): void {
    const B = this.bossOf(this.bossK);
    for (const x of this.bosses) if (x && x !== B) x.g.visible = false;
    this.bossFx.update(dt);
    if (!B) return;
    const show = J.st !== 'off' && !(J.st === 'down' && J.t > 3);
    B.g.visible = show;
    if (!show) {
      this.bossFx.stop();
      return;
    }
    B.mixer.update(dt);
    const z = eye.z - ABOSS.dist;
    let y = standY;
    if (J.st === 'intro') {
      const e = Math.min(1, J.t / ABOSS.intro);
      y = standY + 8 * (1 - e) * (1 - e);
      if (J.t < dt * 2) this.bossPlay(B, B.jump);
    } else if (J.st === 'down') {
      if (J.t < dt * 2) this.bossPlay(B, B.die);
      y = standY - Math.max(0, J.t - 1.5) * 0.8;
    }
    B.g.position.set(0, y, z);
    B.g.lookAt(this.v.set(eye.x, y, eye.z));
    if (J.st === 'dizzy') {
      B.g.rotateZ(Math.sin(J.t * 3) * 0.15);
      this.starT -= dt;
      if (this.starT <= 0) {
        this.starT = 0.4;
        HOOKS.sparks(this.v.set(0, standY + BOSSES[this.bossK].h + 0.2, z), 6, 0xfff27a);
      }
    }
    // lo que lanza: crece en su mano al echarse atrás, vuela hacia ti y sigue de largo
    const hand = this.bossFrom.set(0.35, standY + BOSSES[this.bossK].h * 0.7, z + 0.4);
    if (J.st === 'wind') {
      if (this.bossShotSeen !== J.thrown + J.hits * 10) {
        this.bossShotSeen = J.thrown + J.hits * 10;
        this.bossPlay(B, B.bite);
        SND.roar(this.v.set(0, 2, z), 1.4, BOSSES[this.bossK].foe);
      }
      this.bossFx.charge(hand, J.t / ABOSS.wind);
      const ty = J.shotY(body);
      this.bossTo.set(J.shot === 'side' ? J.aimX : eye.x, ty, eye.z);
    } else if (J.st === 'fly') {
      const e = J.t / ABOSS.fly;
      if (J.shot === 'low') {
        // (la baja rueda por el suelo, botando)
        const yy = this.bossTo.y + Math.abs(Math.sin(e * 9)) * 0.12 * (1 - e) + (hand.y - this.bossTo.y) * Math.max(0, 1 - e * 4);
        this.v.copy(hand).lerp(this.bossTo, e).setY(yy);
      } else this.v.copy(hand).lerp(this.bossTo, e).setY(hand.y + (this.bossTo.y - hand.y) * e + Math.sin(Math.min(1, e) * Math.PI) * (J.shot === 'high' ? 0.5 : 0.25));
      this.bossFx.fly(this.v, dt, eye);
    }
  }
  /** Lo que lanzó: esquivado (sigue de largo) o te da (estalla delante de ti). */
  bossDodged(): void {
    this.bossFx.coast(0.5);
  }
  bossBurned(eye: Vector3): void {
    this.bossFx.hit(this.v.set(eye.x, eye.y + 0.1, eye.z - 1.1), true);
  }
  bossHurt(): void {
    const B = this.bosses[this.bossK];
    if (B) this.bossPlay(B, B.hurt);
  }

  // ---------------------------------------------------------------- soltar

  /** Suelta lo que usaba el reto `c` (al acabar), sin tirar nada. */
  release(c: object): void {
    for (const P of this.pearls) if (P.owner === c) {
      P.owner = null;
      P.m.visible = false;
    }
    for (const s of this.meteors) if (s.owner === c) {
      if (!s.done) s.fx.stop();
      s.owner = null;
      s.shade.visible = false;
    }
    for (const P of this.plasma) if (P.owner === c) {
      if (!P.done) P.fx.stop();
      P.owner = null;
    }
    for (const C of this.critters) if (C.owner === c) {
      C.owner = null;
      C.g.visible = false;
      C.g.rotation.set(0, 0, 0);
      C.id = 0;
    }
  }

  /** Al acabar la ronda (o salir de los abdominales): nada a la vista. */
  clear(): void {
    for (const P of this.pearls) {
      P.owner = null;
      P.m.visible = false;
    }
    for (const s of this.meteors) {
      s.owner = null;
      s.shade.visible = false;
      s.fx.stop();
    }
    for (const P of this.plasma) {
      P.owner = null;
      P.fx.stop();
    }
    for (const C of this.critters) {
      C.owner = null;
      C.g.visible = false;
      C.id = 0;
    }
    for (const B of this.bosses) if (B) B.g.visible = false;
    this.bossFx?.stop();
    if (this.shieldDisc) this.shieldDisc.visible = false;
  }

  /** Un rayo de `from` a `to` (el abdominal explosivo; el de Combate, con su fogonazo). */
  /** La onda del abdominal explosivo: sale de `at` (tu cabeza). */
  blast(at: Vector3): void {
    this.blastAt.copy(at);
    this.blastT = 0;
    this.blastMesh.position.copy(at);
    this.blastMesh.visible = true;
    SND.shock(at);
  }

  /** Cada fotograma: lo que ha crecido la onda (m; −1, ninguna). */
  stepBlast(dt: number, t: number): number {
    if (this.blastT < 0) return -1;
    this.blastT += dt;
    const k = this.blastT / BLAST.t;
    if (k >= 1.35) {
      this.blastT = -1;
      this.blastMesh.visible = false;
      return -1;
    }
    const r = BLAST.r * ease(Math.min(1, k));
    this.blastMesh.scale.setScalar(Math.max(0.05, r));
    this.blastMat.uniforms.uT.value = t;
    this.blastMat.uniforms.uA.value = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.15) / 1.2);
    return r;
  }

  zap(from: Vector3, to: Vector3): void {
    this.bolts.start(from, to, 1, boltColor(false, 1), 1 + from.distanceTo(to) / 6);
  }

  /** Dónde está el jefe (su pecho), para el rayo. */
  bossAt(out: Vector3): Vector3 {
    const B = this.bossOf(this.bossK);
    return B ? out.copy(B.g.position).setY(B.g.position.y + BOSSES[this.bossK].h * 0.6) : out.set(0, 1.5, -ABOSS.dist);
  }

  /** Cada fotograma: las bolas (lo que sueltan al volar) y los rayos. */
  tick(dt: number, eye: Vector3): void {
    this.bolts.update(dt, eye);
    for (const s of this.meteors) s.fx.update(dt);
    for (const P of this.plasma) P.fx.update(dt);
  }
}
