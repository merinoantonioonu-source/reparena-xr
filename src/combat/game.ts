/**
 * La partida: Combate con los ejercicios de pie, como en RepArena (src/exercise/standing.ts: sentadilla, zancada, con
 * salto, con press, con elevación, swing, peso muerto, curl, curl con barra, elevación frontal y antebrazos).
 *  - Al cargar (bajar en la sentadilla, subir la pesa al hombro en el curl…) aparece la bola roja de energía, a un metro
 *    del pecho.
 *  - Aguantando en la postura más dura, la carga sube a ×2, ×3 y ×4 (cada nivel pide aguantar más; se ve también en el
 *    suelo). Lo que se hace mal sale en grande, impreso en el suelo, unos 4 s.
 *  - Al completar la repetición: la bola estalla y la carga pasa a las dos manos (un orbe en cada muñeca: uno por mano,
 *    sin acumular). Cada mano lanza el suyo con una sacudida hacia el zombi (la de RepArena, src/input/throw.ts); con
 *    «Mandos como manos», apuntando con el mando y con el gatillo. Con «El rayo va al que miras» (de serie), al zombi que
 *    llevas un momento mirando, que lleva su diana. Con la puntería automática (o con la mirada), la repetición dispara
 *    sola (al más cercano o al que miras); en el ordenador, también.
 *  - El daño, el de RepArena: 1 el rayo normal, 2 el perfecto, y la carga suma (×2: +1, ×3: +2, ×4: +4).
 *  - Un puñetazo rápido al zombi que tienes delante lo aparta y lo aturde un momento (sin quitarle vida).
 *  - Oleadas de zombis cada vez algo más rápidos; si te golpean, pierdes una vida; sin vidas, se acaba la ronda.
 */
import { shortMsg } from '../ui/short-msg.js';
import { FIT_LOG } from '../ui/fit-text.js';
import type { Lightning } from './bolt.js';
import { warmBusy, warmHook, warmSoon } from '../style/warm.js';
import {
  createSystem,
  Entity,
  Euler,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  AlwaysDepth,
  BackSide,
  Quaternion,
  Vector3,
  VisibilityState,
  type Object3D,
} from '@iwsdk/core';
import { EnemySystem, type FoeTarget } from './enemies.js';
import { GateSystem } from './gates.js';
import { ComicFx } from '../style/comic-fx.js';
import { LockLines, warmLock } from './lockline.js';
import { boltColor, Effects, POW_COL } from './fx.js';
import { Foe } from './components.js';
import { STAND_EX, standDefaults, StandingDetector, WARN_COL, type StandCfg, type StandEvent, type StandInput } from '../exercise/standing.js';
import { CALIB_LINES, IDLE, PLACE } from '../exercise/how.js';
import { FLOOR_EX, FloorDetector, floorDefaults, iwReach, type FloorCfg, type FloorInput } from '../exercise/floor.js';
import { aimForced, aimManual, deepOn, fistsOn, flyList, foes, groundList, handsFree, holdsWeights, isFloor, isSupine, isTiny, oneArm, pistolOn, skyFoes, swordSet, twoShots } from '../core/rules.js';
import { Swords, type SwordEnv } from './swords.js';
import { SWORD_HANDS } from './sword-logic.js';
import { HatchSystem, hatchFoes } from './hatch-foes.js';
import { devFoe, flyFoes, FOE_DEF, foeName, foeReady, gateFoes } from './foes.js';
import { faunaOf, legOf, PLACE_NAME, placeAt, travelsAt, type Place } from './journey.js';
import { spiceWave, type Elite } from './elite.js';
import { pickWaveEvent, WAVE_EVENT_NAME, type WaveEvent } from './wave-events.js';
import { Rewards } from './rewards.js';
import { RaceHud } from './race-hud.js';
import { RUSH_SECS } from './perks.js';
import { BoardRing } from '../ui/board-ring.js';
import { PAUSE_INFO } from '../ui/ra/menu-system.js';
import { bodyYaw, UI } from '../ui/ra/menu-core.js';
import { menuBusy } from '../ui/ra/poke.js';
import { comicOn, makePanel, type RaPanel } from '../ui/ra/kit.js';
import { drawCharge, drawGuide, drawTrophy, drawWarn, drawWave } from '../ui/info-draw.js';
import { GUIDE_H, GUIDE_TOAST_EX, GUIDE_W, guideSpot, type GuideSpot } from '../ui/guide-spot.js';
import { BOARD_PX, drawBoard, type BoardView } from '../ui/board-draw.js';
import { diagEvent } from '../core/diag.js';
import { BB } from '../core/blackbox.js';
import { PROBE, probeSide } from '../input/hand-probe.js';
import { floorOrigin, recenterPose } from './recenter.js';
import { lyingEx, placeBig, VIEW_FRAME } from '../ui/view-panels.js';
import { rectOf } from '../ui/view.js';
import { TROPHY, WAVE } from '../ui/view-slots.js';
import { BOARD_AR, BOARD_W, floorBoard, type FloorBoard, type FloorScene } from '../ui/board-spot.js';
import { blackOutHook, keepInBlack } from '../ui/black-out.js';
import { HitEdge } from '../ui/hit-edge.js';
import { lackText, PerfectRun, QUAKE_RUN, tempo, type Lack } from '../exercise/tempo.js';
import { TempoRing } from './tempo-ring.js';
import { bossWave, bucketWave, CUBS, DARE_PTS, darePlan, QUAKE_K, type Dare, type DareTold, type PlannedDare } from './tiny-dares.js';
import { bodyDir } from '../input/body-dir.js';
import { HIST_KEY, kcalOf, runRecord, summaryOf, type RunStats, type Summary } from '../core/run.js';
import { endTxt, thou } from '../core/marks.js';
import { FIT_KEY, fitAdd, type FitBook } from '../core/rankfit.js';
import { career, history, progressNow } from './career-hub.js';
import { CAMP, campBegin, campEnd, campLeave } from '../core/campaign.js';
import { dayBoard, dayLive, type DayBoard } from '../core/today.js';
import type { LiveStats } from '../core/career.js';
import { PERKS } from './perks.js';
import { fits, PACE, PACE_KEY, PaceMeter, paceRow, shotsFor, spawnPlan, type PaceRow } from './pace.js';
import { buildWave, foeTierOf, isBossWave, killPoints, rampAfter, rampK, repPoints, repTimeOf, xrFoe, type WaveEnv, type WaveSpec } from './waves.js';
import { Flight, skySpawn, type FlyGate } from './flight.js';
import { FlyerSystem } from './flyers.js';
import { ArcsSystem } from '../modes/arcs/arcs-system.js';
import { BarsSystem } from '../modes/bars/bars-system.js';
import { EnvSystem } from '../env/env-system.js';
import { STORM } from '../env/storm.js';
import { BEAT } from '../core/beat-hub.js';
import { exSongsStart, pulse, spotify } from '../services/hub.js';
import { FlowSystem } from '../modes/flow/flow-system.js';
import { TouchSystem } from '../modes/touch/touch-system.js';
import { TrekSystem } from '../modes/trek/trek-system.js';
import { MapSystem } from '../modes/trek/map/map-system.js';
import { placeText } from '../modes/trek/map/map-place.js';
import { tramoBiome, worldLenFor, worldNo, worldOf, worldStart, WORLDS, type WorldKey } from '../modes/trek/plat/worlds.js';
import { trekBoardSpot, type BoardSpot } from '../modes/trek/board-spot.js';
import { curEx } from '../ui/fields.js';
import { PLAY_MODES, playableEx } from '../core/playable.js';
import { comboId, dv, hangSecs, onSettingsChange, nLives, nWaves, RAMP_CAP, rankIdx, rankName, setSetting, store, waveReps } from '../core/settings.js';
import { EX_NAMES, EX_SHORT, MODE_NAMES, RANKS } from '../core/catalog.js';
import { gateDist, num, on, settings, str } from '../core/values.js';
import { gateSpot } from '../env/gate-look.js';
import { flyCardOf, type FlyCardIn } from '../ui/fly-card.js';
import { mapWanted, paraWanted } from '../modes/trek/map/map-key.js';
import { SND, soundState, unlockAudio } from '../audio/sound.js';
import { GAME, HOOKS, LITE, SPECIAL, TRAVEL, VIEW, WAVE_EV, type CenterInfo, type SupEnv } from '../core/state.js';
import { hands, head, headFwd, SIDES, type Side } from '../input/hand-model.js';
import { BODY, haptic } from '../input/hand-system.js';
import type { FfTarget } from '../modes/trek/fly-foes-look.js';
import type { AbsBugTarget } from '../modes/arcs/abs-plus-look.js';
import { HTH, throwCharge, throwReset, throwStep, type Charge, type ThrowEnv } from '../input/throw.js';
import { gazeLock, gazeLockReset, gazeLockStep } from '../input/gaze-lock.js';
import { PUNCH, punchReset, punchStep, type PunchTarget } from '../input/punch.js';

// Los ejercicios: los detectores de RepArena (src/exercise/standing.ts), con tus ajustes (Tu cuerpo: los recorridos de
// cada ejercicio, PERFECTA, aguante para el ×2, más por nivel y recarga profunda); se leen al empezar cada oleada (la
// dificultad creciente puede pedir bajar algo más)
const SQUAT_SPAWN_DIST = 11; // (a cuánto salen los zombis, más o menos: con lo que tardan en llegar da su velocidad)

/** Lo que suma la carga al daño (RepArena: POW_DMG): ×1 nada, ×2 +1, ×3 +2, ×4 +4. */
const POW_DMG = [0, 1, 2, 4];
// el nivel del rayo (RepArena, src/52_bolt.js: boltLevel): 1 el perfecto y, con carga, su nivel (de él salen su color y su sonido)
const boltLevel = (perfect: boolean, pow: number): number => Math.max(perfect ? 1 : 0, pow > 1 ? pow : 0);

/** Un rayo en camino (RepArena: projs): de dónde sale, a quién va, lo que hace al llegar y cuánto tarda. */
interface Proj {
  on: boolean;
  lt: Lightning | null;
  from: Vector3;
  to: Vector3;
  e: FoeTarget | null;
  dmg: number;
  perfect: boolean;
  pow: number;
  L: number;
  col: number;
  t: number;
  dur: number;
  say: boolean;
}
const mkProj = (): Proj => ({ on: false, lt: null, from: new Vector3(), to: new Vector3(), e: null, dmg: 0, perfect: false, pow: 1, L: 0, col: 0, t: 0, dur: 0.1, say: false });

// La puntería (Opciones → Rivales y armas): automática, con las manos (de serie) o con la mirada, como en RepArena: con
// la barra flexible, siempre automática (las dos manos están ocupadas); con pesas en las manos no se lanza con la mano,
// el rayo va al que miras (aimSources). Sin pistolas ni espadas todavía (PR 9)
const aimNow = (): 'auto' | 'hands' | 'gaze' => {
  const a = str('aim');
  if (aimForced() || a === 'auto') return 'auto';
  return a === 'gaze' || !handsFree() ? 'gaze' : 'hands';
};

// El panel entre oleadas: lo que dura (s) (RepArena: WIN.dur); y cada logro en grande (RepArena: TROPHY_SECS)
const WAVE_INTRO = 2.4, TROPHY_SECS = 3.6;

// Avisos en el suelo (RepArena, src/60_ui.js: warnFloor y chargeFloor)
/** Por debajo de esta altura de la cabeza (m: tumbado, en plancha), sin aviso en el suelo (lo dice el aviso breve). */
const FLOOR_WARN_MIN_Y = 0.9;
const WARN_SECS = 4;
/** El aviso de cambiar de brazo (el curl con un brazo cada vez): turquesa, que no se confunda con un fallo. */
const ALT_COL = '#3cf0c6';
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

/** El radio del fundido entre oleadas (m): por detrás del panel de la oleada (a 1,6 m), alrededor de tu cabeza. */
const VEIL_R = 1.75;

/** Lo menos que se queda una indicación en su panel (s): que dé tiempo a leerla (pedido del usuario). */
const GUIDE_SECS = 4;
/** Los modos con compuertas (de pie, el panel de indicaciones va sobre la del centro). */
const GATE_MODES = ['combat', 'touch', 'arcs'];

/** El radio de la esfera negra del final (m): de fondo, por detrás de todo lo que queda a la vista. */
const BLACK_R = 25;

/** Cómo se revienta un casco en cada ejercicio de la batalla diminuta: con una carga ×2. */
const HELM_HOW: Record<string, string> = { pushup: 'Casco: aguanta abajo (×2)', plank1: 'Casco: flexión aguantada (×2)', inchworm: 'Casco: flexión en la línea (×2)' };

export class GameSystem extends createSystem({ foes: { required: [Foe] } }, {}) {
  private fx!: Effects;
  private enemies!: EnemySystem;
  private boardP: RaPanel | null = null;
  private boardSig = '';
  private texts = new Map<string, string>();
  private boardT = 0;
  /** El borde de la vista cuando te dan (rojo) o se te escapa algo (ámbar). */
  private readonly edge = new HitEdge();
  // el ejercicio
  private st = new StandingDetector();
  private stCfg: StandCfg = standDefaults();
  private stIn!: StandInput;
  private stEvents: StandEvent[] = [];
  // los de suelo y sentado (fondos, plancha lateral, superman) y la colocación antes de empezar (RepArena: 'calib')
  private fl = new FloorDetector();
  private flCfg: FloorCfg = floorDefaults();
  private flIn!: FloorInput;
  private calibT = -1;
  private supNext = { t: 0 };
  private readonly supEnv: SupEnv = { hold: 2, up: false, time: 0, next: this.supNext, rest: 0, restMax: 5 };
  private rampLvl = 0; // (oleadas superadas: la dificultad creciente de RepArena)
  private maxAlive = 5;
  // los avisos en el suelo: lo que se hace mal (4 s) y la carga ×2-×4 mientras se aguanta
  // (lienzos como en RepArena, src/ui/info-draw.ts: antes, paneles de UIKit, con el texto saliéndose)
  private warnP!: RaPanel;
  private warnT = 0;
  private warnText = '';
  private chargeP!: RaPanel;
  private chargeT = 0;
  private chargeS = 1;
  private floorE = new Euler(0, 0, 0, 'YXZ');
  private chargePow = 0; // nivel de la carga de la bola (0: ninguna)
  /** Las flexiones: el aro de la perfecta (lo que enseña y cómo se ve) y las perfectas seguidas, que arman el terremoto. */
  private perfRing!: TempoRing;
  private readonly tp = tempo();
  private readonly perfects = new PerfectRun();
  /** Los retos de la batalla diminuta (src/combat/tiny-dares.ts): los que le quedan a la oleada, el último que salió (también de la ronda
   * anterior: no se repite), lo que falta para poder sacar otro (s) y lo que ya se ha dicho en la ronda. */
  private dares: PlannedDare[] = [];
  private lastDare: Dare | '' = '';
  private dareT = 0;
  private readonly taught = new Map<DareTold, number>();
  // el panel entre oleadas y el fundido leve detrás (una cortina oscura grande, por detrás del panel: la escena se ve)
  private waveP!: RaPanel;
  private veil!: Mesh;
  private introT = -1;
  // el marcador (el rosco, un lienzo) y los trofeos dorados
  private ring = new BoardRing();
  private ringFont = 'sans-serif';
  private msgText = '';
  private msgCol = '#3cf0c6';
  private rampNote = '';
  private rampUp = false;
  private waveDone = 0;
  private trophyP!: RaPanel;
  private trophies: { title: string; sub: string; color: string }[] = [];
  private trophyT = 0;
  private trophyCur = '';
  private readonly trophyHome = new Vector3();
  private readonly trophyHomeQ = new Quaternion();
  private trophyNear = 1;
  private waveNear = 1;
  private failBest = -1;
  // el final de la ronda: el resumen que sale tras el fundido a negro, y el tiempo de oleada (para las calorías)
  private summary: ReturnType<typeof summaryOf> | null = null;
  private outT = -1;
  private outAt = 0;
  private outK = 0;
  private black!: Mesh;
  private outVeil!: Mesh;
  /** El aviso grande del final (en el centro de la vista, encima del velo); sin él, al terminarla tú. */
  private readonly cOut: CenterInfo = { kind: 'ready', title: '', lines: [], note: null, status: null, count: '', bar: 0 };
  private outTitle = false;
  private outFade = 0.8;
  /** Dónde estalló la bola en el último disparo (de ahí sale la onda del superman con ×4). */
  private readonly obp = new Vector3();
  private workT = 0;
  private warnLog: string[] = [];
  // los premios (cartas de mejora, dorado, relámpago y cofre) y si se está descansando
  private rw!: Rewards;
  /** Tu marca: la carrera contra tu mejor ronda igual que esta (src/combat/race-hud.ts). */
  private race!: RaceHud;
  private resting = false;
  // el lanzamiento con las manos (src/input/throw.ts), la diana y lo que le pasa
  private env!: ThrowEnv;
  private locks = new LockLines();
  /** Las espadas (src/combat/swords.ts) y lo que les pasa la partida en cada fotograma. */
  private readonly swords = new Swords();
  private swEnv!: SwordEnv;
  private readonly swSides: Side[] = [];
  /** Los puños cargados: ya se ha dicho cómo se usan. */
  private fistTold = false;
  private bareTold = false; // (dicho ya que, sin los mandos, no hay espada)
  private cfx!: ComicFx;
  private gaze = new Vector3(0, 0, -1);
  // oleadas
  private queue: WaveSpec[] = [];
  private seen = new Set<string>();
  private restT = 0;
  /** La chuleta de los mandos (vuelos y parapente; pedido del usuario: «que el usuario tenga que darle a Aceptar para que
   * desaparezca el panel explicativo de los mandos, porque no da tiempo a leerlo»): sin enseñar, esperando el Aceptar o ya
   * aceptada (una vez por ronda). */
  private cardState: 'none' | 'wait' | 'ok' = 'none';
  private cardAt = 0;
  private readonly cardIn: FlyCardIn = { mode: '', exercise: '', trekFly: false, flyMap: '', flyAlt: 0, trekAuto: false, barPara: '' };
  private waveTarget = 0;
  private taken0 = 0;
  private beatK = -1;
  private wasPaused = false;
  /** Colocarte delante de las compuertas (RepArena: arenaGlideToHead): el giro y el sitio de tu espacio, de dónde a dónde, y cuánto va. */
  private glide = { t: 0, ry0: 0, x0: 0, z0: 0, ry1: 0, x1: 0, z1: 0 };
  private rcPose = { ry1: 0, x1: 0, z1: 0 };
  // los que van a salir por una compuerta que se está abriendo (a cada uno le falta «t» para salir)
  private gates: GateSystem | null = null;
  private pending = Array.from({ length: 6 }, () => ({ gate: null as Entity | null, t: 0, kind: '', boss: false, hp: 1, elite: '' as Elite | '' }));
  private fg: FlyGate = { x: 0, z: 0, ry: 0, scale: 1 };
  /** De dónde sale y dónde espera el siguiente que baja del cielo (el press de pecho). */
  private readonly sky = { start: new Vector3(), hover: new Vector3() };
  private spawnT = 0;
  /** Tu ritmo de verdad en este ejercicio: a él salen los enemigos (src/combat/pace.ts). */
  private readonly pace = new PaceMeter();
  private paceNow: PaceRow = { k: 1, d: 1, s: 1, n: 0 };
  private repT = 2.4;
  /** Lo que tarda en llegar uno en esta oleada (s; 0, no se mira: el superman, en el que esperan a que descanses). */
  private walkT = 14;
  /** El suceso de la oleada anterior (nunca dos seguidas). */
  private prevEv: WaveEvent | '' = '';
  private msgT = 0;
  private clock = 0;
  private desktopDrop = 0;
  // (en el ordenador, la Travesía: el salto con Espacio y el paso a un lado con A/D)
  private desktopHop = 0;
  private desktopSide = 0;
  /** El panel de indicaciones: lo que dice, su color, lo que le queda (s) y lo que tiene pintado. */
  private guideP!: RaPanel;
  private readonly guideS: GuideSpot = { x: 0, y: 0, z: 0, rx: 0, w: 0 };
  private guideText = '';
  private guideCol = '#ffffff';
  private guideT = 0;
  private guideIdleD = '';
  private guideTextD = '';
  private guideColD = '';
  /** Hacia dónde mira el cuerpo (src/input/body-dir.ts). */
  private readonly bodyD = new Vector3();
  /** Superman: lo que llevas tumbado sin subir el tronco (s): pasado el descanso de «Superman: descanso», pican. */
  private supRest = 0;
  /** El mundo de la Travesía en el que está el marcador (cambia en cada portal: en el risco, a la derecha). */
  private boardWorld: WorldKey = 'forest';
  private readonly boardSpotT: BoardSpot = { side: -1, x: 0, y: 0, z: 0, rx: 0, ry: 0, w: 0 };
  // temporales (sin crear objetos en cada fotograma)
  private tmpA = new Vector3();
  private projs: Proj[] = Array.from({ length: 12 }, mkProj);
  private tmpB = new Vector3();
  private tmpC = new Vector3();
  private tmpD = new Vector3();
  private ballTarget = new Vector3();
  private bodyYaw = 0;

  init(): void {
    this.enemies = this.world.getSystem(EnemySystem)!;
    warmHook(this.world.renderer, this.scene); // (precompilar antes de cada ronda: src/style/warm.ts)
    warmLock();
    this.gates = this.world.getSystem(GateSystem) ?? null;
    // los efectos (bola, rayos, chispas, la carga en las manos), la diana y el borde de la vista al recibir un golpe
    this.fx = new Effects();
    this.world.createTransformEntity(this.fx.group);
    this.world.createTransformEntity(this.locks.group);
    // las espadas (en los mandos) y su bloqueo de los golpes
    this.world.createTransformEntity(this.swords.root);
    this.enemies.block = { start: (t) => this.swords.blockStart(t), strike: (t) => this.swords.blockStrike(t) };
    this.cfx = new ComicFx();
    this.world.createTransformEntity(this.cfx.group);
    this.env = {
      on: false,
      playing: false,
      byGaze: true,
      sword: false,
      assist: 9,
      bodyFwd: GAME.fwd,
      gaze: this.gaze,
      targets: this.enemies.targets,
      fire: (side, o, d, tg, c) => ('ffId' in tg ? this.trek()?.ffFire(side, tg as FfTarget, c.dmg) : 'absBug' in tg ? this.fireBug(o, tg as AbsBugTarget, c) : this.fireFromHand(side, o, d, tg as FoeTarget, c)),
      haptic,
      say: (text, color, secs) => this.message(text, secs, color, true),
      lockShow: (e) => ('ffId' in e ? this.trek()?.ffAim(e as FfTarget) : this.locks.show(e as FoeTarget | AbsBugTarget)),
    };
    this.swEnv = {
      sides: this.swSides,
      laser: false,
      minSpeed: 1.6,
      block: true,
      standY: 1.6,
      squat: 0.3,
      playing: false,
      targets: this.enemies.targets,
      hit: (t, dmg, dir, perfect) => this.enemies.hit(t.entity, dmg, 1, this.tmpC.copy(dir).setY(0).normalize(), perfect),
      sparks: (p, n, hex, sp) => this.fx.sparks.burst(p, n, hex, sp ?? 2.4, 0.03),
      flash: (p, hex, size) => this.fx.flashes.at(p, hex, size, 0.12),
      say: (text, color, secs) => this.message(text, secs, color, true),
      blocked: () => {
        GAME.score += 100;
        GAME.combo++;
        GAME.bestCombo = Math.max(GAME.bestCombo, GAME.combo);
      },
      lock: (e) => this.locks.show(e),
      bolt: (side, o, d, tg, dmg, perfect) => this.fireFromHand(side, o, d, tg, { dmg, perfect, pow: 1 }),
    };
    this.stIn = { hands, head, fwd: new Vector3(0, 0, -1), play: false }; // (delante, en la arena: hacia las compuertas)
    this.flIn = { ...this.stIn, headQ: head.q, wave: false, iwZ: 9, standY: 1.6 };
    this.world.createTransformEntity(this.edge.mesh);
    this.perfRing = new TempoRing();
    this.world.createTransformEntity(this.perfRing.mesh);
    // los paneles (los menús, en src/ui/ra/)
    // el marcador: un lienzo como en RepArena (src/ui/board-draw.ts), opaco y siempre visible; el de UIKit de la escena,
    // escondido (sus textos se salían)
    const bo = this.world.getSceneEntity('board-panel')?.object3D;
    if (bo) bo.visible = false;
    this.boardP = makePanel(BOARD_W, BOARD_W * BOARD_AR, BOARD_PX);
    (this.boardP.mesh.material as MeshBasicMaterial).transparent = false;
    this.world.createTransformEntity(this.boardP.mesh);
    this.placeBoard(); // (también en el menú: el marcador, ya en su sitio)
    this.cleanupFuncs.push(onSettingsChange((k) => (k === 'board' || k === '*') && this.placeBoard()));
    // al salir de las gafas (con «Salir del juego» o con el botón de Meta), la ronda se acaba: se guarda lo hecho y vuelve el menú
    // principal, como en RepArena (al acabar la sesión de VR). Antes la partida seguía en la página y los enemigos te
    // mataban sin estar jugando. Al abrir el menú de las gafas (Meta), la ronda se pausa
    let vis = this.world.visibilityState.peek();
    this.cleanupFuncs.push(
      this.world.visibilityState.subscribe((v) => {
        const was = vis;
        vis = v;
        if (GAME.phase !== 'playing') return;
        if (v === VisibilityState.NonImmersive && was !== VisibilityState.NonImmersive) {
          diagEvent('fuera de las gafas: la ronda se acaba y se guarda');
          GAME.paused = false;
          HOOKS.toLobby();
        } else if (v === VisibilityState.VisibleBlurred && !GAME.paused) {
          diagEvent('menú de las gafas: la ronda se pausa');
          HOOKS.pause();
        }
      }),
    );
    // los avisos en lienzos, como en RepArena (los paneles de UIKit de la escena se quedan escondidos)
    for (const id of ['warn-panel', 'charge-panel', 'wave-panel', 'trophy-panel']) {
      const o = this.world.getSceneEntity(id)?.object3D;
      if (o) o.visible = false;
    }
    this.warnP = this.infoPanel(1.6, 0.42, 1024, 32);
    // el panel de indicaciones (src/ui/guide-spot.ts): fijo, grande, con prueba de profundidad (no tapa lo que viene)
    this.guideP = makePanel(GUIDE_W, GUIDE_H, 1400);
    this.guideP.mesh.visible = false;
    this.world.createTransformEntity(this.guideP.mesh);
    this.chargeP = this.infoPanel(1.1, 0.3, 768, 33);
    this.waveP = this.infoPanel(WAVE.w, WAVE.h, 1024, 19);
    this.trophyP = this.infoPanel(TROPHY.w, TROPHY.h, 1024, 55, 1.5);
    keepInBlack(this.trophyP.mesh); // (los logros del final, sobre el negro)
    // (una esfera alrededor de tu cabeza, por detrás del panel: oscurece todo lo de más allá sin bordes. Antes era un plano de
    // 14 × 9 m que, al girar la cabeza o tras recalibrar, se veía como una pared gris a un lado: lo grabó el usuario)
    this.veil = new Mesh(new SphereGeometry(VEIL_R, 24, 12), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, side: BackSide, toneMapped: false, fog: false }));
    this.veil.frustumCulled = false;
    this.veil.renderOrder = 10; // (antes que el panel de la oleada, que se pinta a 19: él no se oscurece)
    this.veil.userData.noInk = true;
    // el negro del final (RepArena: OUT.veil y OUT.black). Mientras funde, un velo pegado a los ojos que tapa todo (sin prueba
    // de profundidad), menos el aviso del centro («¡VICTORIA!», «DERROTA»: se pinta después, a 50). Ya en negro, del nivel
    // solo se pinta lo marcado (el resumen, tus manos, los avisos: src/ui/black-out.ts) y, de fondo, una esfera negra grande
    // que se pinta la primera (tapa el cielo)
    this.outVeil = new Mesh(new SphereGeometry(0.3, 24, 12), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: BackSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    this.outVeil.renderOrder = 40;
    this.outVeil.frustumCulled = false;
    this.outVeil.visible = false;
    this.outVeil.userData.noInk = true;
    this.world.createTransformEntity(this.outVeil);
    this.black = new Mesh(new SphereGeometry(1, 24, 12), new MeshBasicMaterial({ color: 0x000000, side: BackSide, depthFunc: AlwaysDepth, toneMapped: false, fog: false }));
    this.black.renderOrder = -5e8; // (después del cielo, que va a −1e9, y antes que todo lo demás)
    this.black.frustumCulled = false;
    this.black.visible = false;
    this.black.userData.noInk = true;
    this.black.scale.setScalar(BLACK_R);
    this.world.createTransformEntity(this.black);
    keepInBlack(this.black);
    blackOutHook(this.scene, () => this.black.parent, () => this.black.visible);
    this.veil.visible = false;
    this.world.createTransformEntity(this.veil);
    this.race = new RaceHud({
      left: () => this.raceLeft(),
      free: () => this.mapFree(),
      time: () => this.clock - GAME.startTime,
      busy: () => this.msgT > 0,
      message: (t, s, c) => this.message(t, s, c),
      trophy: (t, s, c) => this.trophy(t, s, c),
      sparks: (n, c) => this.fx.sparks.burst(this.tmpA.copy(head.p).addScaledVector(GAME.fwd, 1.2), n, c, 3, 0.04),
    });
    this.rw = new Rewards(this.world, {
      message: (t, s) => this.message(t, s),
      sparks: (p, n, c, sp) => this.fx.sparks.burst(p, n, c, sp ?? 2.4, 0.04),
      addLife: () => {
        if (!(GAME.maxLives > 0) || GAME.lives >= GAME.maxLives) return false;
        GAME.lives++;
        return true;
      },
      trophy: (t, s, c) => this.trophy(t, s, c),
      song: () => String((spotify().st as { item?: { id?: string } | null } | null)?.item?.id ?? ''),
    });
    this.enemies.slowOf = (t) => this.rw.slow(t);
    GAME.maxLives = GAME.lives = nLives(); // (las de tu rango)
    HOOKS.playerHit = (str, silent, soft) => this.onPlayerHit(str ?? 1, !!silent, !!soft);
    HOOKS.lifeUp = () => {
      if (GAME.phase !== 'playing' || !(GAME.maxLives > 0) || GAME.lives >= GAME.maxLives) return false;
      GAME.lives++;
      return true;
    };
    HOOKS.arcRep = (perfect, calm) => this.arcRep(perfect, calm);
    HOOKS.arcBetter = () => {
      GAME.perfect++;
      GAME.score += repPoints(true, GAME.combo, this.rw.ptsK(true) * GAME.ptsK) - repPoints(false, GAME.combo, this.rw.ptsK(false) * GAME.ptsK);
    };
    HOOKS.foeDown = (k, b, t) => this.onFoeDown(k, b, (t as FoeTarget | undefined) ?? null);
    HOOKS.score = (pts, combo) => {
      GAME.score += pts;
      if (combo) {
        GAME.combo++;
        GAME.bestCombo = Math.max(GAME.bestCombo, GAME.combo);
      }
    };
    HOOKS.hangSec = () => {
      GAME.reps++;
      this.waveDone++;
      HOOKS.score(10, true);
    };
    HOOKS.startRound = () => this.startRound();
    HOOKS.rigHome = () => {
      if (settings.mode === 'bars') this.recenter(false);
    };
    HOOKS.barWave = (i) => this.startWave(i);
    HOOKS.campPlay = (lv) => {
      campBegin(lv);
      this.startRound();
    };
    HOOKS.trophy = (t, s, c) => this.trophy(t, s, c);
    this.dayRefresh();
    HOOKS.endRound = () => this.endRound(false, true);
    HOOKS.toLobby = () => {
      // al menú principal en plena ronda: se guarda lo hecho (sin resumen), como en RepArena
      if (GAME.phase === 'playing') {
        this.saveRun(false, this.runStats(false));
        this.race.end(true); // (tu marca, si ya la habías superado)
        campLeave();
        GAME.phase = 'over';
        this.rw.roundEnd();
        this.enemies.vanishAll();
        this.gates?.closeAll();
        this.arcs()?.clear();
        this.touch()?.clear();
        this.flow()?.clear();
        this.bars()?.clear();
        this.trek()?.clear();
        spotify().roundEnd();
      }
      HOOKS.showMenu('');
    };
    HOOKS.recalibrate = () => {
      // volver a tomar la postura: en el suelo o sentado, otra vez quieto en ella; de pie, desde donde estás ahora
      if (FLOOR_EX.includes(settings.exercise)) {
        this.calibT = 0;
        GAME.between = true;
        this.message(PLACE[settings.exercise] ?? 'Colócate', 4);
      } else {
        this.stReset(head.p.y);
        this.recenter();
        this.message('¡Listo!', 1.5);
      }
    };
    HOOKS.say = (text, color, secs, toast = false) => {
      this.message(text, secs, color, toast);
      if (color === WARN_COL) this.floorWarn(text, color); // (lo que se hace mal, también en grande en el suelo)
    };
    HOOKS.sparks = (p, n, c) => this.fx.sparks.burst(p, n, c, 2.4, 0.04);
    // (para las pruebas en el navegador: el estado de la partida, solo para mirarlo)
    (window as unknown as { __rx: unknown }).__rx = { GAME, TRAVEL, WAVE_EV, game: this, enemies: this.enemies, Foe, career, snapshot: () => this.snapshot(), setSetting, HOOKS, spotify, sceneryOn: () => this.world.getSystem(EnvSystem)?.sceneryOn ?? false, fitLog: FIT_LOG, STORM };
    // la letra de la ×N de la bola (Bungee, para el lienzo)
    try {
      const face = new FontFace('Bungee', `url(${import.meta.env.BASE_URL}fonts/Bungee-Regular.ttf)`);
      void face
        .load()
        .then((f) => {
          document.fonts.add(f);
          this.ringFont = 'Bungee'; // (y la del rosco del marcador)
        })
        .catch(() => {});
    } catch {
      /* (sin FontFace: letra del sistema) */
    }
  }

  /** Para las pruebas: el estado de la partida en datos simples (window.__rx.snapshot()). */
  snapshot(): Record<string, unknown> {
    const foes: Record<string, unknown>[] = [];
    for (const e of this.queries.foes.entities) {
      const o = e.object3D;
      if (!o) continue;
      const ud = o.userData as { rt?: { kind: string; def: { boss?: boolean } }; fly?: { kind: string; flight: { K: { boss?: boolean } } }; hatch?: { beast: string; foe: { boss: boolean } } };
      foes.push({ kind: (ud.rt ?? ud.fly)?.kind ?? (ud.hatch ? 'h' + ud.hatch.beast : undefined), fly: !!ud.fly, hatch: !!ud.hatch, boss: !!(ud.rt?.def.boss || ud.fly?.flight.K.boss || ud.hatch?.foe.boss), state: e.getValue(Foe, 'state'), hp: e.getValue(Foe, 'hp'), x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2) });
    }
    const hc = (s: Side): number => HTH[s].c?.pow ?? 0;
    return { life: this.enemies.life.count, menu: GAME.menu, ex: settings.exercise, mode: settings.mode, warn: this.warnT > 0 ? this.warnText : '', chargeFloor: this.chargeP?.mesh.visible ? this.chargeText : '', phase: GAME.phase, wave: GAME.wave, between: GAME.between, score: GAME.score, arcs: this.arcs()?.hud() ?? null, trek: settings.mode === 'trek' ? this.trek()?.snapshot() ?? null : null, combo: GAME.combo, queue: this.queue.length, intro: this.introT >= 0, duel: VIEW.duel, center: VIEW.center?.kind ?? '', resting: this.resting, cards: this.rw?.cardsShown ?? false, perks: this.rw ? [...this.rw.perks.has] : [], rush: this.rw?.rush.on ?? false, lives: GAME.lives, reps: GAME.reps, perfect: GAME.perfect, kills: GAME.kills, charge: this.chargePow, hand: [hc('left'), hc('right')], ballOn: GAME.ballOn, sound: soundState(), air: this.world.getSystem(EnvSystem)?.air() ?? null, steam: this.gates?.steam() ?? null, head: [+GAME.head.x.toFixed(2), +GAME.head.y.toFixed(2), +GAME.head.z.toFixed(2)], foes };
  }

  // ---------------------------------------------------------------- paneles

  /** Un aviso en lienzo (w × h metros, px de ancho; ro, su orden de pintado; hd, más resolución), escondido hasta usarlo. */
  private infoPanel(w: number, h: number, px: number, ro: number, hd = 1): RaPanel {
    const p = makePanel(w, h, px, { depthTest: false, hd });
    p.mesh.renderOrder = ro;
    p.mesh.visible = false;
    this.world.createTransformEntity(p.mesh);
    return p;
  }

  // Lo que pasa ahora, en el hueco del marcador (RepArena: cheer; las celebraciones van solo al marcador)
  // Lo que pide hacer algo ya (toast) sale delante, en la vista; las celebraciones, solo en el marcador (con «Avisos breves
  // en la vista» apagado, todo al marcador)
  private message(text: string, secs = 2.5, color = '#3cf0c6', toast = false): void {
    text = shortMsg(text); // (cortos: pedido del usuario; src/ui/short-msg.ts)
    if (toast && on('toasts') && GAME.phase === 'playing') {
      // (lo que pide hacer algo ya, en el panel de indicaciones, donde da tiempo a leerlo; tumbado, en el aviso breve, que
      // sale en el suelo bajo la cara; con el marcador sobre las compuertas, en su hueco de mensajes)
      const g = this.guideAt();
      if (g) {
        this.guideShow(text, color, Math.max(secs, GUIDE_SECS));
        return;
      }
      if (!(str('board') === 'gate' && !lyingEx() && GATE_MODES.includes(settings.mode)) || GUIDE_TOAST_EX.includes(settings.exercise)) {
        HOOKS.toast(text, color, secs);
        return;
      }
      secs = Math.max(secs, GUIDE_SECS);
    }
    this.msgText = text;
    this.msgCol = color;
    this.msgT = secs;
    this.boardT = 0;
  }

  // ---------------------------------------------------------------- el panel de indicaciones

  /** Dónde va ahora el panel de indicaciones (null: no hay; ver src/ui/guide-spot.ts). */
  private guideAt(): GuideSpot | null {
    return guideSpot(settings.mode, lyingEx() || VIEW.prone, str('board'), -gateDist(), this.guideS, settings.exercise, settings.mode === 'trek' ? (this.trek()?.wallAhead() ?? Infinity) : Infinity);
  }

  private guideShow(text: string, color: string, secs: number): void {
    this.guideText = text;
    this.guideCol = color;
    this.guideT = secs;
  }

  // Lo de arriba del panel: lo que hay que hacer en ese ejercicio (en la Travesía, según la forma)
  private guideIdle(): string {
    const ex = settings.exercise;
    const RS = settings.mode === 'trek' && this.trek()?.runner.standMap ? this.mapFly()?.roof : null;
    if (RS?.grounded) return RS.phase === 'go' ? 'Salta para despegar' : RS.kind === 'push' ? `Repostaje: al suelo, ${RS.of} flexiones` : RS.kind === 'burpee' ? `Repostaje: ${RS.of} burpees` : `Repostaje: ${RS.of} sentadillas con salto`;
    if (settings.mode === 'flow') return ex === 'flowtai' ? 'Sigue tu cinta con cada mano' : 'Golpea las dianas de tu color';
    if (settings.mode === 'trek' && this.trek()?.runner.standMap) return ex === 'lunge' ? 'Sube y baja con el cuerpo · tronco a un lado, viras' : 'De esquiador: recto · de pie, subes · agachado, bajas';
    if (settings.mode === 'trek' && ex === 'pushup' && num('trekFly')) return num('flyBoard') ? 'Vuela: inclina la tabla; cada flexión, un aletazo' : 'Vuela: escórate; cada flexión, un aletazo';
    if (settings.mode === 'trek') return ex === 'pushup' ? (num('trekAuto') ? 'Esquiva con el cuerpo, en plancha' : 'Cada flexión te empuja') : ex === 'lunge' ? (num('trekAuto') ? 'Esquiva con el cuerpo, en zancada' : 'Cada bajada te empuja') : 'Cada repetición te empuja';
    if (settings.mode === 'combat') return this.idleText(ex);
    return '';
  }

  private stepGuide(dt: number): void {
    const o = this.guideP.mesh, g = GAME.phase === 'playing' && GAME.menu === 'none' && !GAME.paused && !VIEW.duel && this.calibT < 0 ? this.guideAt() : null;
    this.guideT = Math.max(0, this.guideT - dt);
    if (!g) {
      o.visible = false;
      return;
    }
    const idle = this.guideIdle(), text = this.guideT > 0 ? this.guideText : '';
    if (idle !== this.guideIdleD || text !== this.guideTextD || this.guideCol !== this.guideColD) {
      // (se repinta solo si cambia lo que enseña)
      drawGuide(this.guideP.ctx, this.guideP.W, this.guideP.H, idle, text, this.guideCol);
      this.guideP.tex.needsUpdate = true;
      this.guideIdleD = idle;
      this.guideTextD = text;
      this.guideColD = this.guideCol;
    }
    o.visible = !!(idle || text);
    o.position.set(g.x, g.y, g.z);
    o.rotation.set(-g.rx, 0, 0);
    o.scale.setScalar(g.w / GUIDE_W);
  }

  // ---------------------------------------------------------------- avisos en el suelo

  // Lo que estás haciendo mal se escribe en grande en el suelo, delante, durante 4 s (RepArena: warnFloor): más lejos
  // cuanto más alta la cabeza, tumbado y legible desde donde estás. Cada aviso nuevo sale delante; luego se queda quieto
  private floorWarn(text: string, color = WARN_COL, log = true): void {
    text = shortMsg(text);
    if (log && this.warnLog[this.warnLog.length - 1] !== text) this.warnLog.push(text); // (los últimos fallos, para la pausa)
    if (this.warnLog.length > 8) this.warnLog.shift();
    // (tumbado o en plancha, el suelo está a un palmo de la cara: el aviso del suelo lo tapaba todo —el menú, los enemigos, el
    // marcador—; ahí basta el aviso breve de la vista, que se aparta de todo eso. Pedido del usuario)
    if (head.p.y < FLOOR_WARN_MIN_Y) return;
    // (en Barras, colgado de pie o echado bajo ellas, el suelo no se ve —y en la cuerda y en el parapente no hay—: basta el aviso
    // breve; salían los dos, uno encima del otro; docs/ERGONOMIA.md, C3)
    if (settings.mode === 'bars') return;
    const p = this.warnP, o = p.mesh;
    if (text === this.warnText && this.warnT > 1) {
      this.warnT = WARN_SECS;
      return;
    }
    this.warnText = text;
    this.warnT = WARN_SECS;
    drawWarn(p.ctx, p.W, p.H, text, color); // (en una o dos líneas, lo más grande que quepa)
    p.tex.needsUpdate = true;
    // (de tamaño medio: antes medía lo que la distancia y llenaba la vista; pedido del usuario)
    const d = clamp(head.p.y * 1.1, 0.5, 2.1);
    this.layFlat(o, d, 0.02, clamp(d * 0.5, 0.3, 1.0));
    o.visible = true;
  }

  // Aguantando abajo (o arriba en el curl) el disparo se carga: ×2, ×3, ×4. Agachado lo que ves es el suelo, así que la carga
  // se escribe ahí, más cerca que los avisos y latiendo con su color; a ×4 dice «¡ARRIBA!» (RepArena: chargeFloor)
  private chargeText = '';
  private chargeCol = '';
  private chargeFloor(text: string, color: string): void {
    const p = this.chargeP, o = p.mesh;
    if (this.chargeText !== text || this.chargeCol !== color) {
      drawCharge(p.ctx, p.W, p.H, text, color);
      p.tex.needsUpdate = true;
      this.chargeCol = color;
    }
    this.chargeText = text;
    // (a unos 42° bajo los ojos: antes, a 53°, quedaba en el borde de abajo de la vista, cortada, en cuanto mirabas al frente. En plancha
    // y tumbado, más cerca que la bola: delante de ella, no debajo; y siempre igual de grande a la vista)
    const h = head.p.y, d = h < 0.75 ? clamp(this.ballD() - 0.17, 0.16, 0.4) : Math.min(1.7, h * 1.12);
    this.chargeS = Math.hypot(d, h) * 0.47;
    this.layFlat(o, d, 0.03, this.chargeS);
    this.chargeT = 0;
    o.visible = true;
  }

  // tumbado en el suelo a d metros por delante del cuerpo, con lo de arriba del texto hacia delante (se lee desde aquí)
  private layFlat(o: { position: Vector3; quaternion: { setFromEuler(e: Euler): unknown }; scale: Vector3 }, d: number, y: number, s: number): void {
    const f = GAME.fwd;
    o.position.set(head.p.x + f.x * d, y, head.p.z + f.z * d);
    this.floorE.set(-Math.PI / 2, Math.atan2(-f.x, -f.z), 0);
    o.quaternion.setFromEuler(this.floorE);
    o.scale.setScalar(s);
  }

  private stepFloor(dt: number): void {
    // (con un menú abierto, nada de lo del suelo: el menú tiene que verse entero; pedido del usuario)
    const playing = GAME.phase === 'playing' && GAME.menu === 'none', w = this.warnP.mesh, c = this.chargeP.mesh;
    if (w?.visible) {
      this.warnT -= dt;
      if (this.warnT <= 0 || !playing) {
        w.visible = false;
        this.warnText = '';
      }
    }
    if (c?.visible) {
      if (!playing || this.chargePow < 2) {
        c.visible = false;
        this.chargeText = '';
      } else {
        this.chargeT += dt;
        c.scale.setScalar(this.chargeS * (1 + 0.06 * Math.max(0, Math.sin(this.chargeT * 9)) + 0.25 * Math.max(0, 1 - this.chargeT * 5))); // (sale con un golpe y late)
      }
    }
  }

  // El marcador (diseño C de RepArena: drawBoard, src/ui/board-draw.ts), cuatro veces por segundo; el lienzo se pinta solo si
  // cambia algo de lo que enseña
  private refreshBoard(): void {
    const B = this.boardP;
    if (!B) return;
    const N = nWaves(), playing = GAME.phase === 'playing', rush = this.rw?.rush;
    const teal = '#3cf0c6', gold = '#ffd166', minus = (t: string): string => t.replace(/−/g, '-');
    const t = playing ? Math.max(0, this.clock - GAME.startTime) : 0, d = new Date(), hr = pulse().board();
    // el rosco: fuera, la oleada (en el descanso, la cuenta atrás) con la muesca de tu marca; dentro, la racha
    let k = this.waveTarget ? Math.min(1, this.waveDone / this.waveTarget) : 0;
    if (this.resting && num('rest') > 0) k = Math.max(0, Math.min(1, 1 - this.restT / num('rest')));
    const run = playing && !this.resting && !!this.waveTarget;
    const ringNew = this.ring.draw({ k: playing ? k : 0, notch: run ? this.race.notch(k) : -1, ahead: run && k > 0 && this.race.ahead(), combo: GAME.combo, gold: !!rush?.on, big: String(GAME.reps) }, this.ringFont);
    // (cómo vas frente a tu marca, en su color: en una línea libre o, en corto, detrás de la que diga otra cosa)
    const rc = playing ? this.race.line() : null;
    let raceAt = -1;
    // a la derecha, un solo hueco para lo que pasa ahora (lo más importante)
    let msg = '', col = teal, fever = -1;
    const lines = ['', '', ''];
    if (!playing) {
      msg = this.msgT > 0 ? this.msgText : 'PULSA EMPEZAR';
      lines[0] = `${MODE_NAMES[settings.mode] ?? ''} · ${EX_NAMES[settings.exercise] ?? ''}`;
    } else if (this.resting) {
      const waits = this.restT <= 0 && this.rw.waits();
      msg = waits ? 'ELIGE MEJORA' : `DESCANSO ${Math.max(0, Math.ceil(this.restT))}`;
      col = waits ? gold : teal;
      lines[0] = `Siguiente: ${waveReps(GAME.wave)} repeticiones${this.rampNote ? (this.rampUp ? ' · un poco más difícil' : ' · igual') : ''}`;
      const D = this.dayNow(), goal = num('goalMin');
      if (rc) raceAt = 1;
      else if (D.best) lines[1] = `Tu mejor día: ${D.best}`;
      lines[2] = `Hoy: ${Math.floor(D.time / 60)} de ${goal} min${D.time >= goal * 60 ? ' ✓' : ''}`;
    } else if (!GAME.wave && this.restT > 0) {
      msg = String(Math.max(1, Math.ceil(this.restT)));
      col = gold;
    } else if (this.msgT > 0) {
      msg = this.msgText;
      col = this.msgCol;
    } else if (rush?.on) {
      msg = '¡RELÁMPAGO! ×2';
      col = gold;
    }
    if (playing && !this.resting) {
      if (settings.mode === 'arcs') {
        // Arcos: metros, racha y cómo vas frente a tu marca; sin avisos de lo que viene
        const h = this.arcs()?.hud();
        if (h) {
          lines[0] = `${Math.floor(h.dist)} m · racha ${h.streak}${h.bpm ? ` · ${String.fromCodePoint(0x266a)} ${h.bpm}` : ''}`; // (al compás: la nota y su ritmo, como en RepArena)
          raceAt = 1;
          // (la fiebre es un rato: lo que le queda, en segundos y en la mecha del borde, como el relámpago)
          lines[2] = h.fever ? `Fiebre: ${Math.max(1, Math.ceil(h.feverT))} s` : h.got ? `Orbes: ${h.got}` : '';
          if (h.fever) fever = h.feverK;
          if (!msg && h.fever) { msg = '¡FIEBRE! ×2'; col = '#ff4a5a'; }
        }
      } else if (settings.mode === 'trek') {
        // Travesía: metros y velocidad (y el turbo) y lo que falta hasta el cofre del tramo
        const h = this.trek()?.hud(), M = this.mapFly()?.hud();
        if (M) {
          // sobre el mapa: la ciudad, la velocidad y la altura, el aro que viene y la energía de las frutas (nada de mundos ni doradas)
          const far = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`);
          lines[0] = `${M.city} · ${Math.round(M.kmh)} km/h · a ${far(M.agl)} del suelo`;
          // (con ruta, el aro que viene; desde un lugar cualquiera, por dónde vas)
          lines[1] = M.next ? `Aro: ${M.next} · ${far(M.dist)}${Math.abs(M.dy) > 25 ? ` · ${M.dy > 0 ? 'sube' : 'baja'} ${far(Math.abs(M.dy))}` : ''}` : placeText(M.lat, M.lon);
          // (en la Travesía, la energía de las frutas; llena, el turbo)
          const en = M.fruity ? (M.turbo > 0 ? ` · ¡TURBO! ${Math.ceil(M.turbo)} s` : ` · Energía ${Math.round(M.energy * 100)} %`) : '';
          lines[2] = `Marcha ${Math.round(M.gear)}${M.next ? ` · Aros: ${M.got}` : ''}${en}`;
          // (de pie: el combustible y, cuando hace falta, el helipuerto o la tanda)
          if (M.fuel >= 0) {
            lines[2] = `Marcha ${Math.round(M.gear)} · Combustible ${Math.round(M.fuel * 100)} %${en}`;
            if (M.roof) lines[1] = M.roof;
          }
        } else if (h) {
          lines[0] = `${Math.floor(h.dist)} m · ${h.kmh.toFixed(1).replace('.', ',')} km/h${h.turbo ? ' · TURBO' : ''}`;
          lines[1] = (h.stop === 'chest' ? `Tramo ${h.tramo + 1}: ¡cofre!` : h.boss ? `Tramo ${h.tramo + 1}: ¡jefe! Le quedan ${h.boss}` : `Tramo ${h.tramo + 1}: faltan ${Math.ceil(h.left)} m`) + (h.goldOf ? ` · ★ ${h.gold}/${h.goldOf}` : '');
          // la energía de las frutas (llena: supervelocidad) y, detrás, cómo vas frente a tu marca
          lines[2] = h.superT > 0 ? `¡SUPERVELOCIDAD! ${Math.ceil(h.superT)} s` : `Energía ${Math.round(h.energy * 100)} %`;
          raceAt = 2;
          if (!msg && h.turbo) { msg = '¡TURBO! ×2'; col = '#c8ff3a'; }
        }
      } else if (settings.mode === 'bars') {
        // Barras: lo que queda por reventar o los segundos colgado
        const h = this.bars()?.hud();
        const M = h && h.paraLeft !== null ? this.mapFly()?.hud() : null;
        if (h && h.paraSky) {
          // el combate en el parapente: lo que queda por derribar (o el jefe), lo que corres y la altura
          const K = h.paraSky;
          lines[0] = h.mount ? 'Parapente: a las paralelas' : K.boss !== null ? `Dragón: le quedan ${K.boss}` : `Quedan ${h.paraLeft}`;
          lines[1] = `${Math.round(K.kmh)} km/h · a ${Math.round(K.alt)} m`;
          lines[2] = K.kills ? `Derribados: ${K.kills}` : 'Cada remo, un disparo';
          if (K.kills) raceAt = 2;
        } else if (h && h.paraLeft !== null) {
          // el parapente sobre el mapa: los remos que faltan y, del vuelo, la velocidad, la altura y el aro (o por dónde vas)
          const far = (m: number): string => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`);
          lines[0] = h.mount ? 'Parapente: a las paralelas' : `Remos: faltan ${h.paraLeft}`;
          if (M) {
            lines[1] = `${Math.round(M.kmh)} km/h · a ${far(M.agl)} del suelo${M.vs < -3 ? ` · bajas ${Math.round(-M.vs)} m/s` : ''}`;
            lines[2] = M.next ? `Aro: ${M.next} · ${far(M.dist)}${Math.abs(M.dy) > 25 ? ` · ${M.dy > 0 ? 'sube' : 'baja'} ${far(Math.abs(M.dy))}` : ''}` : placeText(M.lat, M.lon);
          }
        } else if (h) lines[0] = settings.exercise === 'hang' ? `Colgado ${Math.floor(h.hold)} de ${Math.round(h.need)} s` : h.bossLeft !== null ? `${h.bossName}: le quedan ${h.bossLeft}` : h.ropeLeft !== null ? `Faltan ${h.ropeLeft} m${h.turbo ? ' · TURBO ×2' : ''}` : `Quedan ${h.left}`;
        if (!M && !h?.paraSky) raceAt = 1;
      } else if (settings.mode === 'flow') {
        // Flow: la racha y su multiplicador, lo roto y lo perdido (y, en el taichí, la figura)
        const h = this.flow()?.hud();
        if (h) {
          // (en el taichí, sin racha ni multiplicador: la figura y los pasos que fluyen)
          lines[0] = h.bat ? `Racha ${h.combo} · ×${h.mult}` : h.move || 'Taichí';
          lines[1] = h.bat ? h.move || `Rotas ${h.hits} · Perdidas ${h.misses}` : `Pasos ${h.hits}`;
          raceAt = 2; // (en el taichí, sin carrera: no hay nada que ganar)
        }
      } else if (settings.mode === 'touch') {
        // Toques: cuántos quedan y de dónde vienen (la ayuda de cada tipo la dan los avisos al fallar)
        const h = this.touch()?.hud();
        if (h) lines[0] = `Quedan ${h.left}`;
        raceAt = 1;
      } else {
        raceAt = 1;
        lines[2] = this.idleText(this.stCfg.ex);
      }
    }
    const v: BoardView = {
      playing,
      comic: comicOn(),
      waves: N,
      wave: GAME.wave,
      resting: this.resting,
      score: GAME.score,
      rush: !!rush?.on || fever >= 0,
      rushLeft: rush?.on ? rush.left / RUSH_SECS : Math.max(0, fever),
      rushCol: rush?.on ? '' : '#ff4a5a',
      lives: GAME.maxLives,
      livesLeft: GAME.lives,
      train: `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
      clock: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`,
      hr: hr ? { bpm: hr.bpm, col: hr.col } : null,
      ring: this.ring.canvas,
      msg: minus(msg),
      msgCol: col,
      lines: lines.map(minus),
      line0Gold: this.rampUp && this.resting,
      race: rc && raceAt >= 0 ? { at: raceAt, text: lines[raceAt] ? rc.short : rc.text, col: rc.col } : null,
      rank: rankName().toUpperCase(),
      rankIdx: rankIdx(),
    };
    // (la mecha, a saltos de un 2 %: si no, se repintaría en cada vuelta)
    const sig = JSON.stringify({ ...v, ring: null, rushLeft: Math.round(v.rushLeft * 50) });
    if (sig === this.boardSig && !ringNew) return;
    this.boardSig = sig;
    drawBoard(B.ctx, B.W, B.H, v);
    B.tex.needsUpdate = true;
  }

  // A un lado, por fuera de las compuertas (Entorno → «Marcador»: a la izquierda —de serie— o a la derecha)
  private placeBoard(): void {
    const o = this.boardP?.mesh;
    if (!o) return;
    const hs = this.world.getSystem(HatchSystem), mode = str('board'), ex = settings.exercise, playing = GAME.phase === 'playing' || this.calibT >= 0;
    // en el suelo, donde cae la vista en cada postura (src/ui/board-spot.ts): en la batalla diminuta, delante de tus manos (sólido
    // para los bichos), esté donde esté puesto el marcador; en los demás, salvo que lo quieras sobre las compuertas. El mundo ya
    // está colocado contigo en el centro, mirando a −Z
    const scene: FloorScene | null = hs?.on ? 'tiny'
      : !playing || mode === 'gate' ? null
      : settings.mode === 'combat' && (ex === 'splank' || ex === 'superman') ? ex
      : skyFoes() ? 'sky'
      : isSupine() ? 'supine'
      : settings.mode === 'touch' && isFloor() ? 'touch' // (en plancha, a un lado no se veía)
      : null;
    if (scene) {
      const b = floorBoard(scene, this.floorB), at = scene === 'tiny' ? hs!.origin : null;
      o.position.set(b.x + (at?.x ?? 0), b.y, b.z + (at?.z ?? 0));
      o.rotation.set(b.rx, 0, 0);
      o.scale.setScalar(b.w / BOARD_W);
      this.boardSpot(o, b.w / 2);
      return;
    }
    if (settings.mode === 'trek' && mode !== 'gate') {
      // en la Travesía, en el lado despejado y más alto (elegido por el usuario: el paisaje lo atravesaba; en el risco quedaba
      // dentro de la pared): src/modes/trek/board-spot.ts
      const b = trekBoardSpot(this.boardWorld, mode, this.boardSpotT);
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(b.rx, b.ry, 0, 'YXZ');
      o.scale.setScalar(b.w / BOARD_W);
      this.boardSpot(o, b.w / 2);
      return;
    }
    // como en RepArena (src/30_env.js: layoutArena): a un lado, flotando, por delante (a unos 50° y 5 m), grande, justo por fuera de la compuerta de ese lado (no tapa lo que sale de ella), girado hacia ti y algo inclinado;
    // «Compuertas»: encima de la del centro, enorme, para leerlo de lejos
    const side = mode === 'right' ? 1 : -1, D = gateDist(), sp = gateSpot(2, D).x; // (las compuertas, donde estén: de serie, a 11 m y 4,62 m de lado)
    if (mode === 'gate') {
      const W = Math.min(4.2, Math.max(1.8, D * 0.36)) * 3, H = W * 0.445, yc = 4.75 + H / 2;
      o.position.set(0, yc, -D - 0.35);
      o.rotation.set(Math.atan((yc - 1.6) / D) * 0.8, 0, 0, 'YXZ');
      o.scale.setScalar(W / BOARD_W);
      if (playing && ex === 'hang') this.boardToBar(o); // (en el bosque de noche no hay compuertas)
      this.boardSpot(o, W / 2);
      return;
    }
    // (RepArena XR: 3,2 m de ancho, no 4,2, para que quepa más cerca del frente —a unos 48°, no 53-69°— sin tapar la compuerta
    // de ese lado: se lee girando menos la cabeza; docs/ERGONOMIA.md, C4)
    const R = 5.0, W = 3.2, yc = 2.15, edge = Math.atan((sp + 1.3) / D), a = Math.min(1.2, Math.max(0.75, edge + Math.atan(W / 2 / R) + 0.03));
    const cx = side * R * Math.sin(a), cz = -R * Math.cos(a);
    o.position.set(cx, yc, cz);
    o.rotation.set(Math.atan((yc - 1.6) / R) * 0.8, Math.atan2(-cx, -cz), 0, 'YXZ');
    o.scale.setScalar(W / BOARD_W);
    if (playing) this.boardToBar(o);
    this.boardSpot(o, W / 2);
  }
  private readonly floorB: FloorBoard = { x: 0, y: 0, z: 0, rx: 0, w: 1 };

  // En Barras, «delante» es hacia donde miras colgado: el mundo no se recoloca (el aparato está en tu habitación) y, según cómo esté
  // puesto, el marcador podía quedarte a la espalda. Va con el aparato (y lo sigue si se mueve: `followBar`)
  private boardToBar(o: Object3D): void {
    const F = this.bars()?.front(this.barNow);
    if (!F) return;
    const c = Math.cos(F.yaw), s = Math.sin(F.yaw), { x, z } = o.position;
    o.position.x = F.x + x * c + z * s;
    o.position.z = F.z - x * s + z * c;
    o.rotation.y += F.yaw;
  }
  private readonly barNow = { x: 0, z: 0, yaw: 0 };
  private readonly barWas = { x: 0, z: 0, yaw: 0, on: false };
  private followBar(): void {
    const F = GAME.phase === 'playing' ? this.bars()?.front(this.barNow) : null, W = this.barWas;
    if (!F ? !W.on : W.on && Math.hypot(F.x - W.x, F.z - W.z) < 0.25 && Math.abs(Math.atan2(Math.sin(F.yaw - W.yaw), Math.cos(F.yaw - W.yaw))) < 0.12) return;
    W.on = !!F;
    if (F) Object.assign(W, F);
    this.placeBoard();
  }

  /** Dónde queda el marcador, para que los avisos de la vista no lo tapen (ni los voladores se escondan detrás). */
  private boardSpot(o: Object3D, r: number): void {
    rectOf(o, BOARD_W, BOARD_W * BOARD_AR, VIEW.board);
    VIEW.board.r = r;
    VIEW.board.on = true;
  }

  // Los logros importantes, en grande y dorados (RepArena: trophy), uno tras otro: arriba, por encima de lo que llega
  trophy(title: string, sub = '', color = '#ffd166'): void {
    if (this.trophies.length < 6 && !this.trophies.some((o) => o.title === title) && this.trophyCur !== title) this.trophies.push({ title, sub, color });
  }

  private stepTrophy(dt: number): void {
    const p = this.trophyP, o = p.mesh;
    if (this.trophyT <= 0) {
      const q = this.trophies.shift();
      if (!q) {
        o.visible = false;
        VIEW.trophy.on = false;
        this.trophyCur = '';
        return;
      }
      this.trophyCur = q.title;
      drawTrophy(p.ctx, p.W, p.H, q.title, q.sub, q.color);
      p.tex.needsUpdate = true;
      this.trophyT = TROPHY_SECS;
      // arriba (no tapa lo que llega, ni el panel entre oleadas, que va justo debajo), quieto y derecho como los demás avisos
      // de la vista; echado, donde se lee en esa postura (src/ui/view-slots.ts)
      this.trophyNear = placeBig('trophy', this.trophyHome, this.trophyHomeQ);
      o.visible = true;
      SND.trophy();
      haptic('left', 0.7, 160);
      haptic('right', 0.7, 160);
    }
    // con un menú abierto (el resumen del final, la pausa…), justo encima de él y de cara como él: nunca lo tapa
    const M = UI.menu;
    if (M && !M.closed && M.group.visible) {
      const sc = M.group.getWorldScale(this.tmpB).x;
      M.group.getWorldQuaternion(o.quaternion);
      o.position.copy(M.group.localToWorld(this.tmpA.set(0, M.H / 2 + 0.03 + TROPHY.h / (2 * sc), 0.02)));
    } else {
      o.position.copy(this.trophyHome);
      o.quaternion.copy(this.trophyHomeQ);
    }
    rectOf(o, TROPHY.w, TROPHY.h, VIEW.trophy);
    VIEW.trophy.on = o.visible;
    this.trophyT -= dt;
    const age = TROPHY_SECS - this.trophyT;
    o.scale.setScalar((age < 0.25 ? 0.6 + 1.8 * age : age < 0.4 ? 1.05 - (age - 0.25) / 3 : 1) * (M && !M.closed && M.group.visible ? 1 : this.trophyNear)); // (entra con un golpe y se asienta)
    if (age < dt * 1.5 || (age > 0.6 && age < 0.6 + dt)) this.fx.sparks.burst(o.position, 50, 0xffd14d, 2.6, 0.04);
    if (this.trophyT <= 0) {
      o.visible = false;
      VIEW.trophy.on = false;
    }
  }

  // ---------------------------------------------------------------- la ronda

  // Al calibrar de pie (al empezar la ronda o al recolocarte): todo se coloca delante de ti, donde estás y hacia donde miras
  // (RepArena: arenaGlideToHead, que movía la arena; aquí se mueve tu espacio —el del jugador de IWSDK—, que es lo mismo
  // visto desde ti), deslizándose en 0,8 s. En Barras no (el aparato está en tu habitación) ni en realidad mixta.
  // yaw: hacia dónde queda «delante» (de serie, hacia donde mira la cabeza); en el suelo, hacia donde apunta el cuerpo.
  // Devuelve si se ha podido (entonces tu cabeza queda en el centro de la arena, mirando a las compuertas)
  private recenter(glide = true, yaw: number | null = null): boolean {
    const P = this.world.player, cam = this.world.camera;
    if (!P || !cam) return false;
    if (settings.mode === 'bars') {
      // (los aparatos están en tu habitación: tu espacio, tal cual lo dan las gafas)
      Object.assign(this.glide, { t: glide ? 1e-4 : 1, ry0: P.rotation.y, x0: P.position.x, z0: P.position.z, ry1: 0, x1: 0, z1: 0 });
      if (!glide) this.stepGlide(0);
      return false;
    }
    const f = this.tmpA.set(0, 0, -1).applyQuaternion(head.q);
    f.y = 0;
    if (yaw === null && f.lengthSq() < 1e-4) return false;
    // tu cabeza en tu espacio, girada como quedará: el sitio que la deja en el centro de la arena (src/combat/recenter.ts)
    const R = recenterPose(P.rotation.y, yaw ?? Math.atan2(-f.x, -f.z), cam.position.x, cam.position.z, this.rcPose);
    Object.assign(this.glide, { t: glide ? 1e-4 : 1, ry0: P.rotation.y, x0: P.position.x, z0: P.position.z, ry1: R.ry1, x1: R.x1, z1: R.z1 });
    if (!glide) this.stepGlide(0);
    return true;
  }
  private stepGlide(dt: number): void {
    const G = this.glide, P = this.world.player;
    if (!G.t || !P) return;
    G.t = Math.min(1, G.t + dt / 0.8);
    const k = G.t * G.t * (3 - 2 * G.t), w = Math.atan2(Math.sin(G.ry1 - G.ry0), Math.cos(G.ry1 - G.ry0));
    P.rotation.y = G.ry0 + w * k;
    P.position.x = G.x0 + (G.x1 - G.x0) * k;
    P.position.z = G.z0 + (G.z1 - G.z0) * k;
    // mientras el mundo se recoloca (al calibrar o con «Recalibrar»), los avisos fijos de la partida vuelven a tomar dónde estás
    // y adónde miras (si no, se quedaban donde mirabas antes: a un lado y mal girados, lo grabó el usuario)
    VIEW_FRAME.moved(head);
    if (G.t >= 1) G.t = 0;
  }

  private startRound(): void {
    // Barras: sin el aparato colocado, primero se coloca (con las manos; luego, al menú) (RepArena: «Antes de empezar, coloca…»)
    if (settings.mode === 'bars' && !HOOKS.eqPlaced()) {
      HOOKS.placeEq(`Antes de empezar, coloca ${settings.exercise === 'row' ? 'las paralelas' : 'la barra'}`);
      return;
    }
    this.enemies.clear();
    for (const p of this.projs) p.on = false; // (los rayos que iban de camino)
    this.fx.bolts.clear();
    this.gates?.closeAll();
    for (const p of this.pending) p.gate = null;
    // lo que puede salir se compila antes (si no, lo nuevo daba un tirón en plena partida): las copias de los enemigos, de una
    // en una en el menú (stepWarm); lo que falte, cuando la carátula del duelo ya lo tapa todo de negro (~0,4 s), no al
    // pulsar EMPEZAR (la imagen se quedaba congelada y seguía a la cabeza)
    warmSoon(30);
    // el modo y el ejercicio: los que ya hay (si lo elegido en RepArena aún no está aquí, Combate o la sentadilla)
    if (!PLAY_MODES.includes(settings.mode)) setSetting('mode', 'combat');
    const px = playableEx(settings.mode, settings.exercise);
    if (px !== settings.exercise) setSetting('exercise', px);
    // las vidas, las de tu rango (0: infinitas: los golpes no te eliminan; al fallo, al menos una)
    GAME.maxLives = nLives();
    Object.assign(GAME, { phase: 'playing', wave: 0, lives: GAME.maxLives, kills: 0, reps: 0, perfect: 0, score: 0, combo: 0, bestCombo: 0, taken: 0, startTime: this.clock });
    this.rampLvl = GAME.ramp = 0;
    GAME.ptsK = 1;
    BEAT.reset(); // (el pulso se engancha a la música al empezar)
    spotify().roundStart();
    exSongsStart(settings.exercise); // (las canciones de este ejercicio, si las has elegido)
    if (settings.mode === 'arcs') this.arcs()?.begin(); else this.arcs()?.clear();
    if (settings.mode === 'touch') this.touch()?.begin(); else this.touch()?.clear();
    if (settings.mode === 'flow') this.flow()?.begin(); else this.flow()?.clear();
    if (settings.mode === 'bars') this.bars()?.begin(); else this.bars()?.clear();
    if (settings.mode === 'trek') this.trek()?.begin(); else this.trek()?.clear();
    this.roundId++;
    this.dayRefresh();
    this.stReset(head.p.y); // (de pie: la referencia de la sentadilla; al calibrar, la de tu postura)
    this.st.altReset(); // (el curl con un brazo cada vez: empieza el izquierdo)
    this.chargePow = 0;
    this.perfects.reset();
    this.perfects.need = oneArm() ? 2 * QUAKE_RUN : QUAKE_RUN; // (levantar un brazo es más corto que una flexión: el doble de seguidas)
    this.perfRing.reset();
    this.dares.length = 0;
    this.taught.clear();
    throwReset();
    gazeLockReset();
    punchReset();
    this.swords.reset();
    this.fistTold = false;
    this.bareTold = false;
    this.locks.clear();
    HOOKS.hideMenu();
    this.seen.clear();
    this.queue.length = 0;
    this.rw.roundStart();
    this.race.begin(); // (contra tu marca en una ronda igual que esta)
    this.resting = false;
    this.workT = 0;
    this.warnLog.length = 0;
    this.msgText = ''; // (el marcador seguía diciendo «Ronda terminada» mientras te colocabas para la siguiente)
    this.msgT = 0;
    this.outT = -1;
    this.outTitle = false;
    this.summary = null;
    const hatch = this.world.getSystem(HatchSystem);
    if (hatch) hatch.told = this.onDare;
    hatch?.layout(false, head.p, false);
    hatch?.inchLayout(false, 1);
    this.placeBoard();
    // al fallo: la oleada más lejana a la que llegaste nunca con este ejercicio (para el trofeo al pasarla)
    const hist = store<{ ex?: string; mode?: string; fail?: number }[]>('reparena3-history') ?? [];
    this.failBest = num('toFail') ? hist.filter((r) => r.ex === settings.exercise && r.mode === settings.mode && r.fail).reduce((a, r) => Math.max(a, r.fail ?? 0), 0) : 0;
    // antes de la primera oleada, 3 s para colocarte (RepArena: 'ready'); en el suelo o sentado, antes, quieto en la postura
    // (RepArena: 'calib')
    GAME.between = true;
    this.stCfg = this.readCfg(0);
    BB.markCfg(this.clock, this.stCfg);
    this.flCfg = this.readFloorCfg(0);
    this.supNext.t = 0;
    this.supRest = 0;
    this.cardState = 'none';
    if (FLOOR_EX.includes(settings.exercise)) {
      this.calibT = 0;
      this.restT = 0;
      this.message(PLACE[settings.exercise] ?? 'Colócate', 4);
    } else if (settings.mode === 'bars') {
      this.calibT = -1; // (en Barras, la cuenta atrás es colgarse de la barra: la lleva el sistema de Barras)
      this.restT = 0;
    } else {
      // de pie, como en RepArena: tras la carátula, quieto 2 s en tu sitio; entonces el mundo se coloca delante de ti (donde
      // estás y hacia donde miras al empezar el ejercicio, no al salir la carátula) y empieza la cuenta de 3 s
      this.calibT = 0;
      this.restT = 0;
    }
    HOOKS.duel(); // (la carátula del duelo: mientras se ve, la ronda espera)
  }

  // Empieza la oleada i (desde 0): quién sale (RepArena: buildWave), cada cuánto, cuántos a la vez y lo que pide el
  // ejercicio (con la dificultad creciente de las oleadas superadas con soltura); desde la segunda, el panel entre oleadas
  private startWave(i: number): void {
    GAME.wave = i + 1;
    GAME.between = false;
    GAME.ramp = this.rampLvl;
    // (con «Enemigos de cada entorno», los del sitio donde se juega la oleada en lugar de los marcados en Rivales)
    const tiny = isTiny(), fauna = !tiny && settings.mode === 'combat' && on('cbFauna') ? faunaOf(this.placeOf(i), foeReady) : null;
    const flyRaw = fauna ? fauna.fly : flyList(), ground = tiny ? hatchFoes(groundList()) : gateFoes(fauna ? fauna.ground : groundList()), fly = flyFoes(flyRaw);
    // (el viaje por portales: al empezar el tramo siguiente, el portal te lleva al entorno que toca)
    if (TRAVEL.on && travelsAt(TRAVEL.route as Place[], i, TRAVEL.per)) TRAVEL.want = legOf(i, TRAVEL.per);
    const env: WaveEnv = { reps: waveReps(i), twoShots: twoShots(), foes: foes() as WaveEnv['foes'], ground, fly: flyRaw.includes('dragon') ? [...fly, 'dragon'] : fly, waves: nWaves(), rank: rankIdx(), ladder: on('foeLadder'), tiny, hp: (k) => devFoe(k).hp, tier: (k) => foeTierOf((key) => devFoe(key).tier, k) };
    const arcsMode = settings.mode === 'arcs';
    const touchMode = settings.mode === 'touch', barsMode = settings.mode === 'bars', trekMode = settings.mode === 'trek', flowMode = settings.mode === 'flow';
    const w = arcsMode || touchMode || barsMode || trekMode || flowMode ? { list: [], fresh: [] as string[] } : buildWave(i, env, this.seen);
    // (RepArena XR: algunos de élite y, a veces, el jefe errante; la oleada pide las mismas repeticiones)
    if (!tiny && w.list.length && settings.mode === 'combat') spiceWave(w.list, { i, rank: rankIdx(), elites: on('cbElite'), roam: on('cbRoam'), bossWave: isBossWave(i, nWaves()), ground: env.foes === 'flyers' ? [] : ground, isGround: (k) => { const x = xrFoe(k); return !x.boss && !!FOE_DEF[x.k] && !FOE_DEF[x.k].fly; }, rnd: Math.random });
    // (la batalla diminuta: alguno sale con casco y, repartidos por la oleada, sus retos, que no cuentan para ella)
    this.dares.length = 0;
    this.dareT = 0;
    if (tiny && settings.mode === 'combat' && on('tinyDares')) {
      const flies = (k: string): boolean => !!FOE_DEF[xrFoe(k, true).k]?.fly || xrFoe(k, true).boss;
      const end = w.list[w.list.length - 1]?.kind ?? '';
      if (isBossWave(i, nWaves()) && settings.exercise !== 'inchworm' && xrFoe(end, true).boss && !FOE_DEF[xrFoe(end, true).k]?.fly) bossWave(w.list); // (con mañas)
      bucketWave(w.list, { i, rank: rankIdx(), ground: (k) => !flies(k), rnd: Math.random });
      this.dares = darePlan({ i, rank: rankIdx(), bossWave: isBossWave(i, nWaves()), ex: settings.exercise, last: this.lastDare, rnd: Math.random });
    }
    this.queue = w.list;
    this.waveTarget = barsMode && settings.exercise === 'hang' ? hangSecs(i) : env.reps; // (colgado, segundos)
    // (RepArena XR: a veces, un suceso en la oleada: eclipse, meteoritos, niebla cerrada o lluvia de oro)
    const evCan: WaveEvent[] = ['eclipse', 'fog'];
    // (los meteoritos, no con la vista en la pesa —los curls, la elevación frontal, los antebrazos, el swing, el peso muerto—:
    // mirándola no se ven caer, y con la barra en las manos no se paran; pedido del usuario)
    if (!isFloor() && !tiny && settings.exercise !== 'dips') evCan.push('gold');
    if (!isFloor() && !tiny && settings.exercise !== 'dips' && !GUIDE_TOAST_EX.includes(settings.exercise)) evCan.push('meteors');
    WAVE_EV.kind = settings.mode === 'combat' && on('cbEvents') ? pickWaveEvent(i, i > 0 ? this.prevEv : '', isBossWave(i, nWaves()), evCan, Math.random) : '';
    this.prevEv = WAVE_EV.kind as WaveEvent | '';
    if (arcsMode) this.arcs()?.startWave(env.reps); // (en Arcos, la oleada son los obstáculos que van saliendo)
    if (barsMode) this.bars()?.startWave(i); // (en Barras, las pompas o los segundos colgado)
    if (trekMode) this.trek()?.startWave(i); // (en la Travesía, el tramo del recorrido hasta su cofre)
    if (touchMode) this.touch()?.startWave(i, i > 0 ? WAVE_INTRO : 0); // (en Toques, los objetivos que van llegando)
    if (flowMode) this.flow()?.startWave(i, i > 0 ? WAVE_INTRO : 0); // (en el Flow, su coreografía al compás)
    const rk = rampK(num('ramp'), this.rampLvl, RAMP_CAP);
    this.spawnT = 0.6;
    this.maxAlive = Math.max(1, Math.round(dv('maxAlive', this.rampLvl)));
    // cada cuánto salen: a tu ritmo, medido en la oleada (o la ronda) anterior, y en tandas. El superman, siempre de uno en uno (los
    // voladores esperan a que descanses para picar)
    this.repT = repTimeOf(settings.exercise, settings.mode, num);
    this.paceNow = paceRow(store(PACE_KEY), settings.exercise, env.twoShots ? 2 : 1);
    this.pace.start();
    const P = this.paceNow, sup = settings.exercise === 'superman', walk = env.foes === 'flyers' ? 40 / Math.max(1, dv('flySpeed', this.rampLvl)) : dv('walkTime', this.rampLvl);
    this.walkT = sup ? 0 : walk;
    spawnPlan(this.queue, { rep: this.repT * P.k, shots: P.s, dmg: P.d, max: this.maxAlive, walk, gap: num('spawnGap'), ramp: rk, group: sup ? 1 : 3 }, (n) => !!this.queue[n].roam || xrFoe(this.queue[n].kind, tiny).boss);
    GAME.foeSpeed = Math.min(2.2, Math.max(0.4, SQUAT_SPAWN_DIST / Math.max(1, dv('walkTime', this.rampLvl))));
    this.stCfg = this.readCfg(this.rampLvl);
    BB.markCfg(this.clock, this.stCfg);
    this.flCfg = this.readFloorCfg(this.rampLvl);
    this.taken0 = GAME.taken;
    this.waveDone = 0;
    this.rw.waveStart(i, isBossWave(i, nWaves()));
    this.race.waveStart();
    if (i > 0) {
      this.waveIntro(i, w.fresh, rk);
      this.spawnT += WAVE_INTRO; // (llegan cuando se va el panel)
    }
    if (this.failBest > 0 && i + 1 === this.failBest + 1) this.trophy('¡RÉCORD AL FALLO!', `Oleada ${i + 1}: nunca habías llegado tan lejos`);
    const W1 = this.mapFree() ? 'VUELO LIBRE' : this.taiFree() ? 'TAICHÍ' : settings.mode === 'trek' ? `TRAMO ${i + 1}` : `OLEADA ${i + 1}`;
    this.message(rk ? `${W1} · +${Math.round(rk * 100)} % DIFICULTAD` : W1, 1.6);
    SND.horn();
  }

  /** Dónde se juega la oleada i: con el viaje por portales, el tramo del viaje; si no, el entorno elegido. */
  private placeOf(i: number): Place {
    const R = TRAVEL.route as Place[];
    return TRAVEL.on ? placeAt(R, i, TRAVEL.per) : (R[0] ?? 'arena');
  }

  // El panel entre oleadas (RepArena: waveIntro): la oleada que empieza, tus puntos y lo nuevo, grande delante de ti
  // (donde salen los avisos), con la escena algo oscurecida detrás; mientras se ve, no sale nadie
  private waveIntro(i: number, fresh: string[], rk: number): void {
    const p = this.waveP, o = p.mesh;
    const N = nWaves(), last = N > 0 && i >= N - 1;
    const nw = fresh.map((k) => foeName(xrFoe(k).k)).join(', ');
    const trek = settings.mode === 'trek', wl = worldLenFor(num('trekWorld') || 3, nWaves()), M = trek ? this.mapFly()?.hud() : null;
    const newWorld = trek && !M && i > 0 && worldStart(i, wl);
    // (la Travesía, al empezar un mundo nuevo: su nombre y que hay que cruzar el portal)
    const travel = !trek && TRAVEL.on && travelsAt(TRAVEL.route as Place[], i, TRAVEL.per);
    const evName = !trek && WAVE_EV.kind ? WAVE_EVENT_NAME[WAVE_EV.kind as WaveEvent] : '';
    const rc = this.race.line();
    const t3 = M ? (M.next ? `Sigue los aros · ${M.next}` : 'Vuelo libre') : newWorld ? `¡MUNDO ${worldNo(i, wl) + 1}: ${worldOf(i, wl).name}! Cruza el portal` : travel ? `¡Portal! Llegas a ${PLACE_NAME[this.placeOf(i)].toLowerCase()}${evName ? ' · ' + evName : ''}` : evName ? evName : nw ? `Entra en juego: ${nw}` : rk ? `Un poco más difícil: +${Math.round(rk * 100)} %` : last && N > 1 ? `Has superado ${i} de ${N}` : '';
    const W = trek ? 'TRAMO' : 'OLEADA', place = M ? ` · ${M.city}` : trek ? ` · ${tramoBiome(i, wl).name}` : '';
    const pts = settings.exercise === 'hang' && settings.mode === 'bars' ? `${thou(GAME.reps)} segundos` : `${thou(GAME.score)} puntos`;
    drawWave(p.ctx, p.W, p.H, (last ? (trek ? '¡ÚLTIMO TRAMO!' : '¡ÚLTIMA OLEADA!') : N ? `${W} ${i + 1} DE ${N}` : `${W} ${i + 1}`) + place, pts, t3, newWorld || travel ? '#bff4ff' : evName ? '#ffd166' : nw ? '#ff8a3d' : '#3cf0c6', rc ? [rc.short, rc.col] : null);
    p.tex.needsUpdate = true;
    // delante de ti y de cara, derecho (nunca se ladea con la cabeza); echado, donde se lee en esa postura
    this.waveNear = placeBig('wave', o.position, o.quaternion);
    this.veil.position.copy(head.p);
    this.introT = 0;
  }

  private stepIntro(dt: number): void {
    const o = this.waveP.mesh;
    if (this.introT < 0) return;
    this.introT += dt;
    const t = this.introT, a = t < 0.35 ? (t / 0.35) * (t / 0.35) * (3 - 2 * (t / 0.35)) : Math.max(0, Math.min(1, (WAVE_INTRO - t) / 0.5));
    (this.veil.material as MeshBasicMaterial).opacity = 0.45 * a;
    this.veil.visible = a > 0.01;
    this.veil.position.copy(head.p); // (contigo: el fundido no tiene bordes que se vean)
    o.visible = a > 0.05;
    o.scale.setScalar((1 + 0.08 * Math.max(0, 1 - t / 0.5)) * this.waveNear);
    rectOf(o, WAVE.w, WAVE.h, VIEW.intro);
    VIEW.intro.on = o.visible;
    if (t >= WAVE_INTRO) this.hideIntro();
  }

  private hideIntro(): void {
    this.introT = -1;
    this.veil.visible = false;
    this.waveP.mesh.visible = false;
    VIEW.intro.on = false;
  }

  // Oleada superada: la dificultad creciente sube si ha sido con soltura; la última gana la ronda; si no, el descanso
  // (Ajustes → Partida: «Descanso entre oleadas») y la siguiente (RepArena: el final de 'play' en gameStep)
  private waveCleared(): void {
    this.paceLearn();
    const r = rampAfter(true, GAME.taken - this.taken0, settings.exercise === 'hang' ? 0 : this.waveTarget, num('ramp'), this.rampLvl, RAMP_CAP);
    if (r.up) this.rampLvl++;
    this.rampNote = r.note;
    this.rampUp = r.up;
    const N = nWaves(), last = !!N && GAME.wave >= N;
    this.race.waveEnd(last);
    if (last) {
      this.endRound(true);
      return;
    }
    GAME.between = true;
    WAVE_EV.kind = ''; // (el suceso se acaba con su oleada)
    // (volando sobre el recorrido, sin descanso ni parada: el portal ya es el logro, y el vuelo sigue —pedido del usuario—;
    // salvo que desde la pausa se haya pedido calibrar los mandos: el asistente empieza aquí, y el mundo espera)
    const R = settings.mode === 'trek' ? this.trek()?.runner : null, flyOn = !!R?.flyGate;
    this.restT = flyOn ? (R!.coachWant ? 3 : 0) : num('rest');
    this.resting = true;
    this.rw.waveCleared();
    if (!flyOn) {
      SND.victory();
      const done = settings.mode === 'trek' ? '¡Tramo superado!' : '¡Oleada superada!';
      // (agarrado a una barra, lo que importa es que ya te puedes soltar; colgado, además, cuánto pide la siguiente)
      const next = settings.mode !== 'bars' ? r.note : settings.exercise === 'hang' ? `Suéltate: la próxima, ${hangSecs(GAME.wave)} s` : 'Suéltate y descansa';
      this.message(next ? `${done} ${next}` : done, 2.5, '#3cf0c6', true);
    }
    if (this.restT <= 0 && !this.rw.waits()) this.endRest();
  }

  // lo que se ha medido de tu ritmo en la oleada, para la siguiente y para la próxima ronda con este ejercicio
  private paceLearn(): void {
    if (settings.mode !== 'combat') return;
    const now = this.pace.learn(this.paceNow, this.repT, twoShots() ? 2 : 1);
    this.pace.start(); // (una vez por oleada: la última se acaba y, con ella, la ronda)
    if (now === this.paceNow) return;
    this.paceNow = now;
    store(PACE_KEY, { ...store<Record<string, PaceRow>>(PACE_KEY), [settings.exercise]: now });
    diagEvent(`ritmo de ${settings.exercise}: ${(this.repT * now.k).toFixed(1)} s por repetición, ${now.s.toFixed(1)} disparos de ${now.d.toFixed(1)}`);
  }

  // se acaba el descanso: la carta que no elegiste, al azar, y la oleada siguiente
  private endRest(): void {
    if (this.resting) this.rw.restEnd();
    this.resting = false;
    if (settings.mode === 'bars') this.bars()?.toMount(GAME.wave); // (en Barras, antes de cada oleada hay que colgarse otra vez)
    else this.startWave(GAME.wave);
  }

  // lo que piden los de suelo y sentado en esta oleada (RepArena: dv para lo que hace más difícil la dificultad creciente)
  private readFloorCfg(lvl: number): FloorCfg {
    return { ex: settings.exercise, dipDepth: dv('dipDepth', lvl), pushDepth: dv('pushDepth', lvl), splDrop: num('splDrop'), splHold: num('splHold'), supRange: num('supRange'), supHold: num('supHold'), supArms: str('supArms') || 'yes', iwReach: num('iwReach'), perfectTime: num('perfectTime'), powHold: num('powHold'), powHoldInc: num('powHoldInc'), deepDrop: 0, power: true, supGuard: true, fpDepth: num('fpDepth') || 28 };
  }

  // El aviso del centro de la vista (RepArena: drawCenter): colocarse (la calibración, con su barra de quieto) o
  // prepararse (la cuenta atrás antes de la primera oleada); si no, no se ve
  private readonly cCalib: CenterInfo = { kind: 'calib', title: 'CALIBRACIÓN', lines: [], note: null, status: null, count: '', bar: 0 };
  private readonly cReady: CenterInfo = { kind: 'ready', title: '¡PREPÁRATE!', lines: [], note: null, status: null, count: '3', bar: 0 };
  private readonly cHands: [string, string] = ['manos detectadas', '#3cf0c6'];
  private readonly cBody: [string, string] = ['manos y cuerpo detectados', '#3cf0c6'];
  private readonly cNoHands: [string, string] = ['no veo tus manos', '#ff8a3d'];
  private readonly cResume: CenterInfo = { kind: 'ready', title: 'SEGUIMOS', lines: [], note: null, status: null, count: '3', bar: 0 };
  private centerStep(playing: boolean): void {
    // (al seguir tras la pausa o la tira rápida: «3, 2, 1» delante, con la ronda parada)
    if (playing && GAME.paused && GAME.resumeT > 0) {
      this.cResume.count = String(Math.max(1, Math.ceil(GAME.resumeT)));
      VIEW.center = this.cResume;
      return;
    }
    if (settings.mode === 'bars') {
      VIEW.center = this.bars()?.center() ?? null; // (colocar el aparato o colgarse)
      return;
    }
    if (this.outTitle && this.outT >= 0.3) VIEW.center = this.cOut; // (el final: «¡VICTORIA!» o «DERROTA», encima del negro)
    else if (!playing) VIEW.center = null;
    else if (this.calibT >= 0) {
      const c = this.cCalib, ex = settings.exercise;
      // (el combinado, según su postura: de pie, en plancha o boca arriba)
      const cx = ex === 'combo' ? ({ stand: 'squat', floor: 'pushup', abs: 'abs' } as Record<string, string>)[settings.comboBase] ?? ex : ex;
      c.lines = CALIB_LINES[cx] ?? ['Colócate en la postura inicial', 'y quédate quieto 2 s.'];
      // (si se ven las manos, en lo que se hace con ellas; y el cuerpo, si el navegador lo da: RepArena)
      c.note = (holdsWeights() && ex !== 'dlrow') || oneArm() || ex === 'superman' || (aimManual() && settings.aim === 'hands' && handsFree()) || pistolOn() ? (hands.left.ok || hands.right.ok ? (BODY.now ? this.cBody : this.cHands) : this.cNoHands) : null;
      c.bar = Math.min(1, this.calibT / 2);
      VIEW.center = c;
    } else if (!GAME.wave && !this.resting && this.restT > 0 && !this.trek()?.holding() && !(settings.mode === 'arcs' && this.arcs()?.holding())) {
      // (con el asistente del vuelo, ni la cuenta atrás ni la caricatura: sus pasos van en el aviso breve)
      this.cReady.count = String(Math.max(1, Math.ceil(this.restT)));
      VIEW.center = this.cReady;
    } else VIEW.center = null;
  }

  // ¿Quieto en la postura? (RepArena: calib) La cabeza, a su altura: sentado, entre 0,55 y 1,5 m; tumbado o en plancha
  // lateral, por debajo de 1 m. Dos segundos quieto y se toma esa postura
  private calibStep(dt: number): void {
    // (en el suelo: los de Combate y, en Toques, los abdominales y el combinado en plancha o boca arriba)
    const y = head.p.y, ex = settings.exercise, supine = isSupine(), stand = !FLOOR_EX.includes(ex) && !isFloor();
    // (de pie, la cabeza por encima de 1,1 m; los antebrazos, con las dos manos a la vista; boca arriba, la cabeza entre 3 y 60
    // cm del suelo: RepArena, calib)
    const ok = stand ? (ex === 'twist' ? y > 0.55 && hands.left.ok && hands.right.ok : y > 1.1) : supine ? y < 0.6 && y > 0.03 : ex === 'inchworm' ? y > 1.1 : ex === 'dips' ? y > 0.55 && y < 1.5 : y < 1.0 && y > (ex === 'superman' ? 0.04 : 0.15);
    if (ok && head.speed < 0.07) this.calibT += dt;
    else this.calibT = Math.max(0, this.calibT - dt * 2);
    if (this.calibT < 2) return;
    this.calibT = -1;
    this.touch()?.calibrated(y);
    this.flow()?.calibrated(y);
    if (settings.mode === 'arcs') this.arcs()?.calibrated(y); // (de pie, tu altura; con abdominales, tumbado)
    if (stand) {
      // de pie: tu postura, y el mundo se desliza hasta quedar delante de ti (RepArena: calibrate, arenaGlideToHead)
      this.stReset(y);
      const turned = this.recenter();
      this.placeBoard();
      this.restT = 3;
      SND.ready();
      this.trek()?.calibrated(y, turned);
      this.message(this.mapFree() ? 'PREPÁRATE · VUELO LIBRE' : this.taiFree() ? 'PREPÁRATE · TAICHÍ SIN FIN' : nWaves() ? `PREPÁRATE · ${nWaves()} ${settings.mode === 'trek' ? 'TRAMOS' : 'OLEADAS'}` : 'PREPÁRATE · AL FALLO', 3);
      return;
    }
    this.fl.reset(y, { left: hands.left.ok ? hands.left.wrist.y : null, right: hands.right.ok ? hands.right.wrist.y : null });
    this.rw.standY = 1.6;
    // la arena diminuta: las trampillas delante de tus manos; en el inchworm, su origen es donde quedará tu cabeza en la
    // plancha (la línea), a tu alcance por delante de donde estás de pie (RepArena: IW_OFF, arenaFromHead, iwLayout)
    const hs = this.world.getSystem(HatchSystem), inch = ex === 'inchworm', reach = iwReach(num('iwReach'), y);
    this.flIn.standY = y;
    this.swEnv.standY = y; // (la marca del bloqueo, a tu altura de pie)
    // En el suelo o sentado, el mundo también se coloca delante de ti, hacia donde apunta tu cuerpo (RepArena: arenaFromHead con
    // bodyYaw: en plancha, hacia donde apunta la coronilla): las trampillas quedan ante tus manos y las compuertas, de frente.
    // Sin esto, la arena diminuta salía siempre mirando a las compuertas aunque te tumbaras hacia otro lado (las trampillas, a
    // un lado, y «a su lado» de cada brazo no casaba con tu cuerpo). Tu cabeza queda en el centro (0, 0); delante es −Z
    const turned = this.recenter(true, bodyYaw(ex === 'splank')); // (de lado, solo la mirada: docs/ERGONOMIA.md)
    hs?.layout(isTiny(), floorOrigin(turned, inch, reach, head.p, GAME.fwd, this.tmpA), oneArm());
    hs?.inchLayout(inch, reach);
    this.placeBoard();
    this.restT = 3;
    SND.ready();
    this.trek()?.calibrated(y, turned); // (la Travesía en plancha: la altura de la cabeza arriba de la plancha)
    this.message(this.mapFree() ? 'PREPÁRATE · VUELO LIBRE' : settings.mode === 'trek' ? `PREPÁRATE · ${nWaves() ? `${nWaves()} TRAMOS` : 'SIN FIN'}` : '¡Bien! A punto', 3);
  }

  // lo que pide el ejercicio en esta oleada (RepArena: dv para lo que hace más difícil la dificultad creciente)
  private readCfg(lvl: number): StandCfg {
    return {
      ex: curEx(),
      squatDepth: dv('squatDepth', lvl),
      lungeDepth: dv('lungeDepth', lvl),
      swingDrop: num('swingDrop'),
      dlDepth: num('dlDepth'),
      thrUp: num('thrUp'),
      jsqJump: num('jsqJump'),
      curlRange: num('curlRange'),
      fraiseRange: num('fraiseRange'),
      twistDeg: num('twistDeg'),
      perfectTime: num('perfectTime'),
      powHold: num('powHold'),
      powHoldInc: num('powHoldInc'),
      deepDrop: deepOn() ? num('deepDrop') : 0,
      power: true, // (sin pistolas ni espadas todavía: PR 9)
      robust: on('handsNew'), // («Manos: filtro nuevo», en pruebas: solo el curl con barra)
      legSay: settings.mode !== 'trek', // (en la Travesía, el cambio de pierna lo avisa ella, cada «bajadas con cada pierna»)
      alt: on('curlAlt') ? num('curlAltReps') : 0, // (el curl con un brazo cada vez: con una sola mancuerna)
      slungeDepth: num('slungeDepth'),
      slungeSide: num('slungeSide'),
      skaterWidth: num('skaterWidth'),
      skaterDip: num('skaterDip'),
    };
  }

  // Se acaba la ronda: al perder todas las vidas (win: false) o al superar la última oleada (RepArena: endRun)
  private endRound(win: boolean, manual = false): void {
    WAVE_EV.kind = '';
    if (GAME.phase !== 'playing') return;
    if (this.cardState === 'wait') HOOKS.closeScreen(); // (la chuleta sin aceptar, fuera)
    this.cardState = 'ok';
    GAME.cardWait = false;
    spotify().roundEnd(); // (la música se pausa al acabar la ronda y vuelve en la siguiente)
    GAME.paused = false;
    GAME.resumeT = 0;
    if (!GAME.between) this.paceLearn(); // (también de la oleada en que te derriban)
    GAME.phase = 'over';
    GAME.between = false;
    this.chargePow = 0;
    this.queue.length = 0;
    throwReset();
    this.locks.clear();
    this.hideIntro();
    this.rw.roundEnd();
    this.resting = false;
    if (win) SND.victory();
    else SND.defeat();
    haptic('left', 1, 450);
    haptic('right', 1, 450);
    this.enemies.vanishAll();
    this.gates?.closeAll();
    for (const p of this.pending) p.gate = null;
    this.message(win ? '¡Victoria!' : manual ? 'Ronda terminada' : '¡Te han derribado!', 4);
    // lo que se guarda (el historial de RepArena: las dos versiones comparten tu progreso) y el resumen (opción A), tras un
    // fundido a negro (RepArena: endRun y showOutcome; al terminarla tú, enseguida)
    const hist = history(), s = this.runStats(win), P0 = progressNow(hist);
    this.saveRun(win, s); // (con su experiencia y, si llegas a la meta del día, su cofre)
    const end = this.race.end(manual), mk = on('ghost') ? end : null, mark = endTxt(mk), fit = this.rankAsk(win, manual, s);
    const P = progressNow(), gain = career().take();
    const AX = settings.mode === 'arcs' ? this.arcs()?.end(GAME.score, GAME.reps, GAME.taken) ?? null : null; // (medalla, metros, orbes y fantasma)
    const TX = settings.mode === 'trek' ? this.trek()?.end(GAME.score) ?? null : null; // (la Travesía: medalla, metros, frutas y fantasma)
    this.arcs()?.clear();
    this.touch()?.clear();
    this.flow()?.clear();
    this.bars()?.clear();
    this.trek()?.clear();
    const sum = summaryOf(s, manual, GAME.wave, nWaves(), EX_NAMES[settings.exercise] ?? settings.exercise, hist, { arcs: AX ? { medal: AX.medal, farther: AX.farther, orbs: AX.orbs } : TX && { medal: TX.medal, farther: TX.farther, orbs: 0, fruits: TX.fruits }, streakUp: P.streak > P0.streak && P.streak > 1 ? { n: P.streak, best: P.best } : null, notes: gain?.notes ?? null, mark: mk });
    if (CAMP.run) {
      // en la campaña: el nivel con sus estrellas (y la medalla que dicen), y los botones de seguir
      const c = gain?.camp ?? { lv: CAMP.run.lv, stars: 0, next: null };
      sum.camp = { lv: c.lv, stars: c.stars, next: c.next };
      sum.where = `Campaña, nivel ${c.lv} · ${EX_SHORT[s.ex] ?? EX_NAMES[s.ex] ?? s.ex}`;
      sum.stars = c.stars;
      sum.medal = ['', 'bronce', 'plata', 'oro'][c.stars] || null;
    }
    campEnd(); // (los ajustes del nivel, fuera: el resumen ya está hecho)
    sum.fit = fit;
    this.summary = sum;
    this.outT = 0;
    // (RepArena: OUT_FADE y OUT_DELAY; el resumen sale ya en negro)
    this.outFade = manual ? 0.35 : win ? 0.8 : 1;
    this.outAt = manual ? 0.4 : (win ? 1.8 : 2.6) + (mark ? 0.7 : 0); // (con tu marca debajo, lo que se tarda en leerla)
    this.outTitle = !manual;
    this.cOut.title = win ? 'Has superado todas las oleadas' : 'Te han quitado todas las vidas';
    this.cOut.count = win ? '¡VICTORIA!' : 'DERROTA';
    this.cOut.lines = mark ? [mark] : []; // (y debajo, cómo queda frente a tu marca)
  }

  // Tras la ronda: ¿toca proponer otro rango en este ejercicio? (pedido del usuario: src/core/rankfit.ts). Colgado no hay perfectas:
  // cuenta ganarla sin soltarse
  private rankAsk(win: boolean, manual: boolean, s: RunStats): Summary['fit'] {
    const rank = rankIdx(), old = store<FitBook>(FIT_KEY), perfect = s.ex === 'hang' ? (s.falls ? 0 : s.reps) : s.perfect;
    const { book, ask } = fitAdd(old, { id: comboId(), rank, top: RANKS.length - 1, win, manual, campaign: !!CAMP.run, endless: !nWaves(), reps: s.reps, perfect });
    if (book !== old) store(FIT_KEY, book);
    return ask && { up: ask === 'up', from: RANKS[rank][0], to: RANKS[rank + (ask === 'up' ? 1 : -1)][0], done: false };
  }

  // La ronda, al historial (el de RepArena: las dos versiones comparten tu progreso) y a tu carrera (RepArena: saveRun y
  // careerRun). Nada si no hiciste ninguna repetición
  private saveRun(win: boolean, s: RunStats): void {
    const row = runRecord(s);
    if (!row) return;
    store(HIST_KEY, [...history(), row].slice(-400));
    const falls = s.falls ?? 0;
    career().run({ reps: s.reps, perfect: s.perfect, win, taken: s.ex === 'hang' ? GAME.taken - falls : GAME.taken, falls, hang: s.ex === 'hang' }, CAMP.run);
    this.dayRefresh();
  }

  // Lo de hoy para el marcador y la meta diaria (RepArena: boardDayRefresh, boardDay)
  private dayB: DayBoard = { time: 0, kcal: 0, ex: 0, best: 0, streak: 0 };
  private dayRefresh(): void {
    this.dayB = dayBoard(history(), Date.now(), settings.exercise, career().cr.frozen, num('weight') || 70);
  }
  private dayNow(): { time: number; kcal: number; n: number; best: number; streak: number } {
    const s = GAME.phase === 'playing' ? this.runStats(false) : null;
    return dayLive(this.dayB, s && { time: s.time, kcal: kcalOf(s.ex, s.work, s.time - s.work, s.kg), n: s.reps });
  }

  // La ronda en curso, para los récords en vivo (RepArena: recLive)
  private roundId = 0;
  private liveT = 0;
  private metDay: boolean | null = null;
  private liveStats(): LiveStats {
    return { run: this.roundId, playing: GAME.phase === 'playing' && GAME.wave > 0 && !GAME.between && !this.resting && this.calibT < 0, session: false, exercise: settings.exercise, mode: settings.mode, toFail: num('toFail') > 0, reps: GAME.reps, hold: settings.exercise === 'hang' ? GAME.reps : 0, time: this.clock - GAME.startTime, perfect: GAME.perfect, bestCombo: GAME.bestCombo, score: GAME.score, dist: this.distNow(), mark: this.race.mark() };
  }
  // Cada segundo: los récords, en cuanto se baten, y la meta diaria al alcanzarla en plena ronda
  // (si ya la tenías al empezar, no)
  private stepCareer(dt: number): void {
    if (GAME.phase !== 'playing') {
      this.metDay = null;
      return;
    }
    if ((this.liveT -= dt) > 0) return;
    this.liveT = 1;
    const L = this.liveStats();
    career().recLive(L);
    const met = this.dayNow().time >= num('goalMin') * 60;
    if (this.metDay !== null && met && !this.metDay) this.trophy('¡META DEL DÍA!', `${num('goalMin')} min · al acabar, abre tu cofre en el menú`);
    this.metDay = met;
  }

  // lo de la ronda que se guarda y sale en el resumen
  private runStats(win: boolean): RunStats {
    return { ex: settings.exercise, mode: settings.mode, reps: GAME.reps, perfect: GAME.perfect, kills: GAME.kills, win, failWave: num('toFail') ? GAME.wave : null, time: this.clock - GAME.startTime, work: this.workT, score: GAME.score, bestCombo: GAME.bestCombo, kg: num('weight') || 70, dist: this.distNow(), falls: settings.mode === 'bars' ? this.bars()?.falls : 0 };
  }

  // En el menú (y con la carátula del duelo en negro), una copia de un enemigo cada poco, para compilarla antes de la ronda
  // (RepArena: warmQueue): de una en una, sin parar la imagen
  private warmT = 0;
  private stepWarm(dt: number, playing: boolean): void {
    // (no mientras tocas el menú, como en RepArena: cada copia puede parar la imagen un instante)
    if ((playing && !VIEW.duel) || warmBusy() || (!playing && menuBusy()) || (this.warmT -= dt) > 0) return;
    this.warmT = 0.12;
    if (!this.enemies.warmNext()) this.rw.chestMake(); // (y, cuando ya están todos, el cofre del descanso)
  }

  // el final: la escena funde a negro (del todo; solo quedan el resumen y tus manos) y sale el resumen
  private stepOutcome(dt: number): void {
    if (this.outT < 0) {
      if (this.outK > 0 && GAME.menu !== 'summary') this.outK = Math.max(0, this.outK - dt * 2);
    } else {
      this.outT += dt;
      this.outK = Math.min(1, this.outT / this.outFade);
      if (this.outT >= this.outAt && this.summary) {
        HOOKS.showSummary(this.summary);
        this.summary = null;
        this.outT = -1;
        this.outTitle = false;
      }
    }
    // fundiendo, el velo; ya en negro (o con el resumen), solo lo marcado sobre el negro
    const black = this.outK >= 1;
    const k = this.outK * this.outK * (3 - 2 * this.outK);
    this.outVeil.visible = !black && this.outK > 0.01;
    if (this.outVeil.visible) {
      this.outVeil.position.copy(head.p);
      (this.outVeil.material as MeshBasicMaterial).opacity = k;
    }
    this.black.visible = black;
    if (black) this.black.position.copy(head.p);
  }

  // A cuánto va la bola por delante de la cabeza con la cara cerca del suelo (m): en plancha se mira a un palmo de las manos (a un metro,
  // con el pecho abajo, quedaba por encima de lo que se ve), más cerca cuanto más bajo; en el superman, donde las manos
  private ballD(): number {
    if (settings.exercise === 'superman') return 0.45;
    return isTiny() ? clamp(0.32 + (GAME.head.y - 0.28) * 0.7, 0.3, 0.56) : 1;
  }

  // La bola del superman: entre las manos (tumbado se mira al suelo, por delante de ellas: a un metro de la cabeza no se
  // veía) y a ras de suelo, para que al levantarlas no tape el marcador, que está detrás; con una sola mano a la vista, junto a
  // ella; sin manos, a 45 cm de la cabeza hacia donde mira el cuerpo
  private supBallAt(out: Vector3): void {
    const L = hands.left, R = hands.right, l = L.ok && !L.est, r = R.ok && !R.est;
    if (l && r) out.copy(L.wrist).lerp(R.wrist, 0.5);
    else if (l || r) out.copy((l ? L : R).wrist);
    else {
      out.copy(head.p).addScaledVector(GAME.fwd, 0.45).setY(0.06);
    }
    out.y = clamp(out.y - 0.1, 0.12, 0.2);
  }

  // Lo llena que se ve la bola del superman: crece mientras aguantas y, cumplido el aguante, con la carga (×2-×4)
  private supBallK(): number {
    const S = this.fl.su;
    if (S.state !== 'up') return -1;
    return S.full ? [0.46, 0.66, 0.84, 1][Math.max(1, Math.min(4, S.pow)) - 1] : 0.1 + 0.36 * S.k;
  }

  // Un arco pasado (Arcos): cuenta una repetición, sin disparo (RepArena: registerRep(perfect, false))
  private arcRep(perfect: boolean, calm = false): void {
    GAME.reps++;
    this.waveDone++;
    if (perfect) GAME.perfect++;
    this.repScore(perfect, calm);
  }

  // los metros recorridos (Arcos; con la Travesía, también ella)
  private distNow(): number {
    return settings.mode === 'arcs' ? Math.floor(this.arcs()?.arx.dist ?? 0) : settings.mode === 'trek' ? Math.floor((this.trek()?.runner.mapMode ? this.trek()?.runner.mapFlown : this.trek()?.runner.dist) ?? 0) : 0;
  }

  bars(): BarsSystem | undefined {
    return this.world.getSystem(BarsSystem);
  }

  touch(): TouchSystem | undefined {
    return this.world.getSystem(TouchSystem);
  }

  flow(): FlowSystem | undefined {
    return this.world.getSystem(FlowSystem);
  }

  /** ¿Esta ronda es el vuelo libre sobre el mapa? (Sin tramos ni cofres.) */
  private mapFree(): boolean {
    return settings.mode === 'trek' && !!this.trek()?.runner.mapMode;
  }
  /** Lo que queda de la oleada, en lo que se cuente en este modo (para saber qué parte llevas: la carrera contra tu marca); −1, por
   * las repeticiones hechas. */
  private raceLeft(): number {
    const m = settings.mode, h = m === 'bars' ? this.bars()?.hud() : null;
    if (m === 'arcs') return this.arcs()?.left() ?? -1;
    if (m === 'touch') return this.touch()?.hud().left ?? -1;
    if (m === 'flow') return this.flow()?.left() ?? -1;
    if (m === 'trek') return this.trek()?.runner.toChest(GAME.wave - 1) ?? -1;
    return h && settings.exercise !== 'hang' ? h.paraLeft ?? h.ropeLeft ?? h.left : -1;
  }
  /** ¿El taichí de Flow? (Sin oleadas: continuo, hasta acabarlo desde la pausa.) */
  private taiFree(): boolean {
    return settings.mode === 'flow' && settings.exercise === 'flowtai';
  }

  /** El vuelo sobre el mapa (si está en marcha, su `hud()`). */
  mapFly(): MapSystem | undefined {
    return this.world.getSystem(MapSystem);
  }

  trek(): TrekSystem | undefined {
    return this.world.getSystem(TrekSystem);
  }

  arcs(): ArcsSystem | undefined {
    return this.world.getSystem(ArcsSystem);
  }

  // te han dado: pierdes las vidas de su fuerza (la de la tabla del desarrollador; RepArena: hurtPlayer)
  private onPlayerHit(str: number, silent = false, soft = false): void {
    if (GAME.phase !== 'playing') return;
    if (this.rw.absorb()) return; // (el escudo de las mejoras)
    if (GAME.maxLives > 0) GAME.lives = Math.max(0, GAME.lives - Math.max(1, str));
    if (soft) this.edge.flash(0xffa033, 0.5, 0.45, 0.88);
    else {
      this.edge.flash(0xff1030, 0.85, 0.55, 0.34);
      SND.hurt();
    }
    if (!this.rw.keepCombo()) GAME.combo = 0; // (te han dado: se rompe el combo, salvo con el combo de hierro)
    GAME.taken++;
    if (!silent) this.message(GAME.maxLives === 0 ? '¡Golpe!' : '¡Te han golpeado!', 1.3, '#ff3b5c'); // (en Arcos, cada obstáculo dice lo suyo)
    if (GAME.maxLives > 0 && GAME.lives <= 0) this.endRound(false);
  }

  // derribado: sus puntos (el jefe, 1500) (RepArena: onKilled)
  private onFoeDown(kind = '', boss = false, t: FoeTarget | null = null): void {
    GAME.kills++;
    GAME.score += killPoints(kind, boss) * this.rw.killK(t); // (dorado ×3, relámpago ×2)
    this.rw.onKill(t);
    if (boss) {
      this.message('¡JEFE DESTRUIDO!', 2.2, '#ffd166');
      SND.trophy();
    }
  }

  // la repetición suma al combo y da sus puntos (más cuanto más combo; la perfecta, el doble); cada 10 seguidas, ¡COMBO!
  // (RepArena: registerRep)
  private repScore(perfect: boolean, calm = false): void {
    GAME.combo++;
    GAME.bestCombo = Math.max(GAME.bestCombo, GAME.combo);
    GAME.score += repPoints(perfect, GAME.combo, this.rw.ptsK(perfect) * GAME.ptsK); // (la fiebre de Arcos y el turbo de la Travesía, el doble)
    this.rw.onRep(perfect);
    if (GAME.combo % 10 === 0 && !calm) { // (en el taichí, sin el aviso ni el sonido del combo: es para relajarse)
      this.message(`COMBO ×${GAME.combo}`, 1.5, '#ffd166');
      SND.combo();
    }
  }

  // Cada uno sale por una compuerta (como en RepArena): se abre y, al medio segundo, sale de dentro del túnel (los
  // voladores, volando por su hueco; la compuerta se queda abierta lo que tarden en salir). Sin compuertas libres, espera.
  // (Si la escena no tiene compuertas, aparece delante, en abanico, a 9-13 m.)
  private spawnOne(spec: WaveSpec): boolean {
    const tiny = isTiny(), who = xrFoe(spec.kind, tiny);
    if (tiny) {
      // la batalla diminuta: sale de una trampilla del suelo (los voladores, pequeños; los demás, los de las trampillas)
      const hs = this.world.getSystem(HatchSystem), flies = !!FOE_DEF[who.k]?.fly, at = hs?.nextTrap(this.tmpC, flies);
      if (!hs || !at) return false;
      if (flies) {
        const flyers = this.world.getSystem(FlyerSystem);
        if (!flyers?.ready(who.k)) return true; // (aún cargando: este no sale)
        Object.assign(this.fg, { x: at.x, z: at.z, ry: 0, scale: 1 });
        this.rw.onSpawn(flyers.spawn(who.k, this.fg, spec.hp, dv('flySpeed', this.rampLvl), dv('erratic', this.rampLvl), true), who.boss);
        return true;
      }
      let beast = who.k.startsWith('h') ? who.k.slice(1) : who.k;
      if (!hs.ready(beast)) beast = hs.ready('crab') ? 'crab' : beast;
      const tricks = who.boss && on('tinyDares') && settings.exercise !== 'inchworm';
      this.rw.onSpawn(hs.spawn(beast, who.boss, at, spec.hp, { helm: spec.elite === 'bucket', tricks }), who.boss);
      return true;
    }
    // boca arriba en el press de pecho, los voladores bajan del cielo, casi encima de ti (las compuertas no se ven)
    if (skyFoes() && FOE_DEF[who.k]?.fly) {
      const flyers = this.world.getSystem(FlyerSystem);
      if (!flyers?.ready(who.k)) return true; // (aún cargando: este no sale)
      skySpawn(GAME.head, Math.random, this.sky.start, this.sky.hover);
      this.rw.onSpawn(flyers.spawn(who.k, this.fg, spec.hp, dv('flySpeed', this.rampLvl), dv('erratic', this.rampLvl), false, this.sky), who.boss);
      if (spec.roam) this.message('¡JEFE ERRANTE!', 2, '#ff8a3d');
      return true;
    }
    // los que salen del suelo (los esqueletos): delante de ti, sin compuerta
    const rise = !!FOE_DEF[who.k]?.rise;
    if (this.gates && this.gates.queries.gates.entities.size > 0 && !rise) {
      const slot = this.pending.find((p) => !p.gate), g = slot ? (who.boss && this.gates.centerGate()) || this.gates.freeGate() : null;
      if (!slot || !g) return false;
      Object.assign(slot, { kind: who.k, boss: who.boss, hp: spec.hp, elite: (spec.elite ?? '') as Elite | '' });
      if (spec.roam) this.message('¡JEFE ERRANTE!', 2, '#ff8a3d');
      this.gates.openGate(g, FOE_DEF[who.k]?.fly ? Math.max(3.2, Flight.gateTime(who.k, dv('flySpeed', this.rampLvl))) : 3.2);
      slot.gate = g;
      slot.t = 0.55;
      return true;
    }
    for (let tries = 0; tries < 12; tries++) {
      const a = (Math.random() - 0.5) * (Math.PI * (rise ? 0.55 : 0.75)); // (±67°; los que salen del suelo, ±50°)
      const d = rise ? 5.5 + Math.random() * 2.5 : 9 + Math.random() * 4;
      const x = GAME.head.x + Math.sin(a) * d, z = GAME.head.z - Math.cos(a) * d;
      let ok = true;
      for (const e of this.queries.foes.entities) {
        const o = e.object3D;
        if (o && Math.hypot(o.position.x - x, o.position.z - z) < 1.2) ok = false;
      }
      if (!ok) continue;
      this.fg.x = x;
      this.fg.z = z;
      this.fg.ry = Math.atan2(GAME.head.x - x, GAME.head.z - z);
      this.spawnFoe(who.k, who.boss, spec.hp, this.fg, x, z, (spec.elite ?? '') as Elite | '');
      if (spec.roam) this.message('¡JEFE ERRANTE!', 2, '#ff8a3d');
      return true;
    }
    return false;
  }

  // Sale uno: los voladores, con su vuelo; si su modelo aún no ha cargado, un zombi verde
  private spawnFoe(k: string, boss: boolean, hp: number, gate: FlyGate, x: number, z: number, elite: Elite | '' = ''): void {
    const flyers = this.world.getSystem(FlyerSystem);
    if (FOE_DEF[k]?.fly) {
      if (flyers?.ready(k)) {
        this.rw.onSpawn(flyers.spawn(k, gate, hp, dv('flySpeed', this.rampLvl), dv('erratic', this.rampLvl)), boss);
        return;
      }
      k = 'zgreen';
    }
    if (!this.enemies.ready(k)) k = 'zgreen';
    this.rw.onSpawn(this.enemies.spawn(k, x, z, hp, boss, elite), boss);
  }

  // con un menú abierto en las gafas (la pausa), los enemigos no se ven: la escena va más fluida (src/core/state.ts, LITE)
  private liteOn = false;
  private stepLite(): void {
    if (LITE.on === this.liteOn) return;
    this.liteOn = LITE.on;
    for (const e of this.queries.foes.entities) if (e.object3D) e.object3D.visible = !LITE.on;
  }

  // ¿da tiempo a derribar a los que hay y a este antes de que llegue? A tu ritmo: el de la oleada anterior o, si vas más despacio, el de
  // esta. (Con «Segundos entre apariciones», mandas tú.)
  private roomFor(next: WaveSpec): boolean {
    if (!this.walkT || num('spawnGap')) return true;
    const P = this.paceNow, per = Math.max(this.repT * P.k, this.pace.now) / P.s;
    let n = shotsFor(next.hp, P.d, next.elite);
    for (const e of this.queries.foes.entities) n += this.enemies.shotsLeft(e, P.d);
    for (const p of this.pending) if (p.gate) n += shotsFor(p.hp, P.d, p.elite);
    return fits(n, per, next.elite === 'fast' ? this.walkT / 1.5 : this.walkT, rankIdx());
  }

  // los que salen por su compuerta, cuando ya está abierta
  private stepPending(dt: number): void {
    for (const p of this.pending) {
      if (!p.gate || (p.t -= dt) > 0) continue;
      const at = this.gates!.spawnPoint(p.gate, this.tmpC);
      this.spawnFoe(p.kind, p.boss, p.hp, this.gates!.frame(p.gate, this.fg), at.x, at.z, p.elite);
      p.gate = null;
    }
  }

  // ---------------------------------------------------------------- el ejercicio

  private exercise(t: number, dt: number): void {
    const ev = this.stEvents;
    ev.length = 0;
    this.stIn.play = !GAME.between;
    if (FLOOR_EX.includes(this.flCfg.ex)) {
      this.flIn.play = this.stIn.play;
      this.flIn.wave = !GAME.between && !this.resting;
      const hs = this.world.getSystem(HatchSystem);
      this.flIn.iwZ = hs ? head.p.z - hs.origin.z : 9;
      const was = this.fl.iw.pst;
      if (this.calibT < 0) this.fl.update(t, dt, this.flIn, this.flCfg, ev);
      if (hs) {
        hs.pow = this.chargePow; // (la bola cargada, a los bichos les impone)
        hs.dipOn = this.calibT < 0 && this.fl.dipAt(head.p.y, this.flCfg, hs.dip); // (y por dónde va tu cara: arriba te saltan; abajo, no)
      }
      if (this.flCfg.ex === 'inchworm') {
        const W = this.fl.iw;
        if (W.phase === 'back' && W.pst === 'down' && was !== 'down') this.tremor(); // (sus flexiones, en la línea)
        W.flash = Math.max(0, W.flash - dt * 1.5);
        hs?.inchVisual(W.phase, W.g, W.flash, t);
      }
    } else {
      this.st.update(t, dt, this.stIn, this.stCfg, ev);
      if (holdsWeights()) this.blackBox(t, dt, ev); // (la caja negra de los ejercicios con pesas: src/core/blackbox.ts)
    }
    const trek = settings.mode === 'trek'; // (en la Travesía no hay bola ni disparo: cada repetición empuja)
    // (volando de pie, las posturas —esquiador, zancadas— son sentadillas a medias a propósito: sin «¡Baja más!» ni avisos de
    // cómo hacer la sentadilla; en el vídeo del usuario salían sin parar)
    const standFly = trek && !!this.trek()?.runner.standMap, dodging = trek && !standFly && !!this.trek()?.runner.dodging;
    for (const e of ev) {
      if (standFly && e.type !== 'rep' && e.type !== 'charge' && e.type !== 'power' && e.type !== 'top') continue;
      if (trek && (e.type === 'charge' || e.type === 'power')) continue;
      if (e.type === 'charge') this.onCharge();
      else if (e.type === 'power') this.onPower(e.level, e.deep);
      else if (e.type === 'rep') {
        // (al diagnóstico: cada repetición, con su carga y su lado; así se ve si un brazo no disparó)
        diagEvent(`repetición${e.perfect ? ' perfecta' : ''}${e.pow > 1 ? ` ×${e.pow}` : ''}${e.side ? ` (${e.side === 'left' ? 'izquierda' : 'derecha'})` : ''}`);
        this.onRep(e.perfect, e.fast, e.pow, e.side, e.lack);
        if (this.flCfg.ex === 'inchworm' && FLOOR_EX.includes(this.flCfg.ex)) this.shockwave(e.pow);
        if (this.flCfg.ex === 'superman' && e.pow >= 4 && settings.mode === 'combat') this.supWave(this.obp);
      }
      else if (e.type === 'partial') {
        // (agacharse bajo una viga o coger impulso para saltar no es una sentadilla mal hecha)
        if (dodging) continue;
        diagEvent(`a medias: ${e.msg}`);
        this.onPartial(e.msg);
      }
      else if (e.type === 'top') this.topCue(e.side);
      else if (e.type === 'swap') this.armSwap(e.side);
      else {
        diagEvent(`aviso: ${e.msg}`);
        this.message(e.msg, 1.4, e.color, true);
        if (e.color === WARN_COL) this.floorWarn(e.msg, e.color);
      }
    }
    if (this.flCfg.ex === 'pushup' && FLOOR_EX.includes(this.flCfg.ex)) this.tempoStep(t); // (tras contar: la repetición aún lo necesita)
  }

  // El aro de la perfecta en las flexiones: al ponerse dorado (ya puedes subir, que es perfecta), un chasquido, como arriba del curl
  private tempoStep(t: number): void {
    const T = this.tp, was = T.ready, deep = T.deepest;
    this.fl.readPush(head.p.y, t, T);
    if (T.deepest >= 1 && deep < 1) this.squashCubs();
    if (!T.ready || was || settings.mode !== 'combat' || !this.ringOn()) return;
    SND.top();
    for (const s of SIDES) haptic(s, 0.4, 35);
  }
  // ---------------------------------------------------------------- los retos de la batalla diminuta (src/combat/tiny-dares.ts)

  // Toca un reto (por lo que llevas de la oleada) y no hay otro: sale
  private dareStep(dt: number): void {
    const d = this.dares[0], hs = this.world.getSystem(HatchSystem);
    if (!d || !hs?.on) return;
    if (hs.daring) this.dareT = 2.5;
    else this.dareT -= dt;
    if (this.dareT > 0 || this.waveDone < d.at * this.waveTarget) return;
    const beasts = hatchFoes(groundList()).map((k) => xrFoe(k, true).k.replace(/^h/, '')), r = hs.dare(d.kind, beasts);
    if (!r) return; // (sus modelos aún no están: al siguiente paso)
    this.dares.shift();
    this.lastDare = d.kind;
    diagEvent(`reto: ${d.kind}`);
    if (r !== true) this.rw.gild(r);
  }
  // Bajas hasta el aro dorado: las setitas que bailan debajo, chafadas
  private squashCubs(): void {
    const n = this.world.getSystem(HatchSystem)?.squash() ?? 0;
    if (!n) return;
    const all = n >= CUBS.n, pts = n * DARE_PTS.cub + (all ? DARE_PTS.cubsAll : 0);
    GAME.score += pts;
    this.message(all ? `¡CHOF! Las ${n} de golpe +${pts}` : `¡CHOF! ${n} +${pts}`, 1.6, '#ffd166');
    SND.combo();
    for (const s of SIDES) haptic(s, 0.8, 110);
  }
  /** Las veces que se dice en una ronda cómo se hace algo (la primera y la segunda que sale mal; luego, solo lo que ha pasado). */
  private teach(what: DareTold, how: string, short: string): void {
    const n = this.taught.get(what) ?? 0;
    this.taught.set(what, n + 1);
    if (n < 2) this.message(how, 2.2, WARN_COL, true);
    else if (short) this.message(short, 1.2, '#ff3b5c');
  }
  /** Lo que ha pasado en un reto: sus puntos y, si ha salido mal, cómo se hace. */
  private readonly onDare = (what: DareTold, at: Vector3, n: number): void => {
    if (GAME.phase !== 'playing') return;
    const P = DARE_PTS, win = (pts: number, text: string): void => {
      GAME.score += pts;
      this.message(`${text} +${pts}`, 1.5, '#3cf0c6');
      SND.top();
    };
    if (what === 'dodge') win(P.dodge, '¡ESQUIVADO!');
    else if (what === 'bite') this.teach(what, n ? '¡Baja cuando se lance!' : '¡Baja cuando se alce!', '¡Mordisco!');
    else if (what === 'dent') this.teach(what, HELM_HOW[settings.exercise] ?? HELM_HOW.pushup, '');
    else if (what === 'helm') win(P.bucket, '¡CASCO FUERA!');
    else if (what === 'cubsBite') this.teach(what, '¡Baja hondo y chafa el corro!', '¡Mordisco!');
    else if (what === 'hands') this.teach(what, '¡Bomba! Baja y devuélvela', '¡Te ha estallado!');
    else if (what === 'surge') win(P.surge, '¡Y por debajo!');
    else if (what === 'surgeHit') this.teach(what, '¡Arriba cuando llegue la onda!', '¡Te ha pillado la onda!');
    else if (what === 'gone') this.message('¡Se te ha escapado!', 1.4, '#ffd166');
    else if (what === 'back') n ? this.message('¡DEVUELTA!', 1.2, '#3cf0c6') : win(P.bomb, '¡DEVUELTA!');
    else if (what === 'boom') {
      if (n) win(P.bossBomb, '¡EN TODO EL JEFE!');
      for (const s of SIDES) haptic(s, 0.6, 120);
    } else if (what === 'call' && settings.exercise === 'pushup') this.world.getSystem(HatchSystem)?.dare('cubs');
  };
  /** El ladrón dorado, si corre por ahí: el rayo va a él aunque mires a otro (en la flexión no se apunta). */
  private tinyThief(): FoeTarget | null {
    return isTiny() && !handsFree() ? (this.world.getSystem(HatchSystem)?.thief ?? null) : null;
  }
  /** En la batalla diminuta no se apunta: el rayo va antes al ladrón dorado y, si no lo hay, al que está a punto de atacarte. */
  private tinyFirst(side: Side | null = null): FoeTarget | null {
    const hs = isTiny() && !handsFree() ? this.world.getSystem(HatchSystem) : null;
    if (!hs?.on) return null;
    if (hs.thief) return hs.thief;
    const e = hs.striker;
    return e && (!side || !oneArm() || (side === 'left' ? e.root.position.x - head.p.x <= 0.05 : e.root.position.x - head.p.x >= -0.05)) ? e : null;
  }

  private ringOn(): boolean {
    return settings.exercise === 'pushup' && settings.mode === 'combat' && on('perfRing') && GAME.phase === 'playing' && !GAME.between && GAME.wave > 0;
  }

  // El curl con un brazo cada vez («Curl: un brazo cada vez»): toca el otro brazo. Que no haya duda (pedido del usuario: «que
  // el propio juego dijera al usuario cuándo cambiar claramente»): delante, en grande en el suelo, la bocina y la vibración
  private armSwap(side: Side): void {
    const txt = `¡Cambia al brazo ${side === 'left' ? 'IZQUIERDO' : 'DERECHO'}!`;
    diagEvent(`cambio de brazo: ${side === 'left' ? 'izquierdo' : 'derecho'}`);
    this.message(txt, 3, ALT_COL, true);
    this.floorWarn(txt, ALT_COL, false);
    SND.swap();
    haptic(side, 0.8, 220);
  }

  /** Lo que hay que hacer en el ejercicio (en el marcador y en el panel de indicaciones): con un brazo cada vez, cuál y cuántas
   * llevas con él. */
  private idleText(ex: string): string {
    if (ex === 'curl' && (this.stCfg.alt ?? 0) > 0) return `Brazo ${this.st.alt.side === 'left' ? 'izquierdo' : 'derecho'} · ${this.st.alt.n} de ${this.stCfg.alt}`;
    return IDLE[ex] ?? '';
  }

  /** La chuleta de los mandos antes de la primera oleada (vuelos y parapente): en un panel a mano con «Aceptar» (en plancha,
   * en el suelo delante de las manos; de pie y antes de colgarte, delante del pecho). Devuelve si hay que esperar. */
  private cardStep(): boolean {
    if (this.cardState === 'ok' || GAME.phase !== 'playing') return false;
    const C = this.cardIn;
    C.mode = settings.mode;
    C.exercise = settings.exercise;
    C.trekFly = num('trekFly') > 0;
    C.flyMap = mapWanted() ? 'map' : '';
    C.flyAlt = num('flyWing');
    C.trekAuto = num('trekAuto') > 0;
    C.barPara = paraWanted() ? str('barPara') : '';
    const card = flyCardOf(C);
    if (!card) {
      this.cardState = 'ok';
      return false;
    }
    // (sin el panel —tras la pausa, o al empezar—: otra vez)
    if (this.cardState === 'none' || (GAME.menu === 'none' && !GAME.paused && this.clock - this.cardAt > 1)) {
      this.cardState = 'wait';
      this.cardAt = this.clock;
      const rows: unknown[] = [{ t: 'title', text: card.title, color: '#3cf0c6' }];
      for (const [a, b] of card.rows) rows.push({ t: 'text', text: `${a}  →  ${b}`, color: '#e8e4ff' });
      rows.push({ t: 'btns', h: 0.1, items: [{ label: 'Aceptar', style: 'primary', onPress: () => {
        this.cardState = 'ok';
        GAME.cardWait = false;
        HOOKS.closeScreen();
      } }] });
      HOOKS.openScreen(rows, { accent: '#3cf0c6', at: settings.exercise === 'pushup' ? 'low' : 'near' });
    }
    return true;
  }

  // el detector de pie empieza de cero (y la caja negra lo apunta, para poder reproducirlo)
  private stReset(y: number): void {
    this.st.reset(y);
    BB.markReset(y);
  }

  // Un fotograma en la caja negra: lo que entró en el detector, lo que dicen las gafas de cada mano (postura nueva o
  // repetida, calculada, mano o mando) y lo que decidió. Solo mira: no cambia nada
  private blackBox(t: number, dt: number, ev: readonly StandEvent[]): void {
    try {
      const xrm = this.world.renderer.xr, frame = xrm.isPresenting ? xrm.getFrame() : null, ref = frame ? xrm.getReferenceSpace() : null;
      for (const s of SIDES) probeSide(PROBE[s], frame as never, ref, frame ? this.input.xr.getPrimaryInputSource(s) : null);
      BB.rec(t, dt, hands, head, this.stIn.play, this.st, this.stCfg.ex, ev, frame ? PROBE : null);
    } catch {
      /* (la caja negra nunca para la partida) */
    }
  }

  // Inchworm: al ponerte de pie tras la vuelta, la onda expansiva en el suelo: lanza a los bichos de las trampillas por el
  // aire hasta la suya y empuja a los demás; desde ×2, también hace daño (como un disparo de esa carga) (RepArena: iwWave)
  private shockwave(pow: number): void {
    const hs = this.world.getSystem(HatchSystem);
    if (!hs) return;
    const at = this.tmpB.copy(head.p).setY(0), reach = hs.shockwave(at, pow), dmg = POW_DMG[pow - 1] || 0;
    let n = 0;
    for (const e of [...this.enemies.targets]) {
      if (!e.alive) continue;
      const c = e.center(this.tmpA);
      if (Math.hypot(c.x - at.x, c.z - at.z) > reach) continue;
      n++;
      const dir = this.tmpC.set(c.x - at.x, 0, c.z - at.z).normalize();
      if (dmg) this.enemies.hit(e.entity, dmg, pow, dir);
      if (e.alive && !e.entity.object3D?.userData.hatch) this.enemies.shove(e.entity, 1.2 * (0.85 + 0.2 * (pow - 1)), 0.5, dir);
    }
    SND.shock(at);
    haptic('left', 1, 160 + 40 * pow);
    haptic('right', 1, 160 + 40 * pow);
    this.message(n ? `¡ONDA EXPANSIVA${pow > 1 ? ' ×' + pow : ''}! Vuelven a su trampilla` : `¡Onda expansiva${pow > 1 ? ' ×' + pow : ''}!`, 1.4, pow > 1 ? '#ff6ae0' : '#40fff0', true);
  }

  // El superman con ×4 (aguantando arriba de más): al bajar, además del rayo, una onda desde la bola alcanza a los que estén
  // cerca y los echa atrás (como la del remo y las dominadas en RepArena: con ×4 revienta también a los cercanos)
  private supWave(at: Vector3): void {
    const reach = 3.5, dmg = POW_DMG[3] || 1;
    let n = 0;
    for (const e of [...this.enemies.targets]) {
      if (!e.alive) continue;
      const c = e.center(this.tmpA);
      if (c.distanceTo(at) > reach) continue;
      n++;
      const dir = this.tmpC.subVectors(c, at).setY(0).normalize();
      this.enemies.hit(e.entity, dmg, 4, dir);
      if (e.alive) this.enemies.shove(e.entity, 1.5, 0.5, dir);
    }
    this.fx.sparks.burst(at, 70, 0xff4d70, 4, 0.035);
    SND.shock(at);
    haptic('left', 1, 260);
    haptic('right', 1, 260);
    this.message(n ? '¡ONDA ×4!' : '¡Onda ×4!', 1.3, '#ff6ae0', false);
  }

  // Arriba del todo en el curl, la elevación frontal o el curl con barra la repetición ya vale; el disparo sale al empezar
  // a bajar (para poder aguantar y cargar), pero aquí ya se nota: un chasquido de luz en las manos, su sonido y, con
  // mandos, una vibración (RepArena: topCue)
  private topCue(side: Side | null): void {
    const p = this.tmpA.set(0, 0, 0);
    let n = 0;
    for (const s of SIDES)
      if ((!side || s === side) && hands[s].ok) {
        p.add(hands[s].wrist);
        n++;
      }
    if (n) {
      p.divideScalar(n);
      this.fx.sparks.burst(p, 12, 0xffe073, 1.6, 0.025);
      this.fx.flashes.at(p, 0xfff2b3, 0.3, 0.12);
    }
    SND.top();
    for (const s of SIDES) if (!side || s === side) haptic(s, 0.5, 40);
  }

  // al bajar: la bola de energía aparece con la carga
  private onCharge(): void {
    this.chargePow = 1;
    SND.charge();
    if (isTiny() && settings.exercise !== 'inchworm') this.tremor();
  }

  // La batalla diminuta: al llegar abajo en la flexión, el suelo de los bichos tiembla (src/combat/hatch-foes.ts): los de cerca, por los
  // aires, y al que iba a atacarte se le va el ataque (y eso vale puntos)
  // (con tres perfectas seguidas, el terremoto: los tumba a todos)
  private tremor(): void {
    const hs = this.world.getSystem(HatchSystem);
    if (!hs?.on || GAME.between) return;
    const quake = this.perfects.fire(), r = hs.tremor(quake ? QUAKE_K : 1, quake);
    for (const s of SIDES) haptic(s, quake ? 1 : r.stun ? 0.45 : 0.25, quake ? 260 : 60);
    if (quake) {
      GAME.score += DARE_PTS.quake;
      this.message(`¡TERREMOTO! +${DARE_PTS.quake}`, 1.6, '#ff8a2a');
      SND.shock(this.tmpA.copy(head.p).setY(0));
      return;
    }
    if (!r.stop) return;
    GAME.score += 100;
    this.message('¡A TIEMPO! +100', 1.2, '#3cf0c6');
    SND.top();
  }

  // aguantando: la carga sube un nivel (deep: la recarga profunda, al bajar mucho de golpe)
  private onPower(p: number, deep = false): void {
    if (this.chargePow <= 0) return;
    this.chargePow = p;
    SND.power(p);
    if (deep) SND.perfect();
    if (p >= 4 && !this.swSides.length) {
      this.fx.ball.flashMax();
      this.fx.sparks.burst(this.fx.ball.pos, 60, 0xff4d70, 3.2, 0.03);
    }
    this.message(deep ? `¡RECARGA PROFUNDA! ×${p}` : `Carga ×${p}`, deep ? 1.3 : 1.2);
    this.chargeFloor(p >= 4 ? '×4 · ¡ARRIBA!' : deep ? `RECARGA ×${p}` : `CARGA ×${p}`, hex(POW_COL[p - 1])); // (en el suelo: aguantando, es lo que ves)
  }

  // a medias (no bajó o no subió lo bastante, le faltó el gesto…): la carga se pierde y el aviso sale en el suelo
  private onPartial(text: string): void {
    this.chargePow = 0;
    SND.partial();
    this.message(text, 1.2, WARN_COL, true);
    this.floorWarn(text);
  }

  // Al subir, la repetición: la bola estalla y de ella salen los rayos; lanzando con las manos, la carga pasa a ellas
  // (como en RepArena: onRep)
  private onRep(perfect: boolean, fast: boolean, powIn: number, side: Side | null = null, lack?: Lack): void {
    if (settings.mode === 'trek') {
      this.trekRep(perfect);
      return;
    }
    GAME.reps++;
    this.waveDone++;
    this.pace.rep(this.repT);
    this.repScore(perfect);
    if (perfect) {
      GAME.perfect++;
      SND.perfect();
      this.message('¡PERFECTA!', 1.0);
    } else {
      // (por qué poco no ha sido perfecta: es lo que hay que arreglar en la siguiente)
      const near = fast ? '' : lackText(lack);
      this.message(fast ? 'Más controlado' : near ? `¡Bien! ${near}` : '¡Bien!', fast ? 1.0 : near ? 1.6 : 0.7, '#ffffff', fast);
    }
    this.perfRing.done(perfect, lack, { depth: this.tp.deepest, time: this.tp.time });
    if (isTiny() && settings.exercise !== 'inchworm' && this.perfects.rep(perfect)) { // (en el inchworm, la onda es la suya)
      this.message('¡TERREMOTO LISTO! Baja', 2.2, '#ff8a2a');
      SND.turbo();
    }
    // (con el corro bailando debajo, esta se ha quedado corta)
    if (isTiny() && this.world.getSystem(HatchSystem)?.cubs.reachable) this.message('¡Más hondo! Chafa el corro', 1.6, '#ffd166', true);
    const pow = Math.max(1, Math.min(4, powIn || 1)), dmg = (perfect ? 2 : 1) + POW_DMG[pow - 1];
    if (pow > 1) this.message(`¡DISPARO ×${pow}!`, 1.1);
    this.chargePow = 0;
    this.obp.copy(this.fx.ball.pos); // (dónde estalló: de ahí sale la onda del superman con ×4)
    const bp = this.fx.ball.fire() ? this.tmpD.copy(this.fx.ball.pos) : null;
    if (bp) {
      this.fx.sparks.burst(bp, 18 + 6 * pow, 0xff5a78, 2.4, 0.03);
      this.fx.flashes.at(bp, 0xff4060, 0.35 + 0.1 * pow, 0.18);
    }
    // las espadas: cada repetición carga la hoja (se derriba a tajos: sin diana ni rayo); los puños, cada mano (un puñetazo
    // con la carga quita vida)
    if (this.swSides.length) {
      this.swords.onRep(perfect, this.swSides, dmg);
      return;
    }
    if (fistsOn()) {
      HTH.taught = true; // (no «lánzala»: se golpea)
      throwCharge(dmg, perfect, pow, true, true, this.env.say);
      if (!this.fistTold) {
        this.fistTold = true;
        this.message('¡Puños cargados! Golpea al enemigo', 2, '#3cf0c6', true);
      }
      return;
    }
    const mode = aimNow(), inXR = this.world.visibilityState.peek() !== VisibilityState.NonImmersive;
    if (inXR && swordSet() && !this.bareTold) {
      this.bareTold = true;
      this.message('Sin los mandos no hay espada: lanza el rayo', 2.5, '#3cf0c6', true);
    }
    if (import.meta.env.DEV) console.info(`rxdbg repetición ${perfect ? 'perfecta' : 'normal'} ×${pow} (puntería ${mode})`);
    // (sin la bola, de la mano del brazo que hizo el curl, o del pecho; en la plancha con un brazo, siempre de la mano que
    // levantas, nunca de la bola: RepArena, onRep)
    const arm = oneArm() && side && hands[side].ok;
    const origin = arm ? this.tmpD.copy(hands[side!].wrist) : (bp ?? (side && hands[side].ok ? this.tmpD.copy(hands[side].wrist) : this.chestPoint(this.tmpD)));
    if (mode === 'auto') this.fireOrb(origin, dmg, perfect, pow, side);
    else if (!throwCharge(dmg, perfect, pow, mode === 'hands', inXR, this.env.say)) {
      if (mode === 'hands') this.fireOrb(origin, dmg, perfect, pow); // (en el ordenador, sin manos: al más cercano)
      else this.fireGaze(origin, dmg, perfect, pow);
    }
  }

  // Con la mirada: al que miras. En los ejercicios en que las manos están ocupadas no la eliges tú, y muchos se hacen mirando al suelo o a
  // la pesa: sin nadie bajo la mirada, el rayo va al más cercano (antes se perdía, «Fallo», y rompía el combo por hacer bien el ejercicio)
  private fireGaze(origin: Vector3, dmg: number, perfect: boolean, pow: number): void {
    const d = headFwd(this.tmpC), e = this.tinyThief() ?? (gazeLock() as FoeTarget | null) ?? this.findLock(head.p, d) ?? (handsFree() ? null : this.nearest());
    if (e) this.strike(origin, e, dmg, perfect, pow, true);
    else this.miss(origin, this.tmpB.copy(origin).addScaledVector(headFwd(this.tmpC), 9), perfect, pow, this.enemies.targets.some((t) => t.alive));
  }

  // Travesía: la repetición empuja por el sendero (sin disparo). Las hechas parado ante un paso cuentan como ejercicio, pero
  // no para el tramo ni dan puntos (lo que toca allí es el otro movimiento). Los avisos y el sonido los pone la Travesía.
  private trekRep(perfect: boolean): void {
    GAME.reps++;
    if (perfect) GAME.perfect++;
    // de pie sobre el mapa, cada repetición carga además un rayo en cada mano (como en Combate: una sacudida hacia un volador)
    if (this.trek()?.runner.standMap) throwCharge(perfect ? 2 : 1, perfect, 1, true, this.world.visibilityState.peek() !== VisibilityState.NonImmersive, this.env.say);
    if (!this.trek()?.rep(perfect)) return;
    this.waveDone++;
    this.repScore(perfect);
  }

  // de dónde sale el rayo si no se ve la bola: delante del pecho
  private chestPoint(out: Vector3): Vector3 {
    return out.copy(head.p).addScaledVector(GAME.fwd, 0.3).setY(head.p.y - 0.25);
  }

  // ---------------------------------------------------------------- el disparo

  /** El zombi en pie más cercano (la puntería automática). */
  private nearest(side: Side | null = null): FoeTarget | null {
    const first = this.tinyFirst(side);
    if (first) return first;
    let best: FoeTarget | null = null, bd = Infinity;
    for (const e of this.enemies.targets) {
      if (!e.alive) continue;
      // (en la plancha con un brazo, cada brazo dispara a su lado: RepArena, pickNearest)
      if (side && oneArm() && (side === 'left' ? e.root.position.x - head.p.x > 0.05 : e.root.position.x - head.p.x < -0.05)) continue;
      const d = e.root.position.distanceToSquared(head.p);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** El zombi más cercano a la dirección d desde o, dentro de la «Ayuda de puntería» (RepArena: findLock). */
  private findLock(o: Vector3, d: Vector3): FoeTarget | null {
    let best: FoeTarget | null = null, bs = 1e9;
    const cone = (num('assist') * Math.PI) / 180;
    for (const e of this.enemies.targets) {
      if (!e.alive) continue;
      const v = e.center(this.tmpA).sub(o), dist = v.length();
      if (dist < 0.05) continue;
      const sc = v.angleTo(d) - Math.atan((e.radius * 1.3) / dist);
      if (sc < cone && sc < bs) {
        bs = sc;
        best = e;
      }
    }
    return best;
  }

  /** Puntería automática: el rayo sale de la bola (o del pecho) hacia el zombi más cercano. */
  private fireOrb(origin: Vector3, dmg: number, perfect: boolean, pow: number, side: Side | null = null): void {
    const e = this.nearest(side);
    if (e) this.strike(origin, e, dmg, perfect, pow);
    else this.miss(origin, this.tmpB.copy(origin).addScaledVector(GAME.fwd, 5), perfect, pow, false);
    if (pow > 1) SND.power(pow, origin);
  }

  /** Apuntando tú: el rayo sale hacia d y se engancha al zombi fijado (forced) o al de la ayuda de puntería. */
  private fireBolt(origin: Vector3, d: Vector3, lockFrom: Vector3 | null, dmg: number, perfect: boolean, forced: FoeTarget | null, pow: number): void {
    const e = forced && forced.alive ? forced : this.findLock(lockFrom ?? origin, d);
    if (e) this.strike(origin, e, dmg, perfect, pow, true);
    else this.miss(origin, this.tmpB.copy(origin).addScaledVector(d, 9), perfect, pow, true);
  }

  // el rayo que sale de una mano (la sacudida o el gatillo): siempre desde la mano
  /** El rayo de la mano a un bicho de los abdominales (Arcos): llega al momento. */
  private fireBug(o: Vector3, tg: AbsBugTarget, c: Charge): void {
    const to = tg.center(this.tmpA), col = boltColor(c.perfect, c.pow), L = boltLevel(c.perfect, c.pow);
    this.fx.bolts.start(o, to, L, col, 1);
    this.fx.flashes.at(o, col, 0.25, 0.12);
    SND.bolt(o, L);
    this.arcs()?.bugFire(tg, c.dmg);
  }

  private fireFromHand(side: Side, o: Vector3, d: Vector3, tg: FoeTarget, c: Charge): void {
    if (import.meta.env.DEV) console.info(`rxdbg rayo ${side} ${hands[side].virt ? 'gatillo' : 'sacudida'} daño ${c.dmg} ×${c.pow}`); // (para probar en el emulador)
    this.fireBolt(o, d, null, c.dmg, c.perfect, tg, c.pow);
    this.fx.flashes.at(o, boltColor(c.perfect, c.pow), 0.25, 0.12);
  }

  // el rayo llega: chispas, destello, sonido y el golpe al zombi (retrocede, o cae si se queda sin vida)
  // El rayo sale hacia el enemigo y viaja hasta él (RepArena: fireOrb/fireBolt con projs): el golpe llega al alcanzarlo
  // (arrive). La puntería automática tarda algo más cuanto más lejos (0,09 s + 3,2 cs por metro); apuntando tú, a 30 m/s
  private strike(from: Vector3, e: FoeTarget, dmg: number, perfect: boolean, pow: number, aimed = false): void {
    const tp = e.center(this.tmpA), col = boltColor(perfect, pow), L = boltLevel(perfect, pow), dist = from.distanceTo(tp);
    this.pace.shot(dmg);
    this.launch(from, tp, e, dmg, perfect, pow, L, col, aimed ? Math.max(0.09, dist / 30) : 0.09 + dist * 0.032, false);
    this.fx.flashes.at(from, col, 0.25, 0.1); // (el fogonazo de la salida: RepArena, muzzle)
    this.fx.sparks.burst(from, 6, col, 1.5, 0.025);
    SND.bolt(from, L);
  }

  // sin nadie a quien dar: el rayo se pierde (apuntando tú, «Fallo»)
  private miss(from: Vector3, to: Vector3, perfect: boolean, pow: number, say: boolean): void {
    const L = boltLevel(perfect, pow), col = boltColor(perfect, pow);
    this.launch(from, to, null, 0, perfect, pow, L, col, say ? Math.max(0.09, from.distanceTo(to) / 30) : 0.09 + from.distanceTo(to) * 0.032, say);
    this.fx.flashes.at(from, col, 0.25, 0.1);
    SND.bolt(from, L);
  }

  private launch(from: Vector3, to: Vector3, e: FoeTarget | null, dmg: number, perfect: boolean, pow: number, L: number, col: number, dur: number, say: boolean): void {
    let p = this.projs.find((x) => !x.on);
    if (!p) p = this.projs.reduce((o, x) => (x.t > o.t ? x : o)); // (como mucho 12 a la vez)
    p.on = true;
    p.lt = this.fx.bolts.start(from, to, L, col, isTiny() ? 0.45 : 1);
    p.from.copy(from);
    p.to.copy(to);
    Object.assign(p, { e, dmg, perfect, pow, L, col, t: 0, dur, say });
  }

  // los rayos en camino: la cabeza sigue al blanco (que puede moverse); al llegar, el golpe
  private stepProjs(dt: number): void {
    for (const p of this.projs) {
      if (!p.on || !p.lt) continue;
      p.t += dt;
      if (p.e && p.e.alive) p.e.center(p.to);
      const k = Math.min(1, p.t / p.dur);
      p.lt.to.copy(p.to);
      p.lt.k = Math.max(p.lt.k, k);
      if (k < 1) continue;
      p.on = false;
      p.lt.arrive();
      this.arrive(p);
    }
  }

  // al llegar (RepArena: boltArrive y updateProjectiles): destello, chispas, el impacto y el daño
  private arrive(p: Proj): void {
    const tp = p.to, L = p.L, e = p.e;
    if (!e) {
      this.fx.flashes.at(tp, p.col, 0.15, 0.12);
      this.fx.sparks.burst(tp, 4, 0x99ffff, 1, 0.03);
      if (p.say) {
        SND.miss();
        GAME.combo = 0; // (un rayo perdido rompe el combo)
        this.message('Fallo', 0.8, WARN_COL); // (del color de lo que sale mal: salía en turquesa, como los aciertos)
      }
      return;
    }
    if (!e.alive) {
      this.fx.sparks.burst(tp, 5, 0xffcc66, 1.5, 0.03); // (ya había caído)
      return;
    }
    SND.boltHit(tp, L);
    this.fx.sparks.burst(tp, 18 + p.pow * 8, p.col, 2.4 + 0.6 * p.pow, 0.028);
    this.fx.flashes.at(tp, p.col, 0.6 + 0.25 * p.pow);
    if (L >= 2) {
      // los cargados, con chispazos eléctricos (RepArena: fx.electric)
      this.fx.sparks.burst(tp, 6 + L * 3, 0xe6e6ff, 2.6, 0.035, 0);
      this.fx.flashes.at(tp, 0xff6650, 0.5, 0.12);
    }
    const d = this.tmpC.copy(tp).sub(p.from).setY(0).normalize();
    this.enemies.hit(e.entity, p.dmg, p.pow, d, p.perfect);
    if (p.perfect) this.rw.onPerfectHit(e, tp, this.enemies.targets, (o, dist) => this.enemies.shove(o.entity, dist, 0.4, this.tmpD.copy(o.root.position).sub(tp).setY(0).normalize()));
    if (e.alive) this.cfx.hit(tp); // (en cómic: líneas de impacto; y si cae, la estrella)
    else this.cfx.kill(tp);
  }

  // un puñetazo: lo aparta (hacia donde iba el puño) y lo aturde; no le quita vida
  private onPunch = (side: Side, t: PunchTarget, v: Vector3, sp: number): void => {
    const e = t as FoeTarget, k = Math.max(0.6, Math.min(1.4, sp / 4)), c = fistsOn() ? HTH[side].c : null;
    // con los puños cargados: el golpe le quita vida (la carga de esa mano, gastada)
    if (c) {
      HTH[side].c = null;
      const hp = this.tmpB.copy(hands[side].wrist).lerp(e.center(this.tmpA), 0.5);
      this.fx.sparks.burst(hp, 26, c.perfect ? 0xffd166 : 0xff8a3d, 3, 0.04);
      this.fx.flashes.at(hp, 0xfff0c0, 0.5, 0.1);
      SND.punch(hp, 1.25);
      SND.boltHit(hp, c.pow > 1 ? 2 : 1);
      haptic(side, 1, 90);
      this.enemies.hit(e.entity, c.dmg, c.pow, this.tmpC.copy(v).setY(0).normalize(), c.perfect);
      return;
    }
    this.enemies.shove(e.entity, 0.55 * k, 0.5, v);
    const hp = this.tmpB.copy(hands[side].wrist).lerp(e.center(this.tmpA), 0.5);
    this.fx.sparks.burst(hp, 14, 0xffd98a, 2.5, 0.035);
    this.fx.flashes.at(hp, 0xfff0c0, 0.35, 0.08);
    if (this.enemies.isMachine(e.entity)) SND.metalHit(hp); // (a un robot, chapa)
    else SND.punch(hp);
    haptic(side, 0.9, 60);
    if (PUNCH.n <= 2) this.message('¡Golpe!', 0.6);
  };

  // ---------------------------------------------------------------- cada fotograma

  update(delta: number, time: number): void {
    const dt = Math.min(delta, 0.05);
    this.stepOutcome(dt);
    spotify().tick(dt); // (la música: se pregunta a Spotify cada pocos segundos)
    this.stepGlide(dt);
    pulse().step(dt); // (el pulso que pasa el móvil, si lo escuchas desde las gafas)
    if (this.wasPaused && !GAME.paused) {
      BEAT.relock(); // (al seguir tras la pausa, el pulso se vuelve a enganchar a la música)
      // «Manos: filtro nuevo» se puede cambiar en la pausa (para comparar) y vale al seguir; con él, los curls empiezan de cero:
      // lo que hiciste en la pausa no es un curl
      this.stCfg.robust = on('handsNew');
      BB.markCfg(time, this.stCfg);
      if (this.stCfg.robust && (this.stCfg.ex === 'curl2' || this.stCfg.ex === 'curl')) {
        this.st.resume();
        BB.markResume();
        this.chargePow = 0;
      }
    }
    this.wasPaused = GAME.paused;
    if (GAME.phase === 'playing' && !GAME.paused) BEAT.step(dt); // (el pulso de la música, para los modos y los enemigos)
    if (GAME.paused) {
      // en pausa: nada se mueve ni sale; el reloj de la ronda tampoco corre
      GAME.startTime += time - this.clock;
      this.clock = time;
      PAUSE_INFO.perks = this.rw.perks.has.size ? 'Mejoras: ' + [...this.rw.perks.has].map((k) => PERKS[k].name).join(' · ') : '';
      PAUSE_INFO.warns = this.warnLog.length ? 'Últimos avisos: ' + this.warnLog.slice(-3).reverse().join(' · ') : '';
      this.centerStep(GAME.phase === 'playing'); // («SEGUIMOS · 3, 2, 1», que no llegaba a verse)
      // (y con el menú abierto, nada lo tapa: el aviso del suelo se quedaba encima de la pausa y el rojo del último golpe, en la vista)
      this.stepFloor(0);
      this.stepGuide(0);
      this.edge.step(dt * 3, head.p, head.q);
      return;
    }
    this.clock = time;
    if (settings.mode === 'bars' || this.barWas.on) this.followBar();
    if (settings.mode === 'trek' || this.boardWorld !== 'forest') {
      // (en la Travesía, el marcador cambia de sitio al pasar al risco y al salir de él)
      const T = this.trek(), wk: WorldKey = T && settings.mode === 'trek' && GAME.phase === 'playing' ? WORLDS[T.runner.worldAt(T.runner.dist) % WORLDS.length].key : 'forest';
      if (wk !== this.boardWorld) {
        this.boardWorld = wk;
        this.placeBoard();
      }
    }
    const inXR = this.world.visibilityState.peek() !== VisibilityState.NonImmersive;
    (globalThis as { __xrOn?: boolean }).__xrOn = inXR;
    if (!inXR) {
      // en el ordenador: flecha abajo (o S) para agacharse (al subir, el rayo sale solo) y Enter para empezar
      const kb = this.input.keyboard;
      const down = kb.getKeyPressed('ArrowDown') || kb.getKeyPressed('KeyS');
      // en la Travesía, además: Espacio salta, C se agacha (bajo la viga), A/D dan un paso a un lado y P (mantenida) te echa
      // al suelo en plancha (con P, la flecha abajo es una flexión); con flexiones, siempre en plancha, y W echa el peso adelante
      const trek = settings.mode === 'trek', prone = trek && settings.exercise === 'pushup', duck = trek && kb.getKeyPressed('KeyC'), plank = trek && (prone || kb.getKeyPressed('KeyP'));
      const lean = prone || (trek && settings.exercise === 'lunge');
      // (Arcos con abdominales: tumbado; C, medio tumbado; Espacio, sentado; A/D, inclinarte a un lado)
      const absD = settings.mode === 'arcs' && settings.exercise === 'abs' && GAME.phase === 'playing';
      // el cuerpo del teclado se mueve en tiempo real (`delta`, sin el tope de 50 ms de lo demás), como un cuerpo de verdad,
      // e igual vaya como vaya la imagen (`e6`, `e8`): la Travesía mide tus movimientos con el reloj de verdad y, con el tope, a
      // menos de 20 imágenes por segundo el cuerpo iba a cámara lenta respecto al recorrido (a 10, el salto subía a menos de
      // la velocidad que cuenta como salto y nunca se saltaba nada: le pasaba a la partida simulada, sin tarjeta gráfica)
      const e6 = 1 - Math.exp(-6 * delta), e8 = 1 - Math.exp(-8 * delta);
      this.world.camera.position.z += ((lean && kb.getKeyPressed('KeyW') ? -0.16 : 0) - this.world.camera.position.z) * e8;
      if (trek && kb.getKeyDown('Space') && this.desktopHop <= 0) this.desktopHop = 0.45;
      this.desktopHop = Math.max(0, this.desktopHop - delta);
      const hop = this.desktopHop > 0 ? 0.16 * Math.sin((Math.PI * (0.45 - this.desktopHop)) / 0.45) : 0;
      const absUp = kb.getKeyPressed('Space') ? 0.6 : kb.getKeyPressed('KeyC') ? 0.3 : 0;
      this.desktopDrop += ((absD ? 1.45 - absUp : plank ? (down ? 1.28 : 1.1) : down ? 0.4 : duck ? 0.36 : 0) - this.desktopDrop) * e6;
      this.world.camera.position.y = 1.6 - this.desktopDrop + hop;
      const lat = trek || absD ? ((kb.getKeyPressed('KeyD') ? 0.4 : 0) - (kb.getKeyPressed('KeyA') ? 0.4 : 0)) * (absD ? 0.5 : 1) : 0;
      this.desktopSide += (lat - this.desktopSide) * e8;
      this.world.camera.position.x = this.desktopSide;
      if (kb.getKeyDown('Enter') && GAME.phase !== 'playing') {
        unlockAudio();
        this.startRound();
      }
    }
    // la cabeza (la lee el sistema de las manos, src/input/hand-system.ts)
    GAME.head.copy(head.p);
    // hacia dónde mira el cuerpo: la cabeza en horizontal, girando despacio (la bola no da latigazos)
    headFwd(this.gaze);
    // (mirando al suelo —tumbado, en plancha— manda la coronilla, no la mirada: src/input/body-dir.ts)
    bodyDir(head.q, this.bodyD, settings.exercise === 'splank');
    VIEW_FRAME.roll = settings.exercise === 'splank' && settings.mode === 'combat'; // (de lado, los avisos con tu cabeza)
    const want = Math.atan2(this.bodyD.x, this.bodyD.z);
    let dy = want - this.bodyYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.bodyYaw += dy * Math.min(1, dt * 2.5);
    GAME.fwd.set(Math.sin(this.bodyYaw), 0, Math.cos(this.bodyYaw));

    const playing = GAME.phase === 'playing';
    this.stepWarm(dt, playing);
    this.stepLite();
    this.centerStep(playing);
    this.stepCareer(dt);
    if (playing && !VIEW.duel) { // (mientras se ve la carátula del duelo, la ronda espera)
      if (settings.mode !== 'arcs' && settings.mode !== 'touch' && settings.mode !== 'bars' && settings.mode !== 'flow') this.exercise(time, dt); // (en Arcos y Toques no hay detector: lo que cuenta es pasar los arcos o tocar)
      if (!GAME.between) this.workT += dt; // (el tiempo de oleada, para las calorías)
      // oleadas: el descanso (no sale nadie); luego van saliendo de la cola, de uno en uno (con ritmo, en el pulso), sin
      // pasar de «Máximo a la vez»; cuando no queda nadie, oleada superada
      this.stepIntro(dt);
      this.rw.playStep(dt, time, !GAME.between);
      // tumbado, los voladores vienen bajos, a la altura de la cabeza (RepArena: lowFly, lowFlyY, SUP_ATK)
      const ex = this.flCfg.ex, cl = (v: number): number => Math.max(0.3, Math.min(0.8, v));
      // (en el superman, más a ras de suelo —entre 22 y 45 cm—: boca abajo la vista va al suelo y a 0,5-0,8 m quedaban por
      // encima de ella; RepArena XR, docs/ERGONOMIA.md)
      GAME.lowFly = ex === 'splank' ? cl(this.fl.sp.ref + 0.03) : ex === 'superman' ? Math.max(0.22, Math.min(0.45, this.fl.su.ref + this.flCfg.supRange / 100 + 0.04)) : 0;
      // el superman, «aguante que protege»: arriba no te tocan; tumbado, pican pasado el descanso (src/combat/flight.ts)
      if (ex === 'superman') {
        const E = this.supEnv, up = this.fl.su.state === 'up';
        this.supRest = up || GAME.between ? 0 : this.supRest + dt;
        E.hold = this.flCfg.supHold;
        E.up = up;
        E.time = this.clock - GAME.startTime;
        E.rest = this.supRest;
        E.restMax = num('supRest') || 5;
        GAME.sup = E;
      } else GAME.sup = null;
      // (en Barras, colgarse espera a que se acepte la chuleta del parapente)
      GAME.cardWait = settings.mode === 'bars' && !GAME.wave && this.calibT < 0 && this.cardStep();
      if (this.calibT >= 0) this.calibStep(dt);
      else if (this.resting || this.restT > 0) {
        // el descanso (o los 3 s antes de la primera): las cartas, que hacen esperar; el cofre
        if (this.resting) this.rw.restStep(dt, time, this.restT <= 0);
        if (this.rw.lateStart) {
          this.rw.lateStart = false;
          if (this.restT <= 3) this.restT = 3; // (elegida tarde: 3 s para prepararte)
        }
        // (con el asistente del vuelo en marcha, la Travesía espera: ni descanso ni cuenta atrás; con el de los abdominales,
        // Arcos también; y, antes de la primera oleada, hasta que se acepte la chuleta de los mandos)
        const hold = (this.trek()?.holding() ?? false) || (settings.mode === 'arcs' && !GAME.wave && (this.arcs()?.holding() ?? false)) || (!this.resting && !GAME.wave && this.cardStep());
        if (hold) this.restT = Math.max(this.restT, 3);
        else if (this.restT > 0) this.restT -= dt;
        if (!hold && this.restT <= 0 && !(this.resting && this.rw.waits())) this.endRest();
      } else if (!GAME.between && settings.mode === 'arcs') {
        if (!this.arcs()?.waveLeft()) this.waveCleared(); // (Arcos: sin nada por salir ni por pasar)
      } else if (!GAME.between && settings.mode === 'trek') {
        if (!this.trek()?.waveLeft(GAME.wave - 1)) this.waveCleared(); // (Travesía: al llegar al cofre del tramo)
      } else if (!GAME.between && settings.mode === 'touch') {
        if (!this.touch()?.waveLeft()) this.waveCleared(); // (Toques: sin nada por llegar ni por tocar)
      } else if (!GAME.between && settings.mode === 'flow') {
        if (!this.flow()?.waveLeft()) this.waveCleared(); // (Flow: acabada su coreografía)
      } else if (!GAME.between && settings.mode === 'bars') {
        if (this.bars()?.waveCleared()) this.waveCleared(); // (Barras: sin pompas por reventar, o aguantado el colgado)
      } else if (!GAME.between) {
        this.spawnT -= dt * this.rw.spawnK(); // (en el relámpago, el doble de seguidos)
        this.stepPending(dt);
        let coming = 0;
        for (const p of this.pending) if (p.gate) coming++;
        if (this.dares.length) this.dareStep(dt);
        const about = this.enemies.aliveCount() + coming;
        this.pace.step(dt, about > 0);
        // (sin nadie delante, el siguiente sale ya: nada de repeticiones al aire)
        if (!about && !num('spawnGap')) this.spawnT = Math.min(this.spawnT, PACE.empty);
        // con ritmo, los enemigos salen en el pulso (sin ritmo, cuando toca)
        const beat = !BEAT.period() || BEAT.hit, next = this.queue[0];
        if (next && this.spawnT <= 0 && about < this.maxAlive && beat && (!about || this.roomFor(next)) && this.spawnOne(next)) {
          this.queue.shift();
          this.spawnT = next.wait ?? this.repT;
        }
        this.enemies.last = GAME.wave > 0 && !this.queue.length && coming === 0 && this.enemies.aliveCount() === 1; // (el último en pie se enfurece)
        if (!this.queue.length && coming === 0 && this.enemies.aliveCount() === 0 && !this.enemies.rocks.flying()) this.waveCleared();
      }
    }
    // las manos: lanzar el rayo (la sacudida o el gatillo), la mirada y el puñetazo
    const mode = aimNow(), env = this.env, fists = fistsOn();
    // las espadas: las manos que las llevan (con el mando) y lo que pasa con ellas
    // (con las manos desnudas no hay espada: se juega con la bola y el rayo)
    for (const s of SIDES) SWORD_HANDS.see(s, hands[s].ok, hands[s].isHand);
    SWORD_HANDS.sides(swordSet() && settings.mode === 'combat' ? str('sword') : 'off', str('swordHand'), this.swSides);
    const S = this.swEnv;
    S.sides = this.swSides;
    S.laser = str('swordKind') === 'laser';
    S.minSpeed = num('swordSpeed');
    S.block = on('swordBlock');
    S.squat = num('squatDepth') / 100;
    S.playing = playing && !GAME.between;
    this.swords.update(dt, S);
    // (de pie sobre el mapa de la Travesía, contra sus voladores: la sacudida de la mano, siempre)
    const ffT = settings.mode === 'trek' && this.trek()?.runner.standMap ? this.trek()! : null;
    // (los abdominales de Arcos, contra sus bichos: cada abdominal rápido carga y la sacudida lanza)
    const abT = settings.mode === 'arcs' && this.arcs()?.bugsOn ? this.arcs()! : null;
    env.targets = ffT ? ffT.ffTargets : abT ? abT.bugTargets : this.enemies.targets;
    env.on = ffT || abT ? playing : playing && mode === 'hands' && !fists && !this.swSides.length;
    env.sword = this.swSides.length > 0;
    env.playing = playing && !GAME.between;
    env.byGaze = str('throwPick') !== 'hand';
    env.assist = num('assist');
    throwStep(dt, time, env);
    if (playing && mode === 'gaze' && !this.swSides.length) { // (con espadas, la diana la pone la espada cargada)
      // (sin nadie bajo la mirada y con las manos ocupadas, la diana, en el más cercano: a ese irá el rayo)
      const g = gazeLockStep(time, head.p, this.gaze, this.enemies.targets, num('assist')) as FoeTarget | null, e = this.tinyThief() ?? g ?? (handsFree() ? null : this.nearest());
      if (e && !e.hidden) this.locks.show(e);
    }
    punchStep(dt, playing && (on('punch') || fists) && !this.swSides.length, this.enemies.targets, this.onPunch);
    // la carga en cada mano: un orbe en la muñeca, del color de la carga (con los puños, en el puño)
    for (const s of SIDES) {
      const c = HTH[s].c, h = hands[s];
      this.fx.orbs.set(s, (env.on || fists) && h.ok && c ? this.tmpB.copy(h.wrist).addScaledVector(GAME.fwd, 0.05) : null, !!c?.perfect, c?.pow ?? 1, time);
    }
    this.locks.step(dt, head.p);
    // la bola: a un metro del pecho, a su altura (por debajo de los ojos), hacia donde mira el cuerpo
    // (tumbado o en plancha, el pecho va casi a ras de la cabeza; en la plancha con un brazo, en cuanto levantas uno, la bola
    // se va a esa mano: el rayo sale de ella, no de la bola. RepArena: sorbAt)
    const lift: Side | null = oneArm() && settings.exercise === 'plank1' ? (this.fl.pl.left.state === 'up' && hands.left.ok ? 'left' : this.fl.pl.right.state === 'up' && hands.right.ok ? 'right' : null) : null;
    const sup = settings.exercise === 'superman' && settings.mode === 'combat';
    if (lift) this.ballTarget.copy(hands[lift].wrist).setY(hands[lift].wrist.y + 0.06);
    else if (sup) this.supBallAt(this.ballTarget);
    else if (skyFoes()) {
      // el press de pecho (boca arriba): encima del pecho, por encima de las pesas con los brazos estirados (a 90 cm de los
      // ojos, a unos 24° de la vertical hacia los pies, fuera del camino de los voladores), donde se ve mirando arriba; antes
      // iba a un metro hacia los pies, a ras de suelo, y quedaba entre las piernas
      this.ballTarget.set(GAME.head.x + GAME.fwd.x * 0.38, GAME.head.y + 0.85 + 0.012 * Math.sin(time * 1.7), GAME.head.z + GAME.fwd.z * 0.38);
    }
    else {
      // (de 32 cm bajo los ojos de pie a 12 cm con la cabeza baja, sin saltos: antes, al cruzar 1 m —la sentadilla honda, los
      // fondos—, la bola subía 20 cm de golpe justo cuando la miras para soltarla; docs/ERGONOMIA.md, C1)
      const k = clamp((GAME.head.y - 0.9) / 0.2, 0, 1), n = isTiny() ? 1 - clamp((GAME.head.y - 0.7) / 0.4, 0, 1) : 0; // (n: en plancha, cerca y a ras de suelo)
      const d = 1 + (this.ballD() - 1) * n, y = Math.max(0.22, GAME.head.y - 0.12 - 0.2 * k);
      this.ballTarget.set(GAME.head.x + GAME.fwd.x * d, y + (0.115 - y) * n + 0.012 * (1 - 0.6 * n) * Math.sin(time * 1.7), GAME.head.z + GAME.fwd.z * d);
    }
    this.perfRing.step(dt, this.ringOn(), this.tp, this.ballTarget.x, this.ballTarget.z, this.perfects.n, this.perfects.armed);
    // (con espadas no hay bola: la carga va en la hoja)
    this.fx.ball.update(dt, this.ballTarget, playing && !this.swSides.length ? this.chargePow : 0, sup ? this.supBallK() : -1);
    if (this.fx.ball.visible !== GAME.ballOn && this.fx.ball.visible) {
      // (al diagnóstico, dónde sale la bola: si no se ve, ¿estaba lejos de la mirada?)
      const to = this.tmpA.subVectors(this.ballTarget, head.p), d = to.length(), f = headFwd(this.tmpC);
      diagEvent(`bola: a ${Math.round(d * 100)} cm de la cabeza, a ${Math.round((Math.acos(Math.max(-1, Math.min(1, to.dot(f) / Math.max(d, 1e-6)))) * 180) / Math.PI)}° de la mirada`);
    }
    GAME.ballOn = this.fx.ball.visible;
    GAME.ballPos.copy(this.fx.ball.pos);
    this.stepProjs(dt);
    this.fx.bolts.update(dt, GAME.head);
    this.fx.sparks.update(dt);
    this.fx.flashes.update(dt);
    this.cfx.update(dt);
    this.stepFloor(dt);
    this.stepGuide(dt);
    this.edge.step(dt, GAME.head, head.q);
    // el marcador
    if (this.msgT > 0) {
      this.msgT -= dt;
    }
    this.stepTrophy(dt);
    // un momento especial (las luciérnagas destellan más vivas): la fiebre, el relámpago, el turbo o la supervelocidad
    const tk = settings.mode === 'trek' ? this.trek()?.runner : null;
    SPECIAL.on = GAME.phase === 'playing' && !GAME.paused && !GAME.between && (!!this.rw?.rush.on || (settings.mode === 'arcs' && !!this.arcs()?.arx.fever) || (!!tk && (tk.tk.turbo || tk.superT > 0)) || (settings.mode === 'bars' && !!this.bars()?.ropeTurbo));
    this.boardT -= dt;
    if (this.boardT <= 0) {
      this.boardT = 0.25;
      if (playing && !GAME.between && !GAME.paused && !this.resting) this.race.step(this.waveDone, this.waveTarget);
      this.refreshBoard();
    }
  }
}
