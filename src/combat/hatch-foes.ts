/**
 * La batalla diminuta en la partida (lo que piensan los bichos, en src/combat/hatch.ts; cómo andan, en hatch-gait.ts): las cuatro
 * trampillas del suelo, delante de tus manos (en la plancha con un brazo, delante y a los lados); los bichos que salen de ellas (cangrejo,
 * seta y calavera, de Quaternius, de unos 20 cm; el jefe, 2,4 veces más), con sus gestos, su voz y su sombra; y el suelo de cerca
 * (tiny-floor.ts). El que sale **asoma primero los ojos bajo la reja** y luego la abre de un golpe y salta. **Cada flexión, al llegar
 * abajo, sacude su suelo** (`tremor`): corre una onda con sus grietas, saltan las piedrecitas y las rejas, y los bichos de cerca, por los
 * aires; los tumbados, con sus estrellitas (hatch-look.ts).
 * Sin cuerpo de física: se mueven solos por el suelo. En el inchworm, además, la línea luminosa del suelo (donde queda tu cabeza en la
 * plancha), el carril que se llena con lo que avanzas y la onda expansiva al volver (inch-look.ts).
 */
import { AnimationAction, AnimationMixer, AssetManager, createSystem, Entity, Group, LoopOnce, LoopRepeat, Material, Mesh, Object3D, ShaderMaterial, SkinnedMesh, Vector3 } from '@iwsdk/core';
import { Foe, FoeState } from './components.js';
import { HatchFoe, HATCH_POS, HATCH_SIDE, TINY, Turns, type Beast, type HatchEnv } from './hatch.js';
import { StunStars, TremorRing } from './hatch-look.js';
import { TinyFloor } from './tiny-floor.js';
import { TINY_LOOK } from './tiny-puts.js';
import { devFoe } from './foes.js';
import { EnemySystem, FoeTarget } from './enemies.js';
import { InchLane, InchWave } from './inch-look.js';
import { createHatch } from '../scene-assets/hatch.scene-asset.js';
import { num } from '../core/values.js';
import { dv, rankIdx } from '../core/settings.js';
import { isTiny } from '../core/rules.js';
import { SND } from '../audio/sound.js';
import { GAME, HOOKS } from '../core/state.js';
import { PLACE } from '../env/gate-look.js';
import { hands, type Side } from '../input/hand-model.js';
import { haptic } from '../input/hand-system.js';
import { diagEvent } from '../core/diag.js';
import { foeShadow } from '../style/foot-shadow.js';
import { PAL, vfx } from '../style/vfx.js';
import { fleshOf, freeBones, type Flesh } from '../style/flesh.js';
import { fadeCopy } from '../style/comic.js';

const SIDES: Side[] = ['left', 'right'];

/** Los bichos de las trampillas: su modelo, lo que mide (en sus unidades) y su voz. */
export const HATCH_BEAST: Record<string, { asset: string; nat: number; voice: string }> = {
  crab: { asset: 'foe-crab', nat: 1.57, voice: 'crab' },
  mushroom: { asset: 'foe-mushroom', nat: 2.07, voice: 'mushroom' },
  skull: { asset: 'foe-skull', nat: 1.55, voice: 'skull' },
};
/** Lo alto que es un bicho (m). */
const TALL = 0.2;

/** De los elegidos para las trampillas, los que tienen modelo; si ninguno (las arañas, geométricas, no), cangrejo y seta. */
export const hatchFoes = (chosen: string[]): string[] => {
  const ok = chosen.filter((k) => !!HATCH_BEAST[k]);
  return ok.length ? ok : ['crab', 'mushroom'];
};

interface HatchRt {
  beast: string;
  foe: HatchFoe;
  maxHp: number;
  str: number;
  model: Object3D;
  /** Las vueltas que da por el aire (alrededor de su centro) y, dentro, lo que se aplasta, cabecea y se ladea (sobre sus pies). */
  flip: Group;
  body: Group;
  mixer: AnimationMixer;
  acts: Map<string, AnimationAction>;
  cur: string;
  target: FoeTarget;
  fade: Material[] | null;
  /** Su cuerpo vivo (src/style/flesh.ts). */
  flesh: Flesh | null;
  /** Su trampilla, y con qué te provoca esta vez (rugiendo o a golpes contra el suelo). */
  trap: number;
  slam: boolean;
}

interface Trap {
  root: Group;
  lid: Object3D | null;
  /** Lo del pozo: `uOpen`, lo abierta que está (sale más luz), y su reloj. */
  hole: ShaderMaterial['uniforms'] | null;
  /** La reja: por dónde va (0 cerrada, 1 abierta), lo deprisa que se mueve (1/s), lo que le queda abierta (s) y si alguien asoma por ella. */
  open: number;
  v: number;
  openT: number;
  peek: boolean;
}

const ICHOR = 0x525c0f;
/** En el inchworm, los bichos llegan mucho más despacio (hay que caminar con las manos). */
const IW_SLOW = 2.6;
/** Lo deprisa que corre cada uno con sus patas a su ritmo (m/s, con el gesto a velocidad 1): para que no patinen. */
const PACE = { Side: 0.15, Run: 0.24, Glide: 0.3 } as const;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Lo que ha hecho el golpe de una flexión: a cuántos ha tumbado y si le ha quitado el ataque a alguno. */
export interface Tremor {
  stun: number;
  stop: boolean;
}

export class HatchSystem extends createSystem({ hatched: { required: [Foe] } }, {}) {
  private enemies: EnemySystem | null = null;
  /** Dónde está la arena de la batalla diminuta (donde estabas al colocarte; delante es −Z). */
  readonly origin = new Vector3();
  private traps: Trap[] = [];
  private oneArm = false;
  private spawned = 0;
  private lastTrap = -1;
  private HL = new Vector3();
  private env: HatchEnv = { HL: this.HL, play: false, active: false, board: false, others: [], hatches: HATCH_POS, drop: 0, pow: 0 };
  private others: HatchFoe[] = [];
  private p = new Vector3();
  /** ¿Va la batalla diminuta? (las trampillas a la vista y el marcador en el suelo) */
  on = false;
  /** La carga de la bola (0, sin bola; 1 a 4): los asusta. La pone la partida. */
  pow = 0;
  /** Los turnos para atacarte: uno cada vez, también los voladores (src/combat/flyers.ts). */
  readonly turns = new Turns();
  private headY = NaN;
  private readonly jolt: Tremor = { stun: 0, stop: false };
  /** El inchworm: su suelo (la línea y el carril) y su onda. */
  private inch = false;
  private lane!: InchLane;
  private wave!: InchWave;
  private ring!: TremorRing;
  private stars!: StunStars;
  private floor!: TinyFloor;
  private seed = 1;

  init(): void {
    this.enemies = this.world.getSystem(EnemySystem) ?? null;
    if (this.enemies) this.enemies.hatches = this;
    for (let i = 0; i < 4; i++) {
      const root = createHatch();
      root.visible = false;
      this.world.createTransformEntity(root);
      const hole = root.getObjectByName('hatch-hole') as Mesh | undefined;
      this.traps.push({ root, lid: root.getObjectByName('hatch-lid') ?? null, hole: (hole?.material as ShaderMaterial | undefined)?.uniforms ?? null, open: 0, v: 0, openT: 0, peek: false });
    }
    this.lane = new InchLane();
    this.wave = new InchWave();
    this.ring = new TremorRing();
    this.stars = new StunStars();
    this.floor = new TinyFloor();
    for (const o of [this.lane.mesh, this.wave.grp, this.ring.mesh, this.stars.mesh, this.floor.grp]) this.world.createTransformEntity(o);
  }

  /** El suelo del inchworm: la línea (donde queda tu cabeza en la plancha, en el origen) y el carril desde la salida (reach: lo que se
   * aleja la línea de donde empiezas). */
  inchLayout(on: boolean, reach: number): void {
    this.inch = on;
    this.lane.mesh.visible = on;
    this.lane.mesh.position.set(this.origin.x, 0.007, this.origin.z);
    this.lane.len = reach + 0.12 - 0.25;
  }

  /** Lo que se ve del inchworm cada fotograma: el carril se llena con lo que avanzas (a la vuelta, dorado) y la línea late y destella
   * al llegar. */
  inchVisual(phase: string, g: number, flash: number, t: number): void {
    if (this.lane.mesh.visible) this.lane.step(phase === 'out' ? g : 0, phase === 'back', flash, t);
  }

  /** La onda expansiva al volver del inchworm, en at (el suelo bajo tu cabeza), con su fuerza (×1 a ×4): llega más lejos
   * cuanto más fuerte. Devuelve hasta dónde llega (m). Los bichos de las trampillas que alcanza vuelven a la suya. */
  shockwave(at: Vector3, pow: number): number {
    const reach = this.wave.start(at, pow);
    for (const e of this.queries.hatched.entities) {
      const rt = e.object3D?.userData.hatch as HatchRt | undefined;
      if (rt && rt.foe.alive && Math.hypot(rt.foe.pos.x + this.origin.x - at.x, rt.foe.pos.z + this.origin.z - at.z) <= reach) rt.foe.sendHome();
    }
    this.floor.jolt(at.x - this.origin.x, at.z - this.origin.z, reach, 1.4);
    return reach;
  }

  /** El golpe de tu flexión al llegar abajo: su suelo tiembla desde debajo de tu cara. Más fuerte cuanto más deprisa bajas (`k`: de más,
   * el terremoto de una racha). Los de cerca salen por los aires; al que iba a atacarte, se le va el ataque. */
  tremor(k = 1): Tremor {
    const J = this.jolt;
    J.stun = 0;
    J.stop = false;
    if (!this.on) return J;
    this.localHead();
    const x = this.HL.x, z = this.HL.z - 0.06, hard = clamp(0.8 + 0.5 * this.env.drop, 0.85, 1.25), reach = TINY.reach * hard * k, at = this.p.set(x + this.origin.x, 0.02, z + this.origin.z);
    this.ring.start(at, reach, k > 1.3 ? 0xffb52e : 0xffdc9c, TINY_LOOK[PLACE.now].colors[0]);
    this.floor.jolt(x, z, reach, hard * Math.min(1.5, k));
    SND.tremor(at, Math.min(1.3, 0.75 * hard * k));
    // (el polvo que levanta a su paso)
    const V = vfx();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + Math.random() * 0.5, d = reach * (0.35 + 0.5 * Math.random());
      V.puffs(this.p.set(this.origin.x + x + Math.sin(a) * d, 0.02, this.origin.z + z + Math.cos(a) * d), 1, 0.035, 0.55, PAL.dust, 0.08, 0.1, 2.6, 0.4);
    }
    for (const t of this.traps) t.v += 2.6 * hard * Math.max(0, 1 - Math.hypot(t.root.position.x - this.origin.x - x, t.root.position.z - this.origin.z - z) / (reach * 3.2));
    for (const e of this.queries.hatched.entities) {
      const rt = e.object3D?.userData.hatch as HatchRt | undefined;
      if (!rt) continue;
      const r = rt.foe.tremor(x, z, reach, hard * k);
      if (!r || r === 'hop') continue;
      J.stun++;
      if (r === 'stop') J.stop = true;
      SND.hiss(rt.target.center(this.p), rt.foe.s * 0.72, HATCH_BEAST[rt.beast].voice); // (un chillido, más agudo que su voz)
    }
    diagEvent(`temblor${J.stun ? `: ${J.stun} tumbados` : ''}${J.stop ? ', ataque parado' : ''}`);
    return J;
  }

  /** Coloca la arena diminuta donde estás (al colocarte) y enseña las trampillas (o las quita: on false). */
  layout(on: boolean, at: Vector3, oneArm: boolean): void {
    this.on = on;
    this.oneArm = oneArm;
    this.origin.set(at.x, 0, at.z);
    const pos = oneArm ? HATCH_SIDE : HATCH_POS;
    this.env.hatches = pos;
    this.traps.forEach((t, i) => {
      t.root.visible = on;
      t.root.position.set(this.origin.x + pos[i][0], 0, this.origin.z + pos[i][1]);
      t.openT = t.open = t.v = 0;
      t.peek = false;
    });
    this.spawned = 0;
    this.pow = 0;
    this.headY = NaN;
    this.turns.hard = rankIdx() / 6;
    this.turns.reset();
    if (on) this.seed = (this.seed * 7 + 3) % 97;
    this.dress();
  }

  // El suelo de cerca, con lo del sitio en el que estás (también al llegar a otro por un portal)
  private place0 = '';
  private dress(): void {
    this.place0 = PLACE.now;
    this.floor.set(this.on, PLACE.now, this.env.hatches, this.origin, this.seed);
  }

  /** Una trampilla para el siguiente (en la plancha con un brazo, una a cada lado por turnos), en el mundo. `bang`: se abre ya de golpe (los
   * voladores salen de ella disparados); los demás asoman antes los ojos. */
  nextTrap(out: Vector3, bang = true): Vector3 {
    const pos = this.env.hatches;
    let i: number;
    if (this.oneArm) {
      const left = this.spawned % 2 === 0, side = [0, 1, 2, 3].filter((j) => pos[j][0] < 0 === left);
      i = side[Math.floor(Math.random() * side.length)];
    } else do i = Math.floor(Math.random() * 4); // (nunca la misma dos veces seguidas: en una tanda salían uno encima de otro)
      while (i === this.lastTrap);
    this.lastTrap = i;
    this.spawned++;
    out.set(this.origin.x + pos[i][0], 0, this.origin.z + pos[i][1]);
    if (bang) this.bang(i, 1.5);
    else SND.grate(out, 0.35); // (chirría al levantarla un poco)
    return out;
  }

  // La reja, de un golpe: suena, rebota y salta el polvo del brocal
  private bang(i: number, secs: number, big = false): void {
    const t = this.traps[i], at = this.p.copy(t.root.position);
    t.openT = secs;
    t.v = Math.max(t.v, 11);
    SND.grate(at);
    at.y = 0.07;
    vfx().puffs(at, big ? 9 : 4, big ? 0.16 : 0.09, 0.8, PAL.dust, big ? 0.5 : 0.32, 0.25, 3, 0.45);
    vfx().bits(at, big ? 16 : 6, big ? 0.022 : 0.012, big ? 2 : 1.3, 0.7, PAL.debris, 1, 0.9);
    if (big) SND.stone(at, 1.4);
  }

  // El jefe, encerrado debajo: la reja da un bote, suena a hierro y todo lo de alrededor salta
  private knock(i: number, k: number): void {
    const t = this.traps[i], at = this.p.copy(t.root.position).setY(0.05);
    t.v += 5 * k;
    SND.grate(at, 0.7 * k);
    SND.heavyStep(at, k);
    vfx().puffs(at, 4, 0.06, 0.7, PAL.dust, 0.3 * k, 0.15, 3, 0.4);
    this.floor.jolt(t.root.position.x - this.origin.x, t.root.position.z - this.origin.z, 0.9, k);
  }

  ready(beast: string): boolean {
    const B = HATCH_BEAST[beast];
    return !!B && !!AssetManager.getGLTF(B.asset);
  }

  aliveCount(): number {
    let n = 0;
    for (const e of this.queries.hatched.entities) if (e.object3D?.userData.hatch && e.getValue(Foe, 'state') !== FoeState.Dead) n++;
    return n;
  }

  /** Saca uno (beast: crab, mushroom, skull) por una trampilla (at, en el mundo), con hp de vida. */
  spawn(beast: string, boss: boolean, at: Vector3, hp: number): FoeTarget | null {
    const B = HATCH_BEAST[beast], gltf = B && AssetManager.getGLTF(B.asset);
    if (!B || !gltf || !this.enemies) return null;
    const s = boss ? 2.4 : 1, walkT = Math.max(1, dv('walkTime', GAME.ramp)) * (this.inch ? IW_SLOW : 1);
    const foe = new HatchFoe({ beast: beast as Beast, s, boss, hatch: { x: at.x - this.origin.x, z: at.z - this.origin.z }, oneArm: this.oneArm, walkT, hp, hard: this.turns.hard });
    const root = new Group(), flip = new Group(), body = new Group(), model = gltf.scene;
    root.name = `trampilla-${beast}`;
    model.scale.setScalar(TALL / B.nat);
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.castShadow = boss; // (los pequeños, con la de contacto: la del sol, a su tamaño, ni se ve)
      if ((o as SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    });
    flip.position.y = TALL / 2;
    body.position.y = -TALL / 2;
    body.add(model);
    flip.add(body);
    root.add(flip);
    root.scale.setScalar(s);
    const mixer = new AnimationMixer(model), acts = new Map<string, AnimationAction>();
    for (const c of gltf.animations) acts.set(c.name, mixer.clipAction(c));
    const e = this.world.createTransformEntity(root);
    const target = new FoeTarget(e, root, foe.radius, 0.1 * s, hp, 0.27 * s);
    target.lockScale = 0.37 * Math.sqrt(s);
    const trap = this.traps.reduce((b, t, i) => (t.root.position.distanceToSquared(at) < this.traps[b].root.position.distanceToSquared(at) ? i : b), 0);
    const rt: HatchRt = { beast, foe, maxHp: hp, str: devFoe('h:' + beast).str, model, flip, body, mixer, acts, cur: '', target, fade: null, flesh: fleshOf(model), trap, slam: false };
    root.userData.hatch = rt;
    this.enemies.targets.push(target);
    e.addComponent(Foe, { hp, speed: 0.2, state: FoeState.Walk, timer: 0, side: 1, radius: foe.radius });
    this.place(rt, root);
    return target;
  }

  /** Un disparo le da (dir: hacia dónde va el rayo); si se queda sin vida, muere. */
  hit(e: Entity, dmg: number, perfect: boolean, pow: number, dir: Vector3): void {
    const rt = e.object3D?.userData.hatch as HatchRt | undefined;
    if (!rt || e.getValue(Foe, 'state') === FoeState.Dead) return;
    this.localHead();
    const knock = (num('knockback') >= 0 ? num('knockback') : 100) / 100;
    const at = rt.target.center(this.p);
    HOOKS.sparks(at, 8, ICHOR);
    SND.squish(at);
    const alive = rt.foe.hit(dmg, perfect, Math.max(1, Math.min(4, pow)), this.HL, dir, knock);
    e.setValue(Foe, 'hp', Math.max(0, rt.foe.hp));
    rt.flesh?.hit(dir, pow, at);
    if (alive) return;
    e.setValue(Foe, 'state', FoeState.Dead);
    e.setValue(Foe, 'timer', 0);
    if (rt.flesh) rt.flesh.act = 'dead';
    HOOKS.sparks(at, rt.foe.boss ? 30 : 22, ICHOR);
    if (rt.foe.boss) SND.explosion(at, false);
    // (los de al lado lo ven: unos reculan y otros se encaran)
    for (const o of this.others) if (o !== rt.foe) o.mourn(rt.foe.pos.x, rt.foe.pos.z);
    HOOKS.foeDown('h' + rt.beast, rt.foe.boss, rt.target);
  }

  /** Un puñetazo: lo aparta dist metros. */
  shove(e: Entity, dist: number, dir: Vector3): void {
    const rt = e.object3D?.userData.hatch as HatchRt | undefined;
    if (!rt) return;
    this.localHead();
    rt.foe.shove(dist, this.HL, dir);
  }

  vanishAll(): void {
    for (const e of this.queries.hatched.entities) {
      if (!e.object3D?.userData.hatch || e.getValue(Foe, 'state') === FoeState.Dead) continue;
      e.setValue(Foe, 'state', FoeState.Dead);
      e.setValue(Foe, 'timer', 1.4);
    }
  }

  clear(): void {
    for (const e of [...this.queries.hatched.entities]) if (e.object3D?.userData.hatch) this.remove(e);
  }

  private remove(e: Entity): void {
    const rt = e.object3D?.userData.hatch as HatchRt | undefined;
    if (rt) {
      rt.mixer.stopAllAction();
      if (rt.fade) for (const m of rt.fade) m.dispose();
      freeBones(e.object3D!);
      rt.target.removed = true;
      const ts = this.enemies?.targets, i = ts ? ts.indexOf(rt.target) : -1;
      if (ts && i >= 0) ts.splice(i, 1);
    }
    e.dispose({ disposeResources: false });
  }

  private localHead(): void {
    this.HL.copy(GAME.head).sub(this.origin);
  }

  /** Las palmas (en la arena) y su velocidad: solo las manos que se ven de verdad (una calculada al perderla, no). */
  private readonly palm: Record<Side, Vector3> = { left: new Vector3(), right: new Vector3() };
  private readonly palmV: Record<Side, Vector3> = { left: new Vector3(), right: new Vector3() };
  private readonly palmOn: Record<Side, boolean> = { left: false, right: false };
  private palms(dt: number): void {
    for (const sd of SIDES) {
      const h = hands[sd], j = h.J[10], was = this.palmOn[sd];
      const ok = h.ok && !h.est;
      if (!ok) {
        this.palmOn[sd] = false;
        continue;
      }
      // (el centro de la palma: el nudillo del dedo corazón, si se ve; si no, la muñeca)
      this.p.copy(j?.ok ? j.p : h.wrist).sub(this.origin);
      if (was && dt > 0) this.palmV[sd].subVectors(this.p, this.palm[sd]).divideScalar(dt);
      else this.palmV[sd].set(0, 0, 0);
      this.palm[sd].copy(this.p);
      this.palmOn[sd] = true;
    }
  }

  // en el mundo, donde va en la arena, de cara hacia donde mira; dentro, las vueltas por el aire y lo que se aplasta y se ladea
  private place(rt: HatchRt, root: Object3D): void {
    const f = rt.foe;
    root.position.copy(f.pos).add(this.origin);
    root.rotation.set(0, f.yaw, 0);
    rt.flip.rotation.x = f.spin;
    rt.body.rotation.set(f.pitch, 0, f.roll);
    const big = 1 + 0.2 * f.swell;
    rt.body.scale.set((1 - f.k * 0.5) * f.thin * big, (1 + f.k) * (2 - f.thin) * big, (1 - f.k * 0.5) * f.thin * big);
    rt.body.position.x = f.mode === 'rear' ? 0.004 * f.swell * Math.sin(f.st * 61) : 0; // (tiembla de ganas)
  }

  // Un gesto que se repite, a `rate` veces su velocidad
  private loop(rt: HatchRt, clip: string, rate = 1, fade = 0.1): void {
    const a = rt.acts.get(clip) ?? rt.acts.get('Idle');
    if (!a) return;
    a.timeScale = rate;
    this.change(rt, clip, a, fade, false);
  }
  // Un gesto puesto en su segundo `t` (lo lleva el reloj de lo que hace)
  private hold(rt: HatchRt, clip: string, t: number, fade = 0.08): void {
    const a = rt.acts.get(clip);
    if (!a) return this.loop(rt, 'Idle');
    this.change(rt, clip, a, fade, false);
    a.timeScale = 0;
    a.time = clamp(t, 0, a.getClip().duration - 1e-3);
  }
  private change(rt: HatchRt, clip: string, a: AnimationAction, fade: number, once: boolean): void {
    if (rt.cur === clip) return;
    const prev = rt.cur ? rt.acts.get(rt.cur) : undefined, ts = a.timeScale;
    a.reset();
    a.timeScale = ts;
    a.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.play();
    if (prev && prev !== a) a.crossFadeFrom(prev, fade, false);
    rt.cur = clip;
  }

  // El gesto de lo que hace: las patas, al paso al que va; los ataques y los porrazos, puestos en su momento justo
  private anim(rt: HatchRt): void {
    const f = rt.foe, g = f.gait, st = f.st, u = f.dur > 0 ? clamp(st / f.dur, 0, 1) : 0;
    switch (f.mode) {
      case 'dying':
        if (rt.cur !== 'Death') {
          const a = rt.acts.get('Death');
          if (a) {
            a.timeScale = 1;
            this.change(rt, 'Death', a, 0.08, true);
          }
        }
        return;
      case 'peek':
        return this.loop(rt, 'Idle', 1.5);
      case 'emerge':
        return rt.beast === 'mushroom' ? this.hold(rt, 'Hop', 0.25 + 0.5 * u) : this.hold(rt, 'Attack', 0.16 + 0.26 * u);
      case 'taunt':
        return rt.slam ? this.hold(rt, 'Smash', 1.04 * u) : this.hold(rt, 'Roar', 1.49 * u);
      case 'feint':
        return this.hold(rt, 'Attack', st < 0.16 ? 0.12 + 1.9 * st : st < 0.34 ? 0.42 : 0.42 + 0.5 * clamp((st - 0.34) / 0.3, 0, 1));
      case 'rear': // (en alto, temblando de ganas)
        return this.hold(rt, 'Attack', 0.4 * clamp(st / 0.3, 0, 1) + 0.014 * Math.sin(st * 52));
      case 'lunge':
        return this.hold(rt, 'Attack', 0.42 + 0.17 * u, 0.04);
      case 'recoil':
        return this.hold(rt, 'Attack', 0.6 + 0.34 * u);
      case 'flung':
        return this.hold(rt, 'HitRecieve', 0.18);
      case 'stun':
        return this.hold(rt, 'Dizzy', 1.39 * u, 0.05);
      case 'hurt':
        return this.hold(rt, 'HitRecieve', 0.5 * u, 0.04);
      case 'flinch':
        return this.hold(rt, 'HitRecieve', 0.16 * Math.sin(Math.PI * u));
    }
    // (andando o esperando)
    if (rt.beast === 'mushroom') return g.hop >= 0 ? this.hold(rt, 'Hop', g.hop) : this.loop(rt, 'Idle');
    const v = Math.hypot(g.vx, g.vz), c = Math.cos(f.yaw), s = Math.sin(f.yaw), lat = g.vx * c - g.vz * s, q = f.s > 1 ? 1 / f.s : 1;
    if (v < 0.035) return this.loop(rt, 'Idle', 1, 0.14);
    if (rt.beast === 'skull') return this.loop(rt, 'Run', clamp((v * q) / PACE.Glide, 0.5, 1.7), 0.16);
    if (Math.abs(lat) > v * 0.5) return this.loop(rt, 'Side', Math.sign(lat) * clamp((v * q) / PACE.Side, 0.6, 2.6), 0.07);
    return this.loop(rt, 'Run', clamp((v * q) / PACE.Run, 0.6, 2.4), 0.07);
  }

  private lids(dt: number, time: number): void {
    // el que sale asoma bajo la reja, la abre de un golpe (rebota al llegar al tope) y luego ella cae y se cierra
    for (const t of this.traps) {
      if (t.openT > 0) t.openT -= dt;
      const want = t.openT > 0 ? 1 : t.peek ? 0.33 + 0.035 * Math.sin(time * 9) : 0, up = want > 0.5;
      t.v += ((want - t.open) * (up ? 170 : 60) - t.v * (up ? 9 : t.peek ? 11 : 5)) * dt;
      t.open += t.v * dt;
      if (t.open > 1.06 || t.open < 0) {
        t.open = t.open < 0 ? 0 : 1.06;
        t.v *= Math.abs(t.v) > 0.5 ? -0.32 : 0;
      }
      if (t.lid) t.lid.rotation.x = -1.95 * t.open;
      if (t.hole) {
        t.hole.uOpen.value = Math.min(1, t.open);
        t.hole.uT.value = time;
      }
      t.peek = false; // (lo vuelve a decir el que asome)
    }
  }

  update(delta: number, time: number): void {
    if (GAME.paused) return; // (en pausa, quietos)
    const dt = Math.min(delta, 0.05), env = this.env;
    if (!this.on && isTiny() && GAME.phase !== 'playing') this.floor.prepare(); // (en el menú: el dibujo del suelo de cerca)
    if (this.on && PLACE.now !== this.place0) this.dress();
    this.wave.step(dt);
    this.ring.step(dt);
    this.floor.step(dt);
    this.lids(dt, time);
    env.active = GAME.phase === 'playing';
    env.play = env.active && !GAME.between;
    env.board = this.on;
    env.pow = this.pow;
    const y = GAME.head.y, drop = Number.isNaN(this.headY) || dt <= 0 ? 0 : (this.headY - y) / dt;
    this.headY = y;
    env.drop += (clamp(drop, -2, 2) - env.drop) * Math.min(1, dt * 14);
    this.localHead();
    this.palms(dt);
    this.others.length = 0;
    for (const e of this.queries.hatched.entities) {
      const rt = e.object3D?.userData.hatch as HatchRt | undefined;
      if (rt && rt.foe.alive) this.others.push(rt.foe);
    }
    env.others = this.others;
    if (env.play) this.turns.step(dt, this.others);
    const last = this.others.length === 1 && (this.enemies?.targets.length ?? 0) <= 1;
    for (const e of this.queries.hatched.entities) {
      const o = e.object3D, rt = o?.userData.hatch as HatchRt | undefined;
      if (!o || !rt) continue;
      const sl = this.enemies?.slowOf(rt.target) ?? 1, f = rt.foe, h = dt * sl; // (escarcha y calma)
      rt.mixer.update(h);
      if (e.getValue(Foe, 'state') === FoeState.Dead) {
        // muerto: vuela, cae, se queda tendido un momento y se deshace en pavesas
        const timer = (e.getValue(Foe, 'timer') ?? 0) + dt;
        e.setValue(Foe, 'timer', timer);
        if (!f.alive) {
          f.step(h, env);
          this.fell(rt);
          this.anim(rt);
          this.place(rt, o);
        }
        const k = timer < 1.4 ? 1 : Math.max(0, 1 - (timer - 1.4) / 0.5);
        if (k < 1 && !rt.fade) rt.fade = fadeCopy(o); // (sin compilar nada nuevo)
        if (rt.fade) for (const mt of rt.fade) mt.opacity = k;
        if (f.pos.y > -0.05) foeShadow(o.position.x, o.position.z, f.radius * 1.5, f.pos.y * 5, k);
        if (timer > 1.9 || f.pos.y < -0.6) this.remove(e);
        continue;
      }
      f.step(h, env);
      // el manotazo (en la plancha con un brazo): la mano que se ve de verdad, si le da a golpe, lo aparta
      if (this.oneArm && env.play) for (const sd of SIDES) if (this.palmOn[sd] && f.slap(this.palm[sd], this.palmV[sd], this.HL, time)) {
        SND.hiss(rt.target.center(this.p), f.s * 1.3, HATCH_BEAST[rt.beast].voice);
        HOOKS.sparks(rt.target.center(this.p), 10, 0xffd166);
        haptic(sd, 0.8, 70);
        diagEvent(`manotazo ${sd}`);
      }
      const m = f.mode, T = this.traps[rt.trap];
      rt.target.hidden = m === 'peek';
      if (m === 'peek' && !f.boss) T.peek = true;
      if (f.evKnock) this.knock(rt.trap, f.evKnock);
      if (f.evPop) this.bang(rt.trap, 0.75, f.boss);
      this.fell(rt);
      if (rt.flesh) {
        const hurt = 1 - Math.max(0, f.hp) / rt.maxHp, L = rt.flesh;
        L.wounds = hurt;
        L.rage = f.temper.step(h, { life: 1 - hurt, charging: m === 'charge' || m === 'taunt', blow: m === 'rear' || m === 'lunge', last });
        L.act = m === 'rear' ? 'windup' : m === 'lunge' ? 'strike' : m === 'stun' ? 'dizzy' : '';
        L.glow = m === 'peek' ? 2 : m === 'emerge' || m === 'rear' ? 1.3 : 0.35; // (en lo hondo del pozo, solo los ojos)
        L.grip = f.pos.y < 0.01 && !f.gait.air && m !== 'stun' && m !== 'emerge' && m !== 'flung';
        L.blind = m === 'flung' || m === 'stun';
      }
      const at = rt.target.center(this.p);
      if (f.evHiss) {
        SND.hiss(at, f.evHiss, HATCH_BEAST[rt.beast].voice);
        if (m === 'taunt') {
          rt.slam = !rt.slam;
          if (!rt.slam) rt.flesh?.roar(f.dur * 0.8);
        }
      }
      // (a golpes contra el suelo: cada uno, su polvo)
      if (m === 'taunt' && rt.slam && f.st / f.dur >= 0.52 && (f.st - h) / f.dur < 0.52) {
        vfx().puffs(this.p.copy(o.position).setY(0.02), 3, 0.03 * f.s, 0.5, PAL.dust, 0.16, 0.08, 2.6, 0.45);
        SND.thud(o.position, 0.3 * f.s);
      }
      if (f.evSkitter) SND.skitter(at, f.s);
      if (f.evWhoosh) SND.whoosh(at, 'spider');
      if (f.evBite) HOOKS.playerHit(rt.str);
      if (m === 'stun' && f.pos.y < 0.03) this.stars.put(o.position.x, (rt.beast === 'mushroom' ? 0.19 : 0.215) * f.s, o.position.z, f.s, time, clamp(Math.min(f.st / 0.25, (f.dur - f.st) / 0.25), 0, 1));
      this.anim(rt);
      this.place(rt, o);
      if (f.pos.y > -0.05 * f.s && m !== 'peek') foeShadow(o.position.x, o.position.z, f.radius * 1.5, Math.max(0, f.pos.y) * 5);
    }
    this.stars.flush();
  }

  // Cae al suelo: el polvo y el golpe, a su tamaño (los saltitos de la seta, apenas)
  private fell(rt: HatchRt): void {
    const f = rt.foe;
    if (!f.evLand) return;
    const at = this.p.copy(f.pos).add(this.origin).setY(0.018), k = f.evLand * Math.sqrt(f.s);
    vfx().puffs(at, k > 0.5 ? 4 : 2, 0.022 * f.s * (0.7 + k), 0.45, PAL.dust, 0.14 * (0.6 + k), 0.06, 2.5, 0.42);
    if (k > 0.45) SND.thud(at, 0.35 * f.s * k);
  }
}
