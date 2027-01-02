/**
 * El modo Arcos en la partida (RepArena: src/71_arcs.js y la parte de Arcos de src/70_game.js): arcos de energía que salen
 * del fondo de la arena y avanzan hacia ti a distintas alturas; los pasas agachándote (o saltando las vallas, o plantándote
 * en plancha, o apartándote de los inclinados). Aquí viven los obstáculos y los orbes en la escena (los arcos y los
 * obstáculos nuevos, con su luz que avisa del peligro), la cola de cada oleada, cuándo sale cada uno, la racha con su
 * fiebre y lo que se enseña de ella; cómo se mueven y se juzgan lo dice la lógica pura (arc.ts, obstacles.ts, state.ts,
 * patterns.ts). Cada arco pasado cuenta una repetición (sin disparo): la partida (GameSystem) suma
 * los puntos y pasa las oleadas con lo que este sistema le dice (`waveLeft`).
 */
import { AdditiveBlending, BackSide, Color, createSystem, VisibilityState, Group, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, type Sprite } from '@iwsdk/core';
import type { Float32BufferAttribute, Object3D } from '@iwsdk/core';
import { loopSound, SND, type SoundLoop } from '../../audio/sound.js';
import { haptic } from '../../input/hand-system.js';
import { dv, nWaves, store } from '../../core/settings.js';
import { GAME, HOOKS, LANDVIEW, LITE, MAPVIEW, RIVERVIEW } from '../../core/state.js';
import { gateDist, num, on, settings, str } from '../../core/values.js';
import { hands, head } from '../../input/hand-model.js';
import { createArcTrack, type ArcTrackParts } from '../../scene-assets/arc-track.scene-asset.js';
import { ARC_CLOCK, setArcsLook, type ArcParts } from '../../scene-assets/arc.scene-asset.js';
import { comicScan } from '../../style/comic.js';
import { warmKeep } from '../../style/warm.js';
import { createSill, setWalls, type LaserParts, type MaceParts, type OrbParts, type WallsParts } from '../../scene-assets/arc-extras.scene-asset.js';
import { GateSystem } from '../../combat/gates.js';
import { PLACE } from '../../env/gate-look.js';
import { ArcPool, type SideParts } from './arc-pool.js';
import { arcsLook, EMERGE, emergeLight, emergeScale, GATE_KEEP, GATE_LEAD, gateClear, lampAt, TRACK_LOOP } from './track-look.js';
import { ArcCore, arxHard, arxSpeed, type ArcOutcome } from './arc.js';
import type { ArcsEnv } from './env.js';
import { ArcObsCore, ArcOrbCore, ORB_SAFE, orbFits, type ObsOutcome } from './obstacles.js';
import { BladeCore, bladeMix, bladePlan, type BladeKind, type BladePlan, type BladePost } from './blades.js';
import { SCREEN, standMix, StandXCore, type StandOutcome, type StandXKind } from './stand-plus.js';
import { ScreenLooks, type RoofParts } from './stand-plus-look.js';
import { ForceCore, type ForceKind } from './stand-force.js';
import { ForceLooks, type ForceLook } from './stand-force-look.js';
import { ABS, AbsBody, AbsCore, absGap, buildAbsWave, type AbsHands, type AbsKind, type AbsOutcome, type AbsSpec } from './abs.js';
import { ABOSS, ABOSS_SAY, ABS_TINT, ABSX, ABSX_KINDS, AbsBoss, AbsBugs, AbsRow, AbsShield, AbsSnake, absTempo, absTier, SitCal, SitUps, type AbsChallenge, type AbsXKind } from './abs-plus.js';
import { AbsPlusLook, type AbsBugTarget } from './abs-plus-look.js';
import { RiverScene, type AntRun } from './river-look.js';
import { AbsHintsLook } from './abs-hints-look.js';
import { absHand, type HintKey } from './abs-hints.js';
import { GhostKit, type GhostHead } from './ghost-head.js';
import { bladePlane, bladesReady, createBladeLook, giveBladeLook, takeBladeLook, type BladeLook } from './blade-look.js';
import { DROP, DROP_LEAD, dropSide } from './thrower-drop.js';
import { Throwers, type Thrower } from './throwers.js';
import { fieldMaterial, fieldTick } from './wall-looks.js';
import { LAND, landFog, landLook, RISE, riseK, riseTilt } from './land.js';
import { LandScene } from './land-look.js';
import { PAL, vfx } from '../../style/vfx.js';
import { ARX_JUMP_GAP, ArcNewKind, arcGap, arcSpawnPlan, arxBeatGap, buildArcsWave, type ArcSpec } from './patterns.js';
import { BEAT, bpmNow } from '../../core/beat-hub.js';
import { MoveLog, paceK, type MoveNeed } from '../../core/adapt.js';
import { pulse } from '../../services/hub.js';
import { STORM, stormStart } from '../../env/storm.js';
import { arxBeatP } from '../../core/beat.js';
import { ARX_GHOST, ArxState, arxBeatEta, arxBeatGlow, arxBeatTick, arxClean, arxEnd, arxFeverStep, arxHit, arxPtsK, arxReset, arxStep, arxWait, FEVER_ABS, type ArxEnd, type ArxEvent, type ArxFrame, type ArxGhost } from './state.js';

const rnd = Math.random;
/** Para coger los orbes con los dedos: las puntas de los cinco dedos y el nudillo del corazón (src/input/hand-model.ts, HJ),
 * y cuánto se recuerda lo último que se vio de una mano perdida (s). */
const REACH_J = [4, 9, 14, 19, 24, 11], REACH_KEEP = 0.3;

interface ArcEntry {
  arc: ArcCore;
  parts: ArcParts;
  grp: Group;
  side?: SideParts;
  print?: Mesh;
  zapT: number;
}
interface ObsEntry {
  obs: ArcObsCore;
  grp: Group;
  laser?: LaserParts;
  /** El zumbido del láser: se le oye venir y por dónde va. */
  hum?: SoundLoop | null;
  walls?: WallsParts;
  mace?: MaceParts;
}
/** Un arma que lanza un robot (blades.ts). */
interface BladeEntry {
  blade: BladeCore;
  /** El robot que la lanza (null: aún nadie, o sale sola) y, ya suelta, lo que se ve de ella (en la garra, la lleva él) y lo que le queda de
   * cómo iba en la mano: enseguida se endereza en su vuelo. */
  by: Thrower | null;
  look: BladeLook | null;
  turn: Quaternion;
}
interface OrbEntry {
  orb: ArcOrbCore;
  parts: OrbParts;
}
/** Un reto nuevo de Arcos de pie (stand-plus.ts) y lo que se ve: el techo, el biombo (del montón) o el orbe alto y su columna. */
interface StandEntry {
  core: StandXCore | ForceCore;
  grp: Group;
  roof?: RoofParts;
  screen?: Group;
  orb?: OrbParts;
  beam?: Mesh;
  /** El muelle, la prensa o las aspas (stand-force.ts). */
  force?: ForceLook;
}
/** Un reto de los abdominales (abs.ts) y lo que se ve de él: sus arcos (la viga, la ola, el inclinado o los del túnel), su
 * campo de fuerza (el inclinado) o su orbe (los toques). */
interface AbsEntry {
  core: AbsCore;
  grp: Group;
  arcs: ArcParts[];
  /** La reja del oblicuo (las de Arcos) y su base, que cierra el hueco por abajo. */
  walls?: WallsParts;
  sill?: ReturnType<typeof createSill>;
  /** Las cuchillas del túnel, en horizontal (las hélices de Arcos). */
  blades?: BladeLook[];
  orb?: OrbParts;
  zapT: number;
  /** En el río (river-look.ts): sus piezas son de los kits (compartidas: no se tiran), los troncos que ruedan y la fruta. */
  river?: boolean;
  rolls?: Group[];
  fruit?: Group;
  /** La fruta de la ola (se come con la cabeza), las hormigas de la liana y la letra de la mano de una fruta a un lado. */
  headFruit?: Group;
  ants?: AntRun | null;
  tag?: Sprite;
  /** La liana de la peña larga (se enciende al agarrarla), si ya se tiene agarrada, y de qué zigzag es la roca. */
  rope?: Mesh;
  held?: boolean;
  /** Lo que lleva hundiéndose la peña larga que te ha dado (s). */
  sinkT?: number;
  spec?: AbsSpec;
  /** El marco verde de por dónde pasar la cabeza (los de esquivar; del montón, no se tira). */
  ghost?: GhostHead;
}
/** Las frutas que saltan del agua en cada toque (no hay modelo de pez: se cambió el elemento). */
const BOSS_HINT: Record<string, HintKey> = { high: 'boss-high', low: 'boss-low', side: 'boss-side' };
const RIVER_FRUIT: Record<string, [string, number]> = { reach: ['Watermelon', 0.38], grab: ['Pineapple', 0.54], twist: ['Grapes', 0.31], wave: ['Apple', 0.2] };
/** Cuántas cabezas fantasma se hacen en el menú (las que puede haber a la vez, llegando una detrás de otra). */
const GHOSTS = 6;
/** Las compuertas (por el paisaje, se apartan) y lo que se ve del entorno de siempre y se aparta en el río. */
const GATES = ['gate-left', 'gate-center', 'gate-right'];
const RIVER_HIDE = ['player-pad', ...GATES];
/** Lo que subes al sentarte (m), medido en la última partida de abdominales (para empezar ya con lo tuyo). */
const ABS_RISE = 'reparenaxr-absrise';

/** Lo que tarda un arma, ya suelta de la garra del robot, en enderezarse en su vuelo (s), lo que adelanta la mano al soltarla (m) y dónde
 * puede caer el robot (m, más acá o más allá de su sitio), para que su arma pase entre las farolas. */
const TOSS_EASE = 0.3, TOSS_REACH = 1.4, SPOTS = [0, 0.5, -0.45, 1, 1.5];
/** Lo que se esconde bajo las tablas lo que aún no se ha levantado (m). */
const RISE_SINK = 0.26;

/** Una raya quebrada de chispas a lo largo de la barra (RepArena: zapLines). */
function zapLines(lines: ArcParts['lines']): void {
  for (const l of lines) {
    const p = l.geometry.attributes.position as Float32BufferAttribute;
    for (let i = 0; i < 26; i++) {
      const u = i / 25, j = i && i < 25 ? 1 : 0;
      p.setXYZ(i, (u - 0.5) * 2.0, (rnd() - 0.5) * 0.12 * j, (rnd() - 0.5) * 0.05 * j);
    }
    p.needsUpdate = true;
  }
}

export class ArcsSystem extends createSystem({}) {
  readonly arx = new ArxState();
  private readonly newKind = new ArcNewKind(rnd);
  private root = new Group();
  private arcs: ArcEntry[] = [];
  private obstacles: ObsEntry[] = [];
  /** Las armas que lanzan los robots (RepArena XR: blades.ts), desde que les toca, y la siguiente de la cola si su robot ya viene. */
  private blades: BladeEntry[] = [];
  private ahead: BladeEntry | null = null;
  /** Los robots (caen del cielo a tiempo y se van de un salto), y el lado y la hora a la que suelta la suya el último. */
  private readonly throwers = new Throwers(this.root);
  private lastSide: -1 | 0 | 1 = 0;
  private lastDrop = -9;
  private readonly plan: BladePlan = { fly: 0, hold: 0, gap: 0, pace: 2 };
  /** Lo que hay de pie en la pista (para que un arma pase entre ello) y dónde va cada arma (para los orbes), reutilizados. */
  private readonly postPool: BladePost[] = Array.from({ length: 32 }, () => ({ x: 0, z: 0, v: 0, top: 0 }));
  private readonly posts: BladePost[] = [];
  private readonly bladeHz = Array.from({ length: 5 }, () => ({ z: 0, speed: 1 }));
  private orbs: OrbEntry[] = [];
  /** Los retos nuevos de Arcos de pie (RepArena XR: stand-plus.ts) y los biombos lacados, hechos una vez. */
  private stands: StandEntry[] = [];
  private readonly screens = new ScreenLooks();
  private readonly forces = new ForceLooks();
  /** El final de cada techo (para que un orbe no llegue mientras estás abajo), reutilizados. */
  private readonly roofEnds: { z: number; speed: number }[] = [{ z: 0, speed: 1 }, { z: 0, speed: 1 }, { z: 0, speed: 1 }, { z: 0, speed: 1 }];
  /** Los abdominales (RepArena XR: abs.ts): lo que hay en la arena, lo que falta por salir y tu cuerpo en el suelo. */
  private abs: AbsEntry[] = [];
  private absQueue: AbsSpec[] = [];
  /** Lo que van los oblicuos de más a la derecha (se lleva de una oleada a otra) y el zigzag en el que ya te han dado (su número). */
  private readonly absBal = { d: 0 };
  private zigHit = 0;
  private zigMiss = false;
  readonly absBody = new AbsBody();
  private readonly absHands: AbsHands = { l: { ok: false, x: 0, y: 0, z: 0 }, r: { ok: false, x: 0, y: 0, z: 0 } };
  /** Lo nuevo de los abdominales (abs-plus.ts): los retos nuevos (la serpiente, el escudo y los bichos), lo que
   * se ve de ellos, los abdominales contados, el remo, el jefe del final de cada oleada (y si ya salió en esta), el tramo de la
   * racha y lo deprisa que va todo (el remo por la racha). */
  private xs: AbsChallenge[] = [];
  private readonly xlook = new AbsPlusLook();
  readonly sit = new SitUps();
  private readonly row = new AbsRow();
  private readonly boss = new AbsBoss(rnd);
  private bossDone = true;
  private tier = 0;
  private flowK = 1;
  private stroke = 0;
  /** El asistente de lo que subes (una vez por sesión de gafas) y el último «¡Más deprisa!». */
  private readonly cal = new SitCal();
  private calOn = false;
  private calSession = false;
  private calSayT = 0;
  private slowSayT = -99;
  /** Los marcos de por dónde pasar (se reutilizan) y lo suyo. */
  /** Las cabezas fantasma de los retos (se reutilizan). */
  private readonly ghostKit = new GhostKit();
  private readonly ghostPool: GhostHead[] = [];
  /** Los rápidos del río (river-look.ts: elegida por el usuario la propuesta A) y lo que se aparta mientras se ve. */
  private readonly river = new RiverScene();
  /** El paisaje de la foto de fondo (land.ts), por el que se avanza sin compuertas, y las compuertas que se han apartado. */
  private readonly land = new LandScene();
  private landSeed = 0;
  private gatesHidden: Object3D[] = [];
  private riverHidden: Object3D[] = [];
  private bigFall: Group | null = null;
  /** La gran cascada del jefe se ve venir de lejos (pedido del usuario: «no puede aparecer de repente de la nada»): dónde va
   * (z) y lo que corre el río (m/s). */
  private bigFallZ = 0;
  /** Lo alto que queda la roca del jefe bajo sus pies (m). */
  private bigFallTop = 0;
  private riverV = 0;
  /** Los indicadores de lo que hay que hacer, a tu izquierda (pedido del usuario). */
  private readonly hints = new AbsHintsLook();
  /** La palada al subir: lo incorporado que ibas, si ya empezaste a subir desde abajo y su fuerza. */
  private prevF = 0;
  private rowArmed = true;
  private rowPow = 0;
  /** Lo que lleva esperando el orbe que toca a que haya hueco (s) y lo que mira dónde va cada cosa (reutilizado). */
  private orbWait = 0;
  private readonly hz: { z: number; speed: number }[] = [];
  private queue: ArcSpec[] = [];
  private spawnT = 0;
  private spawnInterval = 5;
  /** Retos que se adaptan a ti (core/adapt.ts): lo que llevas rato sin hacer, el ritmo de esta oleada y cómo va. */
  private readonly moves = new MoveLog();
  private pace = 1;
  private readonly feel = { n: 0, hits: 0, hr: 0, hrMax: 190 };
  private lastKind = '';
  private playT = 0;
  private clock = 0;
  private jumpFast = 9;
  private lastY = 0;
  private vy = 0;
  private feverOn = false;
  private veil!: Mesh;
  private track!: ArcTrackParts;
  /** Los arcos y los obstáculos, hechos en el arranque y reutilizados; y la compuerta del centro, por la que salen. */
  private readonly pool = new ArcPool();
  private gates: GateSystem | null = null;
  private lookOf = '';
  /** La plataforma de siempre (la redonda), que se aparta mientras se ve la de la pasarela. */
  private pad: Object3D | null = null;
  private padOff = false;
  private scroll = 0;
  private beltV = 0;
  private readonly tint = new Color(0x3cf0c6);
  private readonly tintT = new Color();
  private veilK = 0;
  /** La altura de tus ojos de pie al calibrar (RepArena: calibRef). */
  calibRef = 1.6;
  private readonly env: ArcsEnv;
  private readonly tmp = new Vector3();
  private readonly tmpB = new Vector3();
  private readonly tmpC = new Vector3();
  private readonly tmpQ = new Quaternion();
  private readonly tmpR = new Quaternion();
  private readonly lw = { x: 0, y: 0, z: 0 };
  private readonly rw = { x: 0, y: 0, z: 0 };

  constructor(...a: ConstructorParameters<ReturnType<typeof createSystem>>) {
    super(...a);
    const self = this;
    this.env = {
      s: (k) => num(k),
      dv: (k) => dv(k, GAME.ramp),
      rnd,
      head: head.p,
      get calibRef() {
        return self.calibRef;
      },
      get arenaDepth() {
        return gateDist() + (self.absOn ? 0 : EMERGE.in); // (de pie, salen de dentro del túnel de la compuerta del centro)
      },
      get jumpFastT() {
        return self.jumpFast;
      },
      get beatP() {
        return arxBeatP(true, on('arcBeat'), bpmNow()); // (con música y «Arcos al compás»: cada arco llega en un pulso)
      },
      get time() {
        return self.clock;
      },
    };
  }

  init(): void {
    this.world.createTransformEntity(this.root);
    // (al salir de las gafas, la sesión se acaba: la próxima vez, el asistente de los abdominales vuelve a medir)
    this.cleanupFuncs.push(this.world.visibilityState.subscribe((v) => {
      if (v === VisibilityState.NonImmersive) this.calSession = false;
    }));
    // el velo rojo de la fiebre: tiñe toda la vista (una esfera alrededor de la cabeza, por debajo de los paneles)
    this.veil = new Mesh(new SphereGeometry(0.42, 20, 10), new MeshBasicMaterial({ color: 0xff1a08, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: BackSide, blending: AdditiveBlending, fog: false, toneMapped: false }));
    this.veil.userData.noInk = true;
    this.veil.renderOrder = 20;
    this.veil.visible = false;
    this.world.createTransformEntity(this.veil);
    // la pasarela: la cinta y las farolas a los lados, que pasan a la velocidad de los arcos
    this.track = createArcTrack();
    this.track.grp.visible = false;
    this.world.createTransformEntity(this.track.grp);
    comicScan(this.track.grp, () => false);
    this.gates = this.world.getSystem(GateSystem) ?? null;
    // los arcos y los obstáculos, hechos ya (en la ronda se reutilizan)
    this.pool.build();
    // lo nuevo de los abdominales (sus piezas, hechas ya; los bichos y el jefe, al cargar sus modelos)
    this.xlook.build();
    this.world.createTransformEntity(this.xlook.root);
    this.world.createTransformEntity(this.river.root);
    this.world.createTransformEntity(this.land.root);
    this.world.createTransformEntity(this.hints.root);
    this.hints.warm();
    // (los cuatro biombos: sus hojas se pintan una vez, ahora)
    this.screens.build();
    this.forces.build();
  }

  /** El destello de cada pulso de la música (sin ella, 1): la cinta, las farolas y la luz de los arcos. */
  private beatK = 1;
  // RepArena: arxDeco: la cinta y las farolas corren hacia ti; su luz, del color de la racha (roja en
  // la fiebre). Sin «Sensación de avance», la pasarela, quieta y sin farolas
  private stepTrack(dt: number, play: boolean): void {
    // (en el río, sin pista: sus arcos de luz no pintaban nada entre las orillas)
    // (por el paisaje, también en el menú: es el camino en el que estás)
    const T = this.track, live = this.on && !this.absOn && (GAME.phase === 'playing' || LANDVIEW.on), move = on('arcMove');
    this.showTrack(live);
    if (!live) return;
    this.tintT.setHex(this.arx.fever ? 0xff2414 : this.arx.streak >= 5 ? 0xffd166 : 0x3cf0c6);
    this.tint.lerp(this.tintT, Math.min(1, dt * 3));
    // (arranca y se para como una cinta de verdad, no de golpe)
    this.beltV += ((play && move ? arxSpeed(this.env, this.arx) : 0) - this.beltV) * Math.min(1, dt * 3.5);
    this.scroll += this.beltV * dt;
    T.layout(gateDist(), num('arcTiltW'), LANDVIEW.on);
    // (con música, el compás se ve: un destello en cada pulso, más vivo en la fiebre)
    const beat = (this.beatK = 1 + (arxBeatGlow(this.env, BEAT.now()) - 1) * (this.arx.fever ? 1.4 : 1)), pulse = (this.arx.fever && !this.env.beatP ? 0.75 + 0.25 * Math.sin(this.clock * 10) : 0.8) * beat;
    T.beamA.value = this.veilK * (0.62 + 0.3 * beat + 0.5 * Math.min(1, STORM.f));
    T.U.uTs.value = this.scroll % TRACK_LOOP;
    T.U.uTp.value = pulse;
    T.U.uTL.value.copy(this.tint);
    T.U.uTf.value = this.veilK;
    T.lightMat.color.copy(this.tint).multiplyScalar(0.55 + 0.45 * pulse);
    // (del lado del marcador, bajas; en el camino por el paisaje, plantadas aunque no corra)
    T.lamps(this.scroll, this.boardSide(), move || LANDVIEW.on);
  }
  /** El lado del marcador (−1, a la izquierda; 1, a la derecha; 0, encima de las compuertas). */
  private boardSide(): -1 | 0 | 1 {
    return str('board') === 'gate' ? 0 : str('board') === 'right' ? 1 : -1;
  }

  // ---------------------------------------------------------------- por el paisaje, con un fondo realista (land.ts)

  /** ¿Se avanza por el paisaje de la foto? (de pie, con un fondo realista). Entonces, sin compuertas. */
  private stepLand(): void {
    const pano = str('pano'), L = this.on && !this.absOn && !MAPVIEW.on ? landLook(pano) : null, was = LANDVIEW.on;
    LANDVIEW.on = !!L && this.land.build();
    if (L && LANDVIEW.on) {
      LANDVIEW.fog = landFog(pano);
      LANDVIEW.dens = L.dens;
      // (cada vez que se entra, por otro sitio; «Entorno distinto en cada partida» apagado, siempre el mismo)
      if (!was || !on('envVary') !== !this.landSeed) this.landSeed = on('envVary') ? 1 + Math.floor(rnd() * 999983) : 0;
      // (otros modos las esconden y las devuelven: se aparta la que se vea)
      for (const id of GATES) {
        const o = this.world.getSceneEntity(id)?.object3D;
        if (o?.visible) {
          o.visible = false;
          this.gatesHidden.push(o);
        }
      }
    } else if (this.gatesHidden.length) {
      for (const o of this.gatesHidden) o.visible = true;
      this.gatesHidden.length = 0;
    }
  }
  /** Lo que aún no se ha levantado del camino va tumbado, bajo las tablas; se alza con la bisagra en los pies a la distancia a la
   * que antes salía por la compuerta (`d`, m desde ella) y, al encajar, levanta un poco de polvo. `half`: medio ancho. */
  private rise(grp: Object3D, d: number, half: number): void {
    const k = riseK(d), a = riseTilt(d), U = grp.userData as { up?: number; floor?: Mesh | null };
    grp.visible = d > RISE.from;
    grp.rotation.x = a;
    grp.position.y = -RISE_SINK * (1 - Math.min(1, k / 0.3));
    // (su sombra se queda en el suelo)
    const F = (U.floor ??= (grp.children.find((o) => o.name === 'arc-floor') as Mesh | undefined) ?? null);
    if (F) {
      F.rotation.x = -a;
      (F.material as unknown as { uniforms: { uS: { value: number } } }).uniforms.uS.value = k;
    }
    if (!U.up && d > RISE.from) {
      U.up = 1;
      SND.boards(this.tmpC.set(grp.position.x, 0.4, grp.position.z));
    } else if (U.up === 1 && k >= 1) {
      U.up = 2;
      for (const s of [-1, 1]) vfx().puffs(this.tmpC.set(grp.position.x + s * half, 0.05, grp.position.z), 3, 0.13, 0.7, PAL.dust, 0.4, 0.12, 3, 0.42);
    }
  }
  /** Enseña la pasarela (y aparta la plataforma redonda de siempre: la suya va en su sitio) o la quita. */
  private showTrack(live: boolean): void {
    this.track.grp.visible = live;
    if (live === this.padOff) return;
    this.pad ??= this.world.getSceneEntity('player-pad')?.object3D ?? null;
    if (this.pad) this.pad.visible = !live;
    this.padOff = live;
  }
  /** Los arcos, la pasarela y los obstáculos, con lo del sitio que se ve (como las compuertas: src/env/gate-look.ts). */
  private stepLook(): void {
    if (this.lookOf === PLACE.now) return;
    this.lookOf = PLACE.now;
    const L = arcsLook(PLACE.now);
    setArcsLook(L);
    this.track.look(L);
  }

  private get on(): boolean {
    return settings.mode === 'arcs';
  }
  /** ¿Arcos con abdominales? (tumbado, medio tumbado y sentado: abs.ts) */
  private get absOn(): boolean {
    return settings.exercise === 'abs';
  }

  /** ¿Con el remo en barca? (los abdominales: cada uno, una palada) */
  private get rowOn(): boolean {
    return this.absOn && on('absRow');
  }

  /** Los bichos de los abdominales, como blancos del rayo (la partida: src/combat/game.ts) mientras hay alguno que derribar. */
  get bugsOn(): boolean {
    return this.on && this.absOn && this.xs.some((c) => c.kind === 'bugs' && !c.judged);
  }
  get bugTargets(): readonly AbsBugTarget[] {
    return this.xlook.targets;
  }
  /** Tu rayo le da a un bicho. */
  bugFire(t: AbsBugTarget, dmg: number): void {
    const at = t.center(this.tmp), down = this.xlook.hitBug(t.absBug, dmg);
    SND.boltHit(at, 1);
    HOOKS.sparks(at, down ? 26 : 10, down ? 0xffd166 : 0xffffff);
    HOOKS.score(down ? 150 : 40, true);
  }

  /** Calibrado (la partida): de pie, tu altura; con abdominales, tumbado (y lo que subes al sentarte, de la última vez). */
  calibrated(y: number): void {
    if (this.absOn) {
      this.absBody.reset(y, store<number>(ABS_RISE) ?? 0.55);
      // (en las gafas, una vez por sesión: incorporarte del todo dos veces y se mide lo que subes)
      this.calOn = !this.calSession && this.world.visibilityState.peek() !== VisibilityState.NonImmersive;
      if (this.calOn) this.cal.begin(y);
    }
    else if (y > 1.1) this.calibRef = y;
  }

  // ---------------------------------------------------------------- la ronda y las oleadas (las llama la partida)

  /** Empieza la ronda (RepArena: arxReset): todo a cero y tu mejor ronda como fantasma. */
  begin(): void {
    this.clear();
    const best = store<ArxGhost>(ARX_GHOST);
    this.apply(arxReset(this.arx, best && Array.isArray(best.tl) ? best : null));
    if (head.p.y > 1.1) this.calibRef = head.p.y;
    if (LANDVIEW.on && !on('envVary')) this.scroll = 0; // (el paisaje, siempre el mismo: desde el principio)
    this.jumpFast = 9;
    this.lastY = head.p.y;
    this.moves.reset(this.playT, head.p.x);
    this.pace = 1;
    this.feel.n = this.feel.hits = 0;
    this.lastKind = '';
  }

  /** Empieza la oleada i (RepArena: buildWave y startWave en Arcos): la cola de obstáculos y el ritmo de salida. */
  startWave(total: number): void {
    if (this.absOn) {
      // (los abdominales: su cola, más espaciada —tumbado se reacciona más despacio—)
      this.absQueue = buildAbsWave(total, arxHard(this.env), rnd, { snake: num('absSnake') / 100, shield: num('absShield') / 100, bugs: num('absBugs') / 100 }, { share: num('absSide') / 100, zig: +on('absZig'), long: +on('absLong'), bal: this.absBal });
      this.zigHit = 0;
      this.zigMiss = false;
      // (el jefe, al acabar la oleada; cada oleada, el suyo)
      this.boss.stop();
      this.dropBigFall();
      this.bossDone = !on('absBoss');
      this.xlook.bossFor(GAME.wave);
      this.spawnInterval = Math.max(1.9, (60 / dv('arcRate', GAME.ramp)) * 1.05); // (más ágil: pedido del usuario, «todo un poco más deprisa»)
      this.spawnT = 1.2;
      return;
    }
    // (la cola de RepArena y, encima, las cuchillas de RepArena XR)
    this.queue = bladeMix(buildArcsWave(total, this.env, this.newKind), this.env, arxHard(this.env));
    // (y los retos nuevos de pie: el techo, el orbe alto, los biombos, el hueco que se mueve y el eslalon)
    this.queue = standMix(this.queue, this.env, arxHard(this.env), { roof: num('arcRoof') / 100, leap: num('arcLeap') / 100, screens: num('arcScreens') / 100, slide: num('arcSlide') / 100, slalom: num('arcSlalom') / 100, spring: num('arcSpring') / 100, press: num('arcPress') / 100, vanes: num('arcVanes') / 100 });
    // (a tu medida: el ritmo de esta oleada sale de cómo fue la anterior —golpes y pulso—; dentro de la oleada no cambia)
    if (on('adaptMoves')) {
      this.feel.hr = pulse().bpm();
      this.feel.hrMax = num('hrMax') || 190;
      this.pace = paceK(this.pace, this.feel);
    } else this.pace = 1;
    this.feel.n = this.feel.hits = 0;
    this.spawnInterval = 60 / dv('arcRate', GAME.ramp) * this.pace;
    this.spawnT = 0.6;
  }

  /** ¿Queda algo de esta oleada por salir o por pasar? (RepArena: spawnQueue.length || arcs.some(a => a.alive && !a.judged)) */
  waveLeft(): boolean {
    if (this.absOn && (this.xs.some((c) => c.alive && !c.judged) || this.boss.on || !this.bossDone)) return true;
    return this.queue.length > 0 || this.absQueue.length > 0 || this.abs.some((e) => e.core.alive && !e.core.judged) || this.arcs.some((e) => e.arc.alive && !e.arc.judged) || this.obstacles.some((e) => e.obs.alive && !e.obs.judged) || this.blades.some((e) => e.blade.alive && !e.blade.judged) || this.stands.some((e) => e.core.alive && !e.core.judged);
  }

  /** Cuántos quedan de esta oleada, por salir o por pasar (el jefe, uno más): qué parte llevas hecha. */
  left(): number {
    let n = this.queue.length + this.absQueue.length + (this.absOn && (this.boss.on || !this.bossDone) ? 1 : 0);
    for (const e of this.arcs) if (e.arc.alive && !e.arc.judged) n++;
    for (const e of this.obstacles) if (e.obs.alive && !e.obs.judged) n++;
    for (const e of this.blades) if (e.blade.alive && !e.blade.judged) n++;
    for (const e of this.stands) if (e.core.alive && !e.core.judged) n++;
    for (const e of this.abs) if (e.core.alive && !e.core.judged) n++;
    for (const c of this.xs) if (c.alive && !c.judged) n++;
    return n;
  }

  /** Lo que se enseña en el marcador: metros, racha y la fiebre (y lo que le queda: segundos y parte). */
  hud(): { dist: number; streak: number; fever: boolean; feverT: number; feverK: number; got: number; bpm: number } {
    const A = this.arx;
    return { dist: A.dist, streak: A.streak, fever: A.fever, feverT: A.feverT, feverK: A.feverOf > 0 ? A.feverT / A.feverOf : 0, got: A.got, bpm: this.env.beatP ? Math.round(60 / this.env.beatP) : 0 };
  }

  /** Al acabar (RepArena: arxEnd): la medalla, los metros, los orbes y, si fue tu mejor ronda, el fantasma nuevo guardado. */
  end(score: number, reps: number, taken: number): ArxEnd {
    const e = arxEnd(this.arx, score, reps, taken);
    if (this.absOn) store(ABS_RISE, Math.round(this.absBody.rise * 100) / 100); // (lo que subes sentado, para la próxima)
    if (e.ghost) store(ARX_GHOST, e.ghost);
    return e;
  }

  /** Quita todo lo que hay en la arena (al empezar o acabar la ronda, o al salir de Arcos). */
  clear(): void {
    for (const e of this.arcs) this.freeArc(e);
    for (const e of this.obstacles) this.freeObs(e);
    for (const e of this.orbs) this.freeOrb(e);
    for (const e of this.blades) if (e.look) giveBladeLook(e.look); // (las que aún están en una garra, `throwers.clear`)
    for (const e of this.abs) this.freeAbs(e);
    for (const e of this.stands) this.freeStand(e);
    this.stands.length = 0;
    this.xs.length = 0;
    this.xlook.clear();
    this.dropBigFall();
    this.boss.stop();
    this.bossDone = true;
    this.sit.reset();
    this.row.reset();
    this.calOn = false;
    this.arcs.length = this.obstacles.length = this.orbs.length = this.blades.length = this.abs.length = 0;
    this.queue.length = this.absQueue.length = 0;
    this.arx.orbT = -1;
    this.throwers.clear();
    this.ahead = null;
    this.setFever(false);
    if (this.track) this.showTrack(LANDVIEW.on);
  }

  // ---------------------------------------------------------------- cada fotograma

  update(dt: number): void {
    this.stepLand();
    this.frame(dt);
    // (detrás de la pasarela: corre lo mismo)
    this.land.update({ on: LANDVIEW.on, pano: str('pano'), s: this.scroll, half: this.track.size.half, clear: this.boardSide(), seed: this.landSeed, lite: LITE.on }, STORM.k);
  }
  private frame(dt: number): void {
    fieldTick(this.clock);
    this.clock += dt;
    ARC_CLOCK.value = this.clock;
    this.stepRiver(dt);
    const live = GAME.phase === 'playing';
    if (!live || !this.on) this.hints.off(); // (sin ronda, fuera: el último se quedaba en el resumen, en el menú y al calibrar la siguiente)
    if (this.gates) this.gates.siren = this.on && live ? (this.feverOn ? 1 : 0.35) : 1;
    if (!this.on) {
      if (this.arcs.length || this.obstacles.length || this.orbs.length || this.blades.length || this.abs.length || this.stands.length) this.clear();
      this.veil.visible = false;
      if (this.padOff) this.showTrack(false);
      return;
    }
    this.stepLook();
    if (GAME.paused) return;
    // el salto (RepArena: jumpTrack): cuánto hace que subiste deprisa
    if (dt > 0) {
      const v = (head.p.y - this.lastY) / dt;
      this.lastY = head.p.y;
      this.vy = this.vy * 0.5 + v * 0.5;
      this.jumpFast = this.vy > 0.6 ? 0 : this.jumpFast + dt;
    }
    if (!live) {
      // (la ronda ha acabado: los orbes que quedaban, fuera; ya no se podrían coger)
      if (this.orbs.length) this.dropOrbs();
      if (LANDVIEW.on) this.stepTrack(dt, false); // (el camino sigue bajo tus pies; se para como una cinta de verdad)
      else this.showTrack(false);
      if (this.throwers.list.some((T) => T.drop.busy)) this.throwers.clear();
      this.ahead = null;
      this.makeThrowers();
      return;
    }
    const play = !GAME.between && GAME.wave > 0, judging = play || GAME.between;
    if (!play) this.makeThrowers();
    // salen de la cola, a su ritmo
    if (play) {
      this.spawnT -= dt * (this.absOn ? this.flowK : 1); // (con abdominales, al paso del remo y de la racha)
      // con ritmo, el siguiente sale cuando pasa el pulso en que ha de llegarte; sin ritmo, siempre (RepArena: arxBeatTick)
      const onBeat = arxBeatTick(this.arx, this.env, arxSpeed(this.env, this.arx), BEAT.now());
      // (la compuerta del centro se abre un poco antes de que salga algo por ella; las cuchillas las lanzan los robots)
      if (this.gates && this.queue.length && this.queue[0].kind !== 'blade' && this.spawnT < (this.gates.centerOpen ? GATE_KEEP : GATE_LEAD)) this.openDoor(0.4);
      if (this.arx.orbT > 0 && this.arx.orbT < GATE_LEAD && !this.absOn) this.openDoor(0.4);
      if (!this.absOn) this.callThrowers();
      if (this.spawnT <= 0 && this.queue.length && onBeat) this.spawn();
      if (!this.absOn) this.moves.update((this.playT += dt), head.p.x, head.p.y, this.calibRef); // (lo que haces: de lado, hondo, saltos)
      if (this.spawnT <= 0 && this.absQueue.length && onBeat) this.spawnAbs();
    }
    // los abdominales: tu cuerpo en el suelo (lo de sentado se afina solo) y sus retos
    if (this.absOn) {
      this.absBody.step(dt, head.p.x, head.p.y, head.p.z);
      this.readHands();
      if (this.calOn) this.stepCal(dt);
      this.stepAbsPlus(dt, play);
      for (const e of this.abs) this.stepAbs(e, dt * this.flowK, judging);
      for (let i = this.abs.length - 1; i >= 0; i--) if (!this.abs[i].core.alive) {
        this.freeAbs(this.abs[i]);
        this.abs.splice(i, 1);
      }
      for (const c of this.xs) this.stepX(c, dt, judging);
      for (let i = this.xs.length - 1; i >= 0; i--) if (!this.xs[i].alive) {
        this.xlook.release(this.xs[i]);
        this.xs.splice(i, 1);
      }
      if (!this.xs.some((c) => c.kind === 'shield' && !c.judged)) this.xlook.hideShield();
      this.stepBoss(dt, play);
      this.xlook.tick(dt, head.p);
    }
    this.stepHints(dt, this.absOn && judging);
    // los arcos y los obstáculos
    for (const e of this.arcs) this.stepArc(e, dt, judging);
    for (const e of this.obstacles) this.stepObs(e, dt, judging);
    for (let i = this.arcs.length - 1; i >= 0; i--) if (!this.arcs[i].arc.alive) {
      this.freeArc(this.arcs[i]);
      this.arcs.splice(i, 1);
    }
    for (let i = this.obstacles.length - 1; i >= 0; i--) if (!this.obstacles[i].obs.alive) {
      this.freeObs(this.obstacles[i]);
      this.obstacles.splice(i, 1);
    }
    // (primero el robot, luego el arma que lleva en la garra)
    for (const e of this.blades) if (e.by && !e.blade.air) e.by.rel = e.blade.hold - dt;
    this.throwers.step(dt, LANDVIEW.on ? this.beltV : 0, LANDVIEW.on ? LAND.y : 0);
    for (const e of this.blades) this.stepBlade(e, dt, judging);
    for (let i = this.blades.length - 1; i >= 0; i--) if (!this.blades[i].blade.alive) {
      const L = this.blades[i].look;
      if (L) giveBladeLook(L);
      this.blades.splice(i, 1);
    }
    for (const e of this.stands) this.stepStand(e, dt, judging);
    for (let i = this.stands.length - 1; i >= 0; i--) if (!this.stands[i].core.alive) {
      this.freeStand(this.stands[i]);
      this.stands.splice(i, 1);
    }
    // los metros, la línea de puntos y los orbes
    const frame: ArxFrame = { play, winOpen: GAME.between && false, speed: arxSpeed(this.env, this.arx) * (this.absOn ? this.flowK : 1), score: GAME.score, beatNow: BEAT.now() };
    const out = arxStep(this.arx, this.env, dt, frame);
    if (out.event) this.apply(out.event);
    if (out.spawnOrb && !this.absOn) this.tryOrb(dt); // (con abdominales, los orbes son sus toques)
    // (entre oleadas no se coge nada: los que quedaban se esfuman)
    if (!play && this.orbs.length) this.dropOrbs();
    this.stepOrbs(dt, play);
    // (la fiebre es un rato: solo corre su tiempo mientras llegan cosas)
    const end = play ? arxFeverStep(this.arx, dt) : null;
    if (end) this.apply(end);
    this.stepFever();
    this.stepTrack(dt, play);
  }

  // ---------------------------------------------------------------- salir

  private spawn(): void {
    const spec = this.fit(this.queue.shift() as ArcSpec), cur = spec, wasJump = cur.kind === 'jump', arx = this.arx;
    arx.minNext = 0;
    this.feel.n++;
    this.lastKind = spec.kind;
    // los retos nuevos de pie (RepArena XR: stand-plus.ts); el hueco que se mueve, con las paredes de siempre
    if (spec.kind === 'roof' || spec.kind === 'leap' || spec.kind === 'screen' || spec.kind === 'slide') {
      if (spec.kind === 'slide') this.addObs('walls', true);
      else this.addStand(spec.kind, spec);
      const gap = arxWait(arx, this.env, Math.min(this.spawnInterval * (spec.gap ?? arcGap(this.env, str('arcTiming') === 'regular')), num('arcMaxGap')));
      // (tras el techo, hasta que acabe de pasar y un respiro para levantarte)
      // (y entre dos biombos de una fila, tiempo para apartarte del primero antes de que el segundo se quede quieto)
      const last = this.stands[this.stands.length - 1], wait = spec.kind === 'roof' && last ? last.core.len / last.core.speed + 0.8 : spec.kind === 'screen' && this.queue[0]?.kind === 'screen' ? SCREEN.next : 0;
      this.spawnT = arxBeatGap(Math.max(gap, wait), this.env, '');
      return;
    }
    // los de fuerza (stand-force.ts): el muelle, un arco de los de siempre y su campana detrás; la prensa y las aspas se paran contigo
    if (spec.kind === 'spring' || spec.kind === 'press' || spec.kind === 'vanes') {
      if (spec.kind === 'spring') this.addArc(new ArcCore({ drop: spec.drop }, this.env, arx));
      const c = this.addForce(spec.kind === 'spring' ? 'bell' : spec.kind, spec), gap = arxWait(arx, this.env, Math.min(this.spawnInterval * (spec.gap ?? 1), num('arcMaxGap')));
      this.spawnT = arxBeatGap(Math.max(gap, c.wait), this.env, '');
      return;
    }
    // un arma que lanza un robot (RepArena XR): si aún no han cargado, en su lugar, la maza
    if (spec.kind === 'blade') {
      if (bladesReady()) this.spawnT = this.addBlade(spec);
      else {
        this.addObs('mace');
        this.spawnT = arxBeatGap(this.bladeGap(spec), this.env, '');
      }
      return;
    }
    const plan = arcSpawnPlan(spec, this.env, arx, this.spawnInterval, (kind) => {
      // (un obstáculo nuevo, en el mismo momento del azar en que lo hacía RepArena)
      this.addObs(kind as 'laser' | 'walls' | 'mace');
    });
    for (const a of plan.arcs) this.addArc(a);
    // (no se avisa de lo que viene —decidido por el usuario: se entrenan los reflejos—: sin texto; queda la bocina y, en el
    // semipuente, la huella de la mano en el suelo)
    if (plan.horn) SND.warn();
    arx.minNext = plan.minNext;
    arx.nextGap = plan.nextGap;
    if (plan.orbT !== null) arx.orbT = arxWait(arx, this.env, plan.orbT * 2) / 2; // (a medio camino, también en la fiebre)
    // lo que tarda el siguiente (con el hueco que marcó la coreografía, o uno irregular)
    const gap = Math.max(arx.minNext || 0, arxWait(arx, this.env, Math.min(this.spawnInterval * (arx.nextGap || arcGap(this.env, str('arcTiming') === 'regular')), num('arcMaxGap'))));
    this.spawnT = arxBeatGap(gap, this.env, '');
    if (wasJump && this.queue[0] && this.queue[0].kind === 'jump') this.spawnT = Math.max(this.spawnT, ARX_JUMP_GAP); // (dos vallas seguidas: caer y volver a saltar)
  }

  /**
   * A tu medida (core/adapt.ts): un arco corriente se cambia por lo que llevas rato sin hacer —inclinado hacia el lado
   * contrario a donde estás (apartarte), lo más bajo de tu rango (bajar hondo) o una valla (saltar)—. Sin avisar: el
   * marcador no anuncia lo que viene. Lo demás (vallas en ráfaga, planchas, burpees, coreografías con aviso) no se toca.
   */
  private fit(spec: ArcSpec): ArcSpec {
    if (!on('adaptMoves') || spec.kind !== 'single' || spec.tilt || spec.low || spec.burpee || spec.burst) return spec;
    const nx = this.queue[0]?.kind ?? '', tiltMax = num('arcTiltMax');
    const ok = (k: MoveNeed): boolean => k === 'side' ? tiltMax > 0 && num('arcTilt') > 0 : k === 'jump' ? (num('arcJump') > 0 || num('arcHurdles') > 0) && this.lastKind !== 'jump' && this.lastKind !== 'plank' && nx !== 'jump' && nx !== 'plank' : true;
    const k = this.moves.need(ok);
    if (!k) return spec;
    this.moves.served(k);
    if (k === 'jump') return { kind: 'jump', drop: 0, tilt: 0, hp: 1, gap: spec.gap };
    if (k === 'deep') return { ...spec, drop: Math.max(dv('arcMin'), dv('arcMax')) / 100 };
    // (de lado: el lado alto, el contrario a donde estás; en el centro, al azar)
    const x = head.p.x, sg = x > 0.12 ? -1 : x < -0.12 ? 1 : rnd() < 0.5 ? -1 : 1;
    return { ...spec, tilt: sg * (0.7 + 0.3 * rnd()) * tiltMax * Math.PI / 180 };
  }

  // lo que sale a `speed` m/s por la compuerta (`back`, m más atrás; `len`, su largo): que no se cierre hasta que haya pasado
  private leave(speed: number, len = 0): void {
    this.openDoor(gateClear(speed, len));
  }
  // la compuerta del centro, abierta `secs` s (por el paisaje no hay)
  private openDoor(secs: number): void {
    if (!LANDVIEW.on) this.gates?.openCenter(secs);
  }

  private addArc(arc: ArcCore): void {
    const p = this.pool.takeArc(arc.barY, arc.tilt, arc.jump, arc.hw, !!arc.spin), grp = p.grp;
    grp.position.z = arc.z;
    this.root.add(grp);
    const e: ArcEntry = { arc, parts: p, grp, zapT: 0 };
    // los inclinados: una pared de energía bajo el lado bajo, con su canto verde: ahí no se pasa (el campo de fuerza, elegido
    // por el usuario: wall-looks.ts)
    if (arc.sideMin) {
      const [xa, xe] = arc.sideWallX(), y = (x: number): number => Math.max(0.05, arc.barAt(x) - 0.04);
      e.side = this.pool.takeSide(xa, y(xa), xe, y(xe), Math.max(0.05, arc.barAt(xe) - 0.03));
      grp.add(e.side.mesh, e.side.edge);
    }
    // el semipuente: la huella de la mano en el suelo, en el lado alto, que late mientras llega
    if (arc.low) {
      e.print = this.pool.takePrint(arc.leanX < 0);
      this.root.add(e.print);
    }
    zapLines(p.lines);
    this.arcs.push(e);
    this.leave(arc.speed, -this.env.arenaDepth + 0.9 - arc.z);
    this.emerge(grp, arc.z, 1.1 * arc.hw + 0.13);
  }

  /** Lo que sale de la compuerta: en el túnel, tan estrecho (y tan bajo) como la boca; al salir, se abre. Sin compuertas (por el
   * paisaje), se levanta del camino. Devuelve lo encendido que va (0 a 1; un fogonazo al encenderse). `half`: medio ancho;
   * `top`: alto. */
  private emerge(grp: Object3D, z: number, half: number, top = 0): number {
    const d = z + gateDist(), k = emergeLight(d);
    if (LANDVIEW.on) this.rise(grp, d, half);
    else {
      grp.visible = d > -1.45; // (lo que aún va por detrás del túnel no se pinta)
      grp.scale.set(emergeScale(d, half), top ? emergeScale(d, top, EMERGE.top) : 1, 1);
      if (grp.rotation.x) this.rise(grp, 9, half); // (se levantaba del camino y has quitado el fondo a media ronda: de pie)
    }
    return k < 1 ? k + 0.55 * Math.sin(Math.PI * k) : 1;
  }

  private addObs(kind: 'laser' | 'walls' | 'mace', slide = false): void {
    const o = new ArcObsCore(kind, this.env, arxSpeed(this.env, this.arx)), e: ObsEntry = { obs: o, grp: this.root };
    if (slide) o.setSlide(this.env, arxHard(this.env)); // (el hueco que se mueve: stand-plus.ts)
    o.track = true; // (el láser acaba donde estás tú: src/modes/arcs/obstacles.ts)
    const P = kind === 'laser' ? (e.laser = this.pool.takeLaser()) : kind === 'walls' ? (e.walls = this.pool.takeWalls()) : (e.mace = this.pool.takeMace(o.piv, o.L));
    e.grp = P.grp;
    e.grp.position.z = o.z;
    this.root.add(e.grp);
    this.obstacles.push(e);
    this.leave(o.speed);
    this.stepObsLook(e, 0, false);
  }

  // ---------------------------------------------------------------- los retos nuevos de pie (RepArena XR: stand-plus.ts)

  private addStand(kind: StandXKind, spec: ArcSpec): void {
    const core = new StandXCore(kind, this.env, arxSpeed(this.env, this.arx), arxHard(this.env), spec);
    const e: StandEntry = { core, grp: new Group() };
    this.leave(core.speed, core.len);
    if (kind === 'roof') {
      e.roof = this.pool.takeRoof(core.len, core.ceilY);
      e.grp = e.roof.grp;
    } else if (kind === 'screen') {
      // (va a por tu tercio; en fila, sin pegarse detrás del de delante que aún no ha pasado)
      let prev: StandXCore | null = null;
      for (const o of this.stands) if (o.core instanceof StandXCore && o.core.kind === 'screen' && o.core.alive && !o.core.judged) prev = o.core;
      core.follow(prev, this.env.head.x);
      e.screen = this.screens.take(core.look);
      e.grp.add(e.screen);
    } else {
      // el orbe alto: el de los Arcos, en turquesa, con su columna de luz hasta el suelo
      const P = this.pool.takeOrb();
      P.bodyMat.color.setHex(0x9ffff0);
      P.bodyMat.emissive.setHex(0x2ad4c0);
      P.ringMat.color.setHex(0x7ff7e0);
      P.ring2Mat.color.setHex(0xffffff);
      P.haloMat.color.setHex(0x5cf0e0);
      P.grp.scale.setScalar(1.25);
      P.grp.position.y = core.y;
      const beam = this.pool.takeBeam();
      beam.scale.y = core.y - 0.2;
      beam.position.y = (core.y - 0.2) / 2;
      e.grp.add(P.grp, beam);
      e.grp.position.x = core.x;
      e.orb = P;
      e.beam = beam;
    }
    e.grp.position.z = core.z;
    this.root.add(e.grp);
    this.stands.push(e);
  }

  private addForce(kind: ForceKind, spec: ArcSpec): ForceCore {
    const core = new ForceCore(kind, this.env, arxSpeed(this.env, this.arx), arxHard(this.env), spec), look = this.forces.take(core);
    this.leave(core.speed, core.len + core.lead);
    look.grp.position.z = core.z;
    this.root.add(look.grp);
    this.stands.push({ core, grp: look.grp, force: look });
    this.forces.step(look, core, 0, this.clock);
    return core;
  }
  private stepForce(e: StandEntry, c: ForceCore, dt: number, judging: boolean): void {
    const f = c.update(dt, this.env, judging, this.handsNow(), BEAT.now()), d = c.z + gateDist(), g = e.grp, at = this.tmp;
    g.position.set(0, 0, c.z);
    // (sale por la compuerta; por el paisaje, se levanta del camino)
    if (LANDVIEW.on) this.rise(g, d, 1.15);
    else g.visible = d > -1.45;
    this.forces.step(e.force!, c, dt, this.clock);
    if (f.level) {
      SND.power(f.level);
      haptic('left', 0.3 + 0.1 * f.level, 50);
      haptic('right', 0.3 + 0.1 * f.level, 50);
    }
    if (f.start) SND.servo(at.set(0, 1.6, c.z));
    if (f.open) {
      SND.boost(at.set(0, 1.8, c.z - 0.7));
      HOOKS.sparks(at, 16, 0x7ff7e0);
    }
    if (f.swish) SND.swing(at.set(0, f.swish === 'low' ? 0.2 : c.y, c.z + 0.6), f.swish === 'low' ? 0.8 : 1);
    if (f.beep) SND.beep(f.beep);
    if (!f.outcome) return;
    if (c.rung && f.outcome.pts) SND.bell(at.set(0, c.y, c.z), c.level);
    this.standOutcome(f.outcome);
  }

  private stepStand(e: StandEntry, dt: number, judging: boolean): void {
    const c = e.core, t = this.clock;
    if (c instanceof ForceCore) return this.stepForce(e, c, dt, judging);
    const hs = this.handsNow(), f = c.update(dt, this.env, judging, hs);
    e.grp.position.z = c.z;
    const d = c.z + gateDist(), land = LANDVIEW.on, up = land ? riseK(d) : 1;
    // (por el paisaje: el techo se alza sobre sus postes; el orbe alto crece desde las tablas; el biombo, como los arcos)
    if (land && !e.screen) e.grp.visible = d > RISE.from;
    if (land && e.roof) e.grp.scale.y = Math.max(0.01, up);
    if (land && e.orb) e.grp.scale.setScalar(Math.max(0.01, up));
    if (e.roof) {
      // (sale entero de la compuerta: cabe por su boca, y lo que queda dentro lo tapan el túnel y el marco)
      const k = Math.min(1, emergeLight(d));
      for (const m of e.roof.fields) m.material = fieldMaterial(f.danger), m.userData.fk = k; // (metiéndote en él, parpadea)
      (e.roof.lip.material as MeshBasicMaterial).color.setHex(f.danger ? 0xffffff : 0xffb0a0).multiplyScalar(0.3 + 0.7 * k);
    } else if (e.screen) {
      // (sale por el centro de la compuerta y se desliza hacia tu tercio hasta poco antes de llegarte)
      e.grp.position.x = land ? c.x : c.x * emergeScale(d, 1, 0);
      if (land) this.rise(e.grp, d, 0.5);
    }
    else if (e.orb) {
      const P = e.orb;
      P.gem.rotation.set(0.35 * Math.sin(t * 0.9), t * 1.8, 0);
      P.rings[0].rotation.set(t * 1.6, t, 0);
      P.rings[1].rotation.set(t * -1.2, t * 1.9, 0);
      P.halo.scale.setScalar(0.45 + 0.1 * Math.sin(t * 6));
    }
    if (f.whoosh) SND.pass(this.tmp.set(c.x, 1.4, c.z));
    if (f.beep) SND.beep(f.beep);
    if (f.outcome) this.standOutcome(f.outcome);
  }

  private standOutcome(o: StandOutcome): void {
    if (!o.pts) return this.obsOutcome(o);
    // el orbe alto, cogido: sus puntos, su sonido y sus destellos, y cuenta como una repetición perfecta
    const at = this.tmp.set(o.at.x, o.at.y, o.at.z);
    HOOKS.score(o.pts * arxPtsK(this.arx), false);
    if (o.sounds.length) SND.orb(at, true); // (la campana del muelle lleva su propio sonido)
    HOOKS.sparks(at, 36, 0x7ff7e0);
    HOOKS.sparks(at, 18, 0xffffff);
    haptic('left', 0.5, 70);
    haptic('right', 0.5, 70);
    HOOKS.arcRep(true);
    const ev = arxClean(this.arx, this.env);
    if (ev) this.apply(ev);
    HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
  }

  private freeStand(e: StandEntry): void {
    this.root.remove(e.grp);
    if (e.force) this.forces.give(e.force);
    if (e.screen) this.screens.give(e.screen); // (todo vuelve a su montón: comparte mallas y materiales)
    if (e.roof) this.pool.giveRoof(e.roof);
    if (e.beam) this.pool.giveBeam(e.beam);
    if (e.orb) this.pool.giveOrb(e.orb);
  }

  /** Las manos que se ven, en la arena (reutilizadas), con los puntos para coger los orbes con los dedos (`reachTouch`). */
  private readonly hsNow: { left: { x: number; y: number; z: number } | null; right: { x: number; y: number; z: number } | null; pts: { x: number; y: number; z: number }[]; n: number } = { left: null, right: null, pts: [], n: 0 };
  /** Por cada mano, sus puntos (la muñeca, las puntas de los cinco dedos y los nudillos del corazón), cuántos y cuándo se vio. */
  private readonly reachP = [0, 1].map(() => Array.from({ length: REACH_J.length + 1 }, () => ({ x: 0, y: 0, z: 0 })));
  private readonly reachN = [0, 0];
  private readonly reachSeen = [-9, -9];
  private handsNow(): typeof this.hsNow {
    const hs = this.hsNow;
    hs.left = hands.left.ok ? this.lw : null;
    hs.right = hands.right.ok ? this.rw : null;
    if (hands.left.ok) this.lw.x = hands.left.wrist.x, this.lw.y = hands.left.wrist.y, this.lw.z = hands.left.wrist.z;
    if (hands.right.ok) this.rw.x = hands.right.wrist.x, this.rw.y = hands.right.wrist.y, this.rw.z = hands.right.wrist.z;
    // (los puntos de cada mano; perdida, los últimos que se vieron durante `REACH_KEEP` s: las gafas tardan en verla)
    hs.pts.length = 0;
    for (let i = 0; i < 2; i++) {
      const h = i ? hands.right : hands.left, P = this.reachP[i];
      if (h.ok) {
        let n = 0;
        P[n].x = h.wrist.x, P[n].y = h.wrist.y, P[n++].z = h.wrist.z;
        if (h.isHand) {
          for (const j of REACH_J) if (h.J[j].ok) P[n].x = h.J[j].p.x, P[n].y = h.J[j].p.y, P[n++].z = h.J[j].p.z;
        } else if (h.tipOk) P[n].x = h.tip.x, P[n].y = h.tip.y, P[n++].z = h.tip.z;
        this.reachN[i] = n;
        this.reachSeen[i] = this.clock;
      } else if (this.clock - this.reachSeen[i] > REACH_KEEP) this.reachN[i] = 0;
      for (let k = 0; k < this.reachN[i]; k++) hs.pts.push(P[k]);
    }
    hs.n = hs.pts.length;
    return hs;
  }

  // ---------------------------------------------------------------- las armas que lanzan los robots (RepArena XR: blades.ts)

  /** Los robots se hacen en el menú, de uno en uno (y, si sus modelos tardaron en cargar, antes de la primera oleada o entre dos). */
  private makeThrowers(): void {
    if (!this.absOn && num('arcBlades') > 0) this.throwers.build();
  }

  /** Dónde se planta un robot (z, m): al fondo de la pista; por el paisaje, algo más atrás (el suelo lo trae hacia ti mientras acaba). */
  private throwZ(): number {
    return -gateDist() + (LANDVIEW.on ? 0.3 : 1.2);
  }
  /** Lo que tarda en salir lo que va detrás de un arma (s). */
  private bladeGap(q: ArcSpec): number {
    return arxWait(this.arx, this.env, Math.min(this.spawnInterval * (q.gap ?? 1), num('arcMaxGap')));
  }
  /** Un arma nueva, que soltarán dentro de `when` s: de qué lado viene (si va seguida de otra, del contrario) y cómo se esquiva. */
  private newBlade(kind: BladeKind, when: number): BladeEntry {
    const at = this.clock + when, side = dropSide(this.lastSide, at - this.lastDrop, rnd);
    this.lastSide = side;
    this.lastDrop = at;
    return { blade: new BladeCore(kind, this.env, arxHard(this.env), side), by: null, look: null, turn: new Quaternion() };
  }
  /** El tiempo de un arma que sale ahora (en `plan`): que llegue cuando llegaría lo que sale por la compuerta (con música, al compás), sin
   * atravesar lo que sale detrás (`next`, dentro de `gap` s) y con tiempo para el robot que ya viene (`by`). Devuelve lo que ha de
   * tardar en salir lo siguiente (s). */
  private planBlade(kind: BladeKind, next: ArcSpec | undefined, gap: number, by: Thrower | null): number {
    const v = arxSpeed(this.env, this.arx), H = this.env.head.z, P = this.plan, half = this.env.beatP / 2, free = !next || next.kind === 'blade', least = by ? by.drop.least : 0;
    let t = arxBeatGap(gap, this.env, '');
    // (con música, lo siguiente sale en el pulso de después)
    bladePlan(P, kind, H - this.throwZ() - TOSS_REACH, v, (H + this.env.arenaDepth - 0.9) / v, arxHard(this.env), free ? Infinity : t + half);
    if (P.hold < least) {
      P.fly = Math.max(0.6, P.fly + P.hold - least);
      P.hold = least;
    }
    if (!free) while (t + half < P.gap - 1e-3) t += half ? 2 * half : P.gap - t;
    return t;
  }

  /** Le toca a un arma: espera en la garra del robot hasta que tiene que soltarla. Devuelve lo que tarda en salir lo siguiente (s). */
  private addBlade(q: ArcSpec): number {
    const kind = q.blade as BladeKind, t = this.planBlade(kind, this.queue[0], this.bladeGap(q), this.ahead?.by ?? null), e = this.ahead ?? this.newBlade(kind, this.plan.hold);
    e.blade.time(this.plan);
    this.ahead = null;
    this.blades.push(e);
    return t;
  }

  /** A cada arma que está al caer, su robot baja del cielo a tiempo de lanzarla (thrower-drop.ts); también a la siguiente de la cola, si
   * esperar a que le toque iba a ser tarde. */
  private callThrowers(): void {
    for (const e of this.blades) if (!e.by && !e.blade.air && e.blade.hold <= DROP_LEAD) this.callThrower(e);
    const q = this.queue[0];
    if (q?.kind !== 'blade' || !bladesReady()) return;
    const eta = arxBeatEta(this.spawnT, this.env, arxSpeed(this.env, this.arx), BEAT.now());
    if (eta > DROP_LEAD) return;
    this.planBlade(q.blade as BladeKind, this.queue[1], this.bladeGap(q), null);
    const rel = eta + this.plan.hold;
    if (!this.ahead && rel > DROP_LEAD) return;
    const e = (this.ahead ??= this.newBlade(q.blade as BladeKind, rel));
    e.blade.time(this.plan);
    e.blade.hold = rel;
    if (e.by) e.by.rel = rel;
    else this.callThrower(e);
  }

  private callThrower(e: BladeEntry): void {
    const b = e.blade, rel = b.hold;
    if (rel < DROP.fallMin + DROP.quick || !this.throwers.free) return;
    // (bien por fuera de las farolas y sin meterse tras el marcador; por el paisaje, en la hierba del borde)
    const land = LANDVIEW.on, L = this.track.size.lampX, z0 = this.throwZ(), x = b.from * Math.max(L + 1, Math.min(land ? 3.4 : L + 2.1, -z0 * 0.4)), floor = land ? LAND.y : 0, posts = this.postsAt(rel, b);
    let best = -9, z = z0;
    // (donde su arma pase entre las farolas y lo que va por la pista)
    for (const d of SPOTS) {
      const h = this.throwers.hand(b.kind, x, z0 + d, head.p, floor, this.tmpB), k = b.fit(h.x, h.y, h.z, floor, posts, 8);
      if (k > best) best = k, z = z0 + d;
      if (k > 0.04) break;
    }
    e.by = this.throwers.call(b.kind, b.from, rel, x, z, head.p, land ? this.beltV : 0);
  }

  /** Lo que habrá de pie en la pista dentro de `rel` s: las farolas de su lado y lo que va detrás de esa arma (ella lo adelanta). */
  private postsAt(rel: number, b: BladeCore): BladePost[] {
    const out = this.posts, S = this.track.size, side = b.from, v = arxSpeed(this.env, this.arx), z0 = -this.env.arenaDepth + 0.9;
    out.length = 0;
    const put = (x: number, z: number, vel: number, top: number): void => {
      const P = this.postPool[out.length];
      if (!P || z < -15 || z > -1) return;
      P.x = x, P.z = z, P.v = vel, P.top = top;
      out.push(P);
    };
    if (on('arcMove') || LANDVIEW.on) for (let i = 0; i < S.lamps; i++) {
      const { z, up } = lampAt(i, this.scroll + this.beltV * rel, S);
      if (up > 0.1) put(side * S.lampX, z, this.beltV, (this.boardSide() === side ? 1 : 2.7) * up);
    }
    // (lo que llegará después que ella: de lado a lado)
    const wide = (z: number, vel: number): void => {
      for (const x of [-1.3, -0.65, 0, 0.65, 1.3]) put(x, z, vel, 2.6);
    }, tau = b.tau;
    for (const o of [...this.arcs.map((e) => e.arc), ...this.obstacles.map((e) => e.obs), ...this.stands.map((e) => e.core)]) if (!o.judged && (head.p.z - o.z) / Math.max(0.1, o.speed) > tau) wide(o.z + o.speed * rel, o.speed);
    if (this.queue.length && this.queue[0].kind !== 'blade' && this.spawnT < rel) wide(z0 + v * (rel - Math.max(0, this.spawnT)), v);
    return out;
  }

  /** La suelta: del robot, donde y como la tenga; sin robot (aún no han cargado), sale sola, creciendo, de donde la lanzaría. */
  private releaseBlade(e: BladeEntry): void {
    const b = e.blade, T = e.by, land = LANDVIEW.on, floor = land ? LAND.y : 0, posts = this.postsAt(0, b), at = this.tmp;
    if (T?.look) {
      e.look = T.look;
      T.look = null;
      at.copy(T.at);
    } else {
      e.look = takeBladeLook(b.kind);
      if (!e.look) return;
      this.root.add(e.look.grp);
      at.set(b.from * 3.6, b.kind === 'wheel' ? 2.3 : b.kind === 'spin' ? 1.45 : 0.4, this.throwZ() + TOSS_REACH);
    }
    const L = e.look;
    b.launch(at.x, at.y, at.z, floor, posts);
    L.grp.rotation.set(b.pitch, b.yaw, b.bank);
    e.turn.identity();
    if (T) {
      // (de cómo iba en la garra, lo que ya giraba en su plano sigue girando; lo demás se le va pasando)
      const Q = this.tmpQ.copy(L.grp.quaternion).multiply(bladePlane(b.kind)).invert().multiply(T.turn), a = 2 * Math.atan2(Q.y, Q.w);
      e.turn.copy(Q).multiply(this.tmpR.set(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)));
      b.turn(Math.atan2(Math.sin(a), Math.cos(a)));
    }
    L.disc.visible = true;
    SND.whoosh(at.multiplyScalar(Math.min(1, 4 / Math.max(1, at.length()))), 'throw'); // (como el robot: se oye de cerca)
  }

  private stepBlade(e: BladeEntry, dt: number, judging: boolean): void {
    const b = e.blade;
    if (!b.air) {
      b.hold -= dt;
      if (b.hold > 0) return;
      dt = Math.min(dt, -b.hold);
      this.releaseBlade(e);
    }
    const f = b.update(dt, this.env, judging), L = e.look, at = this.tmp.set(b.x, b.y, b.z), k = Math.min(1, b.t / TOSS_EASE);
    if (L) {
      L.grp.position.copy(at);
      L.grp.rotation.set(b.pitch, b.yaw, b.bank);
      L.grp.scale.setScalar(Math.max(0.001, b.size * (e.by ? 1 : k)));
      L.plane.quaternion.copy(bladePlane(b.kind));
      if (k < 1) L.plane.quaternion.multiply(this.tmpQ.identity().slerp(e.turn, 1 - k * k * (3 - 2 * k)));
      L.spin.rotation.y = b.ang;
      // (la estela, con el giro: ni recién suelta ni al caer rebotada)
      L.disc.visible = !b.hit;
      L.disc.scale.setScalar(Math.min(1, 0.35 + b.t * 3.2));
    }
    if (f.clank) {
      // (hierro contra el suelo: el bote del ancla, o al caer tras darte)
      const y = Math.max(0.03, b.y - 0.1);
      HOOKS.sparks(this.tmpB.set(b.x, y, b.z), b.hit ? 7 : 12, 0xffc27a);
      vfx().puffs(this.tmpB, 3, 0.16, 0.6, PAL.dust, 0.5, 0.35, 1.6, 0.4);
      SND.clank(at, b.hit ? 0.5 : 0.75);
    }
    if (f.whoosh) SND.pass(at);
    if (f.beep) SND.beep(f.beep);
    if (f.outcome) this.obsOutcome(f.outcome);
  }

  // ---------------------------------------------------------------- los abdominales (RepArena XR: abs.ts)

  private spawnAbs(): void {
    const spec = this.absQueue.shift() as AbsSpec, B = this.absBody;
    if (ABSX_KINDS.includes(spec.kind as AbsXKind)) return this.spawnX(spec);
    // (sin las piezas del río aún, el zigzag y la peña larga son el paso de siempre)
    if (!this.river.ready && (spec.kind === 'zig' || spec.kind === 'long')) spec.kind = 'tilt';
    const core = new AbsCore(spec.kind as AbsKind, spec.side, B, this.env, arxSpeed(this.env, this.arx), spec.hold), grp = new Group(), e: AbsEntry = { core, grp, arcs: [], zapT: 0, spec };
    core.soft = !!spec.serie && spec.serie === this.zigHit;
    const arc = (y: number, low: boolean, tilt = 0, hw = 1, z = 0): void => {
      const p = this.pool.takeArc(y, tilt, low, hw);
      p.grp.position.z = z;
      zapLines(p.lines);
      grp.add(p.grp);
      e.arcs.push(p);
    };
    if (this.river.ready) {
      // en el río, con sus piezas: la rama baja, el tronco que rueda, el paso entre rocas, la cascada y las frutas que saltan
      const Rv = this.river;
      e.river = true;
      if (spec.kind === 'beam') Rv.bridge(core.barY, core.len, grp);
      else if (spec.kind === 'wave') {
        // (la fruta, a la altura de la cabeza incorporada: se come con ella; si no, solo se rompe la racha)
        core.prize = true;
        const f = new Group();
        Rv.fruit(RIVER_FRUIT.wave[0], RIVER_FRUIT.wave[1], f);
        grp.add(f);
        e.headFruit = f;
      } else if (spec.kind === 'liana') e.ants = Rv.liana(core.lowY, grp);
      else if (spec.kind === 'tilt') Rv.rocks(core.gapAt, ABS.gapW, core.lowY, grp);
      else if (spec.kind === 'zig') Rv.window(core.gapAt, ABS.gapW, core.lowY, core.barY, grp);
      else if (spec.kind === 'long') e.rope = Rv.longRock(core.side, ABS.gapX - ABS.gapW / 2, core.lowY, core.len, core.at.x, core.at.y, grp);
      else if (spec.kind === 'tunnel') e.rolls = Rv.fall(core.barY, core.lowY, core.len, grp);
      else {
        const [name, size] = RIVER_FRUIT[spec.kind] ?? RIVER_FRUIT.reach, f = new Group();
        Rv.fruit(name, size, f);
        grp.add(f);
        e.fruit = f;
      }
    } else if (spec.kind === 'beam') for (let i = 0; i < 3; i++) arc(core.barY, false, 0, 1, (-i * core.len) / 2);
    else if (spec.kind === 'wave' || spec.kind === 'liana') arc(core.lowY, true);
    else if (spec.kind === 'tilt') {
      // el oblicuo: la reja de Arcos con su hueco a un lado (con su canto verde) y, abajo, una base de reja hasta media altura
      // (por el hueco se pasa sentado e inclinado, no tumbado)
      const W = this.pool.takeWalls(), gx = core.gapAt, half = ABS.gapW / 2, sill = createSill(ABS.gapW, core.lowY);
      setWalls(W, gx - half, gx + half);
      sill.mesh.position.x = gx;
      W.grp.add(sill.mesh);
      grp.add(W.grp);
      e.walls = W;
      e.sill = sill;
    } else if (spec.kind === 'tunnel') {
      // el túnel: la ola abajo y, arriba, cuchillas en horizontal (las hélices de Arcos) por debajo de tu cabeza sentado; sin
      // sus modelos aún, los arcos
      const B: BladeLook[] = [];
      for (let i = 0; i < 3; i++) {
        const z = (-i * core.len) / 2;
        arc(core.lowY, true, 0, 1, z);
        if (!bladesReady()) {
          arc(core.barY, false, 0, 1, z);
          continue;
        }
        for (const x of [-0.75, 0, 0.75]) {
          const L = createBladeLook('spin');
          if (!L) continue;
          L.grp.position.set(x, core.barY + 0.04, z);
          L.spin.rotation.y = (i + x) * 1.3;
          if (x < 0) L.grp.rotation.x = Math.PI; // (las de un lado giran al revés: del revés, y así también el filo va por delante)
          grp.add(L.grp);
          B.push(L);
        }
      }
      e.blades = B;
    } else {
      // los toques: un orbe (el del giro, turquesa; el de la reja y el de las rodillas, dorados)
      e.orb = this.pool.takeOrb();
      if (spec.kind === 'twist') {
        e.orb.bodyMat.color.setHex(0x7ff7e0);
        e.orb.bodyMat.emissive.setHex(0x2ad6b8);
        e.orb.haloMat.color.setHex(0x3cf0c6);
        e.orb.ringMat.color.setHex(0x7ff7e0);
      } else this.paintOrb(e.orb);
      grp.add(e.orb.grp);
    }
    // la letra de la mano junto a cada fruta de un lado (pedido del usuario: «al lado de cada fruta, indicar con I y D qué mano
    // tiene que agarrarla»): la contraria, cruzando
    const hand = absHand(spec.kind, spec.side);
    if (hand) {
      e.tag = this.hints.tag(hand);
      grp.add(e.tag);
    }
    // las sierras de la ola, tumbadas (pedido del usuario: «giran en perpendicular con el suelo y llegan frente a la cara;
    // deberían girar en paralelo al suelo, un poco por debajo de mi cabeza»): discos planos que giran como una sierra de mesa
    for (const P of e.arcs)
      for (const sw of P.saws) {
        sw.rotation.set(0, 0, 0);
        sw.scale.set(1.6, 1, 1.6);
      }
    this.frameFor(e);
    grp.position.z = core.z;
    this.root.add(grp);
    this.abs.push(e);
    this.nextAbs(spec);
  }

  /** La cabeza fantasma de los retos de esquivar (pedido del usuario: «no tengo ni idea de por dónde tengo que pasar la
   * cabeza cuando viene»; y luego, «en lugar de un recuadro verde… una cabeza de ser humano fantasmal que parpadeara
   * ligeramente»): donde tiene que pasar tu cabeza y con la postura que pide. */
  private frameFor(e: AbsEntry): void {
    const c = e.core, B = this.absBody, F = ABS.face;
    let x = 0, y = 0, z = 0.6, lean = 0;
    if (c.kind === 'beam') {
      // (tumbada bajo el puente)
      y = Math.min(B.lie, c.barY - F - 0.1);
      z = 0.3;
    } else if (c.kind === 'liana') y = Math.min(B.sit, c.lowY + ABS.lianaOver + 0.08);
    else if (c.kind === 'wave') {
      // (con la fruta a la altura de la boca y la cabeza detrás: delante, la tapaba)
      y = Math.min(B.sit, c.lowY + F + (c.prize ? 0.18 : 0.03));
      if (c.prize) z = -0.16;
    }
    else if (c.kind === 'tilt') {
      x = c.gapAt;
      y = Math.min(B.sit, c.lowY + F + 0.08);
      lean = Math.sign(c.gapAt) * 0.35;
    } else if (c.kind === 'zig') {
      x = c.gapAt;
      y = (c.lowY + c.barY) / 2;
      lean = c.side * 0.35;
    } else if (c.kind === 'long') {
      // (inclinada, por el paso, entre la peña y la liana)
      x = c.side * 0.3;
      y = Math.min(B.sit - 0.06, c.lowY + F + 0.16);
      lean = c.side * 0.4;
    } else if (c.kind === 'tunnel') {
      y = (c.lowY + F + c.barY - F) / 2;
      z = 0.3;
    } else return;
    const G = this.ghostPool.pop() ?? this.ghostKit.make();
    if (!G) return; // (su modelo aún no ha llegado)
    G.place(x, y, z, B.f(y), lean);
    G.g.userData.z = z;
    e.grp.add(G.g);
    e.ghost = G;
  }

  /** Las cabezas fantasma, hechas y compiladas en el menú, al elegir los abdominales (en cuanto llega su modelo). */
  private warmGhosts(): void {
    if (this.ghostPool.length || !this.ghostKit.ready()) return;
    for (let i = 0; i < GHOSTS; i++) this.ghostPool.push(this.ghostKit.make()!);
    warmKeep(this.ghostPool[0]!.g);
  }

  /** Los rápidos del río: se ven jugando a los abdominales (la arena y sus compuertas se apartan, y el entorno de siempre). */
  private stepRiver(dt: number): void {
    if (this.on && this.absOn && GAME.phase !== 'playing') this.warmGhosts();
    // (el río y uno de cada reto se hacen en el menú, al elegir los abdominales: hechos al empezar y al salir cada uno, daban un tirón)
    if (this.on && this.absOn && !this.river.ready && this.river.build()) for (const o of this.river.samples(Object.values(RIVER_FRUIT))) warmKeep(o);
    const want = this.on && this.absOn && GAME.phase === 'playing' && this.river.ready;
    RIVERVIEW.on = want;
    if (want) {
      // (otros modos las esconden y las devuelven, a veces en el mismo fotograma: se aparta la que se vea)
      for (const id of RIVER_HIDE) {
        const o = this.world.getSceneEntity(id)?.object3D;
        if (o?.visible) {
          o.visible = false;
          this.riverHidden.push(o);
        }
      }
    } else if (this.riverHidden.length) {
      for (const o of this.riverHidden) o.visible = true;
      this.riverHidden.length = 0;
    }
    const v = GAME.paused ? 0 : arxSpeed(this.env, this.arx) * this.flowK * (GAME.between ? 0.4 : 1);
    this.riverV = v;
    this.river.update(want, v, dt, this.clock, head.p, ABS_TINT[this.tier], this.stroke);
  }

  /** Lo que falta para el siguiente: su hueco (con la racha, menos). */
  private nextAbs(spec: AbsSpec): void {
    if (spec.secs) {
      // (el zigzag y la peña larga, a su tiempo justo; con música, en el pulso siguiente a ese tiempo)
      const P = this.env.beatP;
      this.spawnT = P ? (Math.max(1, Math.ceil(spec.secs / P - 0.15)) - 0.5) * P : spec.secs;
      return;
    }
    this.spawnT = arxBeatGap(arxWait(this.arx, this.env, Math.min(this.spawnInterval * absGap(spec) * absTempo(this.tier).gap, num('arcMaxGap') * 1.3 || 99), FEVER_ABS), this.env, '');
  }

  // ---------------------------------------------------------------- lo nuevo de los abdominales (abs-plus.ts)

  /** Un reto nuevo: la serpiente, el escudo o los bichos (si aún no hay con qué pintarlo, una viga). El escudo, que no
   * avanza con la pista, espera a llegarte cuando llegaría lo que sale ahora. */
  private spawnX(spec: AbsSpec): void {
    const B = this.absBody, E = this.env, sp = arxSpeed(E, this.arx), travel = (E.arenaDepth - 0.9) / Math.max(0.5, sp * ABS.speedK * this.flowK);
    let c: AbsChallenge | null = null;
    if (spec.kind === 'snake') {
      const S = new AbsSnake(spec.side, B, E, sp, rnd);
      if (this.xlook.takeSnake(S)) c = S;
    } else if (spec.kind === 'shield') {
      const S = new AbsShield(E, Math.max(0, travel - 1.8));
      if (this.xlook.takeShield(S)) c = S;
    } else if (spec.kind === 'bugs') {
      const G = new AbsBugs(GAME.wave >= 3 && rnd() < 0.5 ? 3 : 2, B, E, rnd);
      if (this.xlook.takeBugs(G)) c = G;
    }
    if (!c) {
      this.absQueue.unshift({ kind: 'beam', side: 1 });
      return this.spawnAbs();
    }
    this.xs.push(c);
    this.nextAbs(spec);
  }

  private stepX(c: AbsChallenge, dt: number, judging: boolean): void {
    const out = c.update(c.kind === 'snake' ? dt * this.flowK : dt, this.env, this.absBody, this.absHands, judging);
    if (c instanceof AbsSnake) this.xlook.stepSnake(c, this.clock);
    else if (c instanceof AbsShield) this.xlook.stepShield(c, dt, head.p, this.absHands);
    else if (c instanceof AbsBugs) this.xlook.stepBugs(c, dt, head.p, this.env.arenaDepth);
    if (c.beep) SND.beep(c.beep);
    if (out) this.absOutcome(out, c.kind === 'snake');
  }

  /** Cada fotograma: los abdominales contados (el remo, la carga del rayo contra los bichos), el tramo de la racha y lo deprisa
   * que va todo. */
  private stepAbsPlus(dt: number, play: boolean): void {
    const f = this.absBody.f(head.p.y);
    this.sit.step(dt, f);
    const up = this.sit.up && play;
    if (this.rowOn) this.row.step(dt, up, this.sit.fast);
    // la palada, al subir (pedido del usuario: «la remada debe notarse más y no al bajar, sino al subir»): desde tumbado, al
    // empezar a subir, el chapoteo y la vibración; mientras subes, la proa se levanta y el río corre más, tanto como la fuerza
    // (lo deprisa que subes)
    const vf = dt > 0 ? (f - this.prevF) / dt : 0;
    this.prevF = f;
    if (f < ABSX.downF) this.rowArmed = true;
    const rising = play && this.rowOn && f > ABSX.downF && f < ABSX.upF + 0.15 && vf > 0.25;
    if (rising) {
      const k = Math.min(1, Math.max(0.2, vf / 1.8));
      if (this.rowArmed) {
        this.rowArmed = false;
        SND.splash(this.tmp.set(head.p.x + 0.6, 0.1, head.p.z - 0.4));
        haptic('left', 0.3 + 0.5 * k, 70);
        haptic('right', 0.3 + 0.5 * k, 70);
      }
      this.rowPow = Math.max(this.rowPow, k);
    } else this.rowPow = Math.max(0, this.rowPow - dt * 1.6);
    this.stroke = this.rowPow;
    // el ritmo con la racha: cada tramo, su color y un aviso
    const tier = on('absBeat') ? absTier(this.arx.streak) : 0;
    if (tier > this.tier && play) {
      HOOKS.say(`¡Sube el ritmo! ×${tier + 1}`, '#' + ABS_TINT[tier].toString(16).padStart(6, '0'), 1.2);
      SND.turbo();
    }
    this.tier = tier;
    this.flowK = (this.rowOn ? this.row.v : 1) * absTempo(tier).speed;
    // los bichos: cada abdominal explosivo suelta una onda, una esfera de campo de fuerza que crece desde ti y revienta a los
    // que alcanza (pedido del usuario: «como una explosión de un campo de fuerza desde el usuario… reventando a los voladores»)
    if (up && this.bugsOn) {
      if (this.sit.fast) {
        this.xlook.blast(head.p);
        haptic('left', 0.8, 160);
        haptic('right', 0.8, 160);
      } else if (this.clock - this.slowSayT > 6) {
        this.slowSayT = this.clock;
        HOOKS.say('¡Más deprisa! El explosivo lanza la onda', '#ff8a3d', 1.4, true);
      }
    }
    const br = this.xlook.stepBlast(dt, this.clock);
    if (br > 0) for (const T of this.xlook.targets) if (T.alive && T.center(this.tmpC).distanceTo(this.xlook.blastAt) <= br) this.bugFire(T, 9);
    // el jefe, al acabar la oleada: cuando ya no queda nada por salir ni por pasar
    if (play && !this.bossDone && !this.absQueue.length && !this.abs.some((e) => !e.core.judged) && !this.xs.some((c) => !c.judged)) {
      this.bossDone = true;
      this.boss.start(GAME.wave >= nWaves() ? 3 : 2);
    }
  }

  /** Los indicadores de la izquierda: lo que llega antes (como mucho dos), o el jefe. Sin crear nada. */
  private readonly hk: [HintKey | null, HintKey | null] = [null, null];
  private readonly hs = [1, 1];
  private readonly hd = [99, 99];
  private hintPut(k: HintKey, sd: number, d: number): void {
    const K = this.hk, S = this.hs, D = this.hd;
    if (d < D[0]) {
      K[1] = K[0];
      S[1] = S[0];
      D[1] = D[0];
      K[0] = k;
      S[0] = sd;
      D[0] = d;
    } else if (d < D[1] && k !== K[0]) {
      K[1] = k;
      S[1] = sd;
      D[1] = d;
    }
  }
  private stepHints(dt: number, on: boolean): void {
    this.hk[0] = this.hk[1] = null;
    this.hd[0] = this.hd[1] = 99;
    if (on) {
      const J = this.boss, hz = head.p.z;
      if (J.on) this.hintPut(J.st === 'dizzy' ? 'boss-dizzy' : J.st === 'wind' || J.st === 'fly' ? BOSS_HINT[J.shot] : 'boss', 1, -1);
      for (const e of this.abs) {
        const c = e.core;
        if (c.judged) continue;
        const d = c.touch ? c.at.z - c.z : hz - c.z;
        if (d < 9) this.hintPut(c.kind, c.side, d);
      }
      for (const c of this.xs) if (!c.judged) this.hintPut(c.kind, (c as { side?: number }).side ?? 1, 0.5);
    }
    this.hints.update(on && GAME.phase === 'playing', dt, this.hk[0], this.hs[0], this.hk[1], this.hs[1]);
  }

  /** El jefe: lo que hace y lo que pasa. */
  private stepBoss(dt: number, play: boolean): void {
    const J = this.boss, at = this.tmp.set(0, 2, head.p.z - 7);
    J.step(dt, { x: head.p.x, y: head.p.y, strike: this.sit.up && this.sit.fast, rep: this.sit.up, playing: play }, this.absBody);
    for (const e of J.ev.splice(0)) {
      switch (e.t) {
        case 'appear':
          HOOKS.say(ABOSS_SAY.appear, '#ffd166', 2, true);
          SND.boss();
          break;
        case 'throw':
          SND.whoosh(at, 'throw');
          break;
        case 'dodge':
          this.xlook.bossDodged();
          HOOKS.score(60, true);
          HOOKS.say('¡Esquivado!', '#3cf0c6', 0.7);
          break;
        case 'burn':
          this.xlook.bossBurned(head.p);
          SND.fire(head.p);
          HOOKS.playerHit(1, true);
          this.apply(arxHit(this.arx));
          HOOKS.say(e.say, '#ff3b5c', 1.3, true);
          break;
        case 'dizzy':
          HOOKS.say(ABOSS_SAY.dizzy, '#fff27a', 1.8, true);
          break;
        case 'recover':
          HOOKS.say(ABOSS_SAY.recover, '#ffffff', 1.2);
          break;
        case 'hit':
          this.xlook.bossHurt();
          this.zapFrom(0, this.tmpB);
          this.xlook.zap(this.tmpB, this.xlook.bossAt(this.tmpC)); // (el rayo del explosivo, al jefe mareado)
          HOOKS.score(200, true);
          HOOKS.sparks(at, 30, 0xffd166);
          SND.metalHit(at, true);
          haptic('left', 0.8, 120);
          haptic('right', 0.8, 120);
          HOOKS.say(`¡Golpe! Quedan ${e.left}`, '#3cf0c6', 1.2);
          break;
        case 'down':
          HOOKS.score(500, true);
          HOOKS.sparks(at, 60, 0xffd166);
          SND.explosion(at);
          SND.trophy();
          HOOKS.say(ABOSS_SAY.down, '#ffd166', 2.2);
          break;
      }
    }
    // en el río, el jefe se planta en una roca al pie de una gran cascada, que se ve venir de lejos: sale al fondo en cuanto ya
    // no queda nada por salir y viene con el río (algo más deprisa si queda lejos) hasta su sitio; derrotado el jefe, sigue río
    // abajo y se va por detrás
    const target = head.p.z - ABOSS.dist, river = this.river.ready && RIVERVIEW.on;
    if (river && play && !this.bigFall && !this.absQueue.length && (!this.bossDone || J.on)) {
      this.bigFall = new Group();
      this.bigFallTop = this.river.bigFall(0, 0.45, this.bigFall);
      this.bigFallZ = J.on ? target - 12 : head.p.z - 48;
      this.root.add(this.bigFall);
    }
    if (this.bigFall) {
      const gone = !J.on && this.bossDone && J.st !== 'intro';
      const v = Math.max(this.riverV, 0.6), d = target - this.bigFallZ;
      if (gone || J.st === 'down') this.bigFallZ += (J.st === 'down' && J.t < 3 ? 0 : v) * dt;
      else if (d > 0) this.bigFallZ = Math.min(target, this.bigFallZ + Math.max(v, d * (J.on ? 2 : 0.18)) * dt);
      this.bigFall.position.z = this.bigFallZ;
      if (!river || this.bigFallZ > head.p.z + 14) this.dropBigFall();
    }
    this.xlook.stepBoss(J, dt, head.p, this.absBody, this.bigFall && Math.abs(this.bigFallZ - target) < 0.3 ? this.bigFallTop : 0);
  }
  private dropBigFall(): void {
    if (!this.bigFall) return;
    this.root.remove(this.bigFall);
    this.bigFall.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.material === this.river.fallMat) m.geometry.dispose();
    });
    this.bigFall = null;
  }

  // las manos para los toques (la punta del índice si se ve; si no, la muñeca; la calculada al perderla, no)
  /** De dónde sale el rayo de una mano (0, la izquierda): de la mano si se ve; si no, junto a la cara. */
  private zapFrom(i: number, out: Vector3): Vector3 {
    const h = i === 0 ? this.absHands.l : this.absHands.r;
    return h.ok ? out.set(h.x, h.y, h.z) : out.set(head.p.x + (i === 0 ? -0.18 : 0.18), head.p.y - 0.05, head.p.z - 0.25);
  }

  /** El asistente de antes de empezar: lo que subes al incorporarte (`SitCal`). La partida espera (`holding`). */
  private stepCal(dt: number): void {
    const C = this.cal;
    C.step(dt, head.p.y);
    this.calSayT -= dt;
    if (C.changed && C.st !== 'up') {
      haptic('left', 0.5, 70);
      haptic('right', 0.5, 70);
      SND.ready();
    }
    if (C.st === 'done') {
      this.calOn = false;
      this.calSession = true;
      if (!Number.isNaN(C.rise)) {
        this.absBody.reset(this.absBody.lie, C.rise);
        store(ABS_RISE, Math.round(this.absBody.rise * 100) / 100);
        HOOKS.say(`¡Listo! Subes ${Math.round(this.absBody.rise * 100)} cm`, '#3cf0c6', 2.2, true);
      } else HOOKS.say('Sigo con lo de la última vez', '#ffffff', 2, true);
      return;
    }
    if (C.changed || this.calSayT <= 0) {
      this.calSayT = 5;
      if (C.st === 'up') HOOKS.say(`Incorpórate del todo y aguanta · ${C.n + 1} de 2`, '#3cf0c6', 5.5, true);
      else HOOKS.say('¡Bien! Túmbate otra vez', '#3cf0c6', 5.5, true);
    }
  }

  /** ¿La partida espera al asistente de los abdominales? */
  holding(): boolean {
    return this.calOn && this.on && this.absOn;
  }

  private readHands(): void {
    const S = this.absHands;
    for (const [k, h] of [['l', hands.left], ['r', hands.right]] as const) {
      const o = S[k], p = h.tipOk ? h.tip : h.wrist;
      o.ok = h.ok && !h.est;
      o.x = p.x;
      o.y = p.y;
      o.z = p.z;
    }
  }

  private stepAbs(e: AbsEntry, dt: number, judging: boolean): void {
    const c = e.core, t = this.clock, out = c.update(dt, this.env, this.absBody, this.absHands, judging);
    e.grp.position.z = c.z;
    if (e.ghost) {
      // (la cabeza fantasma, mientras llega; al llegar a la tuya, fuera: de cerca ya se apaga sola)
      const d = head.p.z - c.z - (e.ghost.g.userData.z as number);
      e.ghost.g.visible = !c.judged && d > -0.1;
      e.ghost.at(d);
      this.ghostKit.tick(t);
    }
    if (e.river) {
      // (los troncos ruedan hacia ti; la fruta salta del agua, se queda a tu alcance meciéndose y, cogida, se va)
      if (e.rolls) for (const R of e.rolls) R.rotation.x += (dt * c.speed) / Math.max(0.1, R.userData.r as number);
      if (e.ants) this.river.stepAnts(e.ants, dt, t);
      if (c.kind === 'zig' || c.kind === 'long') {
        // (sale del agua, y al llegar ya está arriba)
        const u = Math.min(1, c.t / 0.8);
        e.grp.position.y = -1.9 * (1 - u) * (1 - u);
        if (c.kind === 'long' && c.judged && c.hit) {
          e.sinkT = (e.sinkT ?? 0) + dt;
          e.grp.position.y = -2.2 * Math.min(1, e.sinkT / 0.3);
          e.grp.visible = e.sinkT < 0.3;
        }
        if (c.t - dt <= 0) SND.splash(this.tmp.set(c.gapAt, 0, c.z));
      }
      if (e.rope) {
        // (la liana se enciende, y la mano lo nota, al agarrarla)
        const over = c.crossed && !c.judged && c.z > head.p.z - 0.15;
        if (over !== !!e.held) {
          e.held = over;
          this.river.lit(e.rope, over);
          if (over) haptic(c.side > 0 ? 'left' : 'right', 0.5, 90);
        }
      }
      if (e.headFruit) {
        // (la fruta, a la altura de la cabeza incorporada, meciéndose; comida, se esfuma; cerca de los ojos se encoge —y a
        // menos de 12 cm desaparece—, como lo que se coge con la cabeza en la Travesía)
        const y = c.lowY + ABS.face + 0.05 + 0.025 * Math.sin(t * 3), dz = head.p.z - c.z, dy = head.p.y - y;
        const near = Math.hypot(dz, dy, head.p.x), k = c.judged ? Math.max(0, 1 - c.waitT / 0.1) * (c.hit ? Math.min(1, Math.max(0, (near - 0.12) / 0.33)) : 0) : Math.min(1, Math.max(0, (near - 0.12) / 0.33));
        e.headFruit.position.set(0, y, 0);
        e.headFruit.rotation.y = t * 1.4;
        e.headFruit.scale.setScalar(Math.max(0.001, k));
        e.headFruit.visible = k > 0.01;
      }
      if (e.fruit) {
        const up = Math.min(1, c.t / 0.6), f = c.judged ? Math.max(0, 1 - c.waitT / 0.12) : 1;
        const y = -0.15 + (c.at.y + 0.15) * (1 - (1 - up) * (1 - up)) + Math.sin(c.t * Math.PI / 0.6) * 0.25 * (1 - up) + 0.03 * Math.sin(t * 3);
        e.fruit.position.set(c.at.x, y, 0);
        e.fruit.rotation.y = t * 1.2;
        e.fruit.scale.setScalar(Math.max(0.01, f));
        if (c.t - dt <= 0) {
          HOOKS.sparks(this.tmp.set(c.at.x, -0.1, c.z), 14, 0xbfe8ff);
          SND.splash(this.tmp);
        }
      }
    } else if (e.orb) {
      const P = e.orb, f = c.judged ? Math.max(0, 1 - c.waitT / 0.12) : Math.min(1, c.t / 0.4);
      P.grp.position.set(c.at.x, c.at.y, 0);
      P.grp.scale.setScalar(0.7 * f * (1 + 0.12 * Math.sin(t * 6))); // (a un brazo de la cara: más pequeño que el de Arcos)
      P.gem.rotation.set(0.35 * Math.sin(t * 0.9), t * 1.8, 0);
      P.rings[0].rotation.set(t * 1.6, t, 0);
      P.rings[1].rotation.set(t * -1.2, t * 1.9, 0);
    } else {
      // (aparece abriéndose y sale de la compuerta: no asoma por detrás de ella)
      const out = Math.min(c.len, Math.max(0.05, c.z + this.env.arenaDepth - 0.9));
      e.grp.scale.set(Math.min(1, c.t / 0.4), 1, c.len > 0 ? out / c.len : 1);
      e.zapT -= dt;
      const flick = (0.75 + rnd() * 0.25) * this.beatK;
      for (const P of e.arcs) {
        if (e.zapT <= 0) zapLines(P.lines);
        if (P.saws.length) for (const sw of P.saws) sw.rotation.y -= dt * 22;
        P.glowMat.opacity = Math.min(1, (c.danger ? 1 : 0.7) * flick);
        P.curtainMat.uniforms.uA.value = c.danger ? 0.32 + 0.15 * Math.sin(t * 30) : 0.18;
        P.coreMat.color.setHex(c.danger ? 0xffffff : 0xffb0a0);
      }
      if (e.zapT <= 0) e.zapT = 0.045;
      if (e.walls) for (const m of e.walls.mats) m.uniforms.uA.value = c.danger ? 0.87 + 0.13 * Math.sin(t * 30) : 1;
      if (e.blades) for (const L of e.blades) L.spin.rotation.y -= dt * 13;
    }
    if (e.tag) {
      // (la letra, junto a la fruta, hacia fuera y algo arriba; con ella se va)
      const host = e.fruit ?? e.orb?.grp, rock = c.kind === 'zig' || c.kind === 'long';
      e.tag.position.set(c.at.x + c.side * (rock ? 0.16 : 0.24), (host ? host.position.y : c.at.y) + 0.12, rock ? 0.62 : 0);
      e.tag.visible = !c.judged;
    }
    if (c.beep) SND.beep(c.beep);
    if (out && e.spec?.serie) this.zigOut(out, e.spec);
    if (out) this.absOutcome(out, !!e.orb || !!e.fruit || !!e.headFruit);
  }

  /** Una roca del zigzag: si te da, las que quedan de esa serie ya no quitan vida; entera y sin fallo, un premio. */
  private zigOut(o: AbsOutcome, s: AbsSpec): void {
    if (o.hurt) {
      this.zigHit = s.serie!;
      for (const e of this.abs) if (e.spec?.serie === s.serie) e.core.soft = true;
    }
    if (o.hurt || o.miss) this.zigMiss = true;
    if (!s.end) return;
    if (!this.zigMiss) {
      HOOKS.score(300, false);
      o.say = ['¡Zigzag limpio! +300', '#3cf0c6', 1.4, false];
    }
    this.zigMiss = false;
  }

  private absOutcome(o: AbsOutcome, touch: boolean): void {
    if (o.miss) {
      // (la diana o el orbe sin tocar: se rompe la racha, sin quitar vida)
      this.apply(arxHit(this.arx));
      if (o.say) HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
      return;
    }
    if (touch && o.rep) {
      const at = this.tmp.set(o.hitPoint.x, o.hitPoint.y, o.hitPoint.z);
      SND.orb(at, true);
      HOOKS.sparks(at, 30, 0xffd166);
      HOOKS.sparks(at, 14, 0x7ff7e0);
      haptic('left', 0.5, 80);
      haptic('right', 0.5, 80);
    }
    this.arcOutcome(o);
  }

  private freeAbs(e: AbsEntry): void {
    this.root.remove(e.grp);
    if (e.tag) e.grp.remove(e.tag); // (su letra es compartida)
    if (e.ants) this.river.freeAnts(e.ants);
    if (e.ghost) {
      e.grp.remove(e.ghost.g);
      e.ghost.g.visible = false;
      this.ghostPool.push(e.ghost);
    }
    if (e.river) {
      // (las piezas del río son de los kits: compartidas, no se tiran; solo las cortinas de agua, hechas para este reto)
      e.grp.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh && m.material === this.river.fallMat) m.geometry.dispose();
      });
      return;
    }
    if (e.orb) this.pool.giveOrb(e.orb);
    if (e.blades) for (const L of e.blades) L.grp.parent?.remove(L.grp); // (las hojas y su estela son compartidas: no se tiran)
    for (const p of e.arcs) this.pool.giveArc(p);
    if (e.sill) {
      e.sill.mesh.parent?.remove(e.sill.mesh);
      e.sill.mesh.geometry.dispose();
      e.sill.mat.dispose();
    }
    if (e.walls) this.pool.giveObs({ walls: e.walls });
  }

  // ---------------------------------------------------------------- un arco

  private stepArc(e: ArcEntry, dt: number, judging: boolean): void {
    const a = e.arc, P = e.parts, t = this.clock;
    const out = a.update(dt, this.env, judging);
    e.grp.position.z = a.z;
    if (a.spin) P.bar.rotation.z = a.tilt; // (la rueda: la barra gira mientras llega)
    const lit = this.emerge(e.grp, a.z, 1.1 * a.hw + 0.13); // (sale por la compuerta: se abre y se enciende)
    e.zapT -= dt;
    if (e.zapT <= 0) {
      e.zapT = 0.045;
      zapLines(P.lines);
      for (const s of P.ends) {
        s.scale.setScalar((0.32 + rnd() * 0.16) * Math.min(1, lit));
        s.rotation.z = rnd() * 6.28;
      }
    }
    if (P.saws.length) for (const s of P.saws) s.rotation.y -= dt * 22; // (las sierras giran)
    // la luz: más viva y más blanca cuando te va a dar; en el suelo, su resplandor
    const flick = (0.75 + rnd() * 0.25) * this.beatK, near = Math.max(0, 1 - Math.abs(head.p.z - a.z) / 4);
    P.glowMat.opacity = Math.min(1, (a.danger ? 1 : 0.7) * flick * lit);
    P.curtainMat.uniforms.uA.value = (a.danger ? 0.32 + 0.15 * Math.sin(t * 30) : 0.18) * lit;
    P.coreMat.color.setHex(a.danger ? 0xffffff : 0xffb0a0).multiplyScalar(0.12 + 0.88 * Math.min(1, lit));
    P.floorMat.uniforms.uG.value = (a.danger ? 0.62 : 0.26 + 0.14 * near) * flick * lit;
    P.curtain.userData.fk = Math.min(1, lit);
    if (P.lines[0].visible !== lit > 0.4) for (const l of P.lines) l.visible = lit > 0.4;
    if (e.side) {
      e.side.mesh.material = fieldMaterial(a.danger && a.sideBad); // (metiéndote en él, parpadea)
      e.side.mesh.userData.fk = Math.min(1, lit);
    }
    if (e.print) {
      const d = head.p.z - a.z, M = e.print.material as MeshBasicMaterial, o = a.judged ? Math.max(0, M.opacity - dt * 2) : d < 9 ? Math.min(1, (9 - d) / 2) * (0.82 + 0.18 * Math.sin(t * 9)) : 0;
      M.opacity = o;
      e.print.visible = o > 0.01;
      e.print.position.set(a.leanX + Math.sign(a.leanX) * 0.3, 0.034, head.p.z - 0.4);
    }
    if (a.beep) SND.beep(a.beep);
    if (out) this.arcOutcome(out);
  }

  private arcOutcome(o: ArcOutcome): void {
    const at = this.tmp.set(o.hitPoint.x, o.hitPoint.y, o.hitPoint.z);
    if (o.kind === 'lane') {
      if (o.say) HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
      return;
    }
    if (o.hurt) {
      HOOKS.sparks(at, 24, 0xffd0c8);
      SND.zap(at);
      HOOKS.playerHit(1, true);
      this.feel.hits++;
      this.apply(arxHit(this.arx));
      if (o.say) HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
      return;
    }
    SND.cleared(at);
    if (o.kind === 'second') {
      HOOKS.score(Math.floor(o.scoreBase * (1 + GAME.combo * 0.1)), false);
      if (o.cheer) HOOKS.say(o.cheer[0], o.cheer[1], o.cheer[2], false);
      return;
    }
    HOOKS.arcRep(o.perfect);
    const ev = arxClean(this.arx, this.env);
    if (ev) this.apply(ev);
    if (o.say) HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
    if (o.perfectSound) SND.perfect();
  }

  // ---------------------------------------------------------------- un obstáculo nuevo

  private stepObs(e: ObsEntry, dt: number, judging: boolean): void {
    const o = e.obs, f = o.update(dt, this.env, judging);
    this.stepObsLook(e, dt, f.danger);
    if (e.mace && f.whoosh) SND.pass(this.tmp.set(o.bx, o.by, o.z + o.bz));
    if (f.beep) SND.beep(f.beep);
    if (f.outcome) this.obsOutcome(f.outcome);
  }
  // cómo se ve ahora (`danger`: te va a dar)
  private stepObsLook(e: ObsEntry, dt: number, danger: boolean): void {
    const o = e.obs, t = this.clock, lit = this.emerge(e.grp, o.z, e.laser ? 1.23 : e.walls ? 1.29 : 1.3, e.mace ? o.piv + 0.2 : 0);
    e.grp.position.z = o.z;
    if (e.laser) {
      const P = e.laser, k = (danger ? 1 : 0.7) * Math.min(1, lit), w = P.floorMat.uniforms.uP.value as { x: number; w: number };
      P.beam.position.x = o.beamX;
      if (e.hum === undefined && o.z > -14) e.hum = loopSound('arco-zumbido', 1);
      e.hum?.set(this.tmp.set(o.beamX, 1.2, o.z));
      P.mat.opacity = k * (0.86 + 0.14 * rnd());
      P.coreMat.color.setHex(danger ? 0xffffff : 0xffd0d0).multiplyScalar(0.12 + 0.88 * Math.min(1, lit));
      w.x = o.beamX;
      w.w = 0.9 * k;
    } else if (e.walls) {
      setWalls(e.walls, o.wallL, o.wallR, o.ang);
      for (const m of e.walls.mats) m.uniforms.uA.value = danger ? 0.87 + 0.13 * Math.sin(t * 30) : 1;
    } else if (e.mace) {
      const M = e.mace, w = M.floorMat.uniforms.uP.value as { x: number; y: number; w: number };
      M.arm.quaternion.setFromUnitVectors(this.tmp.set(0, -1, 0), this.lw2(o.bx, o.by - o.piv, o.bz));
      M.ball.rotation.x = o.t * 0.7;
      M.glowMat.opacity = danger ? 0.75 + 0.2 * Math.sin(t * 30) : 0.25;
      w.x = o.bx;
      w.y = o.bz;
      w.w = danger ? 0.45 : 0.12;
    }
    void dt;
  }
  private readonly dir = new Vector3();
  private lw2(x: number, y: number, z: number): Vector3 {
    return this.dir.set(x, y, z).normalize();
  }

  private obsOutcome(o: ObsOutcome): void {
    const at = this.tmp.set(o.at.x, o.at.y, o.at.z);
    if (o.kind === 'lane') {
      HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
      return;
    }
    if (o.kind === 'hit') {
      HOOKS.sparks(at, 24, 0xffd0c8);
      if (o.sounds[0] === 'metalHit') SND.trip(at);
      else SND.zap(at);
      HOOKS.playerHit(1, true);
      this.feel.hits++;
      this.apply(arxHit(this.arx));
      HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
      return;
    }
    SND.cleared(at);
    HOOKS.arcRep(true);
    const ev = arxClean(this.arx, this.env);
    if (ev) this.apply(ev);
    HOOKS.say(o.say[0], o.say[1], o.say[2], o.say[3]);
    SND.perfect();
  }

  // ---------------------------------------------------------------- los orbes

  /** Toca un orbe: solo si llega en un hueco de verdad (`orbFits`): ni encima de un arco, un láser, una reja o una cuchilla,
   * ni con la oleada acabada. Si no cabe ahora, espera (al siguiente pulso, con música) hasta `ORB_SAFE` s y, si no, se pierde. */
  private tryOrb(dt: number): void {
    const speed = arxSpeed(this.env, this.arx), headZ = this.env.head.z, z0 = -this.env.arenaDepth + 0.9;
    const H = this.hz; // (dónde va cada cosa)
    H.length = 0;
    for (const e of this.arcs) H.push(e.arc);
    for (const e of this.obstacles) H.push(e.obs);
    let ri = 0;
    // (las armas vuelan a lo suyo: cuentan como un arco que llegara a su hora)
    for (const e of this.blades) if (!e.blade.judged && ri < this.bladeHz.length) {
      const R = this.bladeHz[ri++];
      R.speed = speed;
      R.z = headZ - e.blade.tau * speed;
      H.push(R);
    }
    ri = 0;
    for (const e of this.stands) {
      H.push(e.core);
      if ((e.core.kind === 'roof' || e.core instanceof ForceCore) && ri < this.roofEnds.length) {
        const R = this.roofEnds[ri++];
        R.z = e.core instanceof ForceCore ? headZ - e.core.left(headZ) * e.core.speed : e.core.z - e.core.len;
        R.speed = e.core.speed;
        H.push(R);
      }
    }
    // (el siguiente arco sale dentro de `spawnT` s; sin cola, la oleada se acaba con el último que ya va de camino)
    const nextIn = this.queue.length ? Math.max(0, this.spawnT) : -1;
    if (orbFits((headZ - z0) / Math.max(0.1, speed), H, headZ, nextIn)) {
      this.orbWait = 0;
      this.addOrb();
      return;
    }
    this.orbWait += dt;
    if (nextIn >= 0 && this.orbWait < ORB_SAFE) this.arx.orbT = 1e-4; // (otra vez en cuanto haya hueco)
    else this.orbWait = 0;
  }

  // los orbes que quedan, fuera: se esfuman con unas chispas
  private dropOrbs(): void {
    for (const e of this.orbs) {
      HOOKS.sparks(this.tmp.set(e.orb.at.x, e.orb.at.y, e.orb.at.z), 8, 0xffd166);
      this.freeOrb(e);
    }
    this.orbs.length = 0;
  }

  private addOrb(): void {
    const orb = new ArcOrbCore(this.env, arxSpeed(this.env, this.arx)), parts = this.pool.takeOrb();
    this.leave(orb.speed);
    parts.grp.position.set(orb.at.x, orb.at.y, orb.at.z);
    this.root.add(parts.grp);
    this.orbs.push({ orb, parts });
    this.paintOrb(parts);
  }
  private paintOrb(P: OrbParts): void {
    P.bodyMat.emissive.setHex(this.feverOn ? 0xff3c9a : 0xffb02a);
    P.bodyMat.color.setHex(this.feverOn ? 0xff8fcf : 0xffcf5a);
    P.ringMat.color.setHex(this.feverOn ? 0xff7fc4 : 0xffd166);
    P.haloMat.color.setHex(this.feverOn ? 0xff5cb0 : 0xffc04a);
  }

  private stepOrbs(dt: number, play: boolean): void {
    const hs = this.handsNow(); // (también con los dedos: reachTouch)
    const t = this.clock;
    for (const e of this.orbs) {
      const out = e.orb.update(dt, t, this.env, this.arx, hs, play, BEAT.now()); // (con música, cogido en el pulso vale doble)
      const P = e.parts, o = e.orb;
      P.grp.position.set(o.at.x, o.at.y, o.at.z);
      const pulse = (1 + 0.12 * Math.sin(t * 6 + o.ph)) * (LANDVIEW.on ? Math.max(0.01, riseK(o.at.z + gateDist())) : 1); // (sin compuerta, crecen al salir)
      P.grp.scale.setScalar(pulse);
      // (la gema gira y sus caras atrapan la luz; el halo late con un destello de vez en cuando)
      P.gem.rotation.set(0.35 * Math.sin(t * 0.9 + o.ph), t * 1.8 + o.ph, 0);
      const glint = Math.max(0, Math.sin(t * 2.3 + o.ph * 3)) ** 8;
      P.halo.scale.setScalar(0.38 + 0.08 * Math.sin(t * 6 + o.ph) + 0.25 * glint);
      P.haloMat.opacity = 0.6 + 0.35 * glint;
      P.rings[0].rotation.set(t * 1.6 + o.ph, t, 0);
      P.rings[1].rotation.set(t * -1.2, t * 1.9 + o.ph, 0);
      if (out) {
        HOOKS.score(out.pts, false);
        HOOKS.say(out.say[0], out.say[1], out.say[2], out.say[3]);
        if (out.cheer) HOOKS.say(out.cheer[0], out.cheer[1], out.cheer[2], false);
        // (al cogerlo, más fuerte y con más destellos: oro, blanco y turquesa, como sus aros)
        SND.orb(this.tmp.set(out.at.x, out.at.y, out.at.z), true);
        HOOKS.sparks(this.tmp, 36, this.feverOn ? 0xff7fc4 : 0xffd166);
        HOOKS.sparks(this.tmp, 18, 0xffffff);
        HOOKS.sparks(this.tmp, 14, 0x7ff7e0);
        haptic('left', 0.4, 60);
        haptic('right', 0.4, 60);
      }
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) if (!this.orbs[i].orb.alive) {
      this.freeOrb(this.orbs[i]);
      this.orbs.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- la fiebre

  private apply(ev: ArxEvent): void {
    if (ev.feverLook !== undefined) this.setFever(ev.feverLook);
    if (ev.feverStart) {
      // (de golpe: un relámpago enorme, un trueno cercano —también con música— y las dos manos que vibran)
      stormStart(STORM, Math.random);
      SND.thunder(1, true);
      haptic('left', 0.7, 260);
      haptic('right', 0.7, 260);
    }
    if (ev.cheer) HOOKS.say(ev.cheer[0], ev.cheer[1], ev.cheer[2], false);
    if (ev.pts) HOOKS.score(ev.pts, false);
    if (ev.sound === 'combo') SND.combo();
    else if (ev.sound === 'horn') SND.horn();
    else if (ev.sound === 'coins') {
      SND.coins();
      haptic('left', 0.5, 160);
      haptic('right', 0.5, 160);
    }
  }
  private setFever(on: boolean): void {
    this.feverOn = STORM.want = on; // (y con ella, la tormenta roja: src/env/storm.ts)
    GAME.ptsK = on ? 2 : 1; // (en la fiebre, los puntos valen el doble)
    for (const e of this.orbs) this.paintOrb(e.parts);
  }
  // el velo rojo de la fiebre, que sigue a su tormenta y se enciende con cada relámpago (RepArena: ARX_VEIL)
  private stepFever(): void {
    this.veilK = STORM.k;
    const o = STORM.k * (0.085 + 0.015 * Math.sin(this.clock * 5) + 0.16 * Math.min(1.6, STORM.f));
    const m = this.veil.material as MeshBasicMaterial;
    m.opacity = o;
    this.veil.visible = o > 0.004;
    this.veil.position.copy(head.p);
  }

  // ---------------------------------------------------------------- soltar

  // (todo vuelve a su montón: no se tira ni se crea nada en plena ronda)
  private freeArc(e: ArcEntry): void {
    this.pool.giveArc(e.parts);
    if (e.side) this.pool.giveSide(e.side);
    if (e.print) this.pool.givePrint(e.print);
  }
  private freeObs(e: ObsEntry): void {
    e.hum?.stop();
    this.pool.giveObs(e);
  }
  private freeOrb(e: OrbEntry): void {
    this.pool.giveOrb(e.parts);
  }
}
