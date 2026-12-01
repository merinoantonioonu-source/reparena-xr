/**
 * Lo que se ve y se oye de los voladores del vuelo sobre el recorrido (la lógica, `plat/fly-foes.ts`): los del catálogo (la
 * abeja, el murciélago y el pulpo volador, con sus animaciones: vuelan, se echan atrás al atacar, se quejan al recibir y caen
 * derribados) y el jefe, el dragón oriental de Barras (hecho por piezas: `SerpentLook`), algo más pequeño que en el cielo de
 * Barras (allí, a 30 m; aquí, a 16); la diana de Combate en el que recibirá tu rayo; sus bolas (src/style/missile-fx.ts) y tus
 * rayos (los de Combate, src/combat/bolt.ts), que salen de la mano que levantas.
 *
 * Dónde va cada uno lo dice `toRoom` (de la Travesía: del marco del vuelo al de su mundo, que volando baja y se ladea). Los
 * voladores van en ese mundo (`root`); la diana, las cuentas de vida, tus rayos y sus bolas, en la sala (`fx` y `life`), como
 * en la plancha a un brazo de Combate: el usuario veía la diana descolocada y el rayo lejos de su mano cuando iban en el mundo
 * de la Travesía, que volando está unos metros más abajo. Hecho al empezar y reutilizado: en plena partida no se crea nada.
 */
import { AnimationMixer, AssetManager, Group, LoopOnce, LoopRepeat, Vector3, type AnimationAction, type Object3D, type SkinnedMesh, type WebGLRenderer } from '@iwsdk/core';
import { SND } from '../../audio/sound.js';
import { Bolts, type Lightning } from '../../combat/bolt.js';
import { FOE_DEF } from '../../combat/foes.js';
import { boltColor } from '../../combat/fx.js';
import { LifeBeads } from '../../combat/life.js';
import { LockLines, type LockTarget } from '../../combat/lockline.js';
import { HOOKS } from '../../core/state.js';
import { Missile, type MissileKind } from '../../style/missile-fx.js';
import { warmKeep } from '../../style/warm.js';
import { SERPENT_BOSS, SerpentLook } from '../bars/serpent-look.js';
import type { Target } from '../../input/target.js';
import { FF_KIND, type FfFoe, type FfKind, type FlyFoes } from './plat/fly-foes.js';

/** Cuántos de cada volador se preparan (el jefe, uno). */
const POOL: Record<Exclude<FfKind, 'boss'>, number> = { bee: 2, bat: 2, cthulhu: 2 };
/** El jefe: el dragón oriental de Barras, rojo y oro, a la medida de la Travesía (la cabeza y el largo, m). */
const BOSS_LOOK = { ...SERPENT_BOSS, hs: 2.2, len: 22, rings: 48 };
/** Lo que escupe cada uno y el tamaño de su bola (m). */
const BALL: Partial<Record<FfKind, { kind: MissileKind; size: number }>> = { cthulhu: { kind: 'plasma', size: 0.25 }, boss: { kind: 'fire', size: 0.4 } };
/** Su voz (las de Combate). */
const VOICE: Record<FfKind, string> = { bee: 'bee', bat: 'bat', cthulhu: 'cthulhu', boss: 'dragon' };
/** Los rayos: lo que tardan en llegar (s, más la distancia a 1/`BOLT_V` s por m). */
const BOLT_T = 0.06, BOLT_V = 60;

/** Un volador como blanco de la sacudida (de pie sobre el mapa: `src/input/throw.ts`). */
export interface FfTarget extends Target {
  readonly ffId: number;
}

interface Critter {
  kind: FfKind;
  g: Group;
  /** Vuela de verdad (ni cae ni se va). */
  ok: boolean;
  mixer: AnimationMixer | null;
  serp: SerpentLook | null;
  fly: AnimationAction | null;
  bite: AnimationAction | null;
  hit: AnimationAction | null;
  die: AnimationAction | null;
  id: number;
  spin: number;
  lock: LockTarget & { scale: number; live: boolean };
}

export class FlyFoesLook {
  /** Los voladores (en el mundo de la Travesía). */
  readonly root = new Group();
  /** Lo que va en la sala: la diana, tus rayos y sus bolas; y las cuentas de vida (las de Combate). */
  readonly fx = new Group();
  readonly life = new LifeBeads();
  private readonly critters: Critter[] = [];
  private readonly missiles: Missile[] = [];
  private readonly wasOn: boolean[] = [];
  private readonly bolts: Bolts;
  private readonly flying: { lt: Lightning; id: number; t: number; dur: number }[] = [];
  private readonly lock = new LockLines();
  /** Los blancos de la sacudida (uno por volador preparado) y al que apuntas ahora (la diana va a él un momento). */
  readonly targets: FfTarget[] = [];
  private aimed: Critter | null = null;
  private aimT = 0;
  private built = false;
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private readonly from = new Vector3();

  /** `toRoom`: dónde está en el mundo de la Travesía (`space`) lo que va en `u`, `a`, `z` del vuelo. */
  constructor(private readonly F: FlyFoes, private readonly toRoom: (u: number, a: number, z: number, out: Vector3) => Vector3, private readonly space: Object3D) {
    this.root.name = 'voladores-travesia';
    this.fx.name = 'voladores-travesia-fx';
    for (let i = 0; i < F.shots.length; i++) {
      const M = new Missile({ kind: 'fire', size: 0.3 });
      this.fx.add(M.group);
      this.missiles.push(M);
      this.wasOn.push(false);
    }
    this.bolts = new Bolts({ sparks: (p, n, hex) => HOOKS.sparks(p, n, hex), zap: (p) => SND.zap(p) }, 6);
    this.fx.add(this.bolts.group, this.lock.group);
  }

  /** Lo de `u`, `a`, `z` del vuelo, en la sala. */
  private toWorld(u: number, a: number, z: number, out: Vector3): Vector3 {
    return this.space.localToWorld(this.toRoom(u, a, z, out));
  }

  /** Los voladores, en cuanto sus modelos estén cargados (¿ya?). */
  build(): boolean {
    if (this.built) return true;
    for (const k of Object.keys(POOL) as (keyof typeof POOL)[]) if (!AssetManager.getGLTF(FOE_DEF[k].asset, { shared: true })) return false;
    for (const k of Object.keys(POOL) as (keyof typeof POOL)[]) {
      for (let i = 0; i < POOL[k]; i++) this.critters.push(this.critter(k));
      warmKeep(AssetManager.getGLTF(FOE_DEF[k].asset)!.scene); // (uno más, para precompilarlo en el menú)
    }
    this.critters.push(this.serpent());
    for (const C of this.critters)
      this.targets.push({
        get alive(): boolean {
          return C.id !== 0 && C.ok && C.g.visible;
        },
        get ffId(): number {
          return C.id;
        },
        radius: C.lock.radius,
        center: (out: Vector3): Vector3 => C.g.getWorldPosition(out),
      });
    this.built = true;
    return true;
  }

  private lockOf(g: Group, root: Object3D, radius: number): Critter['lock'] {
    const lock = {
      scale: 1,
      live: false,
      radius,
      root,
      get alive(): boolean {
        return lock.live;
      },
      get lockScale(): number {
        return lock.scale;
      },
      center: (out: Vector3): Vector3 => g.getWorldPosition(out),
    };
    return lock;
  }

  // uno del catálogo, a su tamaño, con su vuelo y sus gestos (atacar, recibir, caer)
  private critter(kind: keyof typeof POOL): Critter {
    const d = FOE_DEF[kind], gltf = AssetManager.getGLTF(d.asset)!, model = gltf.scene, g = new Group();
    const S = FF_KIND[kind].size;
    model.scale.setScalar(S / (d.h / d.k));
    model.position.y = -S * d.ctr;
    model.traverse((o) => {
      const m = o as SkinnedMesh;
      if (m.isSkinnedMesh) m.frustumCulled = false;
    });
    g.add(model);
    g.visible = false;
    this.root.add(g);
    const mixer = new AnimationMixer(model), clip = (n: string) => gltf.animations.find((c) => c.name === n);
    const act = (n: string, loop: boolean): AnimationAction | null => {
      const c = clip(n);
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
    return { kind, g, mixer, serp: null, fly: act(d.clips.walk, true), bite: act(d.clips.attack, false), hit: act(d.clips.hit, false), die: act(d.clips.death, false), id: 0, ok: false, spin: 0, lock: this.lockOf(g, model, S / 2) };
  }

  // el jefe: el dragón oriental; su cabeza es `g` (la diana va a ella) y el cuerpo lo rehace `SerpentLook` en cada fotograma
  private serpent(): Critter {
    const S = new SerpentLook(this.root, BOSS_LOOK), g = S.g;
    S.visible = false;
    warmKeep(S.body.clone());
    return { kind: 'boss', g, mixer: null, serp: S, fly: null, bite: null, hit: null, die: null, id: 0, ok: false, spin: 0, lock: this.lockOf(g, g, BOSS_LOOK.hs * 0.7) };
  }

  private gesture(C: Critter, A: AnimationAction | null): void {
    if (!A) return;
    A.reset().play();
    if (C.fly) A.crossFadeFrom(C.fly, 0.12, false);
  }

  /** Lo que se ve y se oye de un suceso (`k`, del volador `id` en `u`, `a`, `z`); tu rayo sale de `hand` (la mano levantada). */
  event(k: string, id: number, kind: FfKind | '', u: number, a: number, z: number, big: boolean, hand: Vector3 | null, eye: Vector3): void {
    this.space.updateWorldMatrix(true, false);
    const C = id ? this.critters.find((c) => c.id === id) : undefined;
    const at = C?.g.visible ? C.g.getWorldPosition(this.v) : this.toWorld(u, a, z, this.v);
    const near = this.near(at, eye);
    if (k === 'wind') {
      if (C) this.gesture(C, C.bite);
      if (kind) SND.roar(near, kind === 'boss' ? 0.8 : 1, VOICE[kind]);
    } else if (k === 'fire' || k === 'go') SND.whoosh(near, k === 'fire' ? 'throw' : 'flyer');
    else if (k === 'shot') {
      // tu rayo: de la mano que levantas (sin ella, de delante de tu cara) hasta él (sin nadie, hacia delante)
      this.from.copy(hand ?? this.w.set(eye.x, eye.y - 0.3, eye.z - 0.4));
      const to = id ? at : this.w.set(this.from.x, this.from.y - 1, this.from.z - 12), d = this.from.distanceTo(to);
      // (como el de Combate: el fogonazo en la mano y el rayo que sigue al blanco hasta alcanzarlo)
      const col = boltColor(false, 1), lt = this.bolts.start(this.from, to, 1, col, 1 + d / 40);
      this.flying.push({ lt, id, t: 0, dur: BOLT_T + d / BOLT_V });
      HOOKS.sparks(this.from, 8, col);
      SND.bolt(this.from, 1);
    } else if (k === 'hit' || k === 'kill') {
      if (C) this.gesture(C, k === 'kill' ? C.die : C.hit);
      HOOKS.sparks(at, k === 'kill' ? (big ? 60 : 26) : 10, k === 'kill' ? 0xffd166 : 0x9fe8ff);
      SND.boltHit(near, k === 'kill' ? 2 : 0);
    }
  }

  // un sitio para oír algo lejano: a 4 m de tus ojos, hacia allí
  private readonly nearV = new Vector3();
  private near(at: Vector3, eye: Vector3): Vector3 {
    const d = this.nearV.copy(at).sub(eye), m = d.length();
    return m > 4 ? d.multiplyScalar(4 / m).add(eye) : this.nearV.copy(at);
  }

  /** Un fotograma: dónde está cada uno, sus bolas, tus rayos, la diana y sus cuentas de vida; `you`: dónde vas (m, en el
   * marco del vuelo). */
  step(dt: number, show: boolean, eye: Vector3, youU: number, youA: number, renderer: WebGLRenderer): void {
    this.root.visible = this.fx.visible = show;
    this.life.points.visible = show && this.life.points.visible;
    if (!this.built || !show) {
      if (this.built) {
        this.life.begin();
        this.life.end(dt, eye, renderer);
        this.life.points.visible = false;
      }
      return;
    }
    this.space.updateWorldMatrix(true, false);
    const F = this.F;
    // (los que ya no vuelan, libres)
    for (const C of this.critters)
      if (C.id && !F.foes.some((f) => f.id === C.id && f.st !== 'off')) {
        C.id = 0;
        C.g.visible = false;
        if (C.serp) C.serp.visible = false;
      }
    const you = this.toRoom(youU, youA, 0, this.w);
    const ex = you.x, ey = you.y, ez = you.z;
    for (const f of F.foes) {
      if (f.st === 'off') continue;
      let C = this.critters.find((c) => c.id === f.id);
      if (!C) {
        C = this.critters.find((c) => !c.id && c.kind === f.kind);
        if (!C) continue;
        C.id = f.id;
        C.spin = 0;
        C.fly?.reset().play();
        if (C.serp) {
          this.toRoom(f.u, f.a, f.z, C.g.position);
          C.serp.reset(ex, ey, ez);
        }
      }
      C.g.visible = true;
      C.ok = f.st !== 'fall' && f.st !== 'leave';
      C.mixer?.update(dt);
      this.toRoom(f.u, f.a, f.z, C.g.position);
      const lx = ex - C.g.position.x, ly = ey - C.g.position.y, lz = ez - C.g.position.z;
      if (C.serp) {
        // la cabeza, hacia ti; el cuerpo la sigue serpenteando, estirado hacia delante (te mira de frente)
        C.g.rotation.set(-Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(lx, lz), f.st === 'fall' ? (C.spin += dt * 2) : 0, 'YXZ');
        C.serp.visible = true;
        C.serp.flash(f.flash > 0 ? Math.min(1, f.flash * 5) : 0);
        C.serp.update(dt, ex, ey, ez, 0, -1, f.st === 'wind' || f.salvo > 0 ? 1 : 0);
        continue;
      }
      C.g.rotation.set(0, Math.atan2(lx, lz), 0);
      if (f.st === 'fall') {
        C.spin += dt * 5;
        C.g.rotation.z = C.spin;
      }
    }
    this.stepShots(dt, eye, youU, youA);
    this.stepBolts(dt, eye);
    this.stepLock(dt, eye);
    // las cuentas de vida (las de Combate): encima de cada uno, una bolita por rayo que le queda
    this.life.begin();
    for (const f of F.foes) {
      if (f.st === 'off' || f.st === 'fall' || f.st === 'leave') continue;
      const C = this.critters.find((c) => c.id === f.id);
      if (!C) continue;
      // (más grandes cuanto más lejos, como la diana: a 10 m, las de 6,5 cm de Combate eran un punto)
      const p = C.g.getWorldPosition(this.w), top = C.serp ? BOSS_LOOK.hs * 0.9 : FF_KIND[f.kind].size * 0.75, k = Math.min(5, Math.max(1, p.distanceTo(eye) / 4));
      this.life.add(f, p.x, p.y + top, p.z, f.hp, f.hpMax, k);
    }
    this.life.end(dt, eye, renderer);
  }

  // sus bolas: vuelan y, al acabar, estallan delante de ti (si te dan) o siguen de largo
  private stepShots(dt: number, eye: Vector3, youU: number, youA: number): void {
    const F = this.F;
    for (let i = 0; i < F.shots.length; i++) {
      const S = F.shots[i], M = this.missiles[i];
      M.update(dt);
      if (S.on) {
        if (!this.wasOn[i]) M.setLook(BALL[F.foes.find((f) => f.id === S.from)?.kind ?? 'boss'] ?? BALL.boss!);
        M.fly(this.toWorld(S.u, S.a, S.z, this.v), dt, eye);
      } else if (this.wasOn[i]) {
        // (te ha dado si acabó donde estás: estalla delante, a más de un metro; si no, sigue de largo)
        if (Math.hypot(S.tu - youU, S.ta - youA) < 1.1) M.hit(this.v.set(eye.x, eye.y - 0.4, eye.z - 1.3), S.big);
        else M.coast(0.4);
      }
      this.wasOn[i] = S.on;
    }
  }

  // tus rayos en camino: la cabeza sigue al blanco (que se mueve)
  private stepBolts(dt: number, eye: Vector3): void {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const B = this.flying[i];
      B.t += dt;
      const C = B.id ? this.critters.find((c) => c.id === B.id && c.g.visible) : null;
      if (C) C.g.getWorldPosition(B.lt.to);
      const k = Math.min(1, B.t / B.dur);
      B.lt.k = Math.max(B.lt.k, k);
      if (k < 1) continue;
      B.lt.arrive();
      this.flying.splice(i, 1);
    }
    this.bolts.update(dt, eye);
  }

  // la diana (la de Combate) en el que recibirá tu rayo: el que va a atacar o, si no, el más cercano
  private stepLock(dt: number, eye: Vector3): void {
    for (const C of this.critters) C.lock.live = false;
    let best: FfFoe | null = null, bk = Infinity;
    for (const f of this.F.foes) {
      if (f.st === 'off' || f.st === 'fall' || f.st === 'leave' || f.z > 40) continue;
      const k = (f.st === 'wind' || f.st === 'go' ? 0 : 100) + f.z;
      if (k < bk) {
        bk = k;
        best = f;
      }
    }
    const b = best;
    this.aimT -= dt;
    // (de pie, al que apuntas; si no, al que va a atacar o al más cercano)
    const C = this.aimT > 0 && this.aimed?.id && this.aimed.ok ? this.aimed : b && this.critters.find((c) => c.id === b.id);
    if (C) {
      C.lock.live = true;
      C.lock.scale = Math.min(6, Math.max(1, C.g.getWorldPosition(this.v).distanceTo(eye) / 5));
      this.lock.show(C.lock);
    }
    this.lock.step(dt, eye);
  }

  /** De pie: la diana, en el que apuntas con la mano o la mirada (un momento). */
  aim(t: FfTarget): void {
    this.aimed = this.critters.find((c) => c.id === t.ffId && c.id !== 0) ?? null;
    this.aimT = 0.4;
  }

  /** Al acabar la ronda: nadie, sin bolas ni rayos. */
  clear(): void {
    for (const C of this.critters) {
      C.id = 0;
      C.g.visible = false;
      if (C.serp) C.serp.visible = false;
    }
    for (const M of this.missiles) M.stop();
    this.life.begin();
    this.life.points.visible = false;
    this.wasOn.fill(false);
    this.flying.length = 0;
    this.bolts.clear();
  }
}
