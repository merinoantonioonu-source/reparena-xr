/**
 * Los voladores con modelo (abeja, murciélago, Cthulhu y el dragón, de Quaternius), como en RepArena (src/70_game.js: Flyer
 * y beastFlyer): salen por el hueco de una compuerta, vuelan hacia ti con su vuelo errático (src/combat/flight.ts, el de
 * RepArena tal cual), batiendo las alas siempre a su ritmo (FLAP_HZ), se echan atrás y se lanzan a morderte (te quitan su
 * fuerza en vidas), y luego se alejan y vuelven. Zumban mientras vuelan. Un disparo los empuja; el último los mata: estallan
 * en una nube de baba y caen al suelo (dónde, lo dice la física de IWSDK; cómo, `sprawl`: una voltereta, el golpe y tendidos, con su
 * peso en el suelo), y luego se desvanecen.
 * Mientras vuelan no tienen cuerpo de física (en RepArena no chocaban con los de tierra); al caer, una esfera dinámica.
 */
import { fadeCopy } from '../style/comic.js';
import { foeShadow } from '../style/foot-shadow.js';
import { fleshOf, freeBones, type Flesh } from '../style/flesh.js';
import { PAL, vfx } from '../style/vfx.js';
import { AnimationAction, AnimationMixer, AssetManager, createSystem, Entity, Group, LoopOnce, LoopRepeat, Material, Matrix4, Mesh, Object3D, PhysicsBody, PhysicsManipulation, PhysicsShape, Quaternion, PhysicsShapeType, PhysicsState, SkinnedMesh, Vector3 } from '@iwsdk/core';
import { Flyer, Foe, FoeState } from './components.js';
import { FLAP_HZ, Flight, Poise, type FlyEnv, type FlyGate, TINY_K } from './flight.js';
import { devFoe, FOE_DEF } from './foes.js';
import { EnemySystem, FoeTarget } from './enemies.js';
import { num } from '../core/values.js';
import { loopSound, SND, type SoundLoop } from '../audio/sound.js';
import { FLY_LOOP, VOICE_PITCH } from '../audio/catalog.js';
import { GAME, HOOKS, VIEW } from '../core/state.js';

interface FlyRt {
  kind: string;
  flight: Flight;
  maxHp: number;
  str: number;
  body: Group;
  mixer: AnimationMixer;
  fly: AnimationAction | null;
  bite: AnimationAction | null;
  death: AnimationAction | null;
  biting: boolean;
  buzz: SoundLoop | null;
  target: FoeTarget;
  /** Muerto: el empujón que le toca al caer (cuando la física ya tiene su cuerpo) y el desvanecerse. */
  launch: Vector3 | null;
  fade: Material[] | null;
  /** Cómo cae: la voltereta que da (hacia dónde, lo que lleva girado y lo deprisa que gira), de qué postura sale y en cuál queda, y lo
   * que lleva en el suelo (s; −1, aún cayendo). */
  fall: { axis: Vector3; a: number; w: number; from: Quaternion; to: Quaternion; land: number } | null;
  /** Su cuerpo vivo (src/style/flesh.ts) y el humo que va dejando al caer (s). */
  flesh: Flesh | null;
  smoke: number;
  /** Cómo lleva el cuerpo en el aire. */
  poise: Poise;
}

const TURN = 2 * Math.PI;
/** Lo que se levanta tendido para que la espalda se apoye en el suelo y no se hunda (m, a tamaño 1): al dragón le asoman las púas. */
const LIE: Record<string, number> = { bee: 0.02, dragon: 0.04 };
/** Lo que sube con cada aletazo (m, a tamaño 1): el dragón, con sus alas grandes, más; la abeja, que casi zumba, apenas. */
const LIFT: Record<string, number> = { bee: 0.008, bat: 0.03, cthulhu: 0.03, dragon: 0.045 };
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const ICHOR = 0x525c0f; // (la baba de los bichos de RepArena: fx.ichor)

export class FlyerSystem extends createSystem({ flyers: { required: [Flyer, Foe] } }, {}) {
  private enemies: EnemySystem | null = null;
  private env: FlyEnv = { head: GAME.head, play: false, active: false, low: 0, sup: null };
  private p = new Vector3();
  private look = new Vector3();
  private ax = new Vector3();
  private ay = new Vector3();
  private az = new Vector3();
  private m4 = new Matrix4();
  private manip = { force: [0, 0, 0] as [number, number, number], linearVelocity: [0, 0, 0] as [number, number, number], angularVelocity: [0, 0, 0] as [number, number, number] };
  private readonly wound = new Vector3();
  private readonly qa = new Quaternion();
  private readonly qb = new Quaternion();

  // (los blancos y las cuentas de vida son los de todos los enemigos: los lleva su sistema, que se registra antes)
  init(): void {
    this.enemies = this.world.getSystem(EnemySystem) ?? null;
    if (this.enemies) this.enemies.flyers = this;
  }

  /** ¿Está ya cargado su modelo? */
  ready(kind: string): boolean {
    const d = FOE_DEF[kind];
    return !!d?.fly && !!AssetManager.getGLTF(d.asset);
  }

  /** Cuántos vuelan aún. */
  aliveCount(): number {
    let n = 0;
    for (const e of this.queries.flyers.entities) if (e.getValue(Foe, 'state') !== FoeState.Dead) n++;
    return n;
  }

  /** Saca uno (kind: bee, bat, cthulhu, dragon) por el hueco de gate, con hp de vida. flySpeed y erratic: «Velocidad de
   * vuelo» y «Vuelo errático» de esta oleada. sky: que baje del cielo (el press de pecho), de start hasta hover. */
  spawn(kind: string, gate: FlyGate, hp: number, flySpeed: number, erratic: number, tiny = false, sky: { start: Vector3; hover: Vector3 } | null = null): FoeTarget | null {
    const d = FOE_DEF[kind], gltf = d && AssetManager.getGLTF(d.asset);
    if (!d || !gltf || !this.enemies) return null;
    const flight = new Flight(kind, gate, flySpeed, erratic, hp, Math.random, GAME.lowFly > 0, tiny); // (tumbado, salen bajos; en la batalla diminuta, pequeños y de una trampilla)
    if (sky) flight.toSky(sky.start, sky.hover, GAME.head);
    // (como en RepArena: el balanceo y el alabeo del vuelo van en un grupo aparte, y el centro del bicho queda donde vuela)
    const root = new Group(), body = new Group(), model = gltf.scene;
    root.name = `volador-${kind}`;
    root.add(body);
    model.scale.setScalar(d.k);
    model.position.y = -d.h * d.ctr;
    body.add(model);
    root.scale.setScalar(flight.K.scale * (tiny ? TINY_K : 1));
    root.position.copy(flight.pos);
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      if ((o as SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
    });
    const mixer = new AnimationMixer(model), clip = (n: string) => gltf.animations.find((c) => c.name === n);
    const act = (n: string): AnimationAction | null => {
      const c = clip(n);
      return c ? mixer.clipAction(c) : null;
    };
    const fly = act(d.clips.walk), bite = act(d.clips.attack), death = act(d.clips.death);
    if (fly) {
      fly.setLoop(LoopRepeat, Infinity);
      fly.timeScale = (FLAP_HZ[kind] ?? 3) * (fly.getClip().duration || 1.125); // (aletea siempre a su ritmo)
      fly.play();
    }
    const e = this.world.createTransformEntity(root);
    const str = devFoe('f:' + kind).str;
    const target = new FoeTarget(e, root, flight.radius, 0, hp, (0.34 * flight.K.scale + 0.12) * (tiny ? TINY_K : 1), true);
    if (tiny) target.lockScale = 0.4;
    const rt: FlyRt = { kind, flight, maxHp: hp, str, body, mixer, fly, bite, death, biting: false, buzz: loopSound(FLY_LOOP[kind], tiny ? 0.6 : 1, tiny ? 1.2 : 1), target, launch: null, fade: null, fall: null, flesh: fleshOf(model), smoke: 0, poise: new Poise() };
    root.userData.fly = rt;
    this.enemies.targets.push(target);
    e.addComponent(Flyer, { kind });
    e.addComponent(Foe, { hp, speed: flight.speed, state: FoeState.Walk, timer: 0, side: 1, radius: flight.radius });
    rt.buzz?.set(flight.pos);
    return target;
  }

  /** Un disparo le da (dir: hacia dónde va el rayo, horizontal); si se queda sin vida, cae. */
  hit(e: Entity, dmg: number, perfect: boolean, pow: number, dir: Vector3): void {
    const rt = e.object3D?.userData.fly as FlyRt | undefined;
    if (!rt || e.getValue(Foe, 'state') === FoeState.Dead) return;
    const knock = (num('knockback') >= 0 ? num('knockback') : 100) / 100;
    const alive = rt.flight.hit(dmg, perfect, Math.max(1, Math.min(4, pow)), GAME.head, dir, knock);
    e.setValue(Foe, 'hp', Math.max(0, rt.flight.hp)); // (el campo no admite negativos)
    // (la quemadura, donde da el rayo: del lado de donde viene)
    const f = rt.flight, at = this.wound.set(f.pos.x - dir.x * f.radius * 0.8, f.pos.y + (Math.random() - 0.5) * f.radius, f.pos.z - dir.z * f.radius * 0.8);
    rt.flesh?.hit(dir, pow, at);
    rt.poise.knock(Math.max(1, Math.min(4, pow)), Math.random() < 0.5 ? -1 : 1);
    if (rt.flesh) vfx().puffs(at, 2, 0.06, 0.9, PAL.smoke, 0.12, 0.3, 3.2, 0.4);
    if (alive) return;
    this.kill(e, rt, dir, pow);
  }

  /** Un puñetazo: lo aparta dist metros (hacia donde iba el puño). */
  shove(e: Entity, dist: number, dir: Vector3): void {
    const rt = e.object3D?.userData.fly as FlyRt | undefined;
    if (rt && e.getValue(Foe, 'state') !== FoeState.Dead) rt.flight.shove(dist, GAME.head, dir);
  }

  // muerto: estalla en baba (RepArena: kill, fx.ichor) y cae como un cuerpo suelto, girando, con su animación de morir
  private kill(e: Entity, rt: FlyRt, dir: Vector3, pow: number): void {
    const c = this.p.copy(rt.flight.pos), big = !!rt.flight.K.boss;
    e.setValue(Foe, 'state', FoeState.Dead);
    e.setValue(Foe, 'timer', 0);
    if (rt.flesh) rt.flesh.act = 'dead';
    rt.buzz?.stop();
    rt.buzz = null;
    HOOKS.sparks(c, big ? 30 : 18, ICHOR);
    SND.squish(c);
    if (big) SND.explosion(c, true);
    HOOKS.foeDown(rt.kind, !!rt.flight.K.boss, rt.target);
    if (rt.death) {
      rt.mixer.stopAllAction();
      rt.death.setLoop(LoopOnce, 1);
      rt.death.clampWhenFinished = true;
      rt.death.play();
    }
    const kb = 1.2 + 0.5 * pow, R = e.object3D!;
    if (rt.flight.sky) {
      // (bajando del cielo, encima de ti: cae a un lado, nunca sobre tu cara)
      const sx = c.x - GAME.head.x, s = Math.abs(sx) > 0.05 ? Math.sign(sx) : Math.random() < 0.5 ? -1 : 1;
      rt.launch = new Vector3(s * (2.4 + 0.3 * pow), 0.6, 0.4 * (c.z - GAME.head.z));
    } else rt.launch = new Vector3(dir.x * kb, 1.2, dir.z * kb);
    // (da una vuelta de espaldas en lo que tarda en caer y queda tendido, mirando hacia donde miraba)
    const from = R.quaternion.clone().multiply(rt.body.quaternion), f = this.look.set(0, 0, 1).applyQuaternion(from), L = rt.launch;
    rt.fall = {
      axis: new Vector3(L.z, 0, -L.x).normalize(),
      a: 0,
      w: (2 * Math.PI) / Math.max(0.35, (L.y + Math.sqrt(L.y * L.y + 19.6 * Math.max(0, c.y - rt.flight.radius))) / 9.8),
      from,
      to: new Quaternion().setFromAxisAngle(this.ax.set(0, 1, 0), Math.atan2(f.x, f.z)),
      land: -1,
    };
    e.addComponent(PhysicsShape, { shape: PhysicsShapeType.Sphere, dimensions: [rt.flight.radius, 0, 0], density: 40, friction: 0.6, restitution: 0.25 });
    e.addComponent(PhysicsBody, { state: PhysicsState.Dynamic, linearDamping: 0.3, angularDamping: 20 }); // (el giro que se ve lo pone `sprawl`)
  }

  /** Al acabar la ronda: los que quedan se desvanecen. */
  vanishAll(): void {
    for (const e of this.queries.flyers.entities) {
      const rt = e.object3D?.userData.fly as FlyRt | undefined;
      if (!rt || e.getValue(Foe, 'state') === FoeState.Dead) continue;
      e.setValue(Foe, 'state', FoeState.Dead);
      e.setValue(Foe, 'timer', 3.2);
      rt.buzz?.stop();
      rt.buzz = null;
    }
  }

  /** Quita a todos (al empezar otra ronda). */
  clear(): void {
    for (const e of [...this.queries.flyers.entities]) this.remove(e);
  }

  private remove(e: Entity): void {
    const rt = e.object3D?.userData.fly as FlyRt | undefined;
    if (rt) {
      rt.mixer.stopAllAction();
      rt.buzz?.stop();
      if (rt.fade) for (const m of rt.fade) m.dispose();
      freeBones(e.object3D!);
      rt.target.removed = true;
      const ts = this.enemies?.targets, i = ts ? ts.indexOf(rt.target) : -1;
      if (ts && i >= 0) ts.splice(i, 1);
    }
    e.dispose({ disposeResources: false }); // (comparten mallas y materiales con los demás de su modelo)
  }

  private turn: (() => boolean) | null = null;
  update(delta: number, time: number): void {
    if (GAME.paused) return; // (en pausa, quietos en el aire)
    const dt = Math.min(delta, 0.05);
    const env = this.env;
    env.active = GAME.phase === 'playing';
    env.play = env.active && !GAME.between;
    env.low = GAME.lowFly;
    env.sup = GAME.sup;
    // (el marcador grande de un lado: no se meten detrás; el de las compuertas o el del suelo, pequeños, no tapan)
    const B = VIEW.board;
    env.board = B.on && B.r >= 1.2 && !GAME.lowFly ? B : null;
    const hs = this.enemies?.hatches;
    env.turn = hs?.on ? (this.turn ??= () => hs.turns.take(hs.aliveCount() + 1)) : null; // (en la batalla diminuta, por turnos con los del suelo)
    env.dip = hs?.on && hs.dipOn ? hs.dip : null; // (en las flexiones, bajando a tiempo pasan por encima)
    for (const e of this.queries.flyers.entities) {
      const o = e.object3D, rt = o?.userData.fly as FlyRt | undefined;
      if (!o || !rt) continue;
      const sl = this.enemies?.slowOf(rt.target) ?? 1; // (escarcha y calma)
      rt.mixer.update(dt * sl);
      if (e.getValue(Foe, 'state') === FoeState.Dead) {
        this.dead(e, o, rt, dt);
        foeShadow(o.position.x, o.position.z, 0.42 * o.scale.x, o.position.y, rt.fade?.length ? rt.fade[0].opacity : 1);
        continue;
      }
      const f = rt.flight;
      f.step(dt * sl, env);
      if (f.evRoar) {
        SND.roar(f.pos, VOICE_PITCH[rt.kind] ?? 1.4, rt.kind);
        rt.flesh?.roar(0.5);
      }
      if (rt.flesh) {
        // (su genio: al echarse atrás se le encienden los ojos y bate las alas más deprisa; herido, ya no se calma)
        const hurt = 1 - Math.max(0, f.hp) / rt.maxHp, L = rt.flesh;
        L.wounds = hurt;
        L.rage = Math.max(0.55 * hurt, f.windT > 0 ? 1 : 0);
        L.act = f.windT > 0 ? (f.windT < 0.45 ? 'windup' : 'strike') : '';
        L.glow = f.gateOut || f.sky || f.tiny ? 0.35 : 1.6; // (en lo oscuro de la compuerta, los ojos encendidos)
      }
      if (rt.fly) rt.fly.timeScale = (FLAP_HZ[rt.kind] ?? 3) * (rt.fly.getClip().duration || 1.125) * (f.windT > 0 ? 1.5 : 1);
      if (f.evWhoosh) SND.whoosh(f.pos);
      if (f.evBite) {
        // (los diminutos: el aviso dice cómo se esquiva)
        const tell = f.tiny && hs?.dipOn ? hs.told : null;
        HOOKS.playerHit(rt.str, !!tell);
        tell?.('bite', f.pos, 1);
      }
      if (f.evMiss) hs?.told?.('dodge', f.pos, 0);
      // de cara a ti (a medias en altura), alabeado al virar y balanceándose un poco
      o.position.copy(f.pos);
      if (f.sky) {
        // (bajando del cielo: de cara a tus ojos, con su cabeza hacia lo alto de la tuya —tumbado, hacia +Z—, como lo ves)
        const z = this.az.subVectors(GAME.head, f.pos).normalize(), y = this.ay.set(0, 0, 1).addScaledVector(z, -z.z);
        if (y.lengthSq() < 1e-4) y.set(0, 1, 0).addScaledVector(z, -z.y);
        y.normalize();
        o.quaternion.setFromRotationMatrix(this.m4.makeBasis(this.ax.crossVectors(y, z), y, z));
      } else {
        this.look.set(GAME.head.x, f.pos.y + (GAME.head.y - f.pos.y) * 0.3, GAME.head.z);
        o.lookAt(this.look);
      }
      const s = Math.max(dt * sl, 1e-3), vx = (f.pos.x - f.last.x) / s, vy = (f.pos.y - f.last.y) / s, vz = (f.pos.z - f.last.z) / s, fw = this.az.set(0, 0, 1).applyQuaternion(o.quaternion), D = rt.fly?.getClip().duration || 1;
      rt.poise.step(dt * sl, clamp(vx * fw.x + vz * fw.z, -4, 4), clamp(f.sky ? 0 : vy, -4, 4), f.windT, rt.fly ? (rt.fly.time / D) % 1 : 0);
      rt.body.rotation.set(rt.poise.pitch, 0, f.bank + rt.poise.roll);
      rt.body.position.y = rt.poise.lift * (LIFT[rt.kind] ?? 0.02);
      // al lanzarse, muerde; si no, vuela
      const bite = f.windT > 0.3;
      if (bite !== rt.biting) {
        rt.biting = bite;
        const a = bite ? rt.bite : rt.fly, prev = bite ? rt.fly : rt.bite;
        if (a) {
          a.reset();
          a.setLoop(bite ? LoopOnce : LoopRepeat, bite ? 1 : Infinity);
          a.clampWhenFinished = bite;
          if (bite) a.timeScale = 1.4;
          a.play();
          if (prev) a.crossFadeFrom(prev, 0.12, false);
        }
      }
      rt.buzz?.set(f.pos);
      if (!f.sky) foeShadow(f.pos.x, f.pos.z, 0.42 * o.scale.x, f.pos.y / (f.tiny ? TINY_K : 1)); // (su sombra en el suelo, a su tamaño: más tenue cuanto más alto; dice a qué distancia está)
      // si sale volando muy lejos (un empujón), se quita
      if (Math.abs(f.pos.x) > 40 || Math.abs(f.pos.z) > 40) this.remove(e);
    }
  }

  // caído: el empujón al caer (cuando la física ya tiene su cuerpo), tumbado un rato y luego se desvanece
  private dead(e: Entity, o: Object3D, rt: FlyRt, dt: number): void {
    const timer = (e.getValue(Foe, 'timer') ?? 0) + dt;
    e.setValue(Foe, 'timer', timer);
    if (rt.launch && e.hasComponent(PhysicsBody) && e.getValue(PhysicsBody, '_engineBody')) {
      const m = this.manip;
      m.linearVelocity[0] = rt.launch.x;
      m.linearVelocity[1] = rt.launch.y;
      m.linearVelocity[2] = rt.launch.z;
      m.angularVelocity[0] = m.angularVelocity[1] = m.angularVelocity[2] = 0;
      e.addComponent(PhysicsManipulation, m);
      rt.launch = null;
    }
    this.sprawl(o, rt, dt);
    // (cae dejando humo)
    if (rt.flesh && timer < 1.1 && (rt.smoke += dt) > 0.05) {
      rt.smoke = 0;
      vfx().puffs(o.position, 1, 0.1 * o.scale.x, 0.9, PAL.smoke, 0.08, 0.2, 2.8, 0.4);
    }
    if (timer > 3.2 && !rt.fade) {
      rt.fade = fadeCopy(o); // (sin compilar nada nuevo: precompilado antes de la ronda)
    }
    if (rt.fade) {
      const k = Math.max(0, 1 - (timer - 3.2) / 0.8);
      for (const m of rt.fade) m.opacity = k;
      if (k <= 0 || o.position.y < -5) this.remove(e);
    }
  }

  /** Cómo se ve caer: da una voltereta en el aire, se estampa (polvo y golpe), se balancea un instante y queda tendido con todo su peso en el
   * suelo, nunca hundido ni flotando. (La física mueve una bola: aquí se le quita su giro al cuerpo y se baja hasta apoyarlo.) */
  private sprawl(o: Object3D, rt: FlyRt, dt: number): void {
    const F = rt.fall, S = o.scale.y;
    if (!F) return;
    if (F.land < 0) {
      F.a = Math.min(TURN, F.a + F.w * dt);
      if (!rt.launch && o.position.y < rt.flight.radius + 0.04) {
        F.land = 0;
        SND.thud(o.position, 0.55 * S);
        vfx().puffs(this.wound.copy(o.position).setY(0.05), 7, 0.15 * S, 0.9, PAL.dust, 0.6, 0.15, 3, 0.45);
      }
    } else {
      F.land += dt;
      F.a += (TURN - F.a) * (1 - Math.exp(-dt * 16));
    }
    const k = F.a / TURN, rock = F.land < 0 ? 0 : 0.22 * Math.exp(-6 * F.land) * Math.sin(17 * F.land);
    this.qa.copy(F.from).slerp(F.to, k * k * (3 - 2 * k)).premultiply(this.qb.setFromAxisAngle(F.axis, F.a + rock));
    this.qb.copy(o.quaternion).invert();
    rt.body.quaternion.copy(this.qb).multiply(this.qa);
    // (tendido, su suelo es el de su modelo)
    const d = FOE_DEF[rt.kind], down = F.land < 0 ? 0 : (d.h * d.ctr + (LIE[rt.kind] ?? 0.01)) * S - o.position.y;
    rt.body.position.set(0, (down * Math.min(1, Math.max(0, F.land) / 0.07)) / S, 0).applyQuaternion(this.qb);
  }
}
