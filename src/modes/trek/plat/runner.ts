/**
 * La Travesía de plataformas en marcha: dónde vas en el recorrido, a qué velocidad, cuándo te paras ante un paso y cómo se
 * juzga cada pieza. El impulso es el de la Travesía de siempre (`Trek`, path.ts: cada repetición empuja según su ritmo y lo
 * hondo que bajas; sin repeticiones, frenas; seis seguidas a buen ritmo, el turbo), sin sus retos: los de aquí son las
 * piezas del recorrido (course.ts), juzgadas con lo que hace el cuerpo (moves.ts).
 *
 * - **Fluidas** (hueco, viga baja, obstáculo a un lado, tronco): se pasan sin parar, porque el avance siempre sigue (se
 *   entrenan los reflejos: pedido del usuario tras probar el PR A); si fallas, chocas: frenas a la mitad y se rompe la
 *   racha, sin perder vidas, y sigues. El hueco se salta en marcha, al llegar a su borde: el mundo te lleva al otro lado
 *   con la velocidad que traías; si no saltas a tiempo, tropiezas al cruzarlo (nunca se cae).
 * - **Cada salto se nota**: el mundo baja y sube bajo los pies (`dip`, hasta `JUMP_LIFT`), como si el salto te elevara
 *   mucho más que lo que sube tu cabeza. En el aire llevas tu inercia: la velocidad no cae y, al aterrizar, sigues igual.
 * - **La plataforma** (alta: de 0,8 a 1,5 m) se sube con un **supersalto** en marcha al llegar a su borde: sentadilla
 *   honda (`DEEP_WIN` s antes, como mucho) y salto; el mundo baja su altura mientras estás en el aire. Sin sentadilla honda
 *   o sin salto, tropiezas y subes a trompicones. Al acabarla, bajas sola, suave. La de un **burpee** (llega tras un túnel)
 *   se sube con un salto normal.
 * - **El túnel** se pasa en marcha, en plancha: echado, no empujas, pero la velocidad que traías se mantiene (y como poco
 *   `CRAWL_V` cerca y dentro de él), así que pasas por debajo sin hacer nada más; si la cabeza no va baja, chocas con el
 *   techo. Al salir, de pie.
 * - **Las frutas** flotan a la altura de la cabeza, a un lado: se cogen apartando la cabeza hacia ellas. Llenan la barra de
 *   energía (`FRUIT_E` cada una; la especial, entera); llena, **supervelocidad** (`SUPER_K` la máxima, `SUPER_T` s).
 * - **Los enemigos** llegan andando hacia ti (`FOE_V`, desde `FOE_WAKE` m): **la seta**, por el centro, se pisa saltando
 *   cuando llega a tus pies (se chafa y rebotas: el mundo baja otra vez bajo los pies); **el cangrejo**, pegado a un lado,
 *   se esquiva con un paso al otro (elegido por el usuario). Si no, te muerden: frenas a la mitad y se rompe la racha.
 * - **Pasos**: solo el cofre al final del tramo: el mundo frena suave (`HALT_BRAKE`) hasta dejarte a `STOP_AT` (1 m). Dice
 *   al aparecer qué hay dentro (una llave —con tres, el tesoro— y una gema, como en la Travesía clásica) y al llegar se abre.
 * - **El fantasma**: cada `GHOST_DT` s se apunta dónde vas; al acabar, si llegaste más lejos que nunca, se guarda
 *   (`PLAT_GHOST`) y la ronda siguiente compara contigo (`ghostDiff`). La medalla, por las piezas superadas sin chocar.
 * - **Más deprisa que la Travesía clásica** (`PLAT_SPEED`, pedido del usuario): la misma «Velocidad de avance», un 35 % más,
 *   y acelera antes.
 *
 * Lógica pura, sin IWSDK: lo que pide del juego, en `PlatEnv`; lo que se ve y se oye, en los sucesos de `ev`, que la
 * partida aplica en orden y vacía.
 */
import { HEAD_TOP, type TrekEnv, type TrekEv } from '../env.js';
import { Trek, TREK_TURBO_V, TREK_VMAX, trekK } from '../path.js';
import { buildCourse } from './course.js';
import { ArmShot, FF, FlyFoes, type FfKind } from './fly-foes.js';
import { STAND, StandPilot } from '../map/stand-pilot.js';

/** Los voladores sobre el mapa: la altura de tu sitio en su marco (m, a la que vuelven), lo deprisa que te siguen el rumbo y la
 * altura (s), lo que más te aparta un viraje o un picado (m/s), lo que vuelve tu sitio al centro (1/s), el primero (s) y cada
 * cuánto el dragón (s). */
export const MAP_FF = { a0: 6, tau: 2.5, v: 6, back: 0.4, first: 20, boss: 240 } as const;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
import { PORTAL_AT, worldLenFor, worldNo, WORLD_LEN, WORLDS } from './worlds.js';
import { formText } from './texts.js';
import { buildGrade, gradeH, gradeK, gradeSlope, type Grade } from './grade.js';
import { BodyMoves, WAVE_BACK, LUNGE_FWD, LUNGE_SIDE_K, moveCfg, PRONE_FWD, PRONE_SIDE_K, PRONE_SIDE_MIN, type MoveCfg } from './moves.js';
import { boardSide, boardTilt, FLY, FlyBody, flyIn, flyModel, Glider, HandLine, HL, type FlyIn } from './fly.js';
import { ECHO_COL, EchoTrack } from '../../../core/ctrl-echo.js';
import { calDone, MOVE_CAL, MoveCal, type CalEv, type CalKey, type MoveCalData, type PlankCal, type StandCal } from '../../../core/move-cal.js';
import { plankDraft, plankMoves, type PlankDraft, type PlankSig } from './plank-cal.js';
import { standMoves, tuneStand, type StandSig } from '../map/stand-cal.js';
import { GATE_BOUNCE, GATE_HELP, GATE_LO, GATE_R, ARCH_CLEAR, BERRY_R, CRACK_W, FLY_KINDS, FLY_V, LAND_D, PILLAR_W, RING_R, UPDRAFT_W, ASK_AHEAD, LANE_NEED, ARMS_KINDS, CLIMB_SLOPE, CLIMB_SWAY, GRIP_NARROW, GRIP_WIDE, PAW_R, PAW_U, REACH_NEED, SLAP_VY, SLIT_ROLL, TILT_NEED, WAVE_WIN, BOSS_WIND_LUNGE, BOSS_WIND_PRONE, CANNON_AT, isPirate, BOB_EARLY_MIN, BOB_EARLY_S, BOB_OK, bobY, SINK_GRACE, SINK_IDLE, SINK_V, COL_ASK, COL_OK, COL_WARN, CRAB_U, FLUID, FOE_V, FOE_WAKE, BOX_CLEAR, platTune, ARMS_DY, ARMS_IN, ARMS_OUT, ARMS_SH, GLIDE_CATCH, GLIDE_DROP, GLIDE_LIFT, GLIDE_V, glideArc, glideU, BOSSES, BOSS_AWAY, BOSS_DIZZY, BOSS_DUCK, BOSS_FLY, BOSS_FURY, BOSS_GAP, BOSS_HOP_T, BOSS_HP, BOSS_LIFT, BOSS_PTS, BOSS_STEP, BOSS_THROWS, BOSS_WIND, BOSS_Z, type BossShot, CLIFF_WALL, LEAN_K, ROCKFALL_T, ASIDE_U, FIRE_AT, FIRE_DUR, FIRE_R, FIRE_WIND, QUAKE_AT, QUAKE_V, QUAKE_WIN, QUAKE_WIND, WALKERS, FORK_PICK, FORK_RAMP, FORK_U, SPRING_DEEP, SPRING_LIFT, SPRING_V, SPIT_FAR, SPIT_FREE, SPIT_NEAR, SPIT_R, SPIT_V, SPIT_WIND, FRUIT_WIN, GHOST_DT, HALT, HALT_BRAKE, LAND_PAST, PLAT_GEMS, PLAT_GHOST, PLAT_SEE, STOP_AT, type Course, type Piece, type PieceKind, type PlatEnv, type PlatEv, type PlatPos, type PlatSnd } from './types.js';

/** La Travesía de plataformas va más deprisa que la clásica (la «Velocidad de avance» por esto) y acelera antes (m/s² de
 * más mientras empuja una repetición). */
export const PLAT_SPEED = 1.35, PLAT_ACCEL = 0.6;
/** Lo de serie de los ajustes que cambia el asistente del vuelo (por si aún no están guardados). */
/** Lo que espera el asistente tras calibrar (s: lo que tarda el mundo en recolocarte, 0,8 s, y algo más), lo más lejos que
 * puede ir la cabeza del centro del vuelo en plancha (m) y cuánto así para volver a centrarlo (s). */
const COACH_WAIT = 1.2, FLY_FAR = 0.35, FLY_FAR_T = 1.5;
/** El aterrizaje: lo que queda del recorrido en que te baja el juego si llegas en el aire (m) y lo bajo que hay que estar para
 * posarte tú (m). */
const LAND_HELP = 5, LAND_TOUCH = 0.7;
/** Volando, las marchas: cuántas, lo que suma cada una a la máxima, lo que se pierde por segundo (y frenando del todo) y lo
 * deprisa que se gana su velocidad (de la máxima por segundo). */
const FLY_GEARS = 5, GEAR_K = 0.15, GEAR_LOSS = 0.12, GEAR_BRAKE = 2, GEAR_ACC = 1.2;
// (como un ave: lo que corre de más el recorrido a buen ritmo de flexiones, si viene solo, y en picado entero, × la máxima)
const WING_FAST = 0.3, WING_DIVE = 0.25;
/** Volando, de canto: desde cuánto ladeas la cabeza (rad) el lado se queda quieto, y lo que sigue quieto al enderezarte (s). */
const ROLL_LOCK = 0.3, ROLL_HOLD = 0.4;
/** Cada salto: cuánto baja el mundo en lo más alto (m: como si te elevara) y lo que dura en el aire si no hay hueco (s). */
export const JUMP_LIFT = 0.45, AIR_T = 0.55;
/** El salto del hueco: lo que dura como poco y como mucho (s; si tu velocidad no te lleva al otro lado en HOP_MAX, el
 * mundo te lleva algo más deprisa) y desde dónde vale despegar (m antes del borde: lo que recorres en GAP_EARLY_S, como
 * poco GAP_EARLY_MIN). */
export const HOP_MIN = 0.45, HOP_MAX = 0.9, GAP_EARLY_S = 0.6, GAP_EARLY_MIN = 1.5;
/** El tropiezo (el hueco sin saltar): a qué velocidad cruzas como poco (m/s) y lo que dura como poco (s). */
export const TRIP_V = 1.2, TRIP_MIN = 0.6;
/** Chocar o tropezar: la velocidad que te queda (la mitad: frenas, pero sigues). */
export const HIT_KEEP = 0.5;
/** La plataforma: lo que tarda en subirte a trompicones si no saltas y en bajarte al acabarla (s, más por cada m de
 * altura: suave también en las altas); el supersalto, lo que dura en el aire (s) y lo que tarda el suelo en subir (s); y la
 * sentadilla honda que pide, como mucho tantos s antes del salto. */
export const CLIMB_T = 0.45, DROP_T = 0.45, LEV_PER_M = 0.4, SUPER_AIR_T = 0.9, SUPER_LEV_T = 0.6, DEEP_WIN = 1.5;
/** El supersalto vale desde antes del borde (pedido del usuario: hecho cerca de la plataforma, ya te sube a ella): desde lo
 * que recorres en STEP_EARLY_S s o, como poco, STEP_EARLY_MIN m. Si saltas antes del borde, el mundo te lleva en el aire
 * hasta encima de la plataforma (`STEP_LAND` m pasado su borde), a tu velocidad o algo más deprisa si no llegas. */
export const STEP_EARLY_S = 1.2, STEP_EARLY_MIN = 3.5, STEP_LAND = 0.5;
/** El túnel: la velocidad que llevas como poco cerca y dentro de él, echado (m/s), y desde dónde (m antes). */
export const CRAWL_V = 1.2, CRAWL_NEAR = 15;
/** Las frutas: la energía de cada una (la especial, toda), lo que dura la supervelocidad (s) y cuánto más que la máxima. */
export const FRUIT_E = 0.25, SUPER_T = 5, SUPER_K = 1.3;
/** En plancha (la Travesía con flexiones). Suave («Avance solo»): lo deprisa que avanzas sin hacer nada (× la máxima). El
 * acelerón (echar el peso adelante): lo que dura (s), a qué velocidad como poco (× la máxima) y lo que hay que esperar para el
 * siguiente (s). */
export const AUTO_K = 0.55, DASH_T = 1.5, DASH_K = 1.15, DASH_CD = 4;
/** En zancada: las bajadas con cada pierna si no se dice (el ajuste «Zancada: bajadas con cada pierna») y, en la estática
 * (que avanza sola y apenas pide bajadas), lo que se tarda como mucho en cambiar de pierna (s por cada bajada que toca). */
export const LEG_REPS = 10, LEG_S = 3;
const LUNGE_SKIP: PieceKind[] = ['crawl', 'burpee'];
/** Lo que sale además en plancha: el paso lateral (elegido por el usuario: caminar con las manos a un lado). */
const PRONE_EXTRA: PieceKind[] = ['lane'];
/** Lo que sale además en plancha en el tramo `i`: el paso lateral y tres de los demás movimientos de brazos, cada tramo otros
 * (así caben y todos acaban saliendo). */
export function proneExtra(i: number): PieceKind[] {
  const n = ARMS_KINDS.length, o = (i * 3) % n;
  return [...PRONE_EXTRA, ARMS_KINDS[o], ARMS_KINDS[(o + 1) % n], ARMS_KINDS[(o + 2) % n]];
}
/** Dónde se avisa de lo que viene (m antes de la cabeza, o lo que recorres en tantos s si es más): las fluidas, a 4 m o
 * 1,4 s; el obstáculo a un lado y el hueco, antes (para prepararse). */
export const WARN_AT = 4, WARN_S = 1.4, SIDE_WARN_AT = 6, SIDE_WARN_S = 1.8;
/** Mientras pasa bajo ti: la ventana del tronco (m, o lo que recorres en LOG_WIN_S si es más) y la del obstáculo a un lado
 * (m). */
export const LOG_WIN = 0.45, LOG_WIN_S = 0.3, SIDE_WIN = 0.35;
/** Desde cuánto antes de un reto y hasta cuánto después (s) lo que haces es por él (`dodging`): el gesto y levantarse. */
export const DODGE_AHEAD = 1.1, DODGE_BACK = 1.2;
/** Lo que queda atrás de una pieza antes de quitarla (m). */
export const BEHIND = 8;
/** Cuántos segundos antes de un obstáculo a un lado el centro deja de seguir a la cabeza. */
export const SIDE_HOLD_S = 3;
/** Pisar la seta: el rebote (el mundo baja esto bajo los pies, m, en AIR_T s) y los puntos; esquivar el cangrejo, los suyos. */
export const BOUNCE_LIFT = 0.55, STOMP_PTS = 200, CRAB_PTS = 150;
/** El cofre: sus puntos, los del tesoro (con tres llaves) y las llaves que pide (los de la Travesía clásica). */
export const CHEST_PTS = 400, TREASURE_PTS = 1500, TREASURE_KEYS = 3;

/** Un escupitajo en el aire: de qué cangrejo, cuánto lleva, cuándo llega (s) y dónde estaba tu cabeza al lanzarlo. */
interface Spit {
  p: Piece;
  t: number;
  end: number;
  x: number;
  y: number;
}

/** Tu mejor Travesía de plataformas (el fantasma): hasta dónde llegaste, tus puntos y dónde ibas cada GHOST_DT s. */
export interface PlatGhost {
  dist: number;
  score: number;
  tl: number[];
}

/** Lo que sale al acabar la ronda: la medalla (por las piezas superadas sin chocar: 95 % oro, 80 % plata, 60 % bronce,
 * como en Arcos), los metros, si llegaste más lejos que nunca, las frutas y el fantasma nuevo que hay que guardar. */
export interface PlatEnd {
  medal: [string, string] | null;
  dist: number;
  farther: boolean;
  fruits: number;
  ghost: PlatGhost | null;
}

/** Lo que mide el tramo hasta el cofre (m) con las repeticiones de su oleada: unos 3,5 m por repetición (por PLAT_SPEED),
 * entre 40 y 400. */
export const tramoLen = (reps: number): number => Math.max(40, Math.min(400, Math.round(reps * 3.5 * PLAT_SPEED)));

/** La velocidad más alta con los ajustes (m/s): «Velocidad de avance» y el turbo. */
export const platVmax = (env: PlatEnv): number => TREK_VMAX * ((env.s('trekSpeed') || 100) / 100) * PLAT_SPEED * TREK_TURBO_V;

/** Lo alto del salto a la fracción k de su tiempo (de 0 a 1 y vuelta: la parábola de un salto de verdad). */
const arc = (k: number): number => 4 * k * (1 - k);
const smooth = (k: number): number => k * k * (3 - 2 * k);

/** El cruce del hueco de ahora: de dónde a dónde te lleva el mundo (a velocidad fija), lo que lleva y lo que dura, si es
 * un salto (`won`) o un tropiezo, y la velocidad con que sigues al acabar. */
interface Hop {
  p: Piece;
  s0: number;
  s1: number;
  t: number;
  dur: number;
  won: boolean;
  v1: number;
  /** Lo que baja el mundo en lo más alto (m: 0 si no es un salto) y, al acabar bien, los puntos y lo que se celebra. */
  lift: number;
  score: number;
  cheer: string;
  /** El supersalto antes del borde de la plataforma: ya se celebró al despegar (al aterrizar, nada más). */
  done?: boolean;
  /** El vuelo sobre un barranco (con los brazos en cruz): lo que llevas con los brazos bajados y si ya se ha perdido. */
  glide?: boolean;
  /** El supersalto encima del jefe. */
  boss?: boolean;
  dropT?: number;
  bad?: boolean;
}

/** La pelea con el jefe: en qué va (lanzando, mareado o con tu supersalto encima), lo que lleva en ello (s; negativo, la
 * espera antes del primero), cuántos ha lanzado, lo que vuela ahora (o null), dónde estaba tu cabeza al lanzarlo, si te
 * has visto en el aire mientras llegaba la baja, las veces que se ha recuperado sin tu supersalto y si el de ahora ya le ha
 * dado. */
export interface BossFight {
  p: Piece;
  phase: 'throw' | 'dizzy' | 'hop';
  t: number;
  shots: number;
  shot: BossShot | null;
  last: BossShot | null;
  aim: { x: number; y: number };
  air: boolean;
  misses: number;
  hit: boolean;
}

/** El suelo sube o baja (la plataforma): de dónde a dónde y en cuánto. */
interface Lev {
  from: number;
  to: number;
  t: number;
  dur: number;
}

export class Runner {
  /** Lo que ha pasado desde que la partida los aplicó (y vació: `runner.ev.length = 0`). */
  ev: PlatEv[] = [];
  /** El impulso de la Travesía (su `dist` es dónde vas). */
  readonly tk: Trek;
  readonly moves = new BodyMoves();
  readonly cfg: MoveCfg = { jumpH: 0.06, sideNeed: 0.3, plankY: 0.7, pushNeed: 0.1, deepNeed: 0.2, lowNeed: 0.08 };
  /** El recorrido hecho hasta ahora (los tramos ya montados, en orden) y el primero que aún no ha salido a la vista. */
  pieces: Piece[] = [];
  private nextShow = 0;
  /** Los que están a la vista (salieron y aún no han quedado atrás). */
  live: Piece[] = [];
  /** El paso ante el que estás parado (y cuánto llevas), el cruce del hueco de ahora y el cofre al que has llegado. */
  stop: Piece | null = null;
  stopT = 0;
  private nagT = 0;
  hop: Hop | null = null;
  chest: Piece | null = null;
  /** Un salto sin hueco (el tronco, o saltar porque sí): lo que lleva en el aire (s; −1, en el suelo) y lo que dura. */
  airT = -1;
  private airDur = AIR_T;
  /** La energía de las frutas (de 0 a 1) y lo que queda de supervelocidad (s). */
  energy = 0;
  superT = 0;
  /** Lo alto que está el suelo bajo tus pies (m: sobre una plataforma, su `h`), su cambio en curso y la plataforma. */
  lev = 0;
  private levTo: Lev | null = null;
  onStep: Piece | null = null;
  /** Lo que baja el mundo ahora (m, negativo: el salto te eleva). */
  dip = 0;
  /** Las cuestas de los tramos montados (grade.ts). */
  readonly grades: Grade[] = [];
  /** Los tramos montados: dónde acaba cada uno (su cofre). */
  ends: number[] = [];
  /** Dónde está el portal tras cada tramo (m del sendero): volando, el del final del tramo (`gate`); si no, tras el cofre. */
  gateS: number[] = [];
  /** Volando, el portal de cada tramo (su pieza; si no, null). */
  gates: (Piece | null)[] = [];
  /** Volando, los voladores enemigos y tu rayo al levantar un brazo (pedido del usuario); los que han salido en cada tramo, si
   * ha salido ya su jefe y dónde te para mientras vuela (m del sendero; NaN, no te para). */
  readonly ffoes = new FlyFoes(() => this.env.rnd());
  readonly armShot = new ArmShot();
  private ffSpawned: number[] = [];
  private ffBossDone: boolean[] = [];
  private ffBossHold = NaN;
  /** Sobre el mapa (vuelo libre, sin tramos): tu sitio en el marco de los voladores (de lado, m, y altura, m: virar o subir y
   * bajar te aparta de donde apuntaban), su referencia (el rumbo y la altura que llevabas, que te siguen despacio), el reloj
   * del próximo volador y del dragón, y los golpes que te han dado (el mapa frena con cada uno). */
  ffU = 0;
  ffA: number = MAP_FF.a0;
  private ffVU = 0;
  private ffVA = 0;
  private ffHRef = NaN;
  private ffARef = NaN;
  private ffSpawnT: number = MAP_FF.first;
  private ffBossT: number = MAP_FF.boss;
  ffHurt = 0;
  /** Superadas y chocadas en la ronda, y las frutas cogidas (cuentan en `passed`). */
  passed = 0;
  hits = 0;
  fruits = 0;
  /** Las llaves de los cofres (con TREASURE_KEYS, el tesoro). */
  keys = 0;
  /** Las frutas doradas cogidas en cada tramo (por su índice) y los barriles sorpresa rotos en la ronda. */
  golds: number[] = [];
  boxes = 0;
  /** El fantasma: tu mejor ronda guardada (o null) y dónde vas cada GHOST_DT s en esta. */
  best: PlatGhost | null = null;
  tl: number[] = [];
  private tlT = 0;
  /** Los brazos en cruz (para planear): se abren al ver las dos muñecas a un lado y otro, a la altura de los hombros (o una, si
   * la otra no se ve: con los brazos tan abiertos, las gafas a veces la pierden) y se cierran al ver una cerca de la cabeza. */
  armsOpen = false;
  /** La bifurcación por la que vas (o null), la rama elegida (−1, 1; 0 fuera de ellas) y lo que se desplaza el mundo a un
   * lado para que tu rama quede bajo tus pies (m: el sistema lo resta a todo lo que pinta). */
  fork: Piece | null = null;
  lane: -1 | 0 | 1 = 0;
  /** El planeador (el vuelo) y lo que manda el cuerpo en cada fotograma; desde cuándo no aleteas (s). */
  readonly glider = new Glider();
  readonly flyIn: FlyIn = flyIn();
  private sinceRep = 0;
  /** El cuerpo en el vuelo (su centro, fijo en el aire), la flexión hecha que aún no ha leído el vuelo (1; 2, perfecta) y cuánto
   * llevan a la vista las dos muñecas (s: la tabla solo cuenta si se ven estables). */
  readonly flyBody = new FlyBody();
  /** Sobre el mapa de pie (sentadillas o zancadas): el piloto que lee la cabeza (`map/stand-pilot.ts`). */
  readonly stand = new StandPilot();
  /** La línea de las manos apoyadas: un empujón brusco adelante, una marcha; echado atrás, frena (fly.ts). */
  readonly handLine = new HandLine();
  private flyRepN = 0;
  private wristsT = 0;
  /** El asistente de calibración de los mandos (src/core/move-cal.ts; propuesto por el usuario): en plancha (plank-cal.ts) y
   * de pie sobre el mapa (stand-cal.ts). Sale solo la primera vez (ya calibrado, antes del primer tramo, con el mundo
   * esperando) y cuando lo pidas desde la pausa (`coachWant`: tras el próximo portal; sobre el mapa, ya). Lo medido (lo guardado
   * en `reparenaxr-movecal`; mientras se calibra, el borrador) y lo que se lee para él. */
  readonly coach = new MoveCal<PlankSig>();
  readonly standCoach = new MoveCal<StandSig>();
  coachWant = false;
  private calAuto = true;
  plankCal: PlankCal = {};
  standCal: StandCal = {};
  private plankD: PlankDraft = plankDraft(undefined);
  private standD: StandCal = {};
  private readonly plankSig: PlankSig = { side: 0, down: 0, vy: 0, back: 0, fwdV: 0 };
  private readonly standSig: StandSig = { dx: 0, dz: 0, r: 1, up: 0, vy: 0 };
  private calBrk = false;
  /** El vuelo de prueba: cada mando por probar y si ya se ha hecho (pedido del usuario: «el vuelo de prueba no tiene nada»:
   * ahora pide cada mando y lo marca con ✓ al hacerlo). */
  private readonly testMarks: { k: string; label: string; done: boolean }[] = [];
  private testAt: 'low' | 'near' = 'low';
  /** Lo que entiende el mando volando sobre el recorrido, para decirlo en el suelo (sobre el mapa lo dice MapSystem). */
  private readonly eSide = new EchoTrack();
  private readonly eAlt = new EchoTrack();
  private eBrk = false;
  /** Volando sobre el mapa de una ciudad (src/modes/trek/map/): sin retos del recorrido ni aterrizajes (lo pone TrekSystem). */
  mapMode = false;
  /** Sobre el mapa, lo volado (m: lo pone MapSystem; el recorrido de la Travesía no avanza). */
  mapFlown = 0;
  private calibOk = false;
  /** Cuándo calibraste (s: el asistente espera a que el mundo acabe de recolocarte) y cuánto lleva la cabeza imposiblemente
   * lejos del centro del vuelo (s: se vuelve a centrar). */
  private calibAt = -9;
  /** Ya te has posado en la zona de aterrizaje de este cofre (tú, bajando) y ya se dijo cómo. */
  private landed = false;
  /** Volando, el último tramo cuyo portal has cruzado (−1, ninguno). */
  private flyCleared = -1;
  private landSaid = false;
  private farT = 0;
  private coachHover = false;
  private howSaid = false;
  private joltSaid = 0;
  /** Las muñecas: su altura del fotograma anterior y su velocidad vertical (m/s; NaN, no se ven). */
  private readonly wy = [NaN, NaN];
  private readonly wvy = [0, 0];
  /** Ya se ha dicho que en las cuestas empinadas se trepa (una vez por ronda). */
  private climbSaid = false;
  uShift = 0;
  /** Los escupitajos en el aire. */
  spits: Spit[] = [];
  /** El mundo en el que estás (su número desde 0; ver `worldAt`). */
  world = 0;
  /** El reloj de la marcha (s): el de los islotes que suben y bajan (los pinta el sistema con el mismo, `bobY`). */
  time = 0;
  /** El paso de este fotograma (s), para los juicios que cuentan tiempo. */
  private dtNow = 0;
  /** En plancha: el acelerón (lo que le queda y lo que falta para poder hacer otro, s). */
  dashT = 0;
  /** Volando, la marcha (de 0 a `FLY_GEARS`; cada impulso, una más, y se va perdiendo). */
  flyGear = 0;
  /** Volando: lo que falta para volver a deslizarte de lado tras ponerte de canto (s). */
  private rollT = 0;
  private dashCd = 0;
  /** En zancada: la pierna que va delante (0 la derecha, 1 la izquierda), las bajadas con ella, el tiempo con ella y si ya se
   * dijo con cuál empezar. */
  leg = 0;
  legReps = 0;
  private legT = 0;
  private legAsked = false;
  /** La pelea con el jefe del mundo (o null). */
  fight: BossFight | null = null;
  /** Los jefes derrotados en la ronda. */
  bosses = 0;
  /** El paso de la seta y el cangrejo (m/s: «Paso de los enemigos», de la tabla de dificultad; se lee en cada fotograma). */
  foeV = FOE_V;
  /** Los ajustes, hecha una vez (sin crear una función en cada fotograma). */
  private readonly sFn = (k: string): number => this.env.s(k);
  /** Lo que baja el mundo en lo más alto del salto sin hueco de ahora (m: el rebote de la seta, más). */
  private airLift = JUMP_LIFT;
  private id = 1;

  constructor(public env: PlatEnv) {
    const E = env;
    const tenv: TrekEnv = {
      // (más deprisa que la Travesía clásica: la misma «Velocidad de avance», por PLAT_SPEED)
      s: (k) => (k === 'trekSpeed' ? (E.s(k) || 100) * PLAT_SPEED : E.s(k)),
      dv: (k) => E.dv(k),
      get ex() {
        return E.ex;
      },
      trek: true,
      get state() {
        return E.state;
      },
      get head() {
        return E.head;
      },
      get calibRef() {
        return E.calibRef;
      },
      get wave() {
        return E.wave;
      },
      get rank() {
        return E.rank;
      },
      get now() {
        return E.now;
      },
      rnd: () => E.rnd(),
      rockBox: () => ({ w: 1, h: 1, y0: 0 }),
      bandReady: false,
      chestReady: false,
      store: (k) => E.store(k),
    };
    this.tk = new Trek(tenv);
  }

  /** Dónde vas (m). */
  get dist(): number {
    return this.tk.dist;
  }

  /* ---------- la ronda y los tramos ---------- */

  /** Al empezar una ronda: desde el principio, sin recorrido (lo que había se quita). */
  reset(): void {
    this.grades.length = 0;
    for (const p of this.live) this.ev.push({ t: 'hide', p });
    this.tk.reset();
    this.tk.ev.length = 0;
    this.pieces = [];
    this.live = [];
    this.nextShow = 0;
    this.stop = this.hop = this.chest = null;
    this.flyCleared = -1;
    this.stopT = this.dip = this.lev = this.energy = this.superT = 0;
    this.airT = -1;
    this.levTo = null;
    this.onStep = null;
    this.ends = [];
    this.gateS = [];
    this.gates = [];
    this.ffoes.reset();
    this.armShot.reset();
    this.ffSpawned = [];
    this.ffBossDone = [];
    this.ffBossHold = NaN;
    this.ffU = this.ffVU = this.ffVA = 0;
    this.ffA = MAP_FF.a0;
    this.ffHRef = this.ffARef = NaN;
    this.ffSpawnT = MAP_FF.first;
    this.ffBossT = MAP_FF.boss;
    this.ffHurt = 0;
    this.passed = this.hits = this.fruits = this.keys = this.boxes = 0;
    this.golds = [];
    this.spits.length = 0;
    this.fight = null;
    this.bosses = 0;
    this.world = 0;
    this.time = 0;
    this.dashT = this.dashCd = this.flyGear = 0;
    this.leg = this.legReps = this.legT = 0;
    this.legAsked = false;
    this.fork = null;
    this.lane = 0;
    this.climbSaid = false;
    this.glider.reset(0);
    this.sinceRep = 0;
    this.flyRepN = 0;
    this.wristsT = 0;
    this.coach.stop();
    this.standCoach.stop();
    // (lo medido con el asistente; sale solo la primera vez —o con «Vuelo: asistente en la próxima partida»—)
    const cal = this.calData();
    this.plankCal = { ...cal.plank };
    this.standCal = { ...cal.stand };
    this.applyCal();
    this.calAuto = true;
    this.coachWant = this.env.s('flyPractice') > 0;
    this.calibOk = this.coachHover = this.howSaid = this.landed = this.landSaid = false;
    this.flyBody.set(this.env.head.x, this.env.head.z, this.env.head.yaw);
    this.uShift = 0;
    this.id = 1;
    const B = this.env.store(PLAT_GHOST) as PlatGhost | null;
    this.best = B && Array.isArray(B.tl) ? B : null;
    this.tl = [];
    this.tlT = 0;
    this.moves.reset(this.env.calibRef, this.env.head.x);
  }

  /** Tu altura de pie y el centro, al calibrar (y hacia dónde mira el cuerpo: `yaw`; sin él, el de la cabeza ahora). */
  calibrate(ref: number, x0: number, z0 = 0, yaw?: number): void {
    this.moves.reset(ref, x0, z0);
    this.flyBody.set(x0, z0, yaw ?? this.env.head.yaw);
    this.stand.reset(x0, z0, this.flyBody.fx, this.flyBody.fz, ref);
    this.handLine.reset();
    this.calibOk = true;
    this.calibAt = this.time;
  }

  /** El asistente de calibración: ¿está en marcha? (la partida espera: no cuenta el descanso ni la cuenta atrás) ¿Midiendo
   * (sobre el mapa, el vuelo se queda quieto)? ¿En el vuelo de prueba (sobre el mapa se vuela, aunque la ronda no haya
   * empezado)? */
  get coaching(): boolean {
    return this.coach.active || this.standCoach.active;
  }
  get calHold(): boolean {
    return this.coach.measuring || this.standCoach.measuring;
  }
  get calTesting(): boolean {
    return this.coach.testing || this.standCoach.testing;
  }
  /** La tecla de su pregunta. */
  coachAnswer(k: CalKey): void {
    this.coach.press(k);
    this.standCoach.press(k);
  }
  /** Desde la pausa, «Calibrar los mandos»: tras el próximo portal (sobre el mapa, ya; o ya, si aún no ha empezado el primer
   * tramo). Sobre el recorrido queda además apuntado en su ajuste: si la partida se acaba antes de otro portal, sale en la
   * siguiente. */
  coachAgain(): void {
    if (!(this.fly || this.standMap) || this.coaching) return;
    this.coachWant = true;
    if (this.flyGate) this.ev.push({ t: 'set', key: 'flyPractice', val: 1 });
  }

  /** Lo guardado del asistente. */
  private calData(): MoveCalData {
    const d = this.env.store(MOVE_CAL) as MoveCalData | null;
    return d && typeof d === 'object' ? d : {};
  }
  /** Lo medido, en el vuelo: la explosiva, el impulso y el freno (en plancha) y las posturas y los pasos (de pie). */
  private applyCal(): void {
    const P = this.plankD.cal && this.coach.active ? this.plankD.cal : this.plankCal;
    this.moves.tunePop(P.upTyp, P.popNeed);
    this.handLine.kickV = P.kickV ?? HL.kickV;
    this.handLine.kickD = P.kickD ?? HL.kickD;
    this.glider.pikeOn = P.brakeOn ?? FLY.pikeOn;
    this.glider.pikeOff = P.brakeOn ? P.brakeOn * 0.6 : FLY.pikeOff;
    this.glider.pikeHold = P.brakeHold ?? FLY.pikeHold;
    tuneStand(this.stand.k, this.standCoach.active ? this.standD : this.standCal, STAND);
  }

  /** El asistente, cada fotograma: empezarlo cuando toca y llevarlo (lo que se lee, sus avisos y sus teclas). */
  private calStep(dt: number, st: string): void {
    const kind = this.fly ? 'plank' : this.standMap ? 'stand' : null;
    if (!kind) return;
    const C = kind === 'plank' ? this.coach : this.standCoach;
    if (!C.active) {
      const want = this.coachWant || (this.calAuto && !calDone(this.calData(), kind));
      // (ya calibrado; al calibrar, el mundo se desliza 0,8 s para recolocarte: el asistente espera a que acabe y toma el centro
      // donde estás entonces)
      if (want && this.calibOk && this.time - this.calibAt > COACH_WAIT && (st === 'ready' || st === 'rest' || (this.mapMode && this.coachWant))) this.calBegin(kind);
      return;
    }
    let e: CalEv;
    if (kind === 'stand') {
      const S = this.stand, H = this.env.head, G = this.standSig;
      S.sense(H.x, H.y, H.z);
      G.dx = S.dx;
      G.dz = S.dz;
      G.r = S.r;
      G.up = H.y - S.standY;
      G.vy = this.moves.vy;
      e = this.standCoach.update(dt, G);
    } else e = this.coach.update(dt, this.plankSig);
    if (e) this.calEv(e, kind);
    // el vuelo de prueba: cada mando que haces, marcado
    if (C.testing) {
      if (kind === 'stand') {
        const o = this.stand.out;
        if (o.climb > 0.5) this.testMark('up');
        if (o.climb < -0.4) this.testMark('down');
        if (Math.abs(o.steer) > 0.5) this.testMark('turn');
        if (o.kick) this.testMark('gear');
        if (o.braking) this.testMark('brake');
        if (o.jolt > 0) this.testMark('jump');
      } else {
        const G = this.glider, I = this.flyIn;
        if (Math.abs(G.vU) > 1) this.testMark('side');
        if (I.model === 'wing' ? G.wing.beat : I.down < I.depth * 0.25) this.testMark('up');
        if (I.down > I.depth * 0.75) this.testMark('down');
        if (this.moves.takeoff) this.testMark('pop');
        if (this.handLine.kick) this.testMark('gear');
        if (G.braking && !this.calBrk) this.testMark('brake');
        this.calBrk = G.braking;
      }
    }
  }

  /** ¿Se vuela como un ave (de serie: cada flexión, un aletazo)? */
  get wingOn(): boolean {
    return flyModel(this.env.s('flyWing'), this.auto) === 'wing';
  }

  /** El vuelo de prueba: la lista de mandos por probar (en el panel, con «Ya está»). */
  private testOpen(kind: 'plank' | 'stand', at: 'low' | 'near'): void {
    const M = this.testMarks, L = this.lunge;
    M.length = 0;
    const add = (k: string, label: string): void => void M.push({ k, label, done: false });
    if (kind === 'stand') {
      add('up', 'Subir (de pie)');
      add('down', 'Bajar (agachado)');
      add('turn', L ? 'Virar (tronco a un lado)' : 'Virar (zancada lateral)');
      add('gear', L ? 'Marcha (tronco adelante)' : 'Marcha (zancada adelante)');
      if (!L) add('brake', 'Frenar (zancada atrás)');
      add('jump', 'Subida brusca (salto)');
    } else {
      add('side', 'De lado (escórate)');
      add('up', this.wingOn ? 'Subir (una flexión)' : 'Subir (brazos estirados)');
      add('down', 'Bajar (pecho abajo)');
      add('pop', 'Subida brusca (explosiva)');
      add('gear', 'Marcha (impulso adelante)');
      add('brake', 'Frenar (cabeza atrás)');
    }
    this.testAt = at;
    this.testShow();
  }
  private testShow(): void {
    const M = this.testMarks, left = M.filter((m) => !m.done).length;
    const text = M.map((m) => `${m.done ? '✓' : '·'} ${m.label}`).join('   ');
    this.ev.push({ t: 'coachAsk', title: left ? `Vuelo de prueba · prueba cada mando (faltan ${left})` : '¡Todo probado! · «Ya está»', text, keys: ['done'], at: this.testAt });
  }
  private testMark(k: string): void {
    const m = this.testMarks.find((x) => x.k === k);
    if (!m || m.done) return;
    m.done = true;
    this.cheer(`✓ ${m.label}`, COL_OK, 1.2);
    this.snd('ready', null);
    this.testShow();
  }

  private calBegin(kind: 'plank' | 'stand'): void {
    this.coachWant = this.calAuto = false;
    this.howSaid = true;
    if (kind === 'plank') {
      this.flyBody.set(this.env.head.px ?? this.env.head.x, this.env.head.pz ?? this.env.head.z);
      this.handLine.reset();
      this.plankD = plankDraft(this.plankCal);
      this.coach.begin(plankMoves(this.plankD, this.mapMode));
    } else {
      this.standD = { ...this.standCal };
      this.standCoach.begin(standMoves(this.standD, this.lunge));
    }
    // (cuenta como hecho al guardarlo, no al empezar: si se corta, vuelve a salir; «Vuelo: asistente en la próxima partida» se
    // apaga al usarse)
    if (this.env.s('flyPractice') > 0) this.ev.push({ t: 'set', key: 'flyPractice', val: 0 });
    this.cheer('Calibrar los mandos', COL_ASK, 3);
    this.ev.push({ t: 'note', text: `asistente de calibración: empieza (${kind === 'plank' ? 'en plancha' : 'de pie'})` });
  }

  /** Lo que dice el asistente: cada paso en el aviso breve, lo contado en el marcador y la pregunta en sus teclas (TrekSystem:
   * en plancha, en el suelo delante de las manos; de pie, al alcance de la mano). */
  private calEv(e: NonNullable<CalEv>, kind: 'plank' | 'stand'): void {
    const at = kind === 'plank' ? 'low' : 'near';
    if (e.t === 'say') this.say(`Paso ${e.n} de ${e.of} · ${e.text}`, COL_ASK, 60, false);
    else if (e.t === 'count') {
      this.cheer(e.text, COL_OK, 1);
      this.snd('ready', null);
    } else if (e.t === 'ask') {
      this.ev.push({ t: 'coachAsk', title: e.title, text: e.text, keys: e.keys, at });
      this.say('Contesta con una mano', COL_ASK, 60, false);
    } else if (e.t === 'close') this.ev.push({ t: 'coachClose' });
    else if (e.t === 'test') {
      // (lo medido, ya en el vuelo, para probarlo: los ajustes también)
      this.applyCal();
      if (kind === 'plank') for (const k in this.plankD.set) this.ev.push({ t: 'set', key: k, val: this.plankD.set[k] });
      this.testOpen(kind, at);
      this.say('Vuelo de prueba: prueba cada mando de la lista', COL_ASK, 60, false);
      this.calBrk = false;
    } else {
      this.ev.push({ t: 'coachClose' });
      const d = this.calData();
      if (kind === 'plank') this.plankCal = { ...this.plankD.cal };
      else this.standCal = { ...this.standD };
      this.ev.push({ t: 'store', key: MOVE_CAL, val: { ...d, [kind]: kind === 'plank' ? this.plankCal : this.standCal, seen: { ...d.seen, [kind]: true } } });
      this.applyCal();
      this.ev.push({ t: 'note', text: `asistente de calibración: guardado ${JSON.stringify(kind === 'plank' ? this.plankCal : this.standCal)}` });
      this.coachHover = kind === 'plank';
      this.say(kind === 'plank' ? `✓ Mandos calibrados · ${this.flyHow(this.flyIn.model)}` : '✓ Mandos calibrados', COL_OK, 6, false);
      this.snd('ready', null);
    }
  }

  /** Monta el tramo i detrás de lo que ya hay (si no está): `len`, lo que mide hasta su cofre. */
  addTramo(i: number, len: number): void {
    if (this.ends.length > i) return;
    while (this.ends.length < i) this.addTramo(this.ends.length, len); // (los de antes, por orden)
    const start = this.ends.length ? this.ends[this.ends.length - 1] + 0.5 : this.tk.dist;
    // (volando sobre el recorrido, el mundo va `FLY_V` × más deprisa: el tramo y la separación entre retos, igual)
    const fv = this.flyV;
    len *= fv;
    // (en zancada no hay túnel ni burpee: no se pasa echado)
    this.env.reseed?.(i); // (la ruta del día: el mismo recorrido, tramo a tramo)
    const c = buildCourse({ vmax: platVmax(this.env) * fv, len, rnd: () => this.env.rnd(), tune: platTune((k) => this.env.s(k)), worldLen: this.worldLen, skip: this.lunge ? LUNGE_SKIP : undefined, extra: this.prone ? proneExtra(i) : undefined, fly: this.fly, favor: this.fly || this.prone || this.lunge ? undefined : this.env.favor?.() }, i, this.env.rank, start, this.id);
    // en plancha, lo que pasa por encima de la cabeza (la viga, el picado, el tajo, la bala alta), a la altura de la flexión: se
    // ve justo por encima de la cabeza abajo (el juicio, `BodyMoves.under`, pide estar abajo)
    if (this.prone) {
      moveCfg(this.sFn, this.cfg);
      for (const p of c.pieces) if (p.k === 'low' || p.k === 'dive' || p.k === 'tilt' || p.k === 'wave' || (p.k === 'cannon' && !p.n)) p.h = this.cfg.lowNeed + 0.01;
    }
    // (sobre el mapa —«Volando: sobre el mapa»—, del recorrido solo queda el cofre: lo demás son los aros de la ciudad)
    if (this.mapMode) c.pieces = c.pieces.filter((p) => p.k === 'chest');
    this.addCourse(c);
    // las cuestas del tramo (grade.ts; «Sendero con cuestas»: sin él, llano)
    if (this.env.s('trekHills') > 0) this.grades.push(buildGrade(c.pieces, start, c.end, WORLDS[worldNo(i, this.worldLen) % WORLDS.length].key, Math.max(0, Math.min(1, this.env.rank / 6)), i + ((this.env.scape ?? 0) % 9973) * 64)); // (con el paisaje de la partida)
  }

  /** Las cuestas: la altura del sendero en s (m; 0, lo llano) y su pendiente (subida por metro). */
  heightAt(s: number): number {
    return this.grades.length ? gradeH(this.grades, s) : 0;
  }
  slopeAt(s: number): number {
    return this.grades.length ? gradeSlope(this.grades, s) : 0;
  }

  /** Lo que tarda el jefe en lanzar desde que avisa (s): de pie, BOSS_WIND; en plancha y en zancada, más (bajar una flexión
   * o una zancada lleva más que agacharse: docs/PLAN-ERGONOMIA-Y-CUESTAS.md, 4.2). */
  get bossWind(): number {
    return (this.prone ? BOSS_WIND_PRONE : this.lunge ? BOSS_WIND_LUNGE : BOSS_WIND) * this.fury.wind;
  }
  /** Lo enfurecido que está el jefe: los golpes que lleva (`BOSS_FURY`). */
  private get fury(): { wind: number; gap: number } {
    return BOSS_FURY[Math.min(BOSS_FURY.length - 1, this.fight?.p.got ?? 0)];
  }
  /** ¿Estás con un reto —agachándote, cogiendo impulso, en el aire, peleando con el jefe— y no con una repetición? Entonces, bajar a
   * medias es lo que toca: el juego no lo corrige («¡Baja más!» salía al esquivar bien). Volando, siempre: a medias se vuela
   * también (y la altura la mandas tú). */
  get dodging(): boolean {
    if (this.fight || this.hop || this.stop || this.fly) return true;
    const d = this.tk.dist, hz = this.env.head.z, v = Math.max(1, this.tk.v);
    for (const p of this.live) {
      if (p.k === 'floor' || p.k === 'chest' || (p.k === 'fruit' && !p.gold) || (p.lane && p.lane !== this.lane)) continue;
      const z = (p.k === 'quake' ? p.at - Math.max(0, p.fx) : p.at + p.walk) - d + hz;
      if (z > -p.len - DODGE_BACK * v && z < DODGE_AHEAD * v) return true;
    }
    return this.spits.length > 0;
  }
  /** ¿En plancha? (la Travesía con flexiones: elegido por el usuario, en sus dos formas) */
  get prone(): boolean {
    return this.env.ex === 'pushup';
  }
  /** ¿Volando? (la Travesía con flexiones y «Volando»: src/modes/trek/plat/fly.ts) */
  get fly(): boolean {
    return this.prone && this.env.s('trekFly') > 0;
  }
  /** ¿Volando sobre el recorrido? (Sin cofres que abrir ni aterrizar: cada tramo acaba en su portal.) */
  get flyGate(): boolean {
    return this.fly && !this.mapMode;
  }

  /** Lo que se multiplica lo que avanzas (volando sobre el recorrido, `FLY_V`; a pie y sobre el mapa, 1). */
  get flyV(): number {
    return this.fly && !this.mapMode ? FLY_V : 1;
  }
  /** La altura del vuelo (m sobre el sendero; 0 sin volar): el mundo baja eso bajo ti. */
  get flyAlt(): number {
    return this.fly ? this.glider.alt : 0;
  }
  /** ¿En zancada? (la Travesía con zancadas: de pie, con una pierna delante; elegido por el usuario, en sus dos formas) */
  /** ¿Volando sobre el mapa de pie? (con sentadillas o zancadas: la altura, con la postura) */
  get standMap(): boolean {
    return this.mapMode && !this.prone;
  }
  /** De pie, lo que baja la cabeza en una bajada honda (m: la sentadilla honda; en zancada, la bajada que pide). */
  get standDeep(): number {
    return this.lunge ? Math.max(0.1, (0.8 * (this.env.dv('lungeDepth') || 28)) / 100) : this.cfg.deepNeed;
  }
  get lunge(): boolean {
    return this.env.ex === 'lunge';
  }
  /** ¿La suave (en plancha) o la estática (en zancada)? Con «Avance solo»: el recorrido viene solo y los movimientos son para
   * esquivar y los premios. */
  get auto(): boolean {
    return (this.prone || this.lunge) && this.env.s('trekAuto') > 0;
  }
  /** Las bajadas con cada pierna en zancada (el ajuste; de serie, LEG_REPS). */
  get legEvery(): number {
    return Math.max(1, Math.round(this.env.s('trekLegReps') || LEG_REPS));
  }

  /** Los tramos de cada mundo (el ajuste «Tramos por mundo»; sin él, `WORLD_LEN`). */
  get worldLen(): number {
    // (los de la partida: si no da para pasar de mundo, repartidos para ver varios; worlds.ts, worldLenFor)
    return worldLenFor(this.env.s('trekWorld') || WORLD_LEN, this.env.s('toFail') ? 0 : this.env.s('waves'));
  }

  /** El mundo en el que estás (su número desde 0, sin dar la vuelta): cambia al cruzar el portal que hay tras el cofre del
   * último tramo de cada mundo; el del punto `s` del sendero, igual. */
  worldAt(s: number): number {
    if (this.mapMode) return 0; // (sobre el mapa no hay mundos: siempre la misma ciudad)
    let k = 0;
    while (k < this.gateS.length && s > this.gateS[k]) k++;
    return worldNo(k, this.worldLen);
  }

  /** Añade un tramo ya hecho detrás de lo que hay (lo usa `addTramo`; las pruebas, con recorridos a mano). */
  addCourse(c: Course): void {
    for (const p of c.pieces) this.id = Math.max(this.id, p.id + 1);
    this.pieces.push(...c.pieces);
    this.ends.push(c.end);
    const g = c.pieces.find((p) => p.k === 'gate');
    this.gateS.push(g ? g.at : c.end + PORTAL_AT);
    this.gates.push(g ?? null);
    this.reveal();
  }

  /** Empieza el tramo i: si estabas ante el cofre del anterior, se esfuma y sigues. */
  startTramo(): void {
    this.landed = this.landSaid = false;
    const c = this.chest;
    if (!c) return;
    this.chest = this.stop = null;
    c.judged = true;
    c.ok = true;
    this.ev.push({ t: 'vanish', p: c });
    this.snd('pass', this.pos(c, 0, 0.4));
  }

  /** ¿Has llegado al cofre del tramo i? (El tramo se acaba entonces, no a mitad de un paso.) */
  atChest(i: number): boolean {
    if (this.flyGate) return this.flyCleared >= i; // (volando, el tramo se acaba al cruzar su portal)
    return !!this.chest && this.chest.tramo === i;
  }

  /** Lo que queda hasta el cofre del tramo i (m). */
  toChest(i: number): number {
    const e = this.ends[i];
    return e === undefined ? 0 : Math.max(0, e - this.tk.dist);
  }

  /* ---------- cada repetición ---------- */

  /** Una repetición del ejercicio. Empuja si vas en marcha; parado ante un paso, recuerda lo que toca (y no empuja); en
   * el aire, no empuja. Devuelve si ha empujado (las de una parada no cuentan para el tramo). */
  rep(perfect: boolean): boolean {
    if (this.standMap && this.env.state === 'play') this.stand.rep(perfect, this.lunge); // (de pie sobre el mapa: ya no es un aletazo, la altura va con la postura)
    if (this.fly && this.env.state === 'play') this.flyRepN = Math.max(this.flyRepN, perfect ? 2 : 1); // (volando, un aletazo)
    if (this.env.state !== 'play' || (this.moves.plank && !this.prone)) return false; // (echado, no empujas: llevas la inercia)
    if (this.lunge) this.legRep();
    if (this.auto) return false; // (en la suave avanzas solo: las flexiones o las bajadas no empujan)
    if (this.stop || this.hop) {
      if (this.stop && this.stop.k !== 'boss') this.ask(this.stop, false);
      return false;
    }
    this.tk.rep(perfect);
    this.pull();
    this.sinceRep = 0;
    return true;
  }

  /* ---------- cada fotograma ---------- */

  step(dt: number): void {
    const env = this.env, tk = this.tk, st = env.state, H = env.head;
    moveCfg(this.sFn, this.cfg);
    this.time += dt;
    this.dtNow = dt;
    const fv = env.s('platFoeV');
    this.foeV = fv > 0 ? fv : FOE_V;
    this.cfg.deepNeed = Math.max(0.12, (0.8 * (env.dv('squatDepth') || 26)) / 100);
    const prone = this.prone;
    // (en plancha, escorarse mueve la cabeza menos que un paso de pie; en zancada, inclinar el tronco, algo menos también)
    if (prone) this.cfg.sideNeed = Math.max(PRONE_SIDE_MIN, this.cfg.sideNeed * PRONE_SIDE_K);
    else if (this.lunge) this.cfg.sideNeed *= LUNGE_SIDE_K;
    if (this.lunge) this.legStep(dt, st);
    this.moves.prone = prone;
    this.moves.fly = this.fly; // (volando, la explosiva se aprende de tus flexiones o la mide el asistente)
    this.moves.hold = this.sideAhead() || !!this.hop?.glide || this.fly; // (planeando, la cabeza a un lado coge las frutas; volando, el centro no se mueve)
    this.armsStep();
    this.moves.sway = CLIMB_SWAY;
    this.moves.update(dt, H, this.cfg);
    this.wristStep(dt);
    if (this.fly) {
      this.flyStep(dt, st);
      this.uShift = this.glider.u; // (volando, el mundo se desplaza a tu lado: lo que te apartas se ve)
    }
    this.calStep(dt, st);
    // (en plancha, «abrir los brazos» para planear es aguantar abajo)
    if (prone) this.armsOpen = this.moves.plank;
    // trepar (en plancha, en la dura): en una cuesta empinada, cada vaivén de ir mano a mano empuja como una flexión
    if (prone && !this.auto && st === 'play' && this.grades.length && this.slopeAt(tk.dist) > CLIMB_SLOPE) {
      if (!this.climbSaid) {
        this.climbSaid = true;
        this.say('¡Cuesta empinada! Trepa mano a mano', COL_ASK, 2, false);
      }
      if (this.moves.climb) this.rep(false);
    }
    // la suave: el recorrido viene solo, a su paso (sin turbo: no hay repeticiones)
    if (this.auto && st === 'play' && !this.stop) {
      // (volando como un ave, las flexiones a buen ritmo corren más: planeando sin ellas, a su paso)
      tk.want = this.vmax * AUTO_K * (this.fly && this.flyIn.model === 'wing' ? 1 + WING_FAST * this.glider.wing.power : 1);
      tk.push = 1;
      tk.idle = 0;
    }
    this.dashStep(dt, st);
    const d0 = tk.dist, push0 = tk.push, v0 = tk.v;
    if (this.stop || this.hop) tk.idle = 0; // (el turbo espera en las paradas y en el aire)
    tk.step(dt, env.now);
    if (this.stop) {
      tk.dist = d0;
      tk.v = 0;
      tk.push = 0;
    } else if (this.hop) {
      // en el aire, la inercia: lo que avanzas lo pone el salto; la velocidad y el empuje que traías no se gastan
      tk.dist = d0;
      tk.v = this.hop.v1;
      tk.push = push0;
    } else if (st === 'play' && this.airT >= 0) {
      // en el aire (el tronco, el supersalto o saltar porque sí), la inercia: no frenas
      tk.v = Math.max(tk.v, v0);
      tk.push = push0;
    } else if (st === 'play' && this.moves.plank && !this.auto) {
      // echado (el túnel): la inercia, sin gastarse; cerca y dentro de un túnel, como poco CRAWL_V (pasas por debajo)
      tk.v = Math.max(v0, this.crawlNear() ? CRAWL_V : 0);
      tk.push = push0;
      tk.dist = d0 + tk.v * dt;
    } else if (st === 'play' && tk.push > 0 && tk.v < tk.want) tk.v = Math.min(tk.want, tk.v + dt * PLAT_ACCEL); // (acelera antes)
    // las cuestas: cuesta arriba cada repetición te lleva menos lejos, cuesta abajo más; y cuesta abajo, sin repeticiones, la
    // inercia se gasta más despacio (sin repeticiones te sigues parando, también bajando)
    if (this.grades.length && st === 'play' && !this.stop && !this.hop) {
      const g = this.slopeAt(tk.dist);
      tk.dist = d0 + (tk.dist - d0) * gradeK(g);
      if (g < -0.01 && tk.push <= 0 && tk.v < v0) tk.v += (v0 - tk.v) * 0.3 * Math.min(1, -g / 0.08);
    }
    // el vuelo: en picado, como poco la máxima; frenando en pica, cada vez más despacio
    if (this.fly && st === 'play' && !this.stop) {
      // (con el aleteo, aguantar abajo quieto es picar y ganar marcha, poco a poco; con media flexión —de serie— bajar el pecho
      // es solo bajar: el picado ya no da un acelerón de golpe, que en la caja negra del usuario salía al ir a bajar y no
      // respondía a nada que quisiera)
      // (como un ave, el picado —aguantar abajo— coge velocidad poco a poco, en proporción: una flexión seguida no lo es)
      const wd = this.flyIn.model === 'wing' ? this.vmax * (1 + WING_DIVE * this.glider.wing.dive) : 0;
      if (this.glider.diving && wd > tk.v) tk.v = Math.min(wd, tk.v + 0.5 * GEAR_ACC * this.glider.wing.dive * this.vmax * dt);
      else if (this.glider.diving && this.flyIn.model === 'flap' && tk.v < this.vmax) tk.v = Math.min(this.vmax, tk.v + GEAR_ACC * this.vmax * dt);
      else if (this.glider.braking) tk.v *= Math.max(0, 1 - FLY.brake * this.glider.brakeK * dt);
      // las marchas (propuesto por el usuario: antes había que estar por delante de la línea de las manos, y retrasarse para
      // coger impulso se leía como frenar): cada empujón brusco de la cabeza hacia delante, en el plano de la flexión, es una
      // marcha más (hasta `FLY_GEARS`), que se va perdiendo despacio (`GEAR_LOSS` por segundo) y de golpe al frenar
      if (this.glider.braking) this.flyGear = Math.max(0, this.flyGear - GEAR_BRAKE * this.glider.brakeK * dt);
      else this.flyGear = Math.max(0, this.flyGear - GEAR_LOSS * dt);
      if (this.handLine.kick && !this.glider.braking) {
        // (la que llevabas, aunque se haya ido gastando un poco, más una)
        this.flyGear = Math.min(FLY_GEARS, Math.ceil(this.flyGear - 1e-6) + 1);
        const g = this.flyGear;
        this.cheer(`¡Impulso! Marcha ${g}`, COL_OK, 1);
        if (!this.mapMode) this.ev.push({ t: 'echo', text: `Acelerón · marcha ${g}`, col: ECHO_COL.gear });
        this.snd('boost', null);
        this.ev.push({ t: 'haptic', k: Math.min(1, 0.4 + 0.1 * g), ms: 90 });
      }
      if (!this.glider.diving && !this.glider.braking && this.flyGear > 0) {
        const want = this.vmax * (1 + GEAR_K * this.flyGear);
        if (tk.v < want) tk.v = Math.min(want, tk.v + GEAR_ACC * this.vmax * dt);
      }
    }
    // el acelerón (en plancha): como poco DASH_K la máxima, mientras dura
    if (this.dashT > 0 && st === 'play' && !this.stop && !this.hop) tk.v = Math.max(tk.v, this.vmax * DASH_K);
    // la supervelocidad: como poco SUPER_K la máxima, mientras dura
    if (this.superT > 0 && st === 'play') {
      this.superT = Math.max(0, this.superT - dt);
      if (!this.stop && !this.hop) tk.v = Math.max(tk.v, this.vmax * SUPER_K);
    }
    // volando sobre el recorrido, el mundo pasa `FLY_V` × más deprisa (de vuelo, no de flotar); la marcha y lo que la mueve
    // (las flexiones, la línea de las manos, el picado y la pica) son los de siempre
    if (this.flyV > 1 && st === 'play' && !this.stop) tk.dist = d0 + (tk.dist - d0) * this.flyV;
    // sobre el mapa se vuela libre: el recorrido de la Travesía no avanza (ni tramos ni cofres); la marcha es solo el gas
    if (this.mapMode) tk.dist = d0;
    if (this.flyGate) this.ffStep(dt, st === 'play');
    this.stepHop(dt);
    this.stepAir(dt);
    this.stepLev(dt);
    // ante un paso, frenas suave hasta quedarte a STOP_AT de su borde (nunca lo pasas sin haberlo cruzado)
    const h = this.nextHalt();
    if (h && !this.hop && this.stop !== h) {
      const room = h.at - STOP_AT - tk.dist, vcap = Math.sqrt((2 * HALT_BRAKE * Math.max(0, room)) / this.flyV); // (volando, el mundo va `flyV` × más deprisa: la misma frenada, más larga, sin parón en seco)
      if (tk.v > vcap) tk.v = vcap;
      if (room < 0.02) {
        tk.dist = h.at - STOP_AT;
        if (st === 'play' || h.k === 'chest') this.halt(h);
        else tk.v = 0;
      }
    }
    // al acabar la plataforma, bajas (suave)
    const S = this.onStep;
    if (S && !this.hop && tk.dist + H.z >= S.at + S.len) {
      this.onStep = null;
      this.levTo = { from: this.lev, to: 0, t: 0, dur: DROP_T + LEV_PER_M * this.lev };
    }
    tk.frame();
    this.reveal();
    if (st === 'play') {
      this.bossStep(dt);
      this.walk(dt);
      this.attack(dt);
      this.spit(dt);
      if (this.moves.takeoff && !this.hop && !this.stop && !this.fly && !this.mapMode) this.takeoff(H.z); // (sobre el mapa, el salto es del vuelo) // (volando, una explosiva es un aletazo)
      this.forkStep();
      for (const p of this.live) {
        if (p.judged || !FLUID.includes(p.k) || p === this.hop?.p) continue;
        const z = p.at + p.walk - tk.dist + H.z;
        // (lo de la otra rama de una bifurcación no te toca: pasa de largo)
        if (p.lane && p.lane !== this.lane) {
          if (z < -1) p.judged = true;
          continue;
        }
        this.judge(p, z);
      }
      // el portal: al cruzarlo, otro mundo (tras juzgar: volando, chocar con su muro te deja antes de él)
      const w = this.worldAt(tk.dist - H.z);
      if (w !== this.world) {
        this.world = w;
        const W = WORLDS[w % WORLDS.length];
        this.ev.push({ t: 'world', w });
        this.ev.push({ t: 'trophy', title: `MUNDO ${w + 1}`, sub: W.name });
      }
      // el fantasma: dónde vas, cada GHOST_DT s
      this.tlT += dt;
      if (this.tlT >= GHOST_DT) {
        this.tlT -= GHOST_DT;
        if (this.tl.length < 900) this.tl.push(Math.round(tk.dist));
      }
    } else this.airT = -1;
    this.drop();
    this.pull();
  }


  /** La seta y el cangrejo: cuando te quedan a FOE_WAKE m, andan hacia ti hasta su sitio (y allí te esperan). */
  private walk(dt: number): void {
    const d = this.tk.dist;
    for (const p of this.live) {
      // el cofre dice al aparecer (o al empezar el tramo, si ya se veía) qué hay dentro (regla del usuario)
      if (p.k === 'chest' && !p.warned && !p.judged && p !== this.chest && !this.flyGate) {
        p.warned = true;
        // (lo que hay dentro, al marcador: no es lo que viene, es información; decidido por el usuario)
        this.cheer(`Al final del tramo, un cofre: dentro, una llave (${this.keys + 1} de ${TREASURE_KEYS}: con ${TREASURE_KEYS}, el tesoro) y una gema`, COL_ASK, 3);
      }
      if (!WALKERS.includes(p.k) || p.judged) continue;
      if (!p.woke && p.at + p.walk - d < FOE_WAKE) {
        p.woke = true;
        this.ev.push({ t: 'wake', p });
      }
      if (p.woke && p.walk > 0) p.walk = Math.max(0, p.walk - this.foeV * dt);
    }
  }

  /** El cangrejo escupe, una vez y solo desde lejos (entre SPIT_NEAR y SPIT_FAR m de tu cabeza) si no hay otro reto cerca de
   * ti; el escupitajo vuela hacia donde estaba tu cabeza y, al llegar, si la has apartado SPIT_R m, lo esquivas. */
  private spit(dt: number): void {
    const d = this.tk.dist, H = this.env.head, v = Math.max(0, this.tk.v);
    for (const p of this.live) {
      if (p.k !== 'side' || p.n || p.judged || p.spat || !p.woke) continue; // (el esqueleto pirata no escupe)
      const z = p.at + p.walk - d + H.z;
      if (z < SPIT_NEAR) p.spat = true; // (ya cerca: nunca)
      if (z > SPIT_FAR || p.spat || !this.spitFree(p, SPIT_FREE + v * 1.3)) continue;
      p.spat = true;
      const dur = z / (SPIT_V + v);
      this.spits.push({ p, t: 0, end: SPIT_WIND + dur, x: H.x, y: H.y });
      this.ev.push({ t: 'spit', p, wind: SPIT_WIND, dur, aim: { x: H.x, y: H.y, z: H.z } });
      if (ASK_AHEAD) this.say('¡El cangrejo escupe! Aparta la cabeza', COL_ASK, 1.2, false);
    }
    for (let i = this.spits.length - 1; i >= 0; i--) {
      const S = this.spits[i];
      S.t += dt;
      if (S.t < S.end) continue;
      this.spits.splice(i, 1);
      if (S.p.k === 'fire') {
        this.burn(S);
        continue;
      }
      const ok = Math.hypot(H.x - S.x, H.y - S.y) >= SPIT_R;
      this.ev.push({ t: 'spat', p: S.p, ok });
      if (ok) {
        this.passed++;
        this.score(120);
        this.snd('pass', null);
        this.cheer('¡Escupitajo esquivado!', COL_OK, 0.9);
        continue;
      }
      // te da: frenas a la mitad y se rompe la racha (sin vidas)
      this.hits++;
      this.tk.v *= HIT_KEEP;
      this.ev.push({ t: 'combo0' });
      this.tk.turboSet(false);
      this.snd('squish', null);
      this.ev.push({ t: 'haptic', k: 0.7, ms: 140 });
      this.say('¡Te ha escupido! Aparta la cabeza', COL_WARN, 1.6, true);
    }
  }

  /** El cíclope y el demonio, a un lado: al acercarte, el cíclope golpea el suelo (su onda corre por la pasarela hacia ti) y
   * el demonio lanza su bola de fuego en arco hacia donde está tu cabeza. */
  private attack(dt: number): void {
    const d = this.tk.dist, H = this.env.head;
    for (const p of this.live) {
      if (p.judged || (p.k !== 'quake' && p.k !== 'fire') || (p.lane && p.lane !== this.lane)) continue;
      const z = p.at - d + H.z;
      if (p.k === 'quake') {
        if (p.spat) p.fx += QUAKE_V * dt;
        else if (z < QUAKE_AT) {
          p.spat = true;
          p.fx = -QUAKE_WIND * QUAKE_V; // (sale cuando el puño llega al suelo)
          this.ev.push({ t: 'slam', p, wind: QUAKE_WIND });
          if (ASK_AHEAD) this.say('¡Salta la onda!', COL_ASK, 1.2, false);
        }
        continue;
      }
      if (p.spat || z > FIRE_AT) continue;
      p.spat = true;
      this.spits.push({ p, t: 0, end: FIRE_WIND + FIRE_DUR, x: H.x, y: H.y });
      this.ev.push({ t: 'spit', p, wind: FIRE_WIND, dur: FIRE_DUR, aim: { x: H.x, y: Math.max(0.3, H.y - 0.7), z: H.z } });
      if (ASK_AHEAD) this.say('¡Bola de fuego! Un paso a un lado', COL_ASK, 1.4, false);
    }
  }

  /** La bola de fuego llega: si te has apartado FIRE_R m de donde estaba tu cabeza, la esquivas; si no, te quemas (frenas a
   * la mitad y se rompe la racha, sin vidas). */
  private burn(S: Spit): void {
    const p = S.p, ok = Math.abs(this.env.head.x - S.x) >= FIRE_R;
    this.ev.push({ t: 'spat', p, ok });
    p.judged = true;
    p.ok = ok;
    if (ok) {
      this.passed++;
      this.ev.push({ t: 'pass', p });
      this.score(150);
      this.snd('pass', null);
      this.cheer('¡Bola de fuego esquivada!', COL_OK, 0.9);
      return;
    }
    this.tk.v *= HIT_KEEP;
    this.hit(p, this.pos(p, 0, 0.6));
    this.say('¡Te has quemado! Un paso a un lado cuando la lance', COL_WARN, 1.6, true);
  }

  /** ¿No hay otro reto (que pida un movimiento) a menos de `room` m por delante de tu cabeza, ni pasando ahora? */
  private spitFree(crab: Piece, room: number): boolean {
    const d = this.tk.dist, hz = this.env.head.z;
    for (const q of this.live) {
      if (q === crab || q.judged || q.k === 'fruit' || q.k === 'chest' || q.k === 'floor') continue;
      const z = q.at + q.walk - d + hz;
      if (z > -0.6 - q.len && z < room) return false;
    }
    return !this.hop && !this.stop;
  }

  /** La bifurcación: el mundo se desplaza a un lado (suave, en sus rampas) para que tu rama quede bajo tus pies; al acabarla,
   * vuelves a la pasarela de siempre. */
  private forkStep(): void {
    const F = this.fork;
    if (!F) return;
    const d = this.tk.dist - this.env.head.z;
    if (d > F.at + F.len) {
      this.fork = null;
      this.lane = 0;
      this.uShift = 0;
      return;
    }
    const kin = smooth(Math.min(1, Math.max(0, (d - F.at) / FORK_RAMP))), kout = smooth(Math.min(1, Math.max(0, (F.at + F.len - d) / FORK_RAMP)));
    this.uShift = this.lane * FORK_U * Math.min(kin, kout);
  }

  /** Los brazos en cruz (ver `armsOpen`). */
  private armsStep(): void {
    const H = this.env.head, A = this.env.hands, sh = H.y - ARMS_SH;
    const out = (h: { ok: boolean; x: number; y: number }): boolean => h.ok && Math.abs(h.x - H.x) >= ARMS_OUT && Math.abs(h.y - sh) <= ARMS_DY;
    const near = (h: { ok: boolean; x: number }): boolean => h.ok && Math.abs(h.x - H.x) < ARMS_IN;
    const L = A.l, R = A.r;
    if ((out(L) && out(R)) || (out(L) && !R.ok) || (out(R) && !L.ok)) this.armsOpen = true;
    else if (near(L) || near(R)) this.armsOpen = false;
  }

  /** En zancada, el cambio de pierna (opción 1 del usuario: el juego lo avisa y confía en ti; las gafas no ven las piernas): al
   * empezar, con cuál; cada `legEvery` bajadas, a la otra. */
  private legRep(): void {
    if (++this.legReps >= this.legEvery) this.legSwap();
  }
  /** Cada fotograma en zancada: el primer aviso y, en la estática (que apenas pide bajadas), el cambio también por tiempo. */
  private legStep(dt: number, st: string): void {
    if (st !== 'play' || this.stop) return;
    if (!this.legAsked) {
      this.legAsked = true;
      this.say('Empieza con la pierna derecha delante', COL_ASK, 2.5, true);
    }
    if (this.auto && (this.legT += dt) >= this.legEvery * LEG_S) this.legSwap();
  }
  private legSwap(): void {
    this.leg ^= 1;
    this.legReps = 0;
    this.legT = 0;
    this.say(`¡Cambia de pierna! Ahora, la ${this.leg ? 'izquierda' : 'derecha'} delante`, COL_ASK, 2.5, true);
    this.ev.push({ t: 'haptic', k: 0.3, ms: 60 });
  }

  /** En plancha, el acelerón: echar el peso adelante (la cabeza, PRONE_FWD m por delante de su sitio) da DASH_T s más deprisa;
   * el siguiente, pasados DASH_CD s. */
  private dashStep(dt: number, st: string): void {
    this.dashT = Math.max(0, this.dashT - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    // (volando no: allí el empujón adelante es una marcha)
    if (!(this.prone || this.lunge) || this.fly || st !== 'play' || this.stop || this.hop || this.dashCd > 0 || this.moves.fwd < (this.prone ? PRONE_FWD : LUNGE_FWD)) return;
    this.dashT = DASH_T;
    this.dashCd = DASH_CD;
    this.snd('boost', null);
    this.ev.push({ t: 'haptic', k: 0.4, ms: 70 });
    this.cheer('¡Acelerón!', COL_OK, 0.9);
  }

  /** ¿Se acerca un obstáculo a un lado (o está pasando)? Entonces el centro no sigue a la cabeza. */
  private sideAhead(): boolean {
    const look = Math.max(SIDE_WARN_AT, SIDE_HOLD_S * Math.max(this.tk.v, 0.5));
    for (const p of this.live) if ((p.k === 'side' || p.k === 'fruit' || p.k === 'fork' || p.k === 'fire' || p.k === 'ledge' || p.k === 'gust' || p.k === 'rockfall' || p.k === 'lane' || ARMS_KINDS.includes(p.k)) && !p.judged && p.at - this.tk.dist < look + (p.k === 'fire' ? FIRE_AT : 0)) return true;
    return false;
  }

  /** ¿Hay un túnel cerca por delante (CRAWL_NEAR m) o lo estás pasando? */
  private crawlNear(): boolean {
    const d = this.tk.dist;
    for (const p of this.live) if (p.k === 'crawl' && !p.judged && p.at - d < CRAWL_NEAR && p.at + p.len > d - 0.5) return true;
    return false;
  }

  /** El primer paso que aún no has cruzado. */
  private nextHalt(): Piece | null {
    // (volando, el cofre no para el vuelo: pedido del usuario, «quita los cofres, que no tienen sentido e interrumpen el flujo
    // del vuelo»; el logro es cruzar el portal)
    const fly = this.flyGate;
    for (const p of this.live) if (HALT.includes(p.k) && !p.judged && !(fly && p.k === 'chest')) return p;
    for (let i = this.nextShow; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (HALT.includes(p.k) && !p.judged && !(fly && p.k === 'chest')) return p;
    }
    return null;
  }

  /** Las piezas que entran en la vista (a `PLAT_SEE` m, entre la niebla). */
  private reveal(): void {
    const d = this.tk.dist;
    while (this.nextShow < this.pieces.length && this.pieces[this.nextShow].at - d < PLAT_SEE) {
      const p = this.pieces[this.nextShow++];
      p.shown = true;
      this.live.push(p);
      this.ev.push({ t: 'show', p });
    }
  }

  /** Las que han quedado atrás, fuera (sin crear otra lista). */
  private drop(): void {
    const d = this.tk.dist;
    let k = 0;
    for (const p of this.live) {
      if (p.at + p.len < d - BEHIND && p !== this.chest) this.ev.push({ t: 'hide', p });
      else this.live[k++] = p;
    }
    this.live.length = k;
  }

  /* ---------- las fluidas ---------- */

  /** El juicio de una fluida; `z`, lo que le falta para llegar a tu cabeza (m). */
  private judge(p: Piece, z: number): void {
    const M = this.moves, C = this.cfg, v = this.tk.v;
    const far = p.k === 'lane' || p.k === 'side' || p.k === 'gap' || p.k === 'step' || p.k === 'fruit' || p.k === 'foe' || p.k === 'box' || p.k === 'spring' || p.k === 'fork' || p.k === 'dive' || p.k === 'skull' || p.k === 'ledge' || p.k === 'gust' || p.k === 'bob' || p.k === 'sink' || p.k === 'cannon';
    // (el túnel, con más tiempo: hay que echarse al suelo; el cíclope y el demonio, antes de su ataque)
    const warnAt = p.k === 'cannon' ? CANNON_AT + 2 : p.k === 'quake' ? QUAKE_AT + 4 : p.k === 'rockfall' ? Math.max(10, (v + 0.2) * ROCKFALL_T + 6) : p.k === 'fire' ? FIRE_AT + 4 : p.k === 'crawl' || p.k === 'glide' ? Math.max(10, 3.5 * v) : Math.max(far ? SIDE_WARN_AT : WARN_AT, v * (far ? SIDE_WARN_S : WARN_S));
    if (!p.warned && z < warnAt) {
      p.warned = true;
      this.ask(p, true);
    }
    if (p.k === 'bob') {
      // llegas al borde sin haber saltado: tropiezas al cruzarlo (el islote se queda a ras para que pases)
      if (z <= 0 && !this.hop) this.go(p, false, '¡Salta al islote cuando esté a ras!');
      return;
    }
    if (p.k === 'sink') {
      // el islote que se hunde: al pisarlo empieza a hundirse; si te paras en él (dejas de hacer repeticiones SINK_IDLE s, o
      // vas más despacio que SINK_V más de SINK_GRACE s), se te hunde: frenas y se rompe la racha, una vez
      if (z < 0.1 && !p.woke) {
        p.woke = true;
        this.ev.push({ t: 'sinking', p });
        this.snd('stone', this.pos(p, 0, 0));
      }
      if (z < 0.1 && z > -p.len && !p.bad && !this.hop) {
        p.got = v < SINK_V ? p.got + this.dtNow : 0; // (lo que llevas casi parado en él, en `got`)
        if (p.got > SINK_GRACE || this.tk.idle > SINK_IDLE) {
          p.bad = true;
          this.tk.v *= HIT_KEEP;
          this.hit(p, this.pos(p, 0, 0));
          this.say('¡Que se hunde! No te pares', COL_WARN, 1.6, true);
        }
      }
      if (z < -p.len - 0.3) {
        p.judged = true;
        p.ok = !p.bad;
        if (p.ok) {
          this.passed++;
          this.ev.push({ t: 'pass', p });
          this.score(180);
          this.cheer('¡Islote cruzado!', COL_OK, 1.0);
        }
      }
      return;
    }
    if (ARMS_KINDS.includes(p.k)) {
      this.judgeArms(p, z);
      return;
    }
    if (p.k === 'gate') {
      this.judgeGate(p, z);
      return;
    }
    if (FLY_KINDS.includes(p.k)) {
      this.judgeFly(p, z);
      return;
    }
    if (p.k === 'lane') {
      // el paso lateral en plancha (elegido por el usuario): las rocas ocupan tu lado (`side`); hay que caminar con las manos
      // al otro y aguantar ahí todo su largo; si no, una vez, chocas: frenas y se rompe la racha
      const away = -p.side * M.dx;
      if (z < 0.1 && z > -p.len && !p.bad && away < LANE_NEED) {
        p.bad = true;
        this.tk.v *= HIT_KEEP;
        this.hit(p, this.pos(p, 0, 0.4));
        this.say(`¡Camina con las manos a la ${p.side < 0 ? 'derecha' : 'izquierda'}!`, COL_WARN, 1.6, true);
      }
      if (z < -p.len - 0.3) {
        p.judged = true;
        p.ok = !p.bad;
        if (p.ok) {
          this.passed++;
          this.ev.push({ t: 'pass', p });
          this.score(180);
          this.cheer('¡Carril cambiado!', COL_OK, 1.0);
        }
      }
      return;
    }
    if (p.k === 'ledge' || p.k === 'gust') {
      // la cornisa (pegado a la pared: el vacío, al lado `side`) y la racha (inclinado contra el viento, que sopla desde
      // `side`): todo su largo; si no, una vez, frenas y se rompe la racha
      const need = C.sideNeed * LEAN_K, lean = p.k === 'ledge' ? -p.side * M.dx : p.side * M.dx;
      if (z < 0.1 && z > -p.len && !p.bad && lean < need) {
        p.bad = true;
        this.tk.v *= HIT_KEEP;
        this.hit(p, this.pos(p, 0, 0.6));
        this.say(p.k === 'ledge' ? '¡Pégate a la pared!' : `¡Inclínate contra el viento, a la ${p.side < 0 ? 'izquierda' : 'derecha'}!`, COL_WARN, 1.6, true);
      }
      if (z < -p.len - 0.3) {
        p.judged = true;
        p.ok = !p.bad;
        if (p.ok) {
          this.passed++;
          this.ev.push({ t: 'pass', p });
          this.score(180);
          this.cheer(p.k === 'ledge' ? '¡Cornisa superada!' : '¡Has aguantado el viento!', COL_OK, 1.0);
        }
      }
      return;
    }
    if (p.k === 'rockfall') {
      // el desprendimiento: las rocas empiezan a caer cuando te queda ROCKFALL_T para llegar (con su ruido) y caen a tu lado
      // del camino al llegar: hay que estar en el otro
      if (!p.woke && z < Math.max(2.5, (v + 0.2) * ROCKFALL_T)) {
        p.woke = true;
        this.ev.push({ t: 'rockfall', p, dur: ROCKFALL_T });
      }
      if (Math.abs(z) < SIDE_WIN && !M.clear(p.side as -1 | 1, C)) p.bad = true;
      if (z < -SIDE_WIN) this.result(p, !p.bad);
      return;
    }
    if (p.k === 'dive') {
      // la abeja o el murciélago en picado (en la costa, el tiburón pirata y su tajo alto): cuando llega a tu cabeza,
      // agachado (como bajo una viga)
      if (z < 0.1) this.result(p, M.under(p.h));
      return;
    }
    if (p.k === 'cannon') {
      // el cañonazo: el barco dispara a CANNON_AT m (la bala llega cuando la pieza llega a ti); la alta, agachado, como bajo
      // una viga; la baja, que rueda por el muelle, en el aire al pasar (como un tronco)
      if (!p.woke && z < CANNON_AT) {
        p.woke = true;
        this.ev.push({ t: 'cannon', p });
        if (ASK_AHEAD) this.say(p.n ? '¡Bala baja! Sáltala' : '¡Bala alta! Agáchate', COL_ASK, 1.4, false);
      }
      if (!p.n) {
        if (z < 0.1) this.result(p, M.under(p.h));
        return;
      }
      const win = Math.max(LOG_WIN, LOG_WIN_S * v);
      if (Math.abs(z) < win) {
        p.maxUp = Math.max(p.maxUp, M.up);
        if (M.air) p.fast = true;
      }
      if (z < -win) this.result(p, p.maxUp >= C.jumpH && p.fast);
      return;
    }
    if (p.k === 'skull') {
      // la calavera que bota: en el aire cuando pasa bajo ti (llega andando: la ventana, con su paso)
      const win = Math.max(LOG_WIN, LOG_WIN_S * (v + (p.walk > 0 ? this.foeV : 0)));
      if (Math.abs(z) < win) {
        p.maxUp = Math.max(p.maxUp, M.up);
        if (M.air) p.fast = true;
      }
      if (z < -win) this.result(p, p.maxUp >= C.jumpH && p.fast);
      return;
    }
    if (p.k === 'quake') {
      // la onda del cíclope: en el aire cuando pasa bajo tus pies
      if (!p.spat) return;
      const zw = p.at - Math.max(0, p.fx) - this.tk.dist + this.env.head.z, win = Math.max(QUAKE_WIN, LOG_WIN_S * (v + QUAKE_V));
      if (Math.abs(zw) < win && M.air) p.fast = true;
      if (zw < -win) this.result(p, p.fast);
      return;
    }
    if (p.k === 'fire') {
      // (lo juzga su bola de fuego; si la pasas sin que la lance, nada)
      if (z < -2 && !p.spat) {
        p.judged = true;
        p.ok = true;
      }
      return;
    }
    if (p.k === 'gap') {
      if (z <= 0 && !this.hop) this.go(p, false); // (llegas al borde sin haber saltado: tropiezas al cruzarlo)
      return;
    }
    if (p.k === 'spring') {
      // el trampolín: pisado con una sentadilla honda (hecha hace poco), te lanza; si no, lo pisas sin más (es un premio)
      if (z <= 0 && !this.hop) {
        if (this.moves.deepT < SPRING_DEEP) this.springLaunch(p);
        else {
          p.judged = true;
          p.ok = false;
        }
      }
      return;
    }
    if (p.k === 'fork') {
      // la bifurcación: al llegar, por la rama hacia la que tengas apartada la cabeza (sin apartarla, la tranquila)
      if (z <= 0) {
        const dx = this.moves.dx;
        this.lane = dx >= FORK_PICK ? 1 : -1;
        this.fork = p;
        p.judged = true;
        p.ok = true;
        this.ev.push({ t: 'pass', p });
        this.cheer(this.lane > 0 ? '¡Por el camino difícil!' : 'Por el camino tranquilo', COL_OK, 1.2);
      }
      return;
    }
    if (p.k === 'glide') {
      // el barranco: al llegar a su borde con los brazos en cruz, planeas; si no, lo cruzas a trompicones (nunca se cae)
      if (z <= 0 && !this.hop) this.glideStart(p, this.armsOpen);
      return;
    }
    if (p.k === 'step') {
      if (z <= 0) this.climb(p, false); // (sin saltar: subes a trompicones)
      return;
    }
    if (p.k === 'crawl') {
      // bajo el techo: la cabeza, abajo (en plancha); si no, chocas una vez (frenas y se rompe la racha) y sigues
      if (z < 0.1 && z > -p.len && !M.plank && !p.bad) {
        p.bad = true;
        this.tk.v *= HIT_KEEP;
        this.hit(p, this.pos(p, 0, 0.75));
        this.say('¡Cabeza abajo en el túnel!', COL_WARN, 1.6, true);
      }
      if (z < -p.len - 0.3) {
        p.judged = true;
        p.ok = !p.bad;
        if (p.ok) {
          this.passed++;
          this.ev.push({ t: 'pass', p });
          this.score(200);
          this.cheer('¡Túnel superado!', COL_OK, 1.0);
        }
        if (ASK_AHEAD) this.say('¡De pie!', COL_ASK, 1.2, false);
      }
      return;
    }
    if (p.k === 'box') {
      // el barril sorpresa: en el aire cuando pasa sobre tu cabeza (con el salto, el mundo baja y te lo encuentras), se rompe;
      // si no, pasa por encima sin más (es un premio, no un obstáculo)
      const win = Math.max(LOG_WIN, LOG_WIN_S * v);
      if (Math.abs(z) < win) {
        p.maxUp = Math.max(p.maxUp, M.up);
        if (M.air && p.maxUp >= C.jumpH) this.bonk(p);
      } else if (z < -win) {
        p.judged = true;
        p.ok = false;
      }
      return;
    }
    if (p.k === 'fruit' && p.gold) {
      // la dorada: alta, en el centro: se coge saltando cuando pasa
      if (Math.abs(z) < FRUIT_WIN && M.air && M.up >= C.jumpH) {
        p.judged = true;
        p.ok = true;
        this.passed++;
        this.ev.push({ t: 'pass', p });
        this.goldGot(p);
      } else if (z < -FRUIT_WIN) {
        p.judged = true;
        p.ok = false;
      }
      return;
    }
    if (p.k === 'fruit') {
      if (Math.abs(z) < FRUIT_WIN && p.side * M.dx >= C.sideNeed * 0.8) this.eat(p);
      else if (z < -FRUIT_WIN) {
        p.judged = true;
        p.ok = false;
      }
      return;
    }
    if (p.k === 'side') {
      // el cangrejo: mientras pasa a tu lado, la cabeza (el cuerpo) apartada al otro
      if (Math.abs(z) < SIDE_WIN && !M.clear(p.side as -1 | 1, C)) p.bad = true;
      if (z < -SIDE_WIN) this.result(p, !p.bad);
      return;
    }
    if (p.k === 'foe') {
      // la seta: en el aire cuando llega a tus pies (andando hacia ti, llega antes: la ventana, con su paso), la pisas
      const win = Math.max(LOG_WIN, LOG_WIN_S * (v + (p.walk > 0 ? this.foeV : 0)));
      if (Math.abs(z) < win) {
        p.maxUp = Math.max(p.maxUp, M.up);
        if (M.air && p.maxUp >= C.jumpH) this.stomp(p);
        return;
      }
      if (z < -win) this.result(p, false);
      return;
    }
    if (p.k === 'log') {
      const win = Math.max(LOG_WIN, LOG_WIN_S * v);
      if (Math.abs(z) < win) {
        p.maxUp = Math.max(p.maxUp, M.up);
        if (M.air) p.fast = true;
      }
      if (z < -win) this.result(p, p.maxUp >= C.jumpH && p.fast);
      return;
    }
    if (p.k === 'low' && z < 0.1) this.result(p, M.under(p.h));
  }

  /** Superada o chocada. Chocar frena (te queda la mitad de la velocidad: sigues) y rompe la racha. */
  private result(p: Piece, ok: boolean): void {
    p.judged = true;
    p.ok = ok;
    const at = this.pos(p, p.k === 'quake' ? -Math.max(0, p.fx) : p.walk, p.k === 'low' || p.k === 'dive' || (p.k === 'cannon' && !p.n) ? this.env.calibRef + HEAD_TOP - p.h : 0.3);
    if (ok) {
      this.passed++;
      this.ev.push({ t: 'pass', p });
      this.score(p.k === 'cannon' ? 160 : p.k === 'log' || p.k === 'dive' || p.k === 'skull' ? 150 : p.k === 'quake' ? 180 : p.k === 'side' ? CRAB_PTS : 120);
      this.snd('pass', at);
      this.cheer(p.k === 'cannon' ? '¡Bala esquivada!' : isPirate(p) ? (p.k === 'dive' ? '¡Tajo esquivado!' : '¡Esqueleto esquivado!') : p.k === 'log' ? '¡Saltado!' : p.k === 'low' ? '¡Esquivada!' : p.k === 'dive' ? '¡Picado esquivado!' : p.k === 'skull' ? '¡Calavera saltada!' : p.k === 'quake' ? '¡Onda saltada!' : p.k === 'rockfall' ? '¡Desprendimiento esquivado!' : '¡Cangrejo esquivado!', COL_OK, 0.9);
      return;
    }
    this.tk.v *= HIT_KEEP;
    this.hit(p, at);
    const away = p.side < 0 ? 'derecha' : 'izquierda';
    if (p.k === 'cannon' || isPirate(p)) {
      this.say(p.k === 'cannon' ? (p.n ? '¡Te ha dado la bala! Salta la que rueda' : '¡Te ha dado la bala! Agáchate con la alta') : p.k === 'dive' ? '¡Te ha dado con la espada! Agáchate' : `¡Te ha dado el esqueleto! Apártate a la ${away}`, COL_WARN, 1.6, true);
      return;
    }
    if (p.k === 'dive' || p.k === 'skull' || p.k === 'quake' || p.k === 'rockfall') {
      this.say(p.k === 'rockfall' ? `¡Te han dado las rocas! Apártate a la ${p.side < 0 ? 'derecha' : 'izquierda'}` : p.k === 'dive' ? `¡Te ha ${p.n % 2 ? 'mordido' : 'picado'}! Agáchate cuando baje en picado` : p.k === 'skull' ? '¡Salta la calavera!' : '¡Salta la onda del cíclope!', COL_WARN, 1.6, true);
      return;
    }
    this.say(p.k === 'log' ? '¡Salta el tronco!' : p.k === 'low' ? '¡Agáchate bajo la viga!' : p.k === 'foe' ? '¡Te ha mordido! Sáltale encima a la seta' : `¡Te ha mordido! Apártate a la ${away}`, COL_WARN, 1.6, true);
  }

  /** Pisas la seta: se chafa, puntos y rebote (el mundo vuelve a bajar bajo los pies, algo más que un salto). */
  private stomp(p: Piece): void {
    p.judged = true;
    p.ok = true;
    this.passed++;
    this.ev.push({ t: 'pass', p });
    this.score(STOMP_PTS);
    this.snd('squish', this.pos(p, p.walk, 0.2));
    this.ev.push({ t: 'fx', name: 'sparks', at: this.pos(p, p.walk, 0.2), n: 14, col: 0xc8ff3a });
    this.ev.push({ t: 'haptic', k: 0.7, ms: 90 });
    this.cheer('¡Aplastada!', COL_OK, 1.0);
    this.airT = 0;
    this.airDur = AIR_T;
    this.airLift = BOUNCE_LIFT;
  }

  /** Lo de chocar o tropezar: se rompe la racha, se apaga el turbo, golpe, polvo y vibración. */
  /** El vuelo, cada fotograma: lo que manda el cuerpo (y la tabla), al planeador; al acercarte al cofre, a posarte; tras él,
   * a despegar (en cuanto empieza el tramo siguiente). */
  private flyStep(dt: number, st: string): void {
    const M = this.moves, I = this.flyIn, A = this.env.hands, H = this.env.head, B = this.flyBody, G = this.glider, play = st === 'play';
    // de lado y adelante se mide el cuello, no las gafas (pedido del usuario: girar la cabeza para mirar no tiene que
    // desviarte; las gafas van un palmo por delante del cuello y, al girarla, se iban a un lado)
    const hx = H.px ?? H.x, hz = H.pz ?? H.z;
    const board = this.env.s('flyBoard') > 0;
    const coach = this.coach.active, live = play || coach;
    if (play) this.coachHover = false;
    // (sin flexiones solo cuenta jugando y ya en el aire: antes de empezar, calibrando, despegando o entre tramos no se pierde
    // altura)
    this.sinceRep = play && !G.rising ? this.sinceRep + dt : 0;
    // posado (en plancha arriba, ante el cofre o antes de despegar): el centro se pone donde estás; en el aire, quieto
    if (G.alt < 0.3 && (this.stop || !play) && Math.abs(H.y - M.ref) < 0.05) B.follow(hx, hz, dt, 0.6);
    B.read(hx, hz);
    // (en plancha, con las manos apoyadas, la cabeza no puede irse a más de un palmo y medio del centro: si lo está un rato,
    // el centro está mal puesto y se vuelve a poner donde estás)
    this.farT = Math.abs(B.side) > FLY_FAR || Math.abs(B.fwd) > FLY_FAR ? this.farT + dt : 0;
    if (this.farT > FLY_FAR_T) {
      this.farT = 0;
      B.set(hx, hz);
      B.read(hx, hz);
      this.ev.push({ t: 'note', text: 'vuelo: centro vuelto a poner (la cabeza estaba lejos)' });
    }
    // la tabla: las dos muñecas a la vista y estables un instante
    this.wristsT = A.l.ok && A.r.ok ? this.wristsT + dt : 0;
    const tilt = board && this.wristsT > 0.15 ? boardSide(boardTilt(A.l, A.r)) : 0;
    // de canto (la grieta), el lado se queda quieto (pedido del usuario: «al ponerme de canto la cabeza siempre se desplaza y
    // nunca se mantiene la trayectoria recta»): mientras la cabeza va ladeada y un instante después, no te deslizas
    this.rollT = Math.abs(this.moves.roll) > ROLL_LOCK ? ROLL_HOLD : Math.max(0, this.rollT - dt);
    I.side = live && this.rollT <= 0 ? B.side + tilt : 0;
    // adelante y atrás: lo que te has echado respecto a como sueles estar (la línea de las manos si están apoyadas y a la
    // vista; si no, el centro del vuelo): recolocarte se olvida solo
    const L = this.handLine;
    // (posado, despegando o fuera del tramo, la referencia te sigue: al echar a volar, lo que te hayas movido en el suelo no
    // cuenta como echado adelante o atrás; en la caja negra del usuario, al despegar se leían 30 cm adelante que tardaban medio
    // minuto en olvidarse)
    L.step(dt, hx, hz, A.l, A.r, B.fx, B.fz, B.fwd, H.y, (!play && !coach) || G.rising || G.alt < 0.3);
    // (el impulso adelante: el retroceso para cogerlo no frena)
    if (L.kick) G.kicked();
    I.back = live ? -L.lean : 0;
    I.down = live ? Math.max(M.down, board ? B.fwd - 0.02 : 0) : 0;
    // (los recorridos, los de los ajustes «Vuelo: recorrido para bajar / para subir / de lado», que pone a tu gusto el asistente)
    I.depth = Math.max(0.04, (this.env.s('flyDown') || 13) / 100);
    I.lowNeed = Math.min(this.cfg.lowNeed, I.depth * 0.6);
    // (el lado, siempre el ajuste «Vuelo: recorrido de lado»: lo que mida la práctica no lo pisa)
    I.range = Math.max(0.08, (this.env.s('flySide') || FLY.sideRange * 100) / 100);
    I.backTo = Math.max(FLY.pikeFrom + 0.03, (this.env.s('flyUp') || FLY.pikeTo * 100) / 100);
    I.flapK = Math.max(0.1, (this.env.s('flyFlap') || 100) / 100);
    I.rateK = Math.max(0.1, (this.env.s('flyRate') || 100) / 100);
    I.rep = live ? this.flyRepN : 0;
    this.flyRepN = 0;
    I.flap = live && M.takeoff;
    I.pair = I.flap && M.deepT < 1e-6;
    I.auto = this.auto;
    I.model = flyModel(this.env.s('flyWing'), this.auto);
    I.sinceRep = this.auto ? 0 : this.sinceRep;
    I.updraft = false;
    for (const p of this.live) {
      if (p.k !== 'updraft' || p.judged) continue;
      const z = p.at - this.tk.dist;
      if (z < 0.5 && z > -p.len && Math.abs(G.u - p.u) < UPDRAFT_W) I.updraft = true;
    }
    // posarse ante el cofre (y quedarse en él hasta el tramo siguiente): aterrizas tú (pedido del usuario: el juego tomaba el
    // control demasiado pronto y te bajaba solo). Sobre la zona de aterrizaje (los últimos `LAND_D` m, con su marco verde en el
    // suelo) puedes bajar hasta el suelo; al tocarlo, te posas. Solo si llegas al final aún en el aire, te baja él (lo que dura
    // `LAND_HELP` m)
    const c = this.nextHalt(), room = c ? c.at - STOP_AT - this.tk.dist : Infinity;
    I.zone = play && !!c && room < LAND_D * this.flyV && !this.mapMode && !this.flyGate;
    if (I.zone && !this.landed && G.alt < LAND_TOUCH) {
      this.landed = true;
      this.score(100);
      this.cheer('¡Buen aterrizaje!', COL_OK, 1.2);
      this.snd('ready', null);
    }
    if (I.zone && !this.landSaid) {
      this.landSaid = true;
      this.say('Baja hasta el marco verde', COL_ASK, 2.5, false);
    }
    // (antes de empezar —colocándote y calibrando—, en el suelo: se despega al empezar el tramo)
    I.land = this.stop || st === 'ready' || this.landed ? 1 : st !== 'play' && st !== 'rest' ? 0 : Math.max(0, Math.min(1, 1 - room / (LAND_HELP * this.flyV)));
    // (sobre el mapa no se aterriza: en los cofres te quedas en el aire, quieto, hasta el tramo siguiente)
    // (volando sobre el recorrido, tampoco: se pasa el portal y, hasta el tramo siguiente, te quedas en el aire tras él)
    if (this.mapMode || this.flyGate) I.land = st === 'ready' ? 1 : 0;
    // (con el asistente, vuelas en el sitio para notar cada movimiento; al acabar, sigues ahí hasta que empiece el tramo)
    if (coach || (this.coachHover && !play)) I.land = 0;
    // (con el asistente, la altura solo responde en su paso, el de subir y bajar: en los demás vuelas recto, sin que te suba
    // o te baje lo que no se está probando)
    // (lo que lee el asistente de calibración; midiendo, la altura no responde —cada movimiento, en el sitio—; en el vuelo de
    // prueba, todo)
    const P = this.plankSig;
    P.side = B.side;
    P.down = I.down;
    P.vy = M.vy;
    P.back = -L.lean;
    P.fwdV = L.fwdV;
    if (this.coach.measuring) {
      I.down = I.model === 'mid' ? I.depth / 2 : 0;
      I.rep = 0;
      I.flap = I.pair = false;
    }
    if (!coach && play && !this.howSaid) {
      this.howSaid = true;
      this.say(this.flyHow(I.model), COL_ASK, 4, false);
    }
    G.step(dt, I);
    // (lo que entiende el mando, en el suelo: a un lado, subir o bajar, la frenada y la subida brusca)
    if (live && !this.mapMode && !G.rising) {
      const sd = this.eSide.step(G.vU / FLY.slideV, 0.3, 0.12, 'A la derecha ►', '◄ A la izquierda');
      if (sd) this.ev.push({ t: 'echo', text: sd, col: ECHO_COL.turn });
      // (como un ave, con cada flexión subes y bajas: se dice cada aletazo y el picado, no cada vaivén)
      const bird = I.model === 'wing', al = bird ? this.eAlt.step(-G.wing.dive, 0.25, 0.05, '', '▼ Picado', '') : this.eAlt.step(G.vAlt, 1, 0.35, '▲ Subes', '▼ Bajas', 'Recto');
      if (bird && G.wing.beat && !I.flap) this.ev.push({ t: 'echo', text: '▲ Aletazo', col: ECHO_COL.up });
      if (al && bird) this.ev.push({ t: 'echo', text: al, col: ECHO_COL.down });
      else if (al) this.ev.push({ t: 'echo', text: al, col: al === '▲ Subes' ? ECHO_COL.up : al === '▼ Bajas' ? ECHO_COL.down : '#ffffff' });
      if (G.braking && !this.eBrk) this.ev.push({ t: 'echo', text: 'Frenada', col: ECHO_COL.brake });
      this.eBrk = G.braking;
      if (I.flap) this.ev.push({ t: 'echo', text: '¡Subida brusca!', col: ECHO_COL.jolt });
    }
    // la subida brusca (la explosiva, con media flexión) se nota: vibración fuerte y, las primeras veces, dicho
    if (live && !this.mapMode && G.wing.beat && I.model === 'wing') this.ev.push({ t: 'haptic', k: 0.35, ms: 60 });
    if (I.flap && (I.model === 'wing' || I.model === 'mid') && !this.mapMode) {
      this.ev.push({ t: 'haptic', k: 0.85, ms: 180 });
      if (this.joltSaid++ < 4) this.cheer('¡Arriba!', COL_OK, 1);
      this.ev.push({ t: 'note', text: `vuelo: subida brusca (la cabeza subió a ${M.popPeak.toFixed(2)} m/s; pide ${M.popNeed.toFixed(2)})` });
    }
    // (cada flexión que no fue de golpe, también: lo deprisa que subió y lo que pedía, para afinarlo con el usuario)
    if (live && M.popPlain && M.popPeak > 0.15) this.ev.push({ t: 'note', text: `vuelo: flexión a ${M.popPeak.toFixed(2)} m/s (la de golpe pide ${M.popNeed.toFixed(2)})` });
    // (sobre el mapa, la altura la lleva el mapa, sin techo: el planeador se queda en la suya y solo dice lo que sube o baja)
    if (this.mapMode && !G.rising && I.land <= 0) G.alt = FLY.alt0;
  }

  /** Cómo se vuela con cada mando de altura (el aviso de al empezar y al acabar la práctica). */
  private flyHow(m: FlyIn['model']): string {
    // (sobre el mapa manda la flexión entera: lo de las marchas lo dice el mapa después)
    if (m === 'wing') return this.mapMode ? 'Cada flexión, un aletazo: subes · Brazos estirados: planeas · Aguanta abajo: picado (estira despacio y te quedas)' : 'Cada flexión, un aletazo: subes · Brazos estirados: recto · Aguanta abajo: bajas (estira despacio y te quedas)';
    if (this.mapMode) return 'Brazos estirados: subes · Media flexión: recto · Al suelo: picado';
    const go = ' · Empujón adelante: una marcha más';
    return (m === 'mid' ? 'Brazos estirados: subes · Media flexión: recto · Más abajo: bajas' : m === 'pos' ? 'Escórate: a un lado · Pecho abajo: bajas · Cadera arriba: subes' : 'Escórate: a un lado · Cada flexión, un aletazo · Abajo quieto: picas') + go;
  }

  /** El reto del aire que viene (o null) y lo que le falta para llegar (m): para las reglillas y la caja negra del vuelo. */
  flyNext(): Piece | null {
    let best: Piece | null = null;
    for (const p of this.live) {
      if (p.judged || !FLY_KINDS.includes(p.k)) continue;
      if (!best || p.at < best.at) best = p;
    }
    return best;
  }

  /** Lo del vuelo, al pasar (z: lo que le falta para llegar a ti, m). */
  /** ¿Cuántos voladores por tramo? («Volando: enemigos por tramo».) */
  private get ffCount(): number {
    return Math.max(0, Math.round(this.env.s('flyFoes')));
  }
  /** ¿Sale el jefe (el dragón oriental) en el tramo j? En el último de la partida (sin fin, cada cinco). */
  private ffBossAt(j: number): boolean {
    const n = this.env.s('toFail') ? 0 : this.env.s('waves');
    return n > 0 ? j === n - 1 : (j + 1) % 5 === 0;
  }

  /** Volando, los voladores enemigos (`fly-foes.ts`): salen repartidos por el tramo (un par, «Volando: enemigos por tramo»), el
   * jefe en el último (te para hasta derribarlo) y tu rayo sale al levantar un brazo (como en la plancha a un brazo). */
  private ffStep(dt: number, play: boolean): void {
    const G = this.glider, F = this.ffoes, tk = this.tk;
    F.step(dt, { u: G.u, a: G.alt, vu: G.vU, va: G.vAlt, fight: play && !this.stop });
    let j = 0;
    while (j < this.gates.length && this.gates[j]?.judged) j++;
    const g = this.gates[j];
    if (play && g && !this.stop) {
      const s0 = j ? this.ends[j - 1] : 0, prog = (tk.dist - s0) / Math.max(1, g.at - s0), n = this.ffCount, done = this.ffSpawned[j] ?? 0;
      // (repartidos por el tramo, nunca más de dos a la vez)
      if (done < n && prog > ((done + 1) / (n + 1)) * 0.85 && F.alive - (F.boss ? 1 : 0) < 2) {
        const pool: FfKind[] = j === 0 ? ['bee', 'bat'] : ['bee', 'bat', 'cthulhu'];
        if (F.spawn(pool[Math.floor(this.env.rnd() * pool.length) % pool.length])) this.ffSpawned[j] = done + 1;
      }
      // el jefe: a media altura del tramo te corta el paso y espera hasta que lo derribas
      if (this.ffBossAt(j) && !this.ffBossDone[j] && prog > 0.45 && F.spawn('boss')) {
        this.ffBossDone[j] = true;
        this.ffBossHold = tk.dist;
        this.ev.push({ t: 'trophy', title: '¡EL DRAGÓN!', sub: 'Levanta un brazo: rayo' });
        this.say('Esquiva su fuego · levanta un brazo', COL_ASK, 3, false);
      }
    }
    if (F.boss && !Number.isNaN(this.ffBossHold)) {
      if (tk.dist > this.ffBossHold) tk.dist = this.ffBossHold;
      tk.v = 0;
    }
    this.ffEvents();
    // tu rayo: levantar un brazo (la otra mano apoyada)
    const A = this.env.hands, hand = play ? this.armShot.step(dt, A.l, A.r) : -1;
    if (hand >= 0) {
      F.shoot(1);
      this.ffEvents(hand);
    }
  }

  /** Sobre el mapa (vuelo libre), los mismos voladores: uno cada `60 / «Volando: enemigos por tramo»` s (como mucho dos a la
   * vez) y el dragón cada `MAP_FF.boss` s (sin cortarte el paso: no hay paso). Te siguen a tu lado; lo que te aparta de su
   * puntería es virar (lo que te desvías del rumbo que llevabas) y subir o bajar (lo que cambias de altura), en su marco. */
  ffMap(dt: number, f: { speed: number; heading: number; alt: number }, play: boolean): void {
    const F = this.ffoes, n = this.ffCount, K = MAP_FF;
    if (Number.isNaN(this.ffHRef)) {
      this.ffHRef = f.heading;
      this.ffARef = f.alt;
    }
    // (lo que te desvías y lo que subes, frente a una referencia que te sigue despacio: un viraje o un picado, te apartan)
    let dh = f.heading - this.ffHRef;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.ffHRef += dh * Math.min(1, dt / K.tau);
    // (ladeado a la derecha, el rumbo baja: te vas a la derecha, +u)
    const vu = clamp(f.speed * Math.sin(-dh), -K.v, K.v), va = clamp((f.alt - this.ffARef) / K.tau, -K.v, K.v);
    this.ffARef += (f.alt - this.ffARef) * Math.min(1, dt / K.tau);
    this.ffVU = vu;
    this.ffVA = va;
    this.ffU = clamp(this.ffU + (vu - this.ffU * K.back) * dt, -FF.uMax, FF.uMax);
    this.ffA = clamp(this.ffA + (va - (this.ffA - K.a0) * K.back) * dt, FF.aMin, FF.aMax);
    F.step(dt, { u: this.ffU, a: this.ffA, vu: this.ffVU, va: this.ffVA, fight: play && !this.coaching });
    if (play && n > 0 && !this.coaching) {
      this.ffSpawnT -= dt;
      this.ffBossT -= dt;
      if (this.ffSpawnT <= 0 && F.alive - (F.boss ? 1 : 0) < 2) {
        const pool: FfKind[] = this.passed < 2 ? ['bee', 'bat'] : ['bee', 'bat', 'cthulhu'];
        if (F.spawn(pool[Math.floor(this.env.rnd() * pool.length) % pool.length])) this.ffSpawnT = 60 / n;
      }
      if (this.ffBossT <= 0 && !F.boss && F.spawn('boss')) {
        this.ffBossT = K.boss;
        this.ev.push({ t: 'trophy', title: '¡EL DRAGÓN!', sub: 'Levanta un brazo: rayo' });
        this.say('Esquiva su fuego · vira o pica', COL_ASK, 3, false);
      }
    }
    this.ffEvents();
    // (en plancha, tu rayo al levantar un brazo; de pie, con la sacudida: `ffShootAt`)
    const A = this.env.hands, hand = play && this.prone ? this.armShot.step(dt, A.l, A.r) : -1;
    if (hand >= 0) {
      F.shoot(1);
      this.ffEvents(hand);
    }
  }

  /** De pie sobre el mapa: el rayo de una sacudida de la mano (0 izquierda, 1 derecha) al volador `id`, con su daño. */
  ffShootAt(id: number, dmg: number, hand: number): void {
    this.ffoes.shootAt(id, dmg);
    this.ffEvents(hand);
  }

  // lo que pasa con los voladores: al marcador, al sonido y a lo que se ve
  private ffEvents(hand = -1): void {
    for (const E of this.ffoes.ev) {
      if (E.k === 'hurt') {
        this.hits++;
        this.ffHurt++;
        this.tk.v *= HIT_KEEP;
        this.ev.push({ t: 'combo0' });
        this.tk.turboSet(false);
        this.ev.push({ t: 'haptic', k: 0.9, ms: 160 });
        const how = this.mapMode ? 'Vira o pica al rugir' : 'Apártate al rugir';
        this.say(E.big ? `¡Te ha quemado! ${how}` : `¡Te ha dado! ${how}`, COL_WARN, 1.8, true);
      } else if (E.k === 'dodge') {
        this.score(60);
        this.cheer('¡Esquivado!', COL_OK, 0.8);
      } else if (E.k === 'kill') {
        this.score(E.n);
        this.passed++;
        if (E.big) {
          this.ffBossHold = NaN;
          this.ev.push({ t: 'trophy', title: '¡DRAGÓN DERROTADO!', sub: `+${E.n}` });
        } else this.cheer('¡Derribado!', COL_OK, 1);
      }
      this.ev.push({ t: 'ff', k: E.k, id: E.id, kind: E.kind, u: E.u, a: E.a, z: E.z, n: E.n, big: E.big, hand: E.k === 'shot' ? hand : -1 });
    }
    this.ffoes.ev.length = 0;
  }

  /** Volando, el portal del final del tramo (pedido del usuario: sin cofres ni aterrizar, «únicamente pasar por el portal»):
   * por dentro, al tramo siguiente (o al mundo siguiente); si no, chocas con su muro de nubes: frenas en seco, se rompe la
   * racha y el choque te echa `GATE_BOUNCE` m atrás para que vuelvas a intentarlo. Tras `GATE_HELP` choques, el portal se te
   * acerca solo (la pelea siempre se acaba). */
  private judgeGate(p: Piece, z: number): void {
    const G = this.glider;
    if (z > 0) {
      if (p.got >= GATE_HELP && z < 40) {
        const k = Math.min(1, this.dtNow * 1.2);
        p.u += (G.u - p.u) * k;
        p.h += (Math.max(GATE_LO, G.alt) - p.h) * k;
      }
      return;
    }
    const at = this.pos(p, 0, G.alt + this.env.calibRef);
    if (Math.hypot(G.u - p.u, G.alt - p.h) < GATE_R) {
      p.judged = true;
      p.ok = true;
      this.passed++;
      this.ev.push({ t: 'gate', p, ok: true });
      this.score(200);
      this.cheer(p.got ? '¡Por el portal!' : '¡Por el portal a la primera!', COL_OK, 1.2);
      // (el tramo, superado; su cofre, que ya no se ve ni para el vuelo, se da por pasado sin abrirse)
      this.flyCleared = Math.max(this.flyCleared, p.tramo);
      for (const q of this.pieces) if (q.k === 'chest' && q.tramo === p.tramo) q.judged = q.ok = true;
      this.ffoes.leaveAll(); // (los voladores no te siguen al tramo siguiente)
      this.ffEvents();
      return;
    }
    p.got++;
    this.hit(p, at);
    this.tk.v = 0;
    this.tk.dist = p.at + this.env.head.z - GATE_BOUNCE;
    G.stopSide();
    this.ev.push({ t: 'gate', p, ok: false });
    this.ev.push({ t: 'haptic', k: 1, ms: 220 });
    const dir = Math.abs(G.u - p.u) > Math.abs(G.alt - p.h) ? (p.u > G.u ? 'a la derecha' : 'a la izquierda') : p.h > G.alt ? 'más arriba' : 'más abajo';
    this.say(p.got >= GATE_HELP ? '¡Chocas! El portal viene a ti' : `¡Chocas! El portal, ${dir}`, COL_WARN, 2.2, true);
  }

  private judgeFly(p: Piece, z: number): void {
    const G = this.glider;
    const fail = (text: string): void => {
      this.tk.v *= HIT_KEEP;
      this.hit(p, this.pos(p, 0, G.alt + this.env.calibRef));
      this.say(text, COL_WARN, 1.8, true);
    };
    const won = (text: string, pts: number): void => {
      p.judged = true;
      p.ok = true;
      this.passed++;
      this.ev.push({ t: 'pass', p });
      this.score(pts);
      this.snd('pass', this.pos(p, 0, G.alt + this.env.calibRef));
      this.cheer(text, COL_OK, 0.9);
    };
    const miss = (text: string): void => {
      p.judged = true;
      p.ok = false;
      this.say(text, COL_ASK, 1.4, false);
    };
    if (p.k === 'ring') {
      // el aro: por dentro (un premio: fallarlo no frena)
      if (z < 0.1) {
        if (Math.abs(G.u - p.u) < RING_R && Math.abs(G.alt - p.h) < RING_R) {
          won('¡Por el aro!', 150);
          this.addEnergy(0.15);
        } else miss(G.alt > p.h ? 'Pica para pasar por el aro' : 'Más arriba: aletea');
      }
      return;
    }
    if (p.k === 'pillar') {
      // la columna: hay que estar a otro lado al pasar
      if (z < 0.1) {
        if (Math.abs(G.u - p.u) >= PILLAR_W / 2 + 0.3) won('¡Esquivada!', 120);
        else {
          p.judged = true;
          p.ok = false;
          fail(`¡Escórate a la ${p.u > G.u ? 'izquierda' : 'derecha'}!`);
        }
      }
      return;
    }
    if (p.k === 'arch') {
      // el puente: por debajo
      if (z < 0.1) {
        if (G.alt < p.h - ARCH_CLEAR) won('¡Por debajo del puente!', 160);
        else {
          p.judged = true;
          p.ok = false;
          fail('¡Pica para pasar por debajo!');
        }
      }
      return;
    }
    if (p.k === 'crack') {
      // la grieta: de canto y por ella, todo su largo
      if (z < 0 && z > -p.len && !p.bad && (this.moves.roll < SLIT_ROLL || Math.abs(G.u - p.u) > CRACK_W)) {
        p.bad = true;
        fail(this.moves.roll < SLIT_ROLL ? '¡De canto por la grieta!' : '¡Por la grieta!');
      }
      if (z < -p.len - 0.3) {
        if (p.bad) {
          p.judged = true;
          p.ok = false;
        } else won('¡Giro por la grieta!', 200);
      }
      return;
    }
    if (p.k === 'updraft') {
      // la corriente: si la has cogido, al salir de ella, su premio (la subida la da `flyStep`)
      if (z < 0.5 && z > -p.len && Math.abs(G.u - p.u) < UPDRAFT_W) p.mask |= 1;
      if (z < -p.len) {
        if (p.mask & 1) won('¡Corriente de aire!', 100);
        else {
          p.judged = true;
          p.ok = false;
        }
      }
      return;
    }
    if (p.k === 'berries') {
      // las frutas en fila: cada una, al pasar por ella
      for (let i = 0; i < p.n; i++) {
        const zi = z + (i / Math.max(1, p.n - 1)) * p.len;
        if (!((p.mask >> i) & 1) && Math.abs(zi) < 0.4 && Math.abs(G.u - p.u) < BERRY_R && Math.abs(G.alt - p.h) < BERRY_R) {
          p.mask |= 1 << i;
          p.got++;
          this.fruits++;
          this.score(40);
          this.addEnergy(0.06);
          this.ev.push({ t: 'pick', p, i });
        }
      }
      if (z < -p.len - 0.5) {
        p.judged = true;
        p.ok = p.got > 0;
        if (p.got) {
          this.passed++;
          this.ev.push({ t: 'pass', p });
          this.cheer(p.got === p.n ? '¡Todas las frutas!' : `¡${p.got} frutas!`, COL_OK, 0.9);
        }
      }
    }
  }

  /** Las muñecas: su velocidad hacia abajo (m/s, suavizada; para la palmada). */
  private wristStep(dt: number): void {
    const A = this.env.hands, k = dt > 0 ? 1 - Math.exp(-dt / 0.03) : 0;
    for (const [h, i] of [[A.l, 0], [A.r, 1]] as const) {
      const was = this.wy[i];
      this.wy[i] = h.ok ? h.y : NaN;
      const v = h.ok && !Number.isNaN(was) && dt > 0 ? (h.y - was) / dt : 0;
      this.wvy[i] += (v - this.wvy[i]) * k;
    }
  }

  /** ¿Llega una mano que se ve de verdad a lo que está en las tablas a `z` m de tu cabeza, a su lado (`p.side`)? Con `slap`,
   * bajando deprisa (la palmada). (`seen`: si se ha visto alguna mano.) */
  private handAt(p: Piece, z: number, slap: boolean): { hit: boolean; seen: boolean } {
    const A = this.env.hands, M = this.moves, x = M.x0 + p.side * PAW_U, zz = M.z0 - z;
    let hit = false, seen = false;
    for (const [h, i] of [[A.l, 0], [A.r, 1]] as const) {
      if (!h.ok) continue;
      seen = true;
      const d = Math.hypot(h.x - x, h.z - zz);
      if (d < PAW_R && h.y < (slap ? 0.2 : 0.3) && (!slap || this.wvy[i] <= -SLAP_VY)) hit = true;
    }
    return { hit, seen };
  }

  /** Los movimientos de brazos en plancha (docs/PLAN-ERGONOMIA-Y-CUESTAS.md, apartado 5). Sin avisos de lo que viene: lo que
   * dicen al fallar enseña cómo se hace. */
  private judgeArms(p: Piece, z: number): void {
    const M = this.moves, C = this.cfg, A = this.env.hands;
    const fail = (text: string): void => {
      this.tk.v *= HIT_KEEP;
      this.hit(p, this.pos(p, 0, 0.3));
      this.say(text, COL_WARN, 1.8, true);
    };
    const won = (text: string, pts: number): void => {
      p.judged = true;
      p.ok = true;
      this.passed++;
      this.ev.push({ t: 'pass', p });
      this.score(pts);
      this.snd('pass', this.pos(p, 0, 0.3));
      this.cheer(text, COL_OK, 1.0);
    };
    if (p.k === 'tilt') {
      // la viga inclinada, baja de su lado: abajo en la flexión y con la cabeza hacia el lado alto (la flexión arquera)
      if (z < 0.1) {
        const ok = M.under(p.h) && -p.side * M.dx >= TILT_NEED;
        if (ok) won('¡Flexión arquera!', 160);
        else {
          p.judged = true;
          p.ok = false;
          fail(`¡Baja cargando el peso a la ${p.side < 0 ? 'derecha' : 'izquierda'}!`);
        }
      }
      return;
    }
    if (p.k === 'wave') {
      // la valla baja y larga: hay que pasar por debajo con la ola (pica, zambullirse y salir en cobra)
      if (z < 0.1) {
        if (M.waveT < WAVE_WIN || M.diving) won('¡La ola!', 200);
        else {
          p.judged = true;
          p.ok = false;
          fail('¡La ola! Pica, zambúllete y sal');
        }
      }
      return;
    }
    if (p.k === 'slit') {
      // la rendija: de canto todo su largo (el giro abierto, como en la plancha lateral)
      if (z < 0 && z > -p.len && !p.bad && M.roll < SLIT_ROLL) {
        p.bad = true;
        fail('¡Ponte de canto! Abre el pecho a un lado');
      }
      if (z < -p.len - 0.3) {
        if (p.bad) {
          p.judged = true;
          p.ok = false;
        } else won('¡De canto por la rendija!', 200);
      }
      return;
    }
    if (p.k === 'reach') {
      // las frutas lejanas, a ras de las tablas: se alcanzan caminando con las manos hacia delante (un premio: fallar no frena)
      if (z < 0.4 && z > -0.6 && M.fwd >= REACH_NEED) {
        p.got = p.n;
        p.judged = true;
        p.ok = true;
        this.passed++;
        this.fruits += p.n;
        this.ev.push({ t: 'pass', p });
        this.score(250);
        this.snd('fruit', this.pos(p, 0, 0.2));
        this.ev.push({ t: 'haptic', k: 0.4, ms: 50 });
        if (!this.addEnergy(FRUIT_E * 2)) this.cheer('¡Frutas alcanzadas!', COL_OK, 0.9);
      } else if (z <= -0.6) {
        p.judged = true;
        p.ok = false;
        this.say('Camina con las manos adelante', COL_ASK, 1.4, false);
      }
      return;
    }
    if (p.k === 'paw' || p.k === 'slap') {
      // las uvas (el zarpazo: cogerlas con la mano) y la seta (la palmada: chafarla bajando la mano de golpe). Si las gafas no
      // ven ninguna mano, vale llevar la cabeza hacia ella (un premio: fallar no frena)
      if (z < 0.9 && z > -0.2) {
        const h = this.handAt(p, z, p.k === 'slap');
        if (h.seen) p.mask |= 1;
        if (p.side * M.dx >= C.sideNeed) p.mask |= 2;
        if (h.hit) {
          won(p.k === 'paw' ? '¡Uvas cogidas!' : '¡Seta chafada!', 180);
          this.addEnergy(FRUIT_E);
          this.ev.push({ t: 'haptic', k: 0.6, ms: 70 });
        }
      } else if (z <= -0.2) {
        if (!(p.mask & 1) && p.mask & 2) {
          won(p.k === 'paw' ? '¡Uvas cogidas!' : '¡Seta chafada!', 180);
          this.addEnergy(FRUIT_E);
        } else {
          p.judged = true;
          p.ok = false;
          this.say(p.k === 'paw' ? 'Coge las uvas con la mano' : 'Chafa la seta de una palmada', COL_ASK, 1.4, false);
        }
      }
      return;
    }
    if (p.k === 'grip') {
      // manos juntas (la pasarela, estrecha) o anchas (una roca en medio): solo si se ven las dos muñecas
      if (z < 0.3 && z > -p.len && !p.bad && A.l.ok && A.r.ok) {
        const w = Math.abs(A.l.x - A.r.x), ok = p.n ? w >= GRIP_WIDE : w <= GRIP_NARROW;
        if (!ok) {
          p.bad = true;
          fail(p.n ? '¡Manos anchas, a los lados de la roca!' : '¡Manos juntas, que no caben!');
        }
      }
      if (z < -p.len - 0.3) {
        if (p.bad) {
          p.judged = true;
          p.ok = false;
        } else won(p.n ? '¡Manos anchas!' : '¡Manos juntas!', 160);
      }
    }
  }

  private hit(p: Piece, at: PlatPos): void {
    this.hits++;
    const tk = this.tk;
    this.ev.push({ t: 'hit', p });
    this.ev.push({ t: 'combo0' });
    tk.turboSet(false);
    this.snd('trip', at);
    this.ev.push({ t: 'fx', name: 'dust', at, n: 10, col: 0xd8c8a8 });
    this.ev.push({ t: 'haptic', k: 0.8, ms: 120 });
  }

  /* ---------- los pasos ---------- */

  /** Te paras ante un paso. */
  private halt(p: Piece): void {
    if (this.stop === p) return;
    const tk = this.tk;
    tk.v = 0;
    tk.push = 0;
    tk.glide = 0;
    this.stop = p;
    this.stopT = 0;
    this.nagT = 0;
    this.ev.push({ t: 'halt', p });
    if (p.k === 'boss') {
      this.bossHalt(p);
      return;
    }
    if (p.k === 'chest') {
      this.chest = p;
      this.snd('chest', null);
      this.openChest(p);
      return;
    }
  }

  /** Se abre el cofre (como en la Travesía clásica): una llave (con tres, el tesoro del tramo) y una gema para tu colección,
   * con su aviso grande de lo que has conseguido y lo que falta para el premio siguiente. */
  private openChest(p: Piece): void {
    // (las doradas del tramo que acaba: cuántas has cogido)
    const t = this.chest?.tramo ?? 0, of = this.goldsOf(t);
    this.keys++;
    this.score(CHEST_PTS);
    const gems = ((this.env.store(PLAT_GEMS) as number) || 0) + 1;
    // lo que lleva dentro sale flotando al abrirse (la llave, la gema, los puntos, las doradas del tramo y, con tres llaves, el
    // tesoro): sin aviso grande ni mensaje (pedido del usuario: que se abre ya se ve, y la letra pequeña no se leía)
    this.ev.push({ t: 'chest', p, key: this.keys, gem: gems, pts: CHEST_PTS, treasure: this.keys >= TREASURE_KEYS ? TREASURE_PTS : 0, golds: this.golds[t] ?? 0, goldsOf: of });
    this.ev.push({ t: 'store', key: PLAT_GEMS, val: gems });
    if (this.keys >= TREASURE_KEYS) {
      this.keys = 0;
      this.score(TREASURE_PTS);
    }
  }

  /** Subes a la plataforma: con el supersalto (`won`: el mundo baja su altura mientras estás en el aire) o a trompicones
   * (frenas y se rompe la racha). Al acabarla bajas solo (en `step`). La de un burpee celebra el burpee. */
  private climb(p: Piece, won: boolean): void {
    p.judged = true;
    p.ok = won;
    this.onStep = p;
    if (won) {
      this.levTo = { from: this.lev, to: p.h, t: 0, dur: SUPER_LEV_T };
      this.airT = 0;
      this.airDur = SUPER_AIR_T;
      this.airLift = JUMP_LIFT;
      this.passed++;
      this.ev.push({ t: 'pass', p });
      const burpee = p.burpee && this.prevOk(p, 'crawl');
      this.score(burpee ? 400 : 250);
      this.snd('superJump', null);
      this.cheer(burpee ? '¡BURPEE!' : '¡Supersalto!', COL_OK, 1.1);
      if (p.gold) this.goldGot(p); // (la dorada de encima: la coges al subir de un supersalto)
      return;
    }
    this.levTo = { from: this.lev, to: p.h, t: 0, dur: CLIMB_T + LEV_PER_M * p.h };
    this.tk.v *= HIT_KEEP;
    this.hit(p, this.pos(p, 0, p.h));
    this.say(p.burpee ? '¡Salta para subir!' : '¡Sentadilla honda y salta!', COL_WARN, 1.6, true);
  }

  /** ¿La pieza de clase `k` anterior a `p` se superó? (El burpee: el túnel antes de su plataforma.) */
  private prevOk(p: Piece, k: Piece['k']): boolean {
    const i = this.pieces.indexOf(p);
    for (let j = i - 1; j >= 0; j--) if (this.pieces[j].k === k) return this.pieces[j].ok === true;
    return false;
  }

  /** Coges una fruta: energía (la especial, toda) y, con la barra llena, supervelocidad. */
  private eat(p: Piece): void {
    p.judged = true;
    p.ok = true;
    this.passed++;
    this.fruits++;
    this.ev.push({ t: 'pass', p });
    this.score(p.special ? 300 : 100);
    this.ev.push({ t: 'haptic', k: 0.4, ms: 50 });
    if (!this.addEnergy(p.special ? 1 : FRUIT_E)) this.cheer(p.special ? '¡Fruta especial!' : '¡Fruta!', COL_OK, 0.8);
  }

  /** Suma energía; llena, la supervelocidad (devuelve si se ha llenado). */
  private addEnergy(e: number): boolean {
    this.energy = Math.min(1, this.energy + e);
    if (this.energy < 1) return false;
    this.energy = 0;
    this.superT = SUPER_T;
    this.cheer('¡SUPERVELOCIDAD!', '#c8ff3a', 1.8);
    this.snd('turbo', null);
    this.ev.push({ t: 'haptic', k: 0.8, ms: 200 });
    return true;
  }

  /** Rompes el barril sorpresa de un cabezazo: dentro, fruta (energía) y puntos; uno de cada cuatro, un racimo que la llena. */
  private bonk(p: Piece): void {
    p.judged = true;
    p.ok = true;
    this.passed++;
    this.boxes++;
    this.ev.push({ t: 'pass', p });
    const big = this.boxes % 4 === 0;
    this.score(big ? 300 : 150);
    this.snd('barrel', this.pos(p, 0, this.env.calibRef + HEAD_TOP + BOX_CLEAR));
    this.ev.push({ t: 'haptic', k: 0.6, ms: 70 });
    if (!this.addEnergy(big ? 1 : FRUIT_E)) this.cheer(big ? '¡Barril sorpresa: un racimo!' : '¡Barril sorpresa: fruta!', COL_OK, 1.0);
  }

  /** Coges una fruta dorada (de las GOLD_N del tramo): puntos y la cuenta del tramo. */
  private goldGot(p: Piece): void {
    const t = p.tramo, n = (this.golds[t] = (this.golds[t] ?? 0) + 1), of = this.goldsOf(t);
    if (p.k === 'step') p.got = 1; // (la de encima de la plataforma: ya no se pinta)
    this.score(500);
    this.snd('coins', null);
    this.ev.push({ t: 'haptic', k: 0.7, ms: 120 });
    this.ev.push({ t: 'gold', p, n, of });
    this.cheer(`¡Fruta dorada! ${n} de ${of}`, '#ffd166', 1.4);
  }

  /** Cuántas doradas tiene el tramo t. */
  goldsOf(t: number): number {
    let n = 0;
    for (const q of this.pieces) if (q.tramo === t && q.gold) n++;
    return n;
  }

  /** El suelo que sube o baja bajo los pies (suave). */
  private stepLev(dt: number): void {
    const L = this.levTo;
    if (L) {
      L.t += dt;
      const k = Math.min(1, L.t / L.dur);
      this.lev = L.from + (L.to - L.from) * smooth(k);
      if (k >= 1) this.levTo = null;
    }
    if (this.lev) this.dip -= this.lev;
  }

  /** Has despegado (en marcha): si llegas al borde de un hueco, lo saltas; si no, un salto sin más (el tronco se juzga solo,
   * con lo que sube la cabeza); al borde de una plataforma, subes a ella. Todos se notan: el mundo baja y sube bajo los
   * pies. `hz`, la cabeza hacia ti (m). */
  private takeoff(hz: number): void {
    const v = this.tk.v, win = Math.max(GAP_EARLY_MIN, GAP_EARLY_S * v), stepWin = Math.max(STEP_EARLY_MIN, STEP_EARLY_S * v), bobWin = Math.max(BOB_EARLY_MIN, BOB_EARLY_S * v);
    let between = false; // (otro reto por delante de la plataforma: el salto no te lleva por encima de él)
    for (const p of this.live) {
      if (p.judged) continue;
      const z = p.at - this.tk.dist + hz;
      if (p.k !== 'gap' && p.k !== 'step' && p.k !== 'bob') {
        if (p.k !== 'fruit' && p.k !== 'chest' && z > -0.2) between = true;
        continue;
      }
      if (z > (p.k === 'step' ? stepWin : p.k === 'bob' ? bobWin : win)) break; // (el primero que queda por delante, y aún lejos: es pronto)
      if (z > -0.2) {
        if (p.k === 'gap') this.go(p, true);
        else if (p.k === 'bob') {
          // el islote: si está a ras al despegar, el salto vale; si no, chocas con él (alto) o no llegas (bajo)
          const y = bobY(p, this.time), ok = Math.abs(y) <= BOB_OK;
          this.ev.push({ t: 'settle', p, y });
          this.go(p, ok, y > 0 ? '¡Has chocado con el islote! Salta cuando esté a ras' : '¡El islote estaba abajo! Salta cuando esté a ras');
        }
        else {
          // la alta pide sentadilla honda antes del salto (la del burpee, un salto); antes del borde, solo el bueno y sin
          // nada en medio: si no, es un salto sin más y la plataforma se juzga al llegar a ella
          const won = p.burpee || this.moves.deepT < DEEP_WIN;
          if (z > win && (!won || between)) break;
          if (!won && this.prone) break; // (en plancha, la primera explosiva de las dos es un salto sin más: aún llega la segunda)
          this.climb(p, won);
          if (won && z > 0.3) this.leap(p, hz);
        }
        return;
      }
    }
    this.airT = 0;
    this.airDur = AIR_T;
    this.airLift = JUMP_LIFT;
  }

  /** El supersalto antes del borde: el mundo te lleva en el aire hasta encima de la plataforma (a tu velocidad o algo más
   * deprisa si no llegas en SUPER_AIR_T), mientras el suelo sube su altura; al aterrizar, ya estás arriba. */
  private leap(p: Piece, hz: number): void {
    const tk = this.tk, v0 = tk.v, s0 = tk.dist, land = p.at + hz + STEP_LAND, need = Math.max(0, land - s0);
    const dur = Math.max(HOP_MIN, Math.min(SUPER_AIR_T, need / Math.max(v0, 1e-3)));
    const s1 = Math.max(land, s0 + v0 * dur);
    this.hop = { p, s0, s1, t: 0, dur, won: true, v1: v0, lift: JUMP_LIFT, score: 0, cheer: '', done: true };
    this.airT = -1; // (el arco del salto lo lleva el cruce)
    this.levTo = { from: this.lev, to: p.h, t: 0, dur: Math.min(SUPER_LEV_T, dur * 0.85) };
    this.ev.push({ t: 'go', p, dur });
    this.snd('jump', this.pos(p, 0, p.h));
  }

  /** Empieza el cruce del hueco: con el salto (`won`), a tu velocidad (o algo más, si no llegas al otro lado en HOP_MAX) y
   * hasta pasado su borde lejano; sin salto, un tropiezo: más despacio, frenas y se rompe la racha (nunca se cae). */
  private go(p: Piece, won: boolean, why = '¡Salta el hueco!'): void {
    const tk = this.tk, v0 = tk.v, s0 = tk.dist;
    const land = p.at + p.len + LAND_PAST, need = Math.max(0, land - s0);
    let dur: number, s1: number, v1: number;
    if (won) {
      dur = Math.max(HOP_MIN, Math.min(HOP_MAX, need / Math.max(v0, 1e-3)));
      s1 = Math.max(land, s0 + v0 * dur); // (con tu velocidad: si vas deprisa, aterrizas más lejos)
      v1 = v0;
    } else {
      v1 = v0 * HIT_KEEP;
      dur = Math.max(TRIP_MIN, need / Math.max(TRIP_V, v1));
      s1 = land;
    }
    this.hop = { p, s0, s1, t: 0, dur, won, v1, lift: won ? JUMP_LIFT : 0, score: 200, cheer: p.k === 'bob' ? '¡Al islote!' : '¡Hueco saltado!' };
    this.airT = -1;
    this.stop = null;
    this.ev.push({ t: 'go', p, dur });
    if (won) {
      this.snd('jump', this.pos(p, 0, 0.3));
      this.ev.push({ t: 'haptic', k: 0.5, ms: 60 });
      return;
    }
    p.judged = true;
    p.ok = false;
    this.hit(p, this.pos(p, 0, 0));
    this.say(why, COL_WARN, 1.6, true);
  }

  /** El trampolín te lanza: lejos (su largo) y alto (el mundo baja SPRING_LIFT), comiéndote las frutas del arco del vuelo. */
  private springLaunch(p: Piece): void {
    const tk = this.tk, s0 = tk.dist, s1 = Math.max(p.at + p.len, s0 + 1), v0 = tk.v;
    const dur = Math.min(2.8, Math.max(1.6, (s1 - s0) / Math.max(v0, SPRING_V)));
    this.hop = { p, s0, s1, t: 0, dur, won: true, v1: v0, lift: SPRING_LIFT, score: 250, cheer: '¡Trampolín!' };
    this.airT = -1;
    this.ev.push({ t: 'go', p, dur });
    this.snd('spring', null);
    this.ev.push({ t: 'haptic', k: 0.8, ms: 120 });
  }

  /** Empieza el cruce del barranco: planeando (`won`), a tu velocidad o como poco GLIDE_V, subiendo deprisa y bajando
   * despacio (el mundo baja `GLIDE_LIFT`); sin los brazos en cruz, a trompicones (frenas y se rompe la racha). */
  private glideStart(p: Piece, won: boolean): void {
    const tk = this.tk, s0 = tk.dist, land = p.at + p.len + LAND_PAST, need = Math.max(0, land - s0), v0 = tk.v;
    const v = Math.max(GLIDE_V, v0), dur = need / v;
    this.hop = { p, s0, s1: land, t: 0, dur, won, v1: won ? Math.max(v0, GLIDE_V * 0.8) : v0 * HIT_KEEP, lift: won ? GLIDE_LIFT : 0, score: 300, cheer: '¡Has planeado sobre el barranco!', glide: true, dropT: 0, bad: false };
    this.airT = -1;
    this.ev.push({ t: 'go', p, dur });
    if (won) {
      this.snd('jump', this.pos(p, 0, 0.5));
      this.ev.push({ t: 'haptic', k: 0.5, ms: 90 });
      this.cheer('¡Planeando!', COL_OK, 1.0);
      return;
    }
    p.judged = true;
    p.ok = false;
    this.hit(p, this.pos(p, 0, 0));
    this.say('¡Abre los brazos en cruz para planear!', COL_WARN, 1.8, true);
  }

  /** El cruce (del hueco o de un paso de suelo): el mundo te lleva al otro lado a velocidad fija (tu inercia) y, si es un
   * salto, baja y sube como si te elevara. */
  private stepHop(dt: number): void {
    const H = this.hop;
    this.dip = 0;
    if (!H) return;
    H.t += dt;
    const k = Math.min(1, H.t / H.dur);
    this.tk.dist = H.s0 + (H.s1 - H.s0) * k;
    this.dip = H.lift ? -H.lift * (H.glide ? glideArc(k) : arc(k)) : 0;
    if (H.glide && H.won) this.glideStep(H, dt);
    if (H.boss && k >= 0.5) this.bossHurt(H);
    // las frutas en arco sobre el hueco: saltando, te las vas comiendo según las pasas (siguen la curva del salto)
    const p0 = H.p;
    if (H.won && (p0.k === 'gap' || p0.k === 'spring') && p0.n > 0) {
      const head = this.tk.dist - this.env.head.z;
      while (p0.got < p0.n && head >= p0.at + ((p0.got + 0.5) / p0.n) * p0.len) {
        this.ev.push({ t: 'pick', p: p0, i: p0.got });
        p0.got++;
        this.fruits++;
        this.score(50);
        this.addEnergy(FRUIT_E / 2);
      }
    }
    if (k < 1) return;
    this.hop = null;
    this.dip = 0;
    this.tk.v = H.v1; // (sigues con la velocidad que traías; tras un tropiezo, con la mitad)
    this.tk.idle = 0;
    const p = H.p;
    if (!H.won || H.done) return;
    if (H.bad) {
      // bajaste los brazos en pleno vuelo: aterrizas, pero frenando y sin racha
      p.judged = true;
      p.ok = false;
      this.tk.v *= HIT_KEEP;
      this.hit(p, this.pos(p, p.len, 0));
      return;
    }
    p.judged = true;
    p.ok = true;
    this.passed++;
    this.ev.push({ t: 'pass', p });
    this.score(H.score);
    this.ev.push({ t: 'fx', name: 'dust', at: this.pos(p, H.s1 - p.at, 0), n: 8, col: 0xd8c8a8 });
    this.snd('land', null);
    this.cheer(H.cheer, COL_OK, 1.2);
  }

  /** Planeando: los brazos (bajados más de GLIDE_DROP s, pierdes el vuelo: aterrizas frenando) y las frutas del aire, que
   * se cogen con la cabeza ladeada hacia ellas al pasar. */
  private glideStep(H: Hop, dt: number): void {
    const p = H.p;
    H.dropT = this.armsOpen ? 0 : (H.dropT ?? 0) + dt;
    if (!H.bad && (H.dropT ?? 0) > GLIDE_DROP) {
      H.bad = true;
      this.say('¡Abre los brazos!', COL_WARN, 1.4, true);
    }
    const head = this.tk.dist - this.env.head.z;
    while (p.got < p.n && head >= p.at + ((p.got + 0.5) / p.n) * p.len) {
      const i = p.got++;
      if (H.bad || Math.abs(this.moves.dx - glideU(p, i)) > GLIDE_CATCH) continue;
      p.mask |= 1 << i;
      this.ev.push({ t: 'pick', p, i });
      this.fruits++;
      this.score(80);
      this.addEnergy(FRUIT_E / 2);
    }
  }

  /** Un salto sin hueco: el mundo baja y sube bajo los pies (AIR_T s), sin cambiar lo que avanzas. */
  private stepAir(dt: number): void {
    if (this.airT < 0 || this.hop) return;
    this.airT += dt;
    const k = this.airT / this.airDur;
    if (k >= 1) {
      this.airT = -1;
      return;
    }
    this.dip = -this.airLift * arc(k);
  }

  /** Lo que pide cada pieza (al avisar de ella, al pararte o si tardas). */
  private ask(p: Piece, first: boolean): void {
    // (no se avisa de lo que viene: se entrenan los reflejos —decidido por el usuario—; solo la pelea con el jefe)
    if (!ASK_AHEAD && p.k !== 'boss') return;
    if (p.k === 'gap') this.say('¡Un hueco! Salta al llegar al borde', COL_ASK, 1.6, false);
    else if (p.k === 'step') this.say(p.burpee ? '¡Arriba y salta a la plataforma!' : '¡Plataforma alta! Sentadilla honda y salta', COL_ASK, 1.8, false);
    else if (p.k === 'crawl') this.say('¡Túnel! Al suelo, en plancha', COL_ASK, 2.6, false);
    else if (p.k === 'spring') this.say('¡Un trampolín! Písalo con una sentadilla honda', COL_ASK, 1.8, false);
    else if (p.k === 'fork') this.say('¡El camino se divide! Paso a la derecha: más difícil y más premios', COL_ASK, 2.4, false);
    else if (p.k === 'glide') this.say('¡Un barranco! Abre los brazos en cruz para planear', COL_ASK, 2.4, false);
    else if (p.k === 'boss') {
      if (this.fight?.phase === 'dizzy') this.say('¡Está mareado! Sentadilla honda y salta encima', COL_ASK, 1.6, false);
    } else if (p.k === 'box') this.say('¡Un barril sorpresa! Salta debajo y dale con la cabeza', COL_ASK, 1.6, false);
    else if (p.k === 'fruit' && p.gold) this.say('¡Una fruta dorada! Salta para cogerla', COL_ASK, 1.6, false);
    else if (p.k === 'fruit') this.say(`¡${p.special ? 'Fruta especial' : 'Fruta'} a la ${p.side < 0 ? 'izquierda' : 'derecha'}!`, COL_ASK, 1.2, false);
    else if (p.k === 'log') this.say('¡Salta!', COL_ASK, 1.2, false);
    else if (p.k === 'low') this.say('¡Agáchate!', COL_ASK, 1.2, false);
    else if (p.k === 'side' && p.n) this.say(`¡Un esqueleto pirata a la ${p.side < 0 ? 'izquierda' : 'derecha'}! Apártate a la ${p.side < 0 ? 'derecha' : 'izquierda'}`, COL_ASK, 1.6, false);
    else if (p.k === 'side') this.say(`¡Un cangrejo a la ${p.side < 0 ? 'izquierda' : 'derecha'}! Apártate a la ${p.side < 0 ? 'derecha' : 'izquierda'}`, COL_ASK, 1.6, false);
    else if (p.k === 'foe') this.say('¡Una seta! Sáltale encima cuando llegue', COL_ASK, 1.6, false);
    else if (p.k === 'dive') this.say(isPirate(p) ? '¡Un tiburón pirata! Agáchate cuando tire el tajo' : `¡${p.n % 2 ? 'Un murciélago' : 'Una abeja'} en picado! Agáchate`, COL_ASK, 1.6, false);
    else if (p.k === 'cannon') this.say(`¡Cañonazo desde el barco, a la ${p.side < 0 ? 'izquierda' : 'derecha'}!`, COL_ASK, 1.6, false);
    else if (p.k === 'skull') this.say('¡Una calavera botando! Sáltala', COL_ASK, 1.6, false);
    else if (p.k === 'quake') this.say(`¡Un cíclope a la ${p.side < 0 ? 'izquierda' : 'derecha'}! Va a golpear el suelo: salta su onda`, COL_ASK, 2, false);
    else if (p.k === 'fire') this.say(`¡Un demonio a la ${p.side < 0 ? 'izquierda' : 'derecha'}! Esquiva su bola de fuego con un paso`, COL_ASK, 2, false);
    else if (p.k === 'ledge') this.say('¡Cornisa! Pégate a la pared, a la izquierda', COL_ASK, 2, false);
    else if (p.k === 'bob') this.say('¡Islote que sube y baja! Salta cuando esté a ras', COL_ASK, 2, false);
    else if (p.k === 'sink') this.say('¡Islote que se hunde! Crúzalo sin pararte', COL_ASK, 2, false);
    else if (p.k === 'gust') this.say(`¡Viento! Inclínate a la ${p.side < 0 ? 'izquierda' : 'derecha'} y aguanta`, COL_ASK, 2, false);
    else if (p.k === 'rockfall') this.say(`¡Desprendimiento a la ${p.side < 0 ? 'izquierda' : 'derecha'}! Apártate a la ${p.side < 0 ? 'derecha' : 'izquierda'}`, COL_ASK, 2, false);
  }

  /* ---------- el jefe del mundo ---------- */

  /** Te paras ante el jefe: la pelea empieza (o sigue, tras tu supersalto: él ha saltado hacia atrás y tú has aterrizado). */
  private bossHalt(p: Piece): void {
    const F = this.fight;
    if (F && F.p === p) {
      F.phase = 'throw';
      F.t = -0.9;
      F.shots = 0;
      F.shot = null;
      return;
    }
    this.fight = { p, phase: 'throw', t: -2.2, shots: 0, shot: null, last: null, aim: { x: 0, y: 0 }, air: false, misses: 0, hit: false };
    this.ev.push({ t: 'boss', p, act: 'start' });
    const B = BOSSES[p.n % BOSSES.length];
    this.say(`¡${B.name[0].toUpperCase()}${B.name.slice(1)} te corta el paso! Esquiva lo que te lanza`, COL_ASK, 2.2, false);
  }

  /** La pelea, cada fotograma (en pleno juego y sin tu supersalto en el aire): lanza BOSS_THROWS (alta, baja o al cuerpo, con
   * su aviso), se marea BOSS_DIZZY s (un supersalto le cae encima; sin él, se recupera y vuelve a lanzar). */
  private bossStep(dt: number): void {
    const F = this.fight;
    if (!F || F.phase === 'hop' || this.hop) return;
    const M = this.moves, H = this.env.head;
    F.t += dt;
    if (F.phase === 'dizzy') {
      if (M.takeoff) {
        // (tras dos mareos sin supersalto, vale un salto sin más: que la pelea siempre se pueda acabar)
        if (M.deepT < DEEP_WIN || F.misses >= 2) this.bossHop(F);
        else if (this.prone) this.say('¡Otra seguida!', COL_ASK, 0.9, false); // (en plancha, la primera de las dos: aún no hay nada mal)
        else this.say('¡Más hondo! Sentadilla honda y salta', COL_WARN, 1.4, true);
        return;
      }
      if (F.t < BOSS_DIZZY) return;
      F.misses++;
      F.phase = 'throw';
      F.t = -1;
      F.shots = 0;
      this.ev.push({ t: 'boss', p: F.p, act: 'wake' });
      this.say(F.misses >= 2 ? 'Se ha recuperado. Cuando se maree, ¡salta encima!' : 'Se ha recuperado. Cuando se maree: sentadilla honda y salta', COL_ASK, 1.8, false);
      return;
    }
    // lanzando
    if (!F.shot) {
      if (F.t < 0) return;
      if (F.shots >= BOSS_THROWS) {
        F.phase = 'dizzy';
        F.t = 0;
        this.ev.push({ t: 'boss', p: F.p, act: 'dizzy' });
        this.say(F.misses >= 2 ? '¡Está mareado! ¡Salta encima!' : '¡Está mareado! Sentadilla honda y salta encima', COL_ASK, 2, false);
        return;
      }
      // (nunca tres iguales seguidos: la que toca, al azar entre las otras si repite)
      const all: BossShot[] = ['high', 'low', 'body'];
      let s = all[Math.floor(this.env.rnd() * 3) % 3];
      if (s === F.last && this.env.rnd() < 0.6) s = all[(all.indexOf(s) + 1 + Math.floor(this.env.rnd() * 2)) % 3];
      F.shot = F.last = s;
      F.t = 0;
      F.air = false;
      F.aim.x = H.x;
      F.aim.y = H.y;
      // (en plancha, la del cuerpo va a la cabeza, que es lo que se aparta escorándose)
      this.ev.push({ t: 'bthrow', p: F.p, shot: s, wind: this.bossWind, dur: BOSS_FLY, aim: { x: H.x, y: s === 'low' ? 0.25 : s === 'high' ? this.env.calibRef + 0.05 : this.prone ? H.y : H.y - 0.35, z: H.z } });
      this.say(s === 'high' ? '¡Alta! Agáchate' : s === 'low' ? '¡Baja! Salta' : '¡Al cuerpo! Apártate', COL_ASK, 1.1, false);
      return;
    }
    // la baja: vale si te ves en el aire mientras llega (desde un poco antes de soltarla)
    if (F.shot === 'low' && F.t > this.bossWind - 0.25 && M.air) F.air = true;
    if (F.t < this.bossWind + BOSS_FLY) return;
    const s = F.shot, ok = s === 'high' ? M.down >= BOSS_DUCK : s === 'low' ? F.air : Math.abs(H.x - F.aim.x) >= BOSS_AWAY;
    F.shot = null;
    F.shots++;
    F.t = -BOSS_GAP * this.fury.gap;
    this.ev.push({ t: 'bdodge', p: F.p, ok });
    if (ok) {
      this.passed++;
      this.score(150);
      this.snd('pass', null);
      this.cheer('¡Esquivada!', COL_OK, 0.8);
      return;
    }
    // te da: se rompe la racha (parado ante él, sin más; nunca vidas)
    this.hits++;
    this.ev.push({ t: 'combo0' });
    this.tk.turboSet(false);
    this.snd('trip', null);
    this.ev.push({ t: 'haptic', k: 0.8, ms: 140 });
    this.say(s === 'high' ? '¡Te ha dado! La alta: agáchate' : s === 'low' ? '¡Te ha dado! La baja: salta' : '¡Te ha dado! Al cuerpo: apártate a un lado', COL_WARN, 1.6, true);
  }

  /** Tu supersalto encima del jefe: el mundo te lleva por encima de él (BOSS_STEP m, subiendo BOSS_LIFT) y, en lo más alto, le
   * cae encima (`bossHurt`). */
  private bossHop(F: BossFight): void {
    F.phase = 'hop';
    F.hit = false;
    const s0 = this.tk.dist;
    this.stop = null;
    this.hop = { p: F.p, s0, s1: s0 + BOSS_STEP, t: 0, dur: BOSS_HOP_T, won: true, v1: 0, lift: BOSS_LIFT, score: 0, cheer: '', done: true, boss: true };
    this.airT = -1;
    this.ev.push({ t: 'go', p: F.p, dur: BOSS_HOP_T });
    this.snd('jump', this.pos(F.p, BOSS_Z, 1));
    this.ev.push({ t: 'haptic', k: 0.5, ms: 60 });
  }

  /** Le caes encima: un golpe (con BOSS_HP, derrotado) y salta hacia atrás, para quedar otra vez delante de donde aterrizas. */
  private bossHurt(H: Hop): void {
    const F = this.fight;
    if (!F || F.hit) return;
    F.hit = true;
    const p = F.p, from = p.at + BOSS_Z;
    p.got++;
    p.at += BOSS_STEP;
    p.len = Math.max(0, p.len - BOSS_STEP);
    const to = p.at + BOSS_Z, dead = p.got >= BOSS_HP;
    this.ev.push({ t: 'boss', p, act: dead ? 'die' : 'hurt', from, to });
    this.ev.push({ t: 'haptic', k: 1, ms: 160 });
    this.snd('punch', null);
    this.score(300);
    if (!dead) {
      this.cheer(`¡Toma! ${p.got} de ${BOSS_HP}`, COL_OK, 1.2);
      return;
    }
    p.judged = true;
    p.ok = true;
    this.passed++;
    this.bosses++;
    this.fight = null;
    H.done = true;
    this.score(BOSS_PTS);
    const B = BOSSES[p.n % BOSSES.length];
    this.ev.push({ t: 'trophy', title: '¡JEFE DERROTADO!', sub: `${B.name}: +${BOSS_PTS} puntos` });
  }

  /* ---------- lo de la marcha ---------- */

  /** Los sucesos del impulso (avisos, celebraciones, sonidos, vibración y el turbo), pasados a los de aquí. */
  private pull(): void {
    const E = this.tk.ev;
    for (const e of E) this.fromTrek(e);
    E.length = 0;
  }
  private fromTrek(e: TrekEv): void {
    if (e.t === 'say') this.say(e.text, e.col, e.dur, false);
    else if (e.t === 'cheer') this.cheer(e.text, e.col, e.dur);
    else if (e.t === 'haptic') this.ev.push({ t: 'haptic', k: e.k, ms: e.ms });
    else if (e.t === 'turbo') this.ev.push({ t: 'turbo', on: e.on });
    else if (e.t === 'score') this.score(e.n);
    else if (e.t === 'snd' && (e.name === 'perfect' || e.name === 'combo')) this.snd(e.name, null);
  }

  /** La velocidad de la marcha ahora (m/s) y la más alta posible con los ajustes. */
  get v(): number {
    return this.tk.v * this.flyV; // (volando sobre el recorrido, lo que corre el mundo)
  }
  get vmax(): number {
    return TREK_VMAX * trekK(this.tk.env) * TREK_TURBO_V;
  }

  /* ---------- el fantasma y la medalla ---------- */

  /** Lo que llevas de más (m, positivo) o de menos que en tu mejor ronda a estas alturas; null sin fantasma. */
  ghostDiff(): number | null {
    const B = this.best;
    if (!B || !B.tl.length) return null;
    const i = Math.min(B.tl.length - 1, this.tl.length - 1);
    return i < 0 ? 0 : this.tk.dist - (B.tl[i] || 0);
  }

  /** Al acabar la ronda (`score`, tus puntos): la medalla, los metros y, si llegaste más lejos que nunca, el fantasma nuevo. */
  end(score: number): PlatEnd {
    const ok = this.passed - this.fruits, n = ok + this.hits, k = n ? ok / n : 0, dist = Math.round(this.tk.dist);
    const medal: [string, string] | null = !n ? null : k >= 0.95 ? ['oro', '#ffd166'] : k >= 0.8 ? ['plata', '#d8dce6'] : k >= 0.6 ? ['bronce', '#e0975a'] : null;
    const prev = this.best, farther = !prev || dist > (prev.dist || 0);
    const ghost = farther && dist > 0 ? { dist, score, tl: this.tl.concat(dist).slice(0, 900) } : null;
    return { medal, dist, farther: farther && !!prev && dist > 0, fruits: this.fruits, ghost };
  }

  /* ---------- sucesos ---------- */

  private pos(p: Piece, ds: number, y: number): PlatPos {
    return { s: p.at + ds, u: p.side * (p.k === 'side' ? CRAB_U : p.k === 'quake' || p.k === 'fire' ? ASIDE_U : 0.45) + p.lane * FORK_U, y };
  }
  private say(text: string, col: string, dur: number, warn: boolean): void {
    // (dicho para la forma en que juegas: en plancha, nada de sentadillas ni brazos en cruz; texts.ts)
    this.ev.push({ t: 'say', text: formText(text, this.prone ? 'prone' : this.lunge ? 'lunge' : 'stand'), col, dur, warn });
  }
  private cheer(text: string, col: string, dur: number): void {
    this.ev.push({ t: 'cheer', text, col, dur });
  }
  private snd(name: PlatSnd, at: PlatPos | null): void {
    this.ev.push({ t: 'snd', name, at });
  }
  private score(n: number): void {
    this.ev.push({ t: 'score', n });
  }
}
