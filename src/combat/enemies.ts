/**
 * Los enemigos de las compuertas (la tabla, en src/combat/foes.ts), con física de verdad (Havok): cada uno es una cápsula
 * dinámica que choca con el suelo, las compuertas, la bola de energía y los demás. Andan dirigiendo su velocidad (no
 * se teletransportan) hacia su puesto de ataque, en un arco delante de ti (RepArena: robotSlot): rodean la bola y los
 * obstáculos, se separan entre ellos y, si chocan, se empujan; si la primera fila está llena, esperan en la de atrás y,
 * con ritmo marcado, bailan al compás. En su puesto preparan el golpe y golpean (con ritmo, en el pulso): te quitan su
 * fuerza en vidas (la de la tabla del desarrollador); luego retroceden un poco. Un disparo los hace retroceder; el último
 * los lanza por el aire dando vueltas y caen al suelo como un cuerpo suelto. Encima, sus cuentas de vida (src/combat/life.ts).
 */
import { modelTexture } from '../style/tex-upload.js';
import { bodyShadow, foeShadow } from '../style/foot-shadow.js';
import { fleshOf, freeBones, type Flesh } from '../style/flesh.js';
import { PAL, vfx } from '../style/vfx.js';
import { Feint, Footfall, limpAt, lungeAt, pickBlow, Prowl, PROWL, Temper, type Mood } from './drama.js';
import { ELITE_COL, ELITES, SHIELD_HITS, SHIELD_POW, type Elite } from './elite.js';
import {
  AdditiveBlending,
  AnimationAction,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  MeshStandardMaterial,
  AnimationMixer,
  AssetManager,
  createSystem,
  Entity,
  Group,
  LoopOnce,
  LoopRepeat,
  Material,
  Mesh,
  Object3D,
  PhysicsBody,
  PhysicsManipulation,
  PhysicsShape,
  PhysicsShapeType,
  PhysicsState,
  PhysicsSystem,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from '@iwsdk/core';
import { Foe, FoeState, Obstacle } from './components.js';
import { bossDef, devFoe, FOE_DEF, foeSlot, type FoeDef, type FoeClips, type SlotFoe } from './foes.js';
import { LifeBeads } from './life.js';
import { Rocks } from './rocks.js';
import { throwK } from './foes.js';
import { dv, rankIdx } from '../core/settings.js';
import { num, str } from '../core/values.js';
import { Gait, gaitPlan, paceOf, travelOf } from './gait.js';
import { eliteShots } from './pace.js';
import type { LockTarget } from './lockline.js';
import { SND } from '../audio/sound.js';
import { BEAT } from '../core/beat-hub.js';
import { VOICE_PITCH } from '../audio/catalog.js';
import { GAME, HOOKS } from '../core/state.js';
import { comicScan, fadeCopy } from '../style/comic.js';
import { warmKeep } from '../style/warm.js';
import type { PunchTarget } from '../input/punch.js';
import type { FlyerSystem } from './flyers.js';
import type { HatchSystem } from './hatch-foes.js';

// lo que pesa cada uno: más cuanto más ancho (el gordo, 1,6 veces el verde), y los pesados, más aún
const massOf = (d: FoeDef): number => Math.max(0.8, (d.r / 0.32) ** 2) * (d.heavy ? 1.3 : 1);

// su voz, con su tono (RepArena: Beast.roar; al morir, más grave)
const roar = (at: Vector3, who: string, k = 1): void => SND.roar(at, (VOICE_PITCH[who] ?? 1.4) * k, who);

/** Lo que ven de cada zombi la sacudida, la mirada, el puñetazo y la diana: si sigue en pie, su radio y su centro. */
export class FoeTarget implements LockTarget, PunchTarget {
  removed = false;
  /** Lo grande que es su diana (1, la de siempre), y si aún no se le pone (asomado bajo su reja). */
  lockScale = 1;
  hidden = false;
  constructor(
    readonly entity: Entity,
    readonly root: Object3D,
    readonly radius: number,
    private lift: number,
    /** Su vida al salir y a qué altura sobre su centro van sus cuentas de vida. */
    readonly maxHp: number,
    readonly top: number,
    /** Vuela (el puñetazo lo alcanza algo más lejos). */
    readonly flyer = false,
    /** Lo que su cuerpo queda por delante de sus patas (m), de pie; al echársete encima, más (`lean`). */
    private readonly fore0 = 0,
  ) {}
  private fore = this.fore0;
  /** Se inclina hacia ti (f: cuánto queda ahora su cuerpo por delante de sus pies): los puños, los tajos y la diana, donde se le ve. */
  lean(f: number, k: number): void {
    this.fore += (Math.max(this.fore0, f) - this.fore) * k;
  }
  get alive(): boolean {
    return !this.removed && this.entity.getValue(Foe, 'state') !== FoeState.Dead;
  }
  /** El centro del cuerpo (a la altura del pecho). */
  center(out: Vector3): Vector3 {
    const { x, y, z } = this.root.position, q = this.root.quaternion, f = this.fore;
    return out.set(x + f * 2 * (q.x * q.z + q.w * q.y), y + this.lift, z + f * (1 - 2 * (q.x * q.x + q.y * q.y)));
  }
}

/** Lo que no cabe en el componente: el modelo, sus animaciones y los relojes de cada zombi. */
interface FoeRuntime {
  kind: string;
  def: FoeDef;
  mass: number;
  /** Su vida al salir y lo que quita cada golpe (en vidas). */
  maxHp: number;
  str: number;
  model: Object3D;
  mixer: AnimationMixer;
  actions: Map<keyof FoeClips, AnimationAction>;
  current: string;
  yaw: number;
  /** Ya te ha rugido al llegar (RepArena: una vez, al cargar contra ti). */
  charged: boolean;
  attackT: number;
  /** El lanzador: lo que le falta para poder tirar la siguiente piedra (s). */
  throwCD: number;
  struck: boolean;
  /** Un disparo le acaba de dar: este fotograma manda su empujón, no la marcha. */
  kick: boolean;
  /** Cuánto le dura el golpe que encaja (s). */
  stun: number;
  fade: Material[] | null;
  target: FoeTarget;
  /** Lo que su cuerpo queda ahora por delante de sus pies (m; ver FoeTarget.lean). */
  leanTo: number;
  /** De élite (src/combat/elite.ts): su rasgo ('' si no), los disparos que le quedan al escudo y su burbuja, lo que le falta
   * para parpadear (y lo que dura el parpadeo), y si es uno de los pequeños de uno que se dividió. */
  elite: Elite | '';
  shield: number;
  bubble: Mesh | null;
  blinkT: number;
  blinkOn: number;
  mini: boolean;
  /** Saliendo del suelo (los esqueletos): lo que le queda (s) y su animación. */
  riseT: number;
  riseAct: AnimationAction | null;
  /** Su puesto de ataque (y cada cuánto busca uno mejor), y desde dónde estabas al buscarlo. */
  sf: SlotFoe;
  slotT: number;
  slotAt: Vector3;
  /** Su marcha (src/combat/gait.ts): su forma de moverse, su ritmo y la rapidez de sus gestos; dónde salió y si ya ha
   * salido de la compuerta; si le acaban de dar (para esquivar). */
  gait: Gait;
  pace: number;
  from: Vector3;
  out: boolean;
  hitNow: boolean;
  /** Su cuerpo vivo (src/style/flesh.ts; null, si su modelo no es de los esculpidos) y su genio (src/combat/drama.ts): la furia, el
   * amago, las pisadas y con qué golpea esta vez. */
  body: Flesh | null;
  temper: Temper;
  feint: Feint;
  foot: Footfall;
  /** Cómo acecha mientras espera su turno y, malherido, la pierna que arrastra. */
  prowl: Prowl;
  lame: 1 | -1;
  blow: 'attack' | 'attack2' | 'smash';
  /** Una máquina herida: lo que le falta para la siguiente bocanada de humo (s). */
  smoke: number;
}

const STAGGER = 0.8; // segundos que se queda encajando el golpe
/** Los caídos (pedido del usuario: el zombi seguía andando en el suelo y quedaba algo elevado): cuántos puede haber a la vez,
 * lo que tardan en desvanecerse (s) y lo que dura el desvanecerse (s). */
const CORPSES = 12, CORPSE_T = 3.2, CORPSE_FADE = 0.8;

/** Un caído: su modelo, ya fuera de la física (que lo dejaba a la altura de su cápsula, por encima del suelo), cayendo con
 * el golpe hasta el suelo. Con animación de morir, la hace; sin ella (el zombi), se queda en la postura en que le dieron y
 * cae de espaldas, tumbado a ras del suelo. */
interface Corpse {
  g: Group;
  model: Object3D | null;
  mixer: AnimationMixer | null;
  /** Hace su animación de morir (si no, quieto). */
  anim: boolean;
  vel: Vector3;
  yaw: number;
  tilt: number;
  tiltTo: number;
  /** Lo que se levanta del suelo tumbado de espaldas (m: lo grueso del cuerpo, para que la espalda toque el suelo). */
  lift: number;
  /** Su sombra: lo grueso del cuerpo (m) y sus huesos (sin los dedos: por dónde queda tendido). */
  r: number;
  bones: Object3D[];
  /** Una máquina: cae como un montón de chatarra. */
  scrap: boolean;
  landed: boolean;
  /** Lo que gira al caer (rad/s: el golpe nunca da justo en el centro). */
  spin: number;
  t: number;
  fade: Material[] | null;
}
const FINGER = /thumb|index|middle|ring|pinky|finger|^d[LR]\d$|^Luz|[ab]$|^estado$/i; // (ni el hueso de su estado, que no está en ningún sitio: flesh.ts)
// el golpe (RepArena: windup 0,75 s, strike 0,18 s y lo que recoge, 0,5 s; luego retrocede de espaldas)
const WINDUP = 0.75, STRIKE = 0.18, RECOVER = 0.5, BACK_V = 0.9;
/** Lo que dura la amenaza (s, a su ritmo) y lo que se lanza el cuerpo en el golpe (m; con arma, menos: nunca se mete en tu cara). */
const TAUNT = 1.1, LUNGE = 0.2, LUNGE_ARMED = 0.1;
/** Su paso natural al acechar (parte del de su animación de andar) y lo que los frena el suelo: el roce de su cuerpo y el amortiguado. */
const STRIDE = 0.72, GRIP = 0.15, DAMP = 0.2;
/** Su cara nunca se te acerca a menos de esto (m): al morder se te planta delante de los ojos, pero no se mete en ellos. */
const FACE = 0.42;
/** Ni sus manos (o los codos de una máquina), al pasarte por delante de los ojos en un golpe. */
const PALM = 0.36;

const wrap = (a: number): number => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export class EnemySystem extends createSystem(
  {
    foes: { required: [Foe, PhysicsBody] },
    obstacles: { required: [Obstacle] },
  },
  {},
) {
  private physics!: PhysicsSystem;
  private playerBody: Entity | null = null;
  private ballBody: Entity | null = null;
  private ballPose = { position: new Vector3(0, -10, 0), quaternion: new Quaternion() };
  private ballParked = true;
  private v = new Vector3();
  private w = new Vector3();
  private des = new Vector3();
  private tmp = new Vector3();
  private up = new Vector3();
  private fwd = new Vector3();
  private q = new Quaternion();
  private pos = new Vector3();
  private manip = { force: [0, 0, 0] as [number, number, number], linearVelocity: [0, 0, 0] as [number, number, number], angularVelocity: [0, 0, 0] as [number, number, number] };
  private playerPose = { position: new Vector3(), quaternion: new Quaternion() };
  /** Los zombis, como blancos (sacudida, mirada, puñetazo y diana). */
  readonly targets: FoeTarget[] = [];
  /** Las cuentas de vida, encima de cada uno. */
  readonly life = new LifeBeads();
  /** Las piedras del lanzador. */
  readonly rocks = new Rocks();
  // las animaciones de la biblioteca ya pasadas al esqueleto de cada modelo, y un material por cada color
  private texMats = new Map<string, MeshStandardMaterial>();
  private warmed = new Set<string>();
  private hand = new Vector3();
  private slots: SlotFoe[] = [];
  private beatK = -1;
  private beatHit = false;
  /** Lo que se frena cada uno (las mejoras: escarcha y calma); lo pone la partida. */
  slowOf: (t: FoeTarget) => number = () => 1;
  /** Las espadas (src/combat/swords.ts): al preparar el golpe marcan su altura y, al llegar, ¿lo paran? */
  block: { start(t: FoeTarget): void; strike(t: FoeTarget): boolean } | null = null;
  /** Los voladores (src/combat/flyers.ts): se enganchan solos al arrancar. */
  flyers: FlyerSystem | null = null;
  /** Los de las trampillas (src/combat/hatch-foes.ts): también se enganchan solos. */
  hatches: HatchSystem | null = null;
  /** Los caídos (hechos al empezar y reutilizados). */
  private readonly corpses: Corpse[] = [];
  private readonly cq = new Quaternion();
  private readonly cq2 = new Quaternion();
  private readonly xAxis = new Vector3(1, 0, 0);
  /** Los élites: el aro de color de cada rasgo a sus pies y la burbuja del escudo (geometrías y materiales compartidos, hechos
   * al arrancar), sus filas de la tabla (el gigante, el rápido y los pequeños) y los pequeños que salen al caer uno que se divide. */
  private eliteRing!: RingGeometry;
  private readonly eliteMat = new Map<Elite, MeshBasicMaterial>();
  private bubbleGeo!: SphereGeometry;
  private bubbleMat!: MeshBasicMaterial;
  private readonly eliteDefs = new Map<string, FoeDef>();
  private readonly splitQ: { kind: string; x: number; z: number }[] = [];
  private shieldTold = false;
  private eliteClock = 0;
  /** Solo queda uno en pie en la oleada (lo dice la partida): se enfurece. */
  last = false;
  private lastWas = false;
  private readonly mood: Mood = { life: 1, charging: false, blow: false, last: false };
  private readonly wound = new Vector3();
  private readonly limp = { k: 1, lean: 0 };
  private readonly goal = new Vector3();

  init(): void {
    this.eliteRing = new RingGeometry(0.78, 1, 40, 1);
    this.eliteRing.rotateX(-Math.PI / 2);
    for (const k of ELITES) this.eliteMat.set(k, new MeshBasicMaterial({ color: ELITE_COL[k], transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.bubbleGeo = new SphereGeometry(1, 24, 14);
    this.bubbleMat = new MeshBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    for (const m of this.eliteMat.values()) warmKeep(new Mesh(this.eliteRing, m));
    warmKeep(new Mesh(this.bubbleGeo, this.bubbleMat));
    warmKeep(this.rocks.shadeProto); // (la sombra de los meteoritos)
    this.physics = this.world.getSystem(PhysicsSystem)!;
    // el suelo: una caja estática de 60 × 60 m (su cara de arriba, a ras del suelo que se ve)
    const floor = this.world.createTransformEntity(new Group());
    floor.object3D!.position.set(0, -0.25, 0);
    floor.addComponent(PhysicsShape, { shape: PhysicsShapeType.Box, dimensions: [60, 0.5, 60], friction: 0.7, restitution: 0.1 });
    floor.addComponent(PhysicsBody, { state: PhysicsState.Static });
    // tu cuerpo: una cápsula que sigue a la cabeza (los zombis y los cuerpos que caen no te atraviesan)
    const me = this.world.createTransformEntity(new Group());
    me.object3D!.position.set(0, 0.85, 0);
    me.addComponent(PhysicsShape, { shape: PhysicsShapeType.Capsules, dimensions: [0.22, 1.7, 0], friction: 0.2 });
    me.addComponent(PhysicsBody, { state: PhysicsState.Kinematic });
    this.playerBody = me;
    // la bola de energía: una esfera que se mueve con ella (si no se ve, se aparca bajo el suelo)
    const ball = this.world.createTransformEntity(new Group());
    ball.object3D!.position.set(0, -10, 0);
    ball.addComponent(PhysicsShape, { shape: PhysicsShapeType.Sphere, dimensions: [GAME.ballR, 0, 0], friction: 0.3, restitution: 0.3 });
    ball.addComponent(PhysicsBody, { state: PhysicsState.Kinematic });
    this.ballBody = ball;
    this.world.createTransformEntity(this.life.points);
    this.world.createTransformEntity(this.rocks.group);
    for (let i = 0; i < CORPSES; i++) {
      const g = new Group();
      g.name = 'caido';
      this.world.createTransformEntity(g);
      this.corpses.push({ g, model: null, mixer: null, anim: false, vel: new Vector3(), yaw: 0, tilt: 0, tiltTo: 0, lift: 0, r: 0.4, bones: [], scrap: false, landed: false, spin: 0, t: 0, fade: null });
    }
  }

  /** Cuántos quedan en pie (también los que vuelan). */
  aliveCount(): number {
    let n = (this.flyers?.aliveCount() ?? 0) + (this.hatches?.aliveCount() ?? 0);
    for (const e of this.queries.foes.entities) if (e.getValue(Foe, 'state') !== FoeState.Dead) n++;
    n += this.splitQ.length; // (los pequeños del que se dividió, que salen en el siguiente fotograma)
    return n;
  }

  /** Los disparos que le quedan a uno (de tierra, volador o de las trampillas), si cada uno quita dmg: con su escudo y, el que se divide,
   * los de sus dos pequeños. */
  shotsLeft(e: Entity, dmg: number): number {
    if (e.getValue(Foe, 'state') === FoeState.Dead) return 0;
    const rt = e.object3D?.userData.rt as FoeRuntime | undefined, h = e.object3D?.userData.hatch as { foe: { exit: unknown; helm: number } } | undefined;
    if (h?.foe.exit) return 0; // (el ladrón de la batalla diminuta: de más)
    return (h?.foe.helm ?? 0) + Math.max(1, (e.getValue(Foe, 'hp') ?? 1) / dmg) + (rt?.shield ?? 0) + (rt?.elite === 'split' && !rt.mini ? eliteShots('split') : 0);
  }

  /** ¿Está ya cargado su modelo? (los que no son los de siempre, IWSDK los carga después de arrancar) */
  ready(kind: string): boolean {
    const d = FOE_DEF[kind];
    return !!d && !!AssetManager.getGLTF(d.asset);
  }

  // uno de sus colores (el material de cada color, uno solo para todos los que lo llevan)
  // (`piel:…`: el cómic sabe por su nombre de quién es la piel, src/style/hide.ts)
  private texMat(id: string, kind: string): MeshStandardMaterial | null {
    let m = this.texMats.get(id);
    if (m) return m;
    const t = AssetManager.getTexture(id);
    if (!t) return null;
    m = new MeshStandardMaterial({ name: 'piel:' + kind, map: modelTexture(t), roughness: 0.9, metalness: 0, vertexColors: true });
    this.texMats.set(id, m);
    return m;
  }

  // su modelo, a su tamaño, de pie en la base de la cápsula y mirando hacia donde va, con sus colores
  private model(d: FoeDef, model: Object3D, tex = -1): Object3D {
    model.scale.setScalar(d.k);
    model.position.y = -d.h / 2; // los pies, en la base de la cápsula
    // (el diablillo, el lanzador y el puglin miran hacia −Z: media vuelta para que anden hacia donde van y no de espaldas)
    model.rotation.y = d.back ? Math.PI : 0;
    const tint = d.tex ? this.texMat(d.tex[tex >= 0 ? tex % d.tex.length : Math.floor(Math.random() * d.tex.length)], d.asset.slice(4)) : null;
    model.traverse((o) => {
      const m = o as Mesh;
      // (los contornos no se tocan: su material de tinta es uno para todo el juego)
      if (m.isMesh && !m.userData.isOutline) {
        if (tint) m.material = tint;
        m.castShadow = true;
        m.receiveShadow = false;
        if (d.noInk) m.userData.noInk = true; // (sin contorno de tinta: diablillo y lanzador)
        // (animado, se sale de su caja de reposo: sin esto, desaparecía a ratos por el borde de la vista)
        if ((o as SkinnedMesh).isSkinnedMesh) m.frustumCulled = false;
      }
    });
    return model;
  }

  /** Una copia de cada modelo ya cargado, con el cómic y su versión al desvanecerse, para precompilar sus sombreadores y subir
   * sus colores (src/style/warm.ts). Una vez por modelo; todas las que falten de golpe (en el menú se hacen de una en una). */
  warm(): void {
    while (this.warmNext());
  }

  /** Prepara la siguiente copia que falte (una por llamada, para hacerlo poco a poco en el menú); false si no queda ninguna. */
  warmNext(): boolean {
    for (const kind in FOE_DEF) {
      const d = FOE_DEF[kind];
      if (!this.ready(kind)) continue;
      const n = d.tex ? d.tex.length : 1;
      for (let t = 0; t < n; t++) {
        const key = d.asset + '#' + (d.tex ? d.tex[t] : '');
        if (this.warmed.has(key)) continue;
        this.warmed.add(key);
        const gl = AssetManager.getGLTF(d.asset);
        if (!gl) continue;
        const a = this.model(d, gl.scene, t);
        comicScan(a, () => false);
        warmKeep(a);
        if (t === 0) {
          // (desvanecido, uno basta: los colores no cambian el sombreador; otra copia, que la de antes se queda como está)
          const g2 = AssetManager.getGLTF(d.asset);
          if (!g2) return true;
          const b = this.model(d, g2.scene, t);
          comicScan(b, () => false);
          fadeCopy(b);
          warmKeep(b);
        }
        return true;
      }
    }
    return false;
  }

  /** Saca uno de la tabla (kind: zgreen, raptor, captain…) en (x, z), mirando hacia ti, con hp de vida; boss: su jefe. */
  spawn(kind: string, x: number, z: number, hp: number, boss = false, elite: Elite | '' = '', mini = false): FoeTarget | null {
    if (boss) elite = '';
    const d = FOE_DEF[kind] && (boss ? bossDef(kind) : this.eliteDef(kind, mini ? 'mini' : elite));
    const gltf = d && AssetManager.getGLTF(d.asset);
    if (!d || !gltf) return null;
    const root = new Group();
    root.name = `enemigo-${kind}`;
    const model = this.model(d, gltf.scene);
    root.add(model);
    const yaw = Math.atan2(GAME.head.x - x, GAME.head.z - z);
    root.position.set(x, d.h / 2 + 0.02, z);
    root.quaternion.setFromAxisAngle(this.up.set(0, 1, 0), yaw);
    const mixer = new AnimationMixer(model);
    const actions = new Map<keyof FoeClips, AnimationAction>();
    for (const [k, name] of Object.entries(d.clips) as [keyof FoeClips, string][]) {
      const clip = name && gltf.animations.find((c) => c.name === name);
      if (clip) actions.set(k, mixer.clipAction(clip));
    }
    const e = this.world.createTransformEntity(root);
    const target = new FoeTarget(e, root, d.r, d.h * (d.ctr - 0.5), hp, d.h / 2 + 0.22, false, d.fore);
    const sf: SlotFoe = { pos: new Vector3(x, 0, z), radius: d.r, stop: d.stop, slot: new Vector3(), slotOk: false, row: 0 };
    foeSlot(sf, this.slots, GAME.head);
    this.slots.push(sf);
    const strength = devFoe('g:' + kind).str + (elite === 'giant' ? 1 : 0); // (el gigante quita una vida más)
    // su marcha (RepArena: el constructor de Robot): la forma de moverse de su clase (una de las marcadas), la rapidez de
    // sus gestos y su ritmo, para llegar a su puesto cuando pide «Tiempo llegada»
    const pace = paceOf(dv('pace_' + d.grp, GAME.ramp), boss) * (elite === 'fast' ? 1.35 : 1), travel = travelOf(num('spd_' + d.grp));
    const plan = gaitPlan(Math.hypot(sf.slot.x - x, sf.slot.z - z), dv('walkTime', GAME.ramp), d.speedF, d.heavy, travel, d.walk * STRIDE);
    const gait = new Gait(Gait.pick(str('move_' + d.grp)), plan, pace);
    if (import.meta.env.DEV) console.info(`rxdbg marcha ${kind}: ${gait.style}, ${plan.vWalk.toFixed(2)} m/s andando, ${plan.vMove.toFixed(2)} desplazándose, gestos ×${pace.toFixed(2)}`); // (para probar en el emulador)
    const rt: FoeRuntime = { kind, def: d, leanTo: 0, mass: massOf(d), maxHp: hp, str: strength, model, mixer, actions, current: '', yaw, charged: false, attackT: 0, throwCD: 0, struck: false, kick: false, stun: STAGGER, fade: null, target, sf, slotT: 0.6, slotAt: GAME.head.clone(), gait, pace, from: new Vector3(x, 0, z), out: false, hitNow: false, elite, shield: elite === 'shield' ? SHIELD_HITS : 0, bubble: null, blinkT: 2.5 + Math.random() * 1.5, blinkOn: 0, mini, riseT: 0, riseAct: null, body: fleshOf(model), temper: new Temper(), feint: new Feint(plan.chargeD, Math.hypot(sf.slot.x - x, sf.slot.z - z)), foot: new Footfall(), prowl: new Prowl(), lame: Math.random() < 0.5 ? 1 : -1, blow: 'attack', smoke: 0 };
    if (elite) {
      // su aro de color a los pies (y el escudo, su burbuja)
      const ring = new Mesh(this.eliteRing, this.eliteMat.get(elite)!);
      ring.position.y = -d.h / 2 + 0.04;
      ring.scale.setScalar(d.r * 2.1);
      ring.userData.noInk = true;
      root.add(ring);
      if (elite === 'shield') {
        rt.bubble = new Mesh(this.bubbleGeo, this.bubbleMat);
        rt.bubble.position.y = d.h * (d.ctr - 0.5);
        rt.bubble.scale.set(d.r * 2.2, d.h * 0.62, d.r * 2.2);
        rt.bubble.userData.noInk = true;
        root.add(rt.bubble);
      }
    }
    root.userData.rt = rt;
    this.targets.push(target);
    e.addComponent(Foe, { hp, speed: plan.vWalk, state: FoeState.Walk, timer: 0, side: Math.random() < 0.5 ? -1 : 1, radius: d.r });
    e.addComponent(PhysicsShape, { shape: PhysicsShapeType.Capsules, dimensions: [d.r, d.h, 0], density: rt.mass * 60, friction: GRIP, restitution: 0.05 });
    e.addComponent(PhysicsBody, { state: PhysicsState.Dynamic, linearDamping: DAMP, angularDamping: 6 });
    // los esqueletos salen del suelo: su animación entera, quietos, con un reventón de tierra
    const riseClip = d.rise ? gltf.animations.find((c) => c.name === d.rise) : undefined;
    if (riseClip) {
      const a = mixer.clipAction(riseClip);
      a.setLoop(LoopOnce, 1);
      a.clampWhenFinished = true;
      a.timeScale = 1.25;
      a.play();
      rt.riseAct = a;
      rt.riseT = riseClip.duration / 1.25;
      HOOKS.sparks(this.tmp.set(x, 0.05, z), 26, 0x6b5a45);
      SND.dirt(this.tmp);
    } else this.anim(rt, 'walk', 0);
    if (d.heavy || hp >= 3 || Math.random() < 0.5) roar(root.position, d.voice, boss ? 0.65 : 1);
    return target; // (al salir: la mitad de las veces; los fuertes, siempre)
  }

  // hasta dónde puede adelantarse su cuerpo sin que su cara se te meta en la tuya (m; ver FACE): mira dónde tiene ahora la cabeza
  private room(rt: FoeRuntime, p: Vector3, toX: number, toZ: number, dist: number): number {
    const B = rt.body;
    rt.leanTo = 0;
    if (!B?.head || dist > rt.def.stop + 1.6) return 9;
    const h = B.head.getWorldPosition(this.tmp), ahead = ((h.x - p.x) * toX + (h.z - p.z) * toZ) / (dist || 1), along = ahead - rt.model.position.z + B.snout * rt.def.k;
    rt.leanTo = (ahead + rt.model.position.z) / 2; // (entre las caderas y la cabeza)
    const S = Math.max(1, rt.def.h / 1.9); // (un jefe, con su cabezón, algo más lejos: que no te tape toda la vista)
    let lim = dist - along - FACE * S;
    // (y sus manos, cuando te pasan por delante de los ojos)
    for (const b of B.arms) {
      const w = b.getWorldPosition(this.tmp), dx = w.x - p.x, dz = w.z - p.z, off = Math.hypot((dx * toZ - dz * toX) / (dist || 1), w.y - GAME.head.y) / S;
      if (off < 0.8) lim = Math.min(lim, dist - (dx * toX + dz * toZ) / (dist || 1) + rt.model.position.z - PALM * S + 1.6 * Math.max(0, off - 0.3));
    }
    return Math.max(-1.2, lim);
  }

  /** Su fila de la tabla según su rasgo: el gigante, más grande, lento y pesado; el rápido, más veloz; los pequeños del que se
   * divide, menudos y ligeros. Una vez por clase (se reutiliza). */
  private eliteDef(kind: string, e: Elite | 'mini' | ''): FoeDef {
    const d = FOE_DEF[kind];
    if (!d || !(e === 'giant' || e === 'fast' || e === 'mini')) return d;
    const key = kind + ':' + e, have = this.eliteDefs.get(key);
    if (have) return have;
    const k = e === 'giant' ? 1.6 : e === 'mini' ? 0.6 : 1, v = e === 'fast' ? 1.5 : e === 'giant' ? 0.85 : 1.15;
    const out: FoeDef = { ...d, k: d.k * k, h: d.h * k, r: d.r * (e === 'giant' ? 1.45 : e === 'mini' ? 0.7 : 1), ...(d.fore ? { fore: d.fore * k } : null), stop: d.stop * (e === 'giant' ? 1.25 : 1), walk: d.walk * v * (e === 'giant' ? 1.3 : 1), run: d.run * v * (e === 'giant' ? 1.3 : 1), speedF: d.speedF * v, heavy: e === 'giant' || d.heavy };
    this.eliteDefs.set(key, out);
    return out;
  }

  /** Al acabar la ronda: los que quedan en pie se desvanecen (no tapan el resumen). */
  vanishAll(): void {
    this.flyers?.vanishAll();
    this.hatches?.vanishAll();
    for (const e of this.queries.foes.entities) {
      if (e.getValue(Foe, 'state') === FoeState.Dead) continue;
      e.setValue(Foe, 'state', FoeState.Dead);
      e.setValue(Foe, 'timer', 3.2); // (se empiezan a desvanecer ya)
    }
  }

  /** Quita a todos (al empezar otra ronda). */
  clear(): void {
    this.rocks.clear();
    this.flyers?.clear();
    this.hatches?.clear();
    for (const e of [...this.queries.foes.entities]) this.remove(e);
    for (const C of this.corpses) this.endCorpse(C);
  }

  /** Quita uno; `keep`: su modelo y sus animaciones siguen (ya son de un caído). */
  private remove(e: Entity, keep = false): void {
    const rt = e.object3D?.userData.rt as FoeRuntime | undefined;
    if (rt) {
      if (!keep) {
        rt.mixer.stopAllAction();
        freeBones(rt.model);
      }
      if (rt.fade) for (const m of rt.fade) m.dispose();
      rt.target.removed = true;
      const i = this.targets.indexOf(rt.target);
      if (i >= 0) this.targets.splice(i, 1);
      this.freeSlot(rt);
    }
    // (los modelos comparten mallas, materiales y texturas: no se liberan al quitar uno)
    e.dispose({ disposeResources: false });
  }

  // deja su puesto (al morir o al quitarlo): los de atrás avanzan
  private freeSlot(rt: FoeRuntime): void {
    const j = this.slots.indexOf(rt.sf);
    if (j >= 0) this.slots.splice(j, 1);
    rt.sf.slotOk = false;
  }

  // ruge: su voz (k: más grave cuanto menos) y, en los esculpidos, la boca de par en par, el cuerpo que tiembla y los ojos encendidos
  private roarOut(at: Vector3, rt: FoeRuntime, k: number, dur = 0.95): void {
    roar(at, rt.def.voice, k);
    rt.body?.roar(dur);
  }

  // cambia de animación con un fundido (por su nombre en la tabla: idle, walk, run, attack, hit, dance)
  private anim(rt: FoeRuntime, name: keyof FoeClips, fade = 0.25, once = false, timeScale = 1): void {
    const a = rt.actions.get(name);
    if (!a) return;
    a.timeScale = timeScale;
    if (rt.current === name && !once) return;
    const prev = rt.current ? rt.actions.get(rt.current as keyof FoeClips) : undefined;
    a.reset();
    a.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.setEffectiveWeight(1);
    if (!once && (name === 'walk' || name === 'run' || name === 'idle')) {
      // (cada uno lleva su paso: antes salían todos con el mismo pie; y de andar a correr, sin cambiar de pie)
      const D = a.getClip().duration, step = prev && name !== 'idle' && (rt.current === 'walk' || rt.current === 'run');
      a.time = step ? (((prev.time / prev.getClip().duration) % 1) + 1) % 1 * D : Math.random() * D;
    }
    if (prev && prev !== a && fade > 0) a.crossFadeFrom(prev, fade, false);
    else if (prev && prev !== a) prev.stop();
    a.play();
    rt.current = name;
  }

  /**
   * Un disparo le da: le quita dmg de vida (como en RepArena: 1 el normal, 2 el perfecto, y más con la carga); si sigue en
   * pie, retrocede empujado por la física y encaja el golpe; si no, sale despedido dando vueltas. power: la carga (×1 a ×4:
   * cuanto más, más lejos); dir: hacia dónde va el rayo (horizontal).
   */
  hit(e: Entity, dmg: number, power: number, dir: Vector3, perfect = false): void {
    if (e.object3D?.userData.fly) return this.flyers?.hit(e, dmg, perfect, power, dir);
    if (e.object3D?.userData.hatch) return this.hatches?.hit(e, dmg, perfect, power, dir);
    const rt = e.object3D?.userData.rt as FoeRuntime | undefined;
    if (!rt || e.getValue(Foe, 'state') === FoeState.Dead) return;
    power = Math.max(1, Math.min(4, power));
    // el escudo: para el disparo (y se agrieta); con tres, o de golpe con una carga ×3, se rompe
    if (rt.shield > 0) {
      const o = e.object3D!, at = this.tmp.set(o.position.x, o.position.y + rt.def.h * (rt.def.ctr - 0.5), o.position.z);
      rt.shield = power >= SHIELD_POW ? 0 : rt.shield - 1;
      HOOKS.sparks(at, rt.shield ? 10 : 34, 0x7ff6ff);
      SND.shield(at, !rt.shield);
      if (rt.bubble) rt.bubble.scale.multiplyScalar(1.12); // (tiembla; vuelve a su tamaño sola)
      if (!rt.shield) {
        if (rt.bubble) rt.bubble.visible = false;
        if (power < SHIELD_POW) return; // (roto a disparos: este disparo se lo ha llevado el escudo)
      } else {
        if (!this.shieldTold) HOOKS.toast('Escudo: ×3 o 3 disparos', '#3cf0ff', 2.5);
        this.shieldTold = true;
        return;
      }
    }
    const hp = Math.max(0, (e.getValue(Foe, 'hp') ?? 1) - dmg); // (el campo no admite negativos: lanzaría un error)
    e.setValue(Foe, 'hp', hp);
    const mass = rt.mass;
    this.scorch(e.object3D!, rt, dir, power);
    if (hp > 0) {
      rt.hitNow = true; // (a veces, esquiva: Gait.dodgeStep)
      e.setValue(Foe, 'state', FoeState.Stagger);
      e.setValue(Foe, 'timer', 0);
      rt.stun = STAGGER;
      const kb = (1.6 + 0.9 * power) / mass;
      this.setVel(e, dir.x * kb, 0.6 + 0.3 * power, dir.z * kb, null);
      rt.kick = true;
      this.anim(rt, 'hit', 0.08, true, 1.3);
      if (Math.random() < 0.3) roar(e.object3D!.position, rt.def.voice);
      return;
    }
    this.freeSlot(rt);
    this.rouse(e, 3.6, 0.7);
    // muerto: sale despedido hacia atrás y hacia arriba y cae al suelo (ya sin la física: su cápsula lo dejaba flotando)
    e.setValue(Foe, 'state', FoeState.Dead);
    e.setValue(Foe, 'timer', 0);
    roar(e.object3D!.position, rt.def.voice, 0.8);
    if (rt.def.machine) {
      // (revienta por dentro: fuego, humo y chapas que saltan)
      const at = this.tmp.copy(e.object3D!.position), k = rt.def.h / 2;
      at.y += rt.def.h * (rt.def.ctr - 0.5);
      HOOKS.sparks(at, 34, 0xffc27a);
      vfx().flames(at, 6, 0.16 * k, 0.45, PAL.fire, 0.35, 0.7);
      vfx().puffs(at, 7, 0.2 * k, 1.7, PAL.smoke, 0.4, 0.8, 3, 0.55);
      vfx().bits(at, 14, 0.05 * k, 4.4, 1.2, PAL.debris);
      SND.explosion(at);
      SND.metalHit(at, true);
    } else SND.squish(e.object3D!.position);
    HOOKS.foeDown(rt.kind, !!rt.def.boss, rt.target);
    // el que se divide: al caer, salen dos pequeños a sus lados (en el siguiente fotograma)
    if (rt.elite === 'split' && !rt.mini) {
      const o = e.object3D!, sx = -dir.z, sz = dir.x;
      for (const s of [-1, 1]) this.splitQ.push({ kind: rt.kind, x: o.position.x + sx * 0.7 * s, z: o.position.z + sz * 0.7 * s });
      HOOKS.sparks(this.tmp.set(o.position.x, o.position.y, o.position.z), 30, ELITE_COL.split);
    }
    this.toCorpse(e, rt, dir, power, mass);
    this.remove(e, true);
  }

  // donde le da el rayo: la quemadura en la carne (con su humo) y el golpe, que le echa el cuerpo hacia donde iba
  private scorch(o: Object3D, rt: FoeRuntime, dir: Vector3, power: number): void {
    const d = rt.def, at = this.wound, r = () => Math.random() - 0.5;
    at.set(o.position.x - dir.x * d.r * 0.85 + r() * d.r * 0.7, o.position.y + d.h * (d.ctr - 0.5 + 0.22 * r()), o.position.z - dir.z * d.r * 0.85 + r() * d.r * 0.4);
    rt.temper.provoke(0.65);
    rt.body?.hit(dir, power, at);
    if (rt.body) vfx().puffs(at, 3, 0.07, 1, PAL.smoke, 0.14, 0.35, 3.4, 0.42);
    if (d.machine) {
      HOOKS.sparks(at, 8 + 4 * power, 0xffb45a);
      SND.metalHit(at);
    }
  }

  // el humo de una máquina: de la chepa, negro y más seguido cuanto peor va; las que tienen chimeneas, además, un bufido en cada paso
  private fumes(p: Vector3, rt: FoeRuntime, life: number, dt: number): void {
    if (life > 0.7 || (rt.smoke -= dt) > 0) return;
    rt.smoke = 0.12 + 0.45 * life + 0.12 * Math.random();
    const k = rt.def.h / 2;
    vfx().puffs(this.wound.set(p.x - 0.2 * k * Math.sin(rt.yaw), p.y + 0.42 * k, p.z - 0.2 * k * Math.cos(rt.yaw)), 1, (0.08 + 0.07 * (1 - life)) * k, 1.6, PAL.smoke, 0.12, 1, 3.4, 0.45);
  }
  private stacks(p: Vector3, rt: FoeRuntime): void {
    const k = rt.def.h / 2, c = Math.cos(rt.yaw), s = Math.sin(rt.yaw);
    for (const x of [-0.18, 0.18]) vfx().puffs(this.wound.set(p.x + (x * c - 0.22 * s) * k, p.y + 1.12 * k, p.z + (-x * s - 0.22 * c) * k), 1, 0.06 * k, 0.8, PAL.smoke, 0.08, 1.3, 3, 0.4);
  }

  // cae uno: los que lo tienen cerca se revuelven, furiosos (y alguno le ruge)
  private rouse(dead: Entity, near: number, k: number): void {
    const a = dead.object3D!.position;
    for (const e of this.queries.foes.entities) {
      const o = e.object3D, rt = o?.userData.rt as FoeRuntime | undefined;
      if (!o || !rt || e === dead || e.getValue(Foe, 'state') === FoeState.Dead || Math.hypot(o.position.x - a.x, o.position.z - a.z) > near) continue;
      rt.temper.provoke(k);
      rt.body?.roar(0.5 + Math.random() * 0.3);
    }
  }

  // polvo bajo los pies: al arrancar a la carrera, en cada zancada y, los pesados, en cada paso
  private dust(p: Vector3, d: FoeDef, k: number): void {
    vfx().puffs(this.wound.set(p.x, 0.05, p.z), k > 1 ? 7 : 2, 0.075 * d.h * Math.min(1.5, k), 0.75, PAL.dust, 0.28 * k, 0.1, 3.2, 0.36);
  }

  /** Pasa el modelo de uno que muere a un caído: con su animación de morir o, sin ella, quieto en la postura del golpe. */
  private toCorpse(e: Entity, rt: FoeRuntime, dir: Vector3, power: number, mass: number): void {
    const root = e.object3D!, d = rt.def;
    let C = this.corpses.find((c) => !c.model);
    if (!C) {
      // (todos ocupados: el más viejo se va ya)
      C = this.corpses.reduce((a, b) => (a.t > b.t ? a : b));
      this.endCorpse(C);
    }
    const v = e.getValue(PhysicsBody, '_engineBody') ? e.getVectorView(PhysicsBody, '_linearVelocity') : null;
    const kb = (1.5 + 0.55 * power) / Math.sqrt(mass);
    C.vel.set((v ? v[0] * 0.4 : 0) + dir.x * kb, Math.max(0, v ? v[1] : 0) + 1.3 + 0.3 * power, (v ? v[2] * 0.4 : 0) + dir.z * kb);
    // los pies, donde estaban; de cara hacia donde miraba (sin ladearse: lo que se vuelque, lo pone él)
    this.tmp.set(0, 0, 1).applyQuaternion(root.quaternion);
    C.yaw = Math.atan2(this.tmp.x, this.tmp.z);
    C.g.position.set(root.position.x, Math.max(0, root.position.y - d.h / 2), root.position.z);
    C.g.quaternion.setFromAxisAngle(this.up.set(0, 1, 0), C.yaw);
    C.g.updateMatrixWorld(true);
    root.updateMatrixWorld(true);
    rt.model.visible = true; // (si caía parpadeando)
    rt.model.position.z = 0;
    C.g.attach(rt.model);
    if (rt.body) rt.body.act = 'dead';
    C.g.visible = true;
    C.model = rt.model;
    C.mixer = rt.mixer;
    C.t = 0;
    C.tilt = 0;
    C.landed = false;
    C.spin = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 1.1) * Math.sqrt(power) / Math.sqrt(mass);
    C.fade = null;
    const death = rt.actions.get('death');
    C.anim = !!death;
    C.r = d.r;
    C.scrap = !!d.machine;
    C.bones.length = 0;
    for (const b of (rt.model.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh | undefined)?.skeleton.bones ?? []) if (!FINGER.test(b.name)) C.bones.push(b);
    if (death) {
      // su animación de morir: se desploma él solo, a ras del suelo
      const prev = rt.current ? rt.actions.get(rt.current as keyof FoeClips) : undefined;
      death.reset();
      death.setLoop(LoopOnce, 1);
      death.clampWhenFinished = true;
      death.timeScale = 1.1 + 0.3 * Math.random();
      death.enabled = true;
      death.setEffectiveWeight(1);
      if (prev && prev !== death) death.crossFadeFrom(prev, 0.12, false);
      death.play();
      C.tiltTo = 0;
      C.lift = 0;
    } else {
      // sin ella (el zombi): quieto en la postura en que le dieron (nada de seguir andando) y de espaldas al suelo
      for (const a of rt.actions.values()) a.paused = true;
      C.tiltTo = -Math.PI / 2;
      C.lift = d.r * 0.45;
    }
  }

  /** Un caído se va del todo (su modelo, fuera; sus animaciones, paradas). */
  private endCorpse(C: Corpse): void {
    if (!C.model) return;
    C.mixer?.stopAllAction();
    if (C.fade) for (const m of C.fade) m.dispose();
    freeBones(C.model);
    C.g.remove(C.model);
    C.model = null;
    C.mixer = null;
    C.fade = null;
    C.g.visible = false;
  }

  /** Cada fotograma: los caídos vuelan hasta el suelo, se quedan ahí tumbados, se desvanecen y se van. */
  private stepCorpses(dt: number): void {
    for (const C of this.corpses) {
      if (!C.model) continue;
      C.t += dt;
      const g = C.g;
      C.yaw += C.spin * dt;
      if (C.landed) C.spin *= Math.max(0, 1 - dt * 6); // (el suelo lo frena)
      if (!C.landed) {
        C.vel.y -= 9.8 * dt;
        g.position.addScaledVector(C.vel, dt);
        if (g.position.y <= 0 && C.vel.y < 0) {
          g.position.y = 0;
          // (el primer golpe lo rebota un poco, menos cuanto más pesa; y ahí se queda)
          const drop = -C.vel.y;
          C.vel.y = drop > 2.2 ? 0.2 * drop * Math.min(1, 0.4 / C.r) : 0;
          C.landed = !C.vel.y;
          if (drop > 1) vfx().puffs(this.wound.copy(g.position).setY(0.06), 6, 0.16 * C.r * 2, 0.9, PAL.dust, 0.5, 0.12, 3, 0.4); // (el golpe del cuerpo contra el suelo)
          if (drop <= 1) {
            /* (el rebotito, sin ruido) */
          } else if (C.scrap) SND.scrap(g.position);
          else SND.thud(g.position, C.r / 0.4);
        }
      } else {
        // en el suelo: se arrastra un poco y se para
        const k = Math.max(0, 1 - dt * 7);
        C.vel.x *= k;
        C.vel.z *= k;
        g.position.x += C.vel.x * dt;
        g.position.z += C.vel.z * dt;
      }
      // de espaldas (el que no tiene animación de morir): se vuelca mientras cae; tumbado, la espalda toca el suelo
      C.tilt += (C.tiltTo - C.tilt) * Math.min(1, dt * 6);
      const lie = Math.abs(Math.sin(C.tilt));
      if (C.landed) g.position.y = C.lift * lie;
      this.cq.setFromAxisAngle(this.up.set(0, 1, 0), C.yaw);
      g.quaternion.copy(this.cq).multiply(this.cq2.setFromAxisAngle(this.xAxis, C.tilt));
      if (C.anim) C.mixer?.update(dt);
      // (su sombra, bajo el cuerpo tendido; se va con él)
      bodyShadow(C.bones, C.r, C.landed ? 0 : g.position.y, C.t > CORPSE_T ? 1 - (C.t - CORPSE_T) / CORPSE_FADE : 1);
      if (C.t > CORPSE_T) {
        if (!C.fade) C.fade = fadeCopy(C.model); // (sin compilar nada nuevo: precompilado antes de la ronda)
        const a = Math.max(0, 1 - (C.t - CORPSE_T) / CORPSE_FADE);
        for (const m of C.fade) m.opacity = a;
        if (a <= 0) this.endCorpse(C);
      }
    }
  }

  /** ¿Es una máquina? (un golpe suena a chapa) */
  isMachine(e: Entity): boolean {
    return !!(e.object3D?.userData.rt as FoeRuntime | undefined)?.def?.machine;
  }

  /**
   * Un puñetazo: lo aparta unos dist metros (lejos de ti y hacia donde iba el puño: un gancho lo echa de lado) y lo deja
   * aturdido stun segundos; si estaba atacando, le corta el golpe. No le quita vida.
   */
  shove(e: Entity, dist: number, stun: number, dir: Vector3): void {
    if (e.object3D?.userData.fly) return this.flyers?.shove(e, dist, dir);
    if (e.object3D?.userData.hatch) return this.hatches?.shove(e, dist, dir);
    const rt = e.object3D?.userData.rt as FoeRuntime | undefined, o = e.object3D;
    if (!rt || !o || e.getValue(Foe, 'state') === FoeState.Dead || !(dist > 0)) return;
    const b = this.tmp.set(o.position.x - GAME.head.x, 0, o.position.z - GAME.head.z);
    b.normalize();
    const dl = Math.hypot(dir.x, dir.z);
    if (dl > 0.3) b.add(this.v.set(dir.x / dl, 0, dir.z / dl).multiplyScalar(0.8)).normalize();
    e.setValue(Foe, 'state', FoeState.Stagger);
    e.setValue(Foe, 'timer', 0);
    rt.stun = stun;
    const kb = (3 * dist) / Math.sqrt(rt.mass);
    this.setVel(e, b.x * kb, 0.4, b.z * kb, null);
    rt.kick = true;
    this.anim(rt, 'hit', 0.08, true, 1.4);
  }

  /** Los élites en cada fotograma: los pequeños de los que se dividieron, el aro que late, la burbuja que vuelve a su tamaño y el
   * parpadeo (desaparece un instante y reaparece a un lado). */
  private stepElites(dt: number): void {
    while (this.splitQ.length) {
      const q = this.splitQ.pop()!;
      if (this.ready(q.kind)) this.spawn(q.kind, q.x, q.z, 1, false, '', true);
    }
    this.eliteClock += dt;
    for (const [k, m] of this.eliteMat) m.opacity = 0.55 + 0.35 * Math.sin(this.eliteClock * (k === 'fast' ? 9 : 4));
    if (GAME.phase !== 'playing') return;
    for (const e of this.queries.foes.entities) {
      const rt = e.object3D?.userData.rt as FoeRuntime | undefined;
      if (!rt || !rt.elite || e.getValue(Foe, 'state') === FoeState.Dead) continue;
      if (rt.bubble && rt.bubble.visible) {
        const d = rt.def, kx = d.r * 2.2;
        rt.bubble.scale.x += (kx - rt.bubble.scale.x) * Math.min(1, dt * 6);
        rt.bubble.scale.z = rt.bubble.scale.x;
        rt.bubble.scale.y += (d.h * 0.62 - rt.bubble.scale.y) * Math.min(1, dt * 6);
      }
      if (rt.elite !== 'blink') continue;
      if (rt.blinkOn > 0) {
        rt.blinkOn -= dt;
        rt.model.visible = rt.blinkOn <= 0 || Math.floor(rt.blinkOn * 22) % 2 === 0;
        continue;
      }
      rt.blinkT -= dt;
      if (rt.blinkT > 0 || e.getValue(Foe, 'state') !== FoeState.Walk) continue;
      // parpadea: se esfuma un instante y aparece a un lado (con un empujón de lado, sin aturdirlo)
      rt.blinkT = 2.6 + Math.random() * 1.8;
      rt.blinkOn = 0.4;
      const o = e.object3D!, tx = GAME.head.x - o.position.x, tz = GAME.head.z - o.position.z, l = Math.hypot(tx, tz) || 1, s = Math.random() < 0.5 ? -1 : 1;
      HOOKS.sparks(this.tmp.set(o.position.x, o.position.y, o.position.z), 16, ELITE_COL.blink);
      this.setVel(e, (-tz / l) * 5.5 * s, 0.3, (tx / l) * 5.5 * s, null);
      rt.kick = true;
    }
  }

  // pide a la física una velocidad (y un giro) para el siguiente paso; vx NaN: la velocidad no se toca (empujado, la
  // física lo frena sola)
  private setVel(e: Entity, vx: number, vy: number, vz: number, ang: Vector3 | null): void {
    const m = this.manip;
    m.force[0] = m.force[1] = m.force[2] = 0;
    if (Number.isNaN(vx)) m.linearVelocity[0] = m.linearVelocity[1] = m.linearVelocity[2] = 0;
    else {
      m.linearVelocity[0] = vx;
      m.linearVelocity[1] = vy === 0 && vx === 0 && vz === 0 ? 1e-5 : vy; // (todo a cero = «no cambies»)
      m.linearVelocity[2] = vz;
    }
    if (ang) {
      m.angularVelocity[0] = ang.x;
      m.angularVelocity[1] = ang.y;
      m.angularVelocity[2] = ang.z;
    } else m.angularVelocity[0] = m.angularVelocity[1] = m.angularVelocity[2] = 0;
    if (e.hasComponent(PhysicsManipulation)) e.removeComponent(PhysicsManipulation);
    e.addComponent(PhysicsManipulation, m);
  }

  // Dirección deseada (horizontal, en des) para ir hacia el jugador rodeando la bola, las compuertas y a los
  // demás zombis
  private steer(e: Entity, p: Vector3, r: number, side: number, to: Vector3): void {
    const tx = to.x - p.x, tz = to.z - p.z;
    const dist = Math.hypot(tx, tz) || 1;
    const dx = tx / dist, dz = tz / dist;
    this.des.set(dx, 0, dz);
    const look = Math.min(3, dist);
    // un obstáculo redondo (cx, cz, radio R): si está delante y en el camino, me aparto hacia un lado (el que ya
    // llevo, o el que me aleja del centro); si estoy encima, me empuja hacia fuera
    const avoid = (cx: number, cz: number, R: number, weight: number): void => {
      const ox = cx - p.x, oz = cz - p.z;
      const ahead = ox * dx + oz * dz;
      const lat = ox * -dz + oz * dx; // (positivo: el centro queda a la izquierda)
      const clear = R + r + 0.18;
      const d = Math.hypot(ox, oz);
      if (d < clear) {
        const k = (clear - d) / clear;
        this.des.x -= (ox / (d || 1)) * k * 3 * weight;
        this.des.z -= (oz / (d || 1)) * k * 3 * weight;
      }
      if (ahead <= 0 || ahead > look + R) return;
      if (Math.abs(lat) > clear) return;
      const s = Math.abs(lat) > 0.05 ? -Math.sign(lat) : side; // (por el lado contrario al centro)
      const k = (1 - Math.abs(lat) / clear) * (1 - Math.max(0, ahead - R) / (look + 0.01)) * 2.2 * weight;
      this.des.x += -dz * s * k;
      this.des.z += dx * s * k;
    };
    if (GAME.ballOn) avoid(GAME.ballPos.x, GAME.ballPos.z, GAME.ballR, 1.4);
    for (const o of this.queries.obstacles.entities) {
      const ob = o.object3D;
      if (!ob) continue;
      avoid(ob.position.x, ob.position.z, o.getValue(Obstacle, 'radius') ?? 0.6, 1);
    }
    // separarse de los demás (sin chocar entre ellos)
    for (const other of this.queries.foes.entities) {
      if (other === e || !other.object3D) continue;
      const op = other.object3D.position;
      const ox = p.x - op.x, oz = p.z - op.z, d2 = ox * ox + oz * oz;
      const rr = r + (other.getValue(Foe, 'radius') ?? 0.3) + 0.35;
      if (d2 > rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), k = ((rr - d) / rr) * 1.6;
      this.des.x += (ox / d) * k;
      this.des.z += (oz / d) * k;
    }
    const l = Math.hypot(this.des.x, this.des.z) || 1;
    this.des.x /= l;
    this.des.z /= l;
  }

  update(delta: number, time: number): void {
    const dt = Math.min(delta, 0.05);
    if (GAME.paused) {
      // en pausa: quietos donde están (la física los sigue moviendo si no se les para)
      for (const e of this.queries.foes.entities) {
        if (e.getValue(Foe, 'state') === FoeState.Dead || !e.getValue(PhysicsBody, '_engineBody')) continue;
        const vel = e.getVectorView(PhysicsBody, '_linearVelocity');
        if (Math.abs(vel[0]) + Math.abs(vel[2]) > 1e-3) this.setVel(e, 0, vel[1], 0, null);
      }
      return;
    }
    this.stepCorpses(dt);
    this.stepElites(dt);
    // tu cápsula, donde estás (solo si te has movido algo)
    if (this.playerBody?.object3D) {
      const pp = this.playerPose.position;
      if (Math.abs(pp.x - GAME.head.x) + Math.abs(pp.z - GAME.head.z) > 0.01 || pp.y === 0) {
        pp.set(GAME.head.x, 0.85, GAME.head.z);
        this.physics.setBodyTransform(this.playerBody, this.playerPose);
      }
    }
    // la esfera de la bola, con la bola (o aparcada bajo el suelo si no se ve)
    if (this.ballBody?.object3D) {
      const bp = this.ballPose.position;
      if (GAME.ballOn) {
        if (this.ballParked || bp.distanceToSquared(GAME.ballPos) > 0.0001) {
          bp.copy(GAME.ballPos);
          this.physics.setBodyTransform(this.ballBody, this.ballPose);
          this.ballParked = false;
        }
      } else if (!this.ballParked) {
        bp.set(GAME.ballPos.x, -10, GAME.ballPos.z);
        this.physics.setBodyTransform(this.ballBody, this.ballPose);
        this.ballParked = true;
      }
    }
    const playing = GAME.phase === 'playing';
    // el pulso de la música (el marcado o el de la canción de Spotify): golpean en él y, esperando, bailan a su compás. Con el reloj
    // de la partida, que va enganchado a la canción (con uno propio, daban en el contratiempo)
    const P = BEAT.period(), bk = P ? Math.floor(BEAT.now()) : -1;
    this.beatHit = P > 0 && bk !== this.beatK && this.beatK >= 0;
    this.beatK = bk;
    const alone = this.last && !this.lastWas; // (acaba de quedarse solo: se revuelve y te ruge)
    this.lastWas = this.last;
    if (alone) for (const e of this.queries.foes.entities) {
      const rt = e.object3D?.userData.rt as FoeRuntime | undefined;
      if (!rt || e.getValue(Foe, 'state') === FoeState.Dead) continue;
      rt.temper.provoke(1);
      this.roarOut(e.object3D!.position, rt, rt.def.heavy ? 0.65 : 0.9);
    }
    for (const e of this.queries.foes.entities) {
      const o = e.object3D;
      const rt = o?.userData.rt as FoeRuntime | undefined;
      if (!o || !rt) continue;
      const sl = this.slowOf(rt.target); // (escarcha y calma: sus gestos, su paso y sus animaciones)
      const state: string = e.getValue(Foe, 'state') ?? FoeState.Walk;
      // malherido, cojea: pasa deprisa por la pierna mala y se vence hacia ella (las máquinas, no)
      const L = this.limp, gaitA = !rt.def.machine && (rt.current === 'walk' || rt.current === 'run') ? rt.actions.get(rt.current) : undefined;
      if (gaitA) limpAt(state === FoeState.Dead ? 1 : (e.getValue(Foe, 'hp') ?? 1) / rt.maxHp, gaitA.time / gaitA.getClip().duration, rt.lame, L);
      else L.k = 1, (L.lean = 0);
      rt.mixer.update(dt * sl * L.k);
      const B = rt.body;
      if (state !== FoeState.Dead) {
        // su genio: cuánto rabia (se le ve en los ojos, en el resuello y en cómo tiembla) y lo herido que va
        const m = this.mood, life = Math.min(1, (e.getValue(Foe, 'hp') ?? 1) / rt.maxHp);
        m.life = life;
        m.charging = state === FoeState.Walk && rt.charged;
        m.blow = state === FoeState.Attack;
        m.last = this.last;
        const rage = rt.temper.step(dt, m);
        if (B) {
          B.rage = rage;
          B.limp += (L.lean - B.limp) * Math.min(1, dt * 14);
          B.grip = rt.current !== 'roll';
          B.wounds = 1 - life;
          B.glow = rt.out || rt.riseT > 0 ? 0.35 : 1.6; // (en lo oscuro de la compuerta solo se le ven los ojos, encendidos)
          B.act = state === FoeState.Attack ? ((e.getValue(Foe, 'timer') ?? 0) < WINDUP ? 'windup' : 'strike') : state === FoeState.Taunt ? 'roar' : state === FoeState.Stagger ? 'stagger' : m.charging ? 'run' : '';
        }
        // las pisadas
        const step = rt.actions.get(rt.current as keyof FoeClips), walking = (rt.current === 'walk' || rt.current === 'run') && !!step && o.position.y < rt.def.h / 2 + 0.15;
        if (!walking) rt.foot.stop();
        else if (rt.foot.step(step!.time / step!.getClip().duration) && (rt.current === 'run' || rt.def.heavy)) {
          this.dust(o.position, rt.def, rt.def.heavy ? 1 : 0.8);
          if (rt.def.heavy) rt.def.machine ? SND.step(o.position, true) : SND.heavyStep(o.position);
          if (rt.def.machine && rt.def.heavy) this.stacks(o.position, rt);
        }
        if (rt.def.machine) this.fumes(o.position, rt, life, dt);
      }
      // sus gestos (amenazar, preparar y dar el golpe, retroceder, encajar) van a su ritmo (RepArena: pace, gd)
      const was = e.getValue(Foe, 'timer') ?? 0, timer = was + (state === FoeState.Walk || state === FoeState.Dead ? dt : dt * rt.pace) * (state === FoeState.Dead ? 1 : sl);
      e.setValue(Foe, 'timer', timer);
      // su sombra en el suelo (saliendo de la tierra, crece con él; el que parpadea, sin ella mientras no se le ve)
      if (rt.model.visible) foeShadow(o.position.x, o.position.z, rt.def.r * 1.8, o.position.y - rt.def.h / 2, (rt.riseT > 0 ? Math.max(0, 1 - rt.riseT / 1.2) : 1) * (rt.fade ? Math.max(0, 1 - (timer - 3.2) / 0.8) : 1));
      if (state === FoeState.Dead) {
        // tumbado un rato; luego se desvanece y desaparece
        if (timer > 3.2 && !rt.fade) {
          rt.fade = fadeCopy(o); // (sin compilar nada nuevo: precompilado antes de la ronda)
        }
        if (rt.fade) {
          const k = Math.max(0, 1 - (timer - 3.2) / 0.8);
          for (const m of rt.fade) m.opacity = k;
          if (k <= 0) this.remove(e);
        }
        continue;
      }
      if (!e.getValue(PhysicsBody, '_engineBody')) continue; // (la física aún no lo ha creado)
      const p = this.pos.copy(o.position);
      const r = e.getValue(Foe, 'radius') ?? 0.3;
      const vel = e.getVectorView(PhysicsBody, '_linearVelocity');
      // si cae fuera del mundo o lo lanzan lejos, se quita
      if (p.y < -5 || Math.abs(p.x) > 40 || Math.abs(p.z) > 40) {
        this.remove(e);
        continue;
      }
      // saliendo del suelo: quieto (y, al acabar, echa a andar)
      if (rt.riseT > 0) {
        rt.riseT -= dt;
        if (Math.abs(vel[0]) + Math.abs(vel[2]) > 1e-3) this.setVel(e, 0, vel[1], 0, null);
        if (rt.riseT <= 0 && rt.riseAct) {
          rt.riseAct.fadeOut(0.25);
          rt.riseAct = null;
          rt.current = '';
          this.anim(rt, 'walk', 0);
        }
        continue;
      }
      const toX = GAME.head.x - p.x, toZ = GAME.head.z - p.z, dist = Math.hypot(toX, toZ), faceP = Math.atan2(toX, toZ);
      let wantYaw = faceP;
      let vx = NaN, vz = NaN; // (NaN: la velocidad la lleva la física)
      let newState = state;
      const sf = rt.sf, d = rt.def;
      sf.pos.set(p.x, 0, p.z);
      if (state !== FoeState.Attack) {
        // (lo que se adelantó en el golpe, vuelve; y, si eres tú quien se le echa encima, se aparta)
        const z = rt.model.position.z, to = Math.min(0, this.room(rt, p, toX, toZ, dist));
        rt.model.position.z = Math.abs(z - to) < 1e-3 ? to : z + (to - z) * Math.min(1, dt * 8);
      }
      rt.target.lean(rt.leanTo, Math.min(1, dt * 12));
      if (rt.throwCD > 0) rt.throwCD -= dt;
      if (!playing) {
        this.anim(rt, 'idle'); // fuera de la partida: quietos (la física los frena)
      } else if (state === FoeState.Stagger) {
        if (timer > rt.stun) newState = FoeState.Walk; // (empujado o retrocediendo: no se dirige; la física lo frena)
      } else if (state === FoeState.Taunt) {
        // la amenaza: se planta, de cara a ti, y te ruge (1,1 s a su ritmo; RepArena: 'taunt')
        const keep = 1 - Math.min(1, dt * 10);
        vx = vel[0] * keep;
        vz = vel[2] * keep;
        const roars = rt.actions.get('taunt');
        // (los esculpidos, su rugido entero; los demás, su gesto a su aire)
        this.anim(rt, roars ? 'taunt' : 'dance', 0.2, false, roars && B ? (roars.getClip().duration / TAUNT) * rt.pace : 1);
        if (timer > TAUNT) newState = FoeState.Walk;
      } else if (state === FoeState.Walk) {
        const g = rt.gait;
        // ya fuera de la compuerta (RepArena: out): dentro del túnel va recto a la velocidad de desplazarse
        if (!rt.out && Math.hypot(p.x - rt.from.x, p.z - rt.from.z) > 2.4) {
          rt.out = true;
          // los pesados, los jefes y los de élite hacen su entrada: se plantan en el umbral y te rugen (es su amenaza de esta vez)
          if (playing && !GAME.between && !g.taunts && (d.boss || ((d.heavy || rt.elite) && !rt.mini && dv('walkTime', GAME.ramp) >= 8))) {
            g.taunts++;
            newState = FoeState.Taunt;
            this.roarOut(p, rt, d.boss ? 0.65 : 0.8);
            if (d.boss) vfx().shockRing(this.wound.set(p.x, 0.05, p.z), 0.8);
          }
        }
        // cada poco busca un puesto mejor: si espera detrás (al morir otro, avanza), si te has movido o al acabar una esquiva
        rt.slotT -= dt;
        if (!sf.slotOk || (rt.slotT <= 0 && (sf.row > 0 || Math.hypot(GAME.head.x - rt.slotAt.x, GAME.head.z - rt.slotAt.z) > 0.5))) {
          sf.slotOk = false;
          foeSlot(sf, this.slots, GAME.head);
          rt.slotAt.copy(GAME.head);
          rt.slotT = 0.6;
        }
        // (en la fila de atrás, sin música: acecha, va y viene despacio delante de su puesto sin quitarte ojo)
        const goal = this.goal.copy(sf.slot), prowls = sf.row > 0 && !P && !GAME.between && Math.hypot(sf.slot.x - p.x, sf.slot.z - p.z) < PROWL.reach + 0.5;
        if (prowls) {
          const gx = GAME.head.x - goal.x, gz = GAME.head.z - goal.z, gl = Math.hypot(gx, gz) || 1, W = rt.prowl;
          W.step(dt * sl, Math.hypot(goal.x - (gz / gl) * W.at - p.x, goal.z + (gx / gl) * W.at - p.z) < 0.3);
          goal.x -= (gz / gl) * W.at;
          goal.z += (gx / gl) * W.at;
        }
        const sd = Math.hypot(goal.x - p.x, goal.z - p.z);
        if (sd < 0.3 && !(g.dodge > 0)) {
          // en su puesto: quieto, de cara a ti; en la primera fila, golpea (con ritmo, en el pulso); detrás, espera su turno
          // (con ritmo, bailando a su compás: una vuelta de su baile cada dos pulsos)
          const keep = 1 - Math.min(1, dt * 10);
          vx = vel[0] * keep;
          vz = vel[2] * keep;
          if (sf.row === 0 && !GAME.between && rt.throwCD <= 0 && (!P || this.beatHit)) {
            newState = FoeState.Attack;
            rt.struck = false;
            rt.blow = pickBlow(d.heavy, rt.actions.has('attack2'), rt.actions.has('smash'));
            this.anim(rt, rt.blow, 0.25, true, 0);
            if (!d.thrower) this.block?.start(rt.target);
            roar(p, d.voice, d.heavy ? 0.8 : 1);
          } else if (P && rt.actions.get('dance')) {
            const a = rt.actions.get('dance')!, D = a.getClip().duration, now = rt.current !== 'dance';
            this.anim(rt, 'dance', 0.3, false, D / (2 * P));
            if (now) a.time = ((BEAT.now() / 2) % 1) * D; // (empiece cuando empiece, a la vez que los demás y con el pulso)
          } else this.anim(rt, 'idle', 0.3);
        } else if (playing && !GAME.between && g.tauntNow(dt, dv('walkTime', GAME.ramp), dist)) {
          // la amenaza a media distancia (una vez por avance, si hay tiempo)
          newState = FoeState.Taunt;
          this.roarOut(p, rt, d.heavy ? 0.8 : 1.1);
          if (import.meta.env.DEV) console.info(`rxdbg amenaza ${rt.kind} a ${dist.toFixed(1)} m`); // (para probar en el emulador)
          vx = vel[0];
          vz = vel[2];
        } else {
          this.steer(e, p, r, e.getValue(Foe, 'side') ?? 1, goal);
          // los últimos metros, corriendo y rugiendo (RepArena: la carga)
          if (!rt.charged && !prowls && sd < g.plan.chargeD + 0.3) {
            rt.charged = true;
            this.roarOut(p, rt, d.heavy ? 0.7 : 1.2, 0.6);
            if (sd > 1.2) this.dust(p, d, 1.4);
          }
          // su forma de moverse: a su ritmo, con zigzag o con paradas en guardia (RepArena: wantV y lat)
          g.march(dt, sd, rt.out, rt.charged);
          let v = g.wantV;
          if (v > 0) v = Math.max(v, 0.25); // (nunca a paso de caracol: o anda, o se para)
          if (prowls) {
            v = d.walk * PROWL.speed;
            g.lat = 0;
          }
          // (para cambiar de rumbo, primero se gira: con el cuerpo de lado o de espaldas, casi no avanza)
          if (rt.out && !(g.dodge > 0) && !prowls) v *= Math.max(0.3, 0.35 + 0.65 * Math.cos(wrap(Math.atan2(this.des.x, this.des.z) - rt.yaw)));
          // el amago: un arranque hacia ti y se clava en seco, enseñando los dientes
          v *= sl * rt.feint.step(dt, sd, rt.out && !rt.charged && !(g.dodge > 0) && playing && !GAME.between);
          if (rt.feint.bark) {
            this.roarOut(p, rt, 1.25, 0.45);
            this.dust(p, d, 1.2);
          }
          const tl = sd || 1, tx = (goal.x - p.x) / tl, tz = (goal.z - p.z) / tl;
          let ax = this.des.x * v + tz * g.lat, az = this.des.z * v - tx * g.lat;
          // la esquiva: se aparta de golpe de lado (respecto a ti), con voltereta si la tiene
          const was = g.dodge > 0, side = g.dodgeStep(dt, rt.out && !rt.charged && playing && !GAME.between, rt.hitNow, !!rt.actions.get('roll'));
          rt.hitNow = false;
          if (import.meta.env.DEV && !was && g.dodge > 0) console.info(`rxdbg esquiva ${rt.kind}${g.roll ? ' con voltereta' : ''}`); // (para probar en el emulador)
          if (side) {
            const sv = side / Math.max(dt, 1e-3);
            ax += Math.cos(faceP) * sv;
            az -= Math.sin(faceP) * sv;
          }
          if (g.dodge > 0 && g.roll && rt.current !== 'roll') this.anim(rt, 'roll', 0.08, true, rt.actions.get('roll')!.getClip().duration / g.dodgeDur);
          const blend = Math.min(1, dt * (g.dodge > 0 ? 20 : rt.feint.phase ? 11 : 3 + (3 * g.plan.vMove) / g.plan.vWalk)); // (con inercia: arranca y frena como un cuerpo pesado)
          vx = vel[0] + (ax - vel[0]) * blend;
          vz = vel[2] + (az - vel[2]) * blend;
          // (y lo que le va a quitar el suelo en este paso: sin esto iban siempre 0,25 m/s por debajo y los lentos, casi clavados)
          const want = Math.hypot(ax, az);
          if (want > 0.05) {
            const back = (GRIP * 9.81 * dt) / want + DAMP * dt;
            vx += ax * back;
            vz += az * back;
          }
          const sp = Math.hypot(vx, vz);
          if (g.dodge > 0) wantYaw = g.roll ? faceP + (side > 0 ? -1 : 1) * Math.PI / 2 : faceP;
          else if (sp > 0.15) wantYaw = prowls ? faceP + Math.max(-0.95, Math.min(0.95, wrap(Math.atan2(vx, vz) - faceP))) : Math.atan2(vx, vz); // (acechando, de medio lado: no te da la espalda)
          if (g.dodge > 0 && g.roll) {
            /* (la voltereta sigue su animación) */
          } else if (sp < 0.12) this.anim(rt, 'idle', 0.3); // (parado en guardia, a rachas)
          else if (sp > 1.35 && rt.actions.get('run')) this.anim(rt, 'run', 0.3, false, Math.min(d.maxTs, Math.max(d.minTs, sp / d.run)));
          else this.anim(rt, 'walk', 0.3, false, Math.min(d.maxTs, Math.max(d.minTs, sp / d.walk)));
        }
      } else if (state === FoeState.Attack) {
        // prepara el golpe (la animación, de su principio a cuando empieza el golpe), lo da (de ahí a cuando llega: si sigues
        // a su alcance, te quita su fuerza en vidas) y lo recoge; luego retrocede de espaldas, sin dejar de mirarte
        const keep = 1 - Math.min(1, dt * 10);
        vx = vel[0] * keep;
        vz = vel[2] * keep;
        const a = rt.actions.get(rt.blow), [t0, t1] = d.atk, sm = (x: number): number => x * x * (3 - 2 * x);
        if (a) a.time = timer < WINDUP ? t0 * sm(timer / WINDUP) : timer < WINDUP + STRIKE ? t0 + (t1 - t0) * ((timer - WINDUP) / STRIKE) : t1 + 0.35 * Math.min(1, (timer - WINDUP - STRIKE) / RECOVER);
        // el cuerpo entero va detrás del golpe: se echa atrás y se te lanza encima (el lanzador, no)
        if (!d.thrower) rt.model.position.z = Math.min(this.room(rt, p, toX, toZ, dist), lungeAt(timer, WINDUP, STRIKE, RECOVER, (B ? LUNGE : LUNGE_ARMED) * Math.min(1.3, d.h / 1.2)));
        if (d.machine && was < 0.05 && timer >= 0.05) SND.servo(p); // (el motor del brazo que se levanta: avisa del golpe)
        if (timer >= WINDUP && was < WINDUP) SND.swing(p, d.heavy ? 1.3 : 1);
        if (!rt.struck && timer >= WINDUP + STRIKE) {
          rt.struck = true;
          if (d.thrower) {
            // el lanzador no se acerca: suelta la piedra desde la mano y espera a la siguiente (una cada 3-5 s; más a
            // menudo y más deprisa cuanto más difícil: throwK)
            const k = throwK(rankIdx(), Math.min(0.6, (num('ramp') / 100) * Math.max(0, GAME.wave - 1)));
            const hb = o.getObjectByName('hand_r');
            if (hb) hb.getWorldPosition(this.hand);
            else this.hand.copy(p).setY(p.y + d.h * 0.3);
            this.rocks.throw(this.hand, k);
            rt.throwCD = (3.5 + Math.random() * 2) / Math.sqrt(Math.max(0.7, rt.pace)) / k; // (RepArena: más a menudo con más rapidez de gestos)
          } else if (this.block?.strike(rt.target)) {
            // parado con la espada: aturdido, retrocede (el contraataque hace el doble)
            newState = FoeState.Stagger;
            rt.stun = 1.6;
            rt.charged = false;
            this.anim(rt, 'hit', 0.08, true, 1.2);
          } else {
            if (dist < sf.stop + r + 0.6) {
              HOOKS.playerHit(rt.str);
              B?.roar(0.55); // (te ha dado: se crece)
            }
            // (el golpe que llega: el puño de chapa, el mazazo en el suelo o el puñetazo)
            if (d.machine) SND.step(p, true);
            else if (rt.blow === 'smash') SND.heavyStep(p, 1.2);
            else SND.punch(p, 0.8);
            if (rt.blow === 'smash') vfx().shockRing(this.wound.set(p.x + (toX / (dist || 1)) * r, 0.05, p.z + (toZ / (dist || 1)) * r), d.heavy ? 0.5 : 0.32, PAL.dust, d.heavy ? 22 : 12);
          }
        }
        if (Math.hypot(sf.slot.x - p.x, sf.slot.z - p.z) > 0.45 && !rt.struck) newState = FoeState.Walk; // (lo apartaron: vuelve a acercarse)
        else if (d.thrower && timer > WINDUP + STRIKE + 0.35) newState = FoeState.Walk; // (tras tirar, se queda en su sitio)
        else if (timer > WINDUP + STRIKE + RECOVER) {
          // retrocede de espaldas (RepArena: knock), a paso tranquilo
          newState = FoeState.Stagger;
          rt.stun = 1.0;
          const bv = BACK_V * Math.sqrt(rt.pace); // (RepArena: backV · √pace)
          this.setVel(e, (-toX / (dist || 1)) * bv, vel[1], (-toZ / (dist || 1)) * bv, null);
          rt.kick = true;
          rt.charged = false;
          this.anim(rt, 'walk', 0.25, false, -Math.max(d.minTs, bv / d.walk));
        }
      }
      if (newState !== state) {
        e.setValue(Foe, 'state', newState);
        e.setValue(Foe, 'timer', 0);
      }
      // el empujón de un disparo manda en este paso (si no, la marcha lo borraría)
      if (rt.kick) {
        rt.kick = false;
        continue;
      }
      // de pie y girado hacia donde va: la física manda en la posición; esto solo corrige la inclinación y el rumbo
      this.q.copy(o.quaternion);
      this.up.set(0, 1, 0).applyQuaternion(this.q);
      this.w.crossVectors(this.up, this.tmp.set(0, 1, 0)).multiplyScalar(12); // (endereza)
      this.fwd.set(0, 0, 1).applyQuaternion(this.q);
      rt.yaw = Math.atan2(this.fwd.x, this.fwd.z);
      const yawErr = wrap(wantYaw - rt.yaw), tw = Math.max(2.6, 5 / Math.sqrt(rt.mass)); // (los pesados, más despacio)
      this.w.y += Math.max(-tw, Math.min(tw, yawErr * 7)) + 1e-5; // (nunca todo a cero: sería «no cambies»)
      this.setVel(e, vx, vel[1], vz, this.w);
    }
    this.rocks.update(dt);
    // las cuentas de vida, encima de cada uno
    this.life.begin();
    for (const t of this.targets) if (t.alive) this.life.add(t, t.root.position.x, t.root.position.y + t.top, t.root.position.z, t.entity.getValue(Foe, 'hp') ?? 0, t.maxHp);
    this.life.end(dt, GAME.head, this.world.renderer);
  }
}
