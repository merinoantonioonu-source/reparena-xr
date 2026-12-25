/**
 * La batalla diminuta en la partida (su lógica, de RepArena, en src/combat/hatch.ts): las cuatro trampillas del suelo,
 * delante de tus manos (en la plancha con un brazo, delante y a los lados), que se abren al salir un bicho; los bichos de
 * las trampillas (cangrejo, seta y calavera, de Quaternius, de unos 20 cm; el jefe, 2,4 veces más) con sus animaciones
 * (corretear, amenazar con un saltito, morder, morir) y su voz; y el marcador tumbado en el suelo, que rodean.
 * Sin cuerpo de física (como en RepArena: se mueven solos por el suelo). En el inchworm, además, la línea luminosa del
 * suelo (donde queda tu cabeza en la plancha), el carril que se llena con lo que avanzas y la onda expansiva al volver
 * (src/combat/inch-look.ts).
 */
import { AnimationAction, AnimationMixer, AssetManager, createSystem, Entity, Group, LoopOnce, LoopRepeat, Material, Mesh, Object3D, ShaderMaterial, SkinnedMesh, Vector3 } from '@iwsdk/core';
import { Foe, FoeState } from './components.js';
import { HatchFoe, HATCH_POS, HATCH_SIDE, type HatchEnv } from './hatch.js';
import { devFoe } from './foes.js';
import { EnemySystem, FoeTarget } from './enemies.js';
import { InchLane, InchWave } from './inch-look.js';
import { createHatch } from '../scene-assets/hatch.scene-asset.js';
import { num } from '../core/values.js';
import { dv } from '../core/settings.js';
import { SND } from '../audio/sound.js';
import { GAME, HOOKS } from '../core/state.js';
import { hands, type Side } from '../input/hand-model.js';
import { haptic } from '../input/hand-system.js';
import { diagEvent } from '../core/diag.js';
import { foeShadow } from '../style/foot-shadow.js';
import { PAL, vfx } from '../style/vfx.js';
import { fleshOf, freeBones, type Flesh } from '../style/flesh.js';
import { fadeCopy } from '../style/comic.js';

const SIDES: Side[] = ['left', 'right'];

/** Los bichos de las trampillas: su modelo y lo que mide su modelo (RepArena: BEAST_DEF, [alto del modelo]). */
export const HATCH_BEAST: Record<string, { asset: string; nat: number; voice: string }> = {
  crab: { asset: 'foe-crab', nat: 1.57, voice: 'crab' },
  mushroom: { asset: 'foe-mushroom', nat: 2.07, voice: 'mushroom' },
  skull: { asset: 'foe-skull', nat: 1.55, voice: 'skull' },
};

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
  mixer: AnimationMixer;
  acts: Map<string, AnimationAction>;
  cur: string;
  target: FoeTarget;
  fade: Material[] | null;
  /** Su cuerpo vivo (src/style/flesh.ts). */
  flesh: Flesh | null;
}

interface Trap {
  root: Group;
  lid: Object3D | null;
  /** Lo del pozo: `uOpen`, lo abierta que está (sale más luz), y su reloj. */
  hole: ShaderMaterial['uniforms'] | null;
  /** La reja: por dónde va (0 cerrada, 1 abierta), lo deprisa que se mueve (1/s) y lo que le queda abierta (s). */
  open: number;
  v: number;
  openT: number;
}

const ICHOR = 0x525c0f;
/** En el inchworm, los bichos llegan mucho más despacio (hay que caminar con las manos: RepArena, IW_SLOW). */
const IW_SLOW = 2.6;

export class HatchSystem extends createSystem({ hatched: { required: [Foe] } }, {}) {
  private enemies: EnemySystem | null = null;
  /** Dónde está la arena de la batalla diminuta (donde estabas al colocarte; delante es −Z). */
  readonly origin = new Vector3();
  private traps: Trap[] = [];
  private oneArm = false;
  private spawned = 0;
  private lastTrap = -1;
  private HL = new Vector3();
  private env: HatchEnv = { HL: this.HL, play: false, active: false, board: false, others: [] };
  private others: HatchFoe[] = [];
  private p = new Vector3();
  /** ¿Va la batalla diminuta? (las trampillas a la vista y el marcador en el suelo) */
  on = false;
  /** El inchworm: su suelo (la línea y el carril) y su onda. */
  private inch = false;
  private lane!: InchLane;
  private wave!: InchWave;

  init(): void {
    this.enemies = this.world.getSystem(EnemySystem) ?? null;
    if (this.enemies) this.enemies.hatches = this;
    for (let i = 0; i < 4; i++) {
      const root = createHatch();
      root.visible = false;
      this.world.createTransformEntity(root);
      const hole = root.getObjectByName('hatch-hole') as Mesh | undefined;
      this.traps.push({ root, lid: root.getObjectByName('hatch-lid') ?? null, hole: (hole?.material as ShaderMaterial | undefined)?.uniforms ?? null, open: 0, v: 0, openT: 0 });
    }
    this.lane = new InchLane();
    this.world.createTransformEntity(this.lane.mesh);
    this.wave = new InchWave();
    this.world.createTransformEntity(this.wave.grp);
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
    return reach;
  }

  /** Coloca la arena diminuta donde estás (al colocarte) y enseña las trampillas (o las quita: on false). */
  layout(on: boolean, at: Vector3, oneArm: boolean): void {
    this.on = on;
    this.oneArm = oneArm;
    this.origin.set(at.x, 0, at.z);
    const pos = oneArm ? HATCH_SIDE : HATCH_POS;
    this.traps.forEach((t, i) => {
      t.root.visible = on;
      t.root.position.set(this.origin.x + pos[i][0], 0, this.origin.z + pos[i][1]);
      t.openT = t.open = t.v = 0;
    });
    this.spawned = 0;
  }

  /** Una trampilla para el siguiente (en la plancha con un brazo, una a cada lado por turnos), en el mundo. */
  nextTrap(out: Vector3): Vector3 {
    const pos = this.oneArm ? HATCH_SIDE : HATCH_POS;
    let i: number;
    if (this.oneArm) {
      const left = this.spawned % 2 === 0, side = [0, 1, 2, 3].filter((j) => pos[j][0] < 0 === left);
      i = side[Math.floor(Math.random() * side.length)];
    } else do i = Math.floor(Math.random() * 4); // (nunca la misma dos veces seguidas: en una tanda salían uno encima de otro)
      while (i === this.lastTrap);
    this.lastTrap = i;
    this.spawned++;
    this.traps[i].openT = 2.2;
    out.set(this.origin.x + pos[i][0], 0, this.origin.z + pos[i][1]);
    // (la abre de un golpe el que sale: suena la reja y salta el polvo del brocal)
    SND.grate(out);
    vfx().puffs(this.p.copy(out).setY(0.07), 4, 0.1, 0.8, PAL.dust, 0.35, 0.25, 3, 0.45);
    return out;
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
    const s = boss ? 2.4 : 1, foe = new HatchFoe(s, boss, { x: at.x - this.origin.x, z: at.z - this.origin.z }, this.oneArm, Math.max(1, dv('walkTime', GAME.ramp)) * (this.inch ? IW_SLOW : 1), hp);
    const root = new Group(), model = gltf.scene;
    root.name = `trampilla-${beast}`;
    model.scale.setScalar(0.2 / B.nat); // (unos 20 cm; RepArena: 0,2 · k / h)
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      if ((o as SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    });
    root.add(model);
    root.scale.setScalar(s);
    const mixer = new AnimationMixer(model), acts = new Map<string, AnimationAction>();
    for (const c of gltf.animations) acts.set(c.name, mixer.clipAction(c));
    const e = this.world.createTransformEntity(root);
    const target = new FoeTarget(e, root, foe.radius, 0.1 * s, hp, 0.27 * s);
    const rt: HatchRt = { beast, foe, maxHp: hp, str: devFoe('h:' + beast).str, model, mixer, acts, cur: '', target, fade: null, flesh: fleshOf(model) };
    root.userData.hatch = rt;
    this.enemies.targets.push(target);
    e.addComponent(Foe, { hp, speed: foe.avg, state: FoeState.Walk, timer: 0, side: 1, radius: foe.radius });
    this.place(rt, root);
    SND.hiss(this.p.copy(root.position), s, B.voice);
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

  // en el mundo, donde va en la arena; de cara hacia donde mira; alzado hacia atrás al amenazar
  private place(rt: HatchRt, root: Object3D): void {
    root.position.copy(rt.foe.pos).add(this.origin);
    root.rotation.set(rt.foe.flung ? Math.min(1, rt.foe.st / 0.9) * Math.PI * 3 : 0, rt.foe.yaw, 0); // (lanzado por la onda: dando vueltas)
    rt.model.rotation.x = -rt.foe.rear * 0.5;
  }

  // su animación (RepArena: HatchBeast.pose)
  private anim(rt: HatchRt): void {
    const f = rt.foe, m = f.mode, moving = f.vel.lengthSq() > 0;
    // (corretean a la carrera, amenazan rugiendo y se lanzan con todo)
    const want = m === 'dying' ? 'Death' : m === 'lunge' ? 'Bite_Front' : m === 'threat' ? 'Roar' : m === 'recoil' ? 'Walk' : moving || m === 'emerge' ? 'Run' : 'Idle';
    const once = want === 'Death' || want === 'Bite_Front', ts = want === 'Walk' ? -1.7 : want === 'Run' ? 1.5 : want === 'Bite_Front' ? 1.6 : want === 'Roar' ? 1.7 : 1;
    const a = rt.acts.get(want);
    if (!a) return;
    a.timeScale = ts;
    if (rt.cur === want) return;
    const prev = rt.cur ? rt.acts.get(rt.cur) : undefined;
    a.reset();
    a.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.play();
    if (prev && prev !== a) a.crossFadeFrom(prev, 0.1, false);
    rt.cur = want;
  }

  update(delta: number, time: number): void {
    if (GAME.paused) return; // (en pausa, quietos)
    const dt = Math.min(delta, 0.05);
    this.wave.step(dt);
    // las trampillas: el que sale abre la reja de un golpe (rebota al llegar al tope) y luego cae y se cierra
    for (const t of this.traps) {
      if (t.openT > 0) t.openT -= dt;
      const want = t.openT > 0 ? 1 : 0;
      t.v += ((want - t.open) * (want ? 170 : 60) - t.v * (want ? 9 : 5)) * dt;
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
    }
    const env = this.env;
    env.active = GAME.phase === 'playing';
    env.play = env.active && !GAME.between;
    env.board = this.on;
    this.localHead();
    this.palms(dt);
    this.others.length = 0;
    for (const e of this.queries.hatched.entities) {
      const rt = e.object3D?.userData.hatch as HatchRt | undefined;
      if (rt && rt.foe.alive) this.others.push(rt.foe);
    }
    env.others = this.others;
    for (const e of this.queries.hatched.entities) {
      const o = e.object3D, rt = o?.userData.hatch as HatchRt | undefined;
      if (!o || !rt) continue;
      const sl = this.enemies?.slowOf(rt.target) ?? 1; // (escarcha y calma)
      rt.mixer.update(dt * sl);
      if (e.getValue(Foe, 'state') === FoeState.Dead) {
        // muerto: se queda panza arriba un momento y se deshace en pavesas
        const timer = (e.getValue(Foe, 'timer') ?? 0) + dt;
        e.setValue(Foe, 'timer', timer);
        this.anim(rt);
        const k = timer < 1.4 ? 1 : Math.max(0, 1 - (timer - 1.4) / 0.5);
        if (k < 1 && !rt.fade) rt.fade = fadeCopy(o); // (se deshace en pavesas: sin compilar nada nuevo)
        if (rt.fade) for (const mt of rt.fade) mt.opacity = k;
        if (rt.foe.pos.y > 0) rt.foe.pos.y = Math.max(0, rt.foe.pos.y - dt * 2);
        o.position.y = rt.foe.pos.y;
        foeShadow(o.position.x, o.position.z, rt.foe.radius * 1.5, rt.foe.pos.y, k);
        if (timer > 1.9) this.remove(e);
        continue;
      }
      rt.foe.step(dt * sl, time, env);
      const f = rt.foe;
      // el manotazo (en la plancha con un brazo): la mano que se ve de verdad, si le da a golpe, lo aparta
      if (this.oneArm && env.play) for (const sd of SIDES) if (this.palmOn[sd] && f.slap(this.palm[sd], this.palmV[sd], this.HL, time)) {
        SND.hiss(rt.target.center(this.p), f.s * 1.3, HATCH_BEAST[rt.beast].voice);
        HOOKS.sparks(rt.target.center(this.p), 10, 0xffd166);
        haptic(sd, 0.8, 70);
        diagEvent(`manotazo ${sd}`);
      }
      if (rt.flesh) {
        const hurt = 1 - Math.max(0, f.hp) / rt.maxHp, hot = f.mode === 'threat' || f.mode === 'lunge';
        rt.flesh.wounds = hurt;
        rt.flesh.rage = hot ? 1 : 0.5 * hurt;
        rt.flesh.act = f.mode === 'threat' ? 'windup' : f.mode === 'lunge' ? 'strike' : '';
        rt.flesh.glow = f.mode === 'emerge' ? 1.6 : 0.35; // (en lo hondo del pozo, solo los ojos)
      }
      if (f.evHiss) SND.hiss(rt.target.center(this.p), f.evHiss, HATCH_BEAST[rt.beast].voice);
      if (f.evSkitter) SND.skitter(rt.target.center(this.p), f.s);
      if (f.evWhoosh) SND.whoosh(rt.target.center(this.p), 'spider');
      if (f.evBite) HOOKS.playerHit(rt.str);
      this.place(rt, o);
      this.anim(rt);
      if (f.pos.y > -0.05 * f.s) foeShadow(o.position.x, o.position.z, f.radius * 1.5, f.pos.y);
    }
  }
}
