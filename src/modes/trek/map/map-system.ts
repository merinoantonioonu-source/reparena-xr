/**
 * El vuelo sobre el mapa (pedido del usuario: «volar por Google Maps 3D» con los movimientos del vuelo): en la Travesía con
 * «Flexiones» y «Volando», con una ciudad en «Volando: sobre el mapa» y la clave de Cesium ion del jugador (map-key.ts), en vez
 * del recorrido de la Travesía se pinta el mundo de verdad (los mapas 3D de Google por Cesium ion, con la librería
 * 3d-tiles-renderer: IWSDK no trae nada para mapas) y se vuela por él **libre** (map-route.ts: escorarte te ladea y viras, la
 * flexión —cada una, un aletazo— sube y baja sin techo, la marcha es el gas). Una ruta de aros pasa por encima de los monumentos de la ciudad.
 *
 * Como la Travesía, el mundo se mueve y tú no: el mapa entero cuelga de `root`, que se gira (y se ladea un poco al virar) y
 * se desplaza para que el punto donde vuelas quede en tu cabeza. Con rayos contra el mapa se mide lo que hay debajo (el suelo
 * o el tejado: te sostiene), lo que hay por delante (una pared: frenas; no se atraviesa nada) y lo más alto bajo cada aro
 * (el aro va por encima). Los mapas, sin el estilo cómic ni niebla (son fotos de verdad), con solo el cielo alrededor
 * (`MAPVIEW`: lo pone EnvSystem, más oscuro cuanto más alto) y con sus créditos de Google a la vista (lo exigen).
 */
import { AdditiveBlending, Box3, CanvasTexture, CircleGeometry, Color, ConeGeometry, createSystem, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3 } from '@iwsdk/core';
import type { Material, WebGLRenderer } from '@iwsdk/core';
import { Scheduler } from '3d-tiles-renderer/core';
import { jsHeap } from '../../../core/mem-info.js';
import { TilesRenderer } from '3d-tiles-renderer/three';
import { GLTFExtensionsPlugin, ReorientationPlugin, TilesFadePlugin } from '3d-tiles-renderer/plugins';
import { SND } from '../../../audio/sound.js';
import { diagEvent } from '../../../core/diag.js';
import { GAME, HOOKS, MAPPILOT, MAPVIEW } from '../../../core/state.js';
import { num, on as isOn, settings, str } from '../../../core/values.js';
import { head } from '../../../input/hand-model.js';
import { haptic } from '../../../input/hand-system.js';
import { FLY } from '../plat/fly.js';
import { TrekSystem } from '../trek-system.js';
import type { Runner } from '../plat/runner.js';
import { thermalTexture } from '../thermal-tex.js';
import { kitParts } from '../../../env/scenery.js';
import { roundGlowTex } from '../../../scene-assets/arc-extras.scene-asset.js';
import { ROOF, RoofStop, type RoofEv } from './roof-stop.js';
import { GOOGLE_3D_ASSET, mapKey, mapLog, mapStart, mapWanted, paraSky, paraWanted, setMapLast } from './map-key.js';
import { carpetRadius, LOAD, parseJobs, Sketch, WarmWish } from './map-load.js';
import { CarpetPlugin, forgetVisit, ionPlugin, NapDraco, RootKeepPlugin } from './map-plugins.js';
import { headingTo, MAP, MapFlight, type MapIn } from './map-route.js';
import type { StandOut } from './stand-pilot.js';
import { echo, ECHO_COL, EchoTrack } from '../../../core/ctrl-echo.js';
import { DETAIL, fallDist, farFactor, MEM, nearRelax, squeezeFar, squeezeNear, squeezeStep } from './map-detail.js';

/** Lo que deja un volador por encima del tejado que tiene debajo (m; el dragón, que es largo, más). */
const FOE_CLEAR = { foe: 3, boss: 8 };
const DEG = Math.PI / 180, RE = 6371000;
/** Lo más cerca que se pone el fondo de lo que se pinta (m: la ciudad entera; más alto, hasta el horizonte), cada cuánto se
 * mide lo que hay debajo, por delante y bajo los aros (s), lo que pueden ocupar los mapas en memoria (bytes) y el aviso. El
 * detalle, del ajuste «Volando sobre el mapa: nitidez» (`flyMapSharp`). */
const GROUND_T = 0.4, AHEAD_T = 0.25, RING_T = 0.5, WAIT = 20, MB = 1e6;
/** Lo lejos que se ve (y se pide mapa): tantas veces tu altura (como poco `FAR_MIN` m; como mucho, el horizonte), con calima
 * al fondo (la niebla de la escena, del color del horizonte). En las gafas, con la ciudad hasta el horizonte a 260 m de alto
 * se pedían miles de trozos, la cola nunca se vaciaba (más de 1.000 esperando siempre) y el juego iba a 17 imágenes por
 * segundo, con lo de cerca borroso. */
const FAR_K = 30, FAR_MIN = 6000, HAZE = 1.5;
/** …y como mucho `FAR_MAX` m (con el vídeo y el registro del usuario: muy alto, se veía y se pedía mapa hasta 186 km y el
 * juego iba a 4-8 imágenes por segundo). */
const FAR_MAX = 40000;
/** La nitidez solo se cambia cuando lo pedido se aleja más de este tanto de lo puesto (veces): retocarla un poco cada medio
 * segundo hacía que los trozos cambiaran de detalle una y otra vez (los edificios parpadeaban, vídeo del usuario). */
const DETAIL_STEP = 1.3;
/** La nitidez (`map-detail.ts`): lo de cerca, la del ajuste desde el primer momento; lo lejano, con menos detalle. Lo que
 * tardan en asentarse sus cambios (s). Los trozos que se preparan a la vez, `parseJobs` (map-load.ts). */
const DETAIL_TAU = 2.5;
/** El filtro de las fotos vistas de lado: como mucho este (con el máximo de las gafas, 16, cada píxel costaba mucho más). */
const ANISO = 4;
/** Los créditos del mapa en el parapente: a cuánto por delante de ti (m). */
const PARA_CREDITS_AT = 2.4, PARA_CREDITS_LOW = 0.6;
/** Los aros por encima de los edificios (primero en el parapente; luego también en la Travesía) (pedido del usuario: «tienen que quedar siempre encima de los
 * edificios para que no tenga que pasar entre ellos, salvo que yo quiera»): se mira todo lo que hay alrededor, hasta 200 m,
 * en una rejilla de 30 m (lo de cerca, primero; en cada pasada, la rejilla se corre media casilla: así no se escapa una
 * torre estrecha), y su borde de abajo pasa 40 m por encima de lo más alto; cuatro puntos cada vez. En metros. */
const PARA_RING_STEP = 30, PARA_RING_R = 200;
const PARA_RING_AT: readonly [number, number][] = (() => {
  const out: [number, number][] = [], n = Math.ceil(PARA_RING_R / PARA_RING_STEP);
  for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) if (Math.hypot(i, k) * PARA_RING_STEP <= PARA_RING_R) out.push([i * PARA_RING_STEP, k * PARA_RING_STEP]);
  return out.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
})();
const PARA_RING_CLEAR = 40, PARA_RING_PTS = 4;
const AX_Y = new Vector3(0, 1, 0), AX_Z = new Vector3(0, 0, 1);
/** Las frutas sobre el mapa: cuáles, su tamaño (m: grandes, para verlas desde el aire), cada cuánto se mide la altura de una (s) y a
 * partir de cuánto (m) van en su versión de lejos. */
const MAP_FRUITS = ['Apple', 'Orange', 'Watermelon', 'Pineapple', 'Banana', 'Strawberry'] as const;
const FRUIT_SIZE = 5, FRUIT_T = 0.15, FRUIT_FAR = 110;
/** La flecha al aro que viene: desde cuánto de lado sale y hasta cuánto se queda (rad), lo adelante que va (m por delante de
 * ti, en el suelo) y su tamaño (× el de antes). Los créditos del mapa: lo atrás que van (m hacia los pies) y su tamaño. */
const ARROW_ON = 0.6, ARROW_OFF = 0.35, ARROW_AT = 1.1, ARROW_K = 0.5, CREDITS_AT = 0.5, CREDITS_K = 0.5;

/** La sombra de la vela: su silueta en arco, blanda. */
function wingShadowTexture(): CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, 256, 128);
  g.filter = 'blur(6px)';
  g.fillStyle = 'rgba(8,10,24,0.9)';
  g.beginPath();
  // (el borde de ataque, arriba: una media luna)
  g.moveTo(14, 78);
  g.quadraticCurveTo(128, -6, 242, 78);
  g.quadraticCurveTo(128, 50, 14, 78);
  g.fill();
  // (y el piloto, un punto debajo)
  g.beginPath();
  g.arc(128, 100, 7, 0, Math.PI * 2);
  g.fill();
  return new CanvasTexture(cv);
}

export class MapSystem extends createSystem({}) {
  private root!: Group;
  private room!: Group;
  private tiles: TilesRenderer | null = null;
  private reorient: ReorientationPlugin | null = null;
  private flight: MapFlight | null = null;
  private cityId = '';
  private cam: PerspectiveCamera | null = null;
  private farWas = 0;
  private farNow = 0;
  private active = false;
  private errSaid = false;
  /** Si ya ha llegado algún trozo del mapa, y lo que lleva esperándolo (s: pasado `WAIT`, se avisa). */
  private loaded = false;
  private asked = false;
  private nextState = 0;
  private readonly size = new Vector2();
  private waitT = 0;
  private aniso = 1;
  /** Cuándo toca medir lo de debajo, lo de delante y los aros (s), y a cuál de los dos aros le toca. */
  private groundT = 0;
  private aheadT = 0;
  private ringT = 0;
  private wallT = 0;
  private ringPt = 0;
  /** El aro que se está midiendo (al pasar al siguiente, se empieza por lo de cerca). */
  private ringFor = -1;
  private gearSaid = false;
  private arrowOn = false;
  private lastT = 0;
  private readonly spot = { lat: 0, lon: 0 };
  /** La calima (la niebla de la escena: lo que traía, para devolverlo), la nitidez de ahora (× la del ajuste) y las imágenes
   * por segundo desde el último apunte del registro. */
  private fogWas: { color: number; density: number } | null = null;
  private readonly hazeC = new Color();
  private errK = 1;
  /** La nitidez puesta en la librería (cerca, lejos y la distancia del cambio): solo se toca a saltos (`DETAIL_STEP`). */
  private setNear = 0;
  private setFar = 0;
  private setFall = 0;
  /** Cuánto más error admite lo lejano que lo cercano (suavizado). */
  private farK: number = DETAIL.far;
  /** El apretón por la memoria (0-2: map-detail.ts), lo que hay en uso (MB) y cuánto lleva llena. */
  private squeeze = 0;
  /** ¿Lo pilota el parapente de Barras? (y lo que le manda: `MapIn.ctl`) */
  private para = false;
  private readonly ctl = { climb: 0, gear: 1 };
  /** De pie (sentadillas o zancadas): su mando (`stand-pilot.ts`, con sus inercias: `raw`) y lo que ya se ha dicho. */
  private readonly sctl = { climb: 0, gear: 1, dive: 0, raw: true };
  private toldStand = { turn: 0, dive: 0, rocket: 0, flap: 0 };
  private wasDiving = false;
  private lowT = 0;
  private lowDiagT = 0;
  /** De pie: las paradas en azoteas (el combustible, el helipuerto y la tanda), lo que se ve del helipuerto, cuándo se mide
   * su altura y el salto que te despega. */
  readonly roof = new RoofStop();
  private padG: Group | null = null;
  private padMeasT = 0;
  private joltNext = 0;
  /** La brújula del suelo del vuelo de pie (pedido del usuario: «marcar levemente en el suelo cuál es la ubicación correcta y
   * cuáles la izquierda, derecha, adelante y atrás»): tu sitio, lo que hace cada lado y un punto donde estás tú. */
  private compass: Group | null = null;
  /** Lo que entiende el mando, en el suelo (src/core/ctrl-echo.ts): el giro, la altura y lo que ya se dijo. */
  private readonly eTurn = new EchoTrack();
  private readonly eAlt = new EchoTrack();
  private ePose = '';
  private eBrk = false;
  private eDive = false;
  private compassDot: Mesh | null = null;
  private lastSetSaid = -1;
  private readonly axR = new Vector3();
  /** La foveación de antes de volar sobre el mapa (−1: sin tocar). */
  private fovWas = -1;
  /** El presupuesto, lo guardado y el tope de la memoria (MB; las pruebas los achican). */
  private mem = { budget: MEM.budgetMB as number, keep: MEM.keepMB as number, hard: MEM.hardMB as number, ceil: MEM.ceilMB as number, bump: MEM.bumpMB as number };
  private usedMB = 0;
  private fullT = 0;
  private sqN = 0;
  private sqT = 0;
  /** Los trozos cargados desde la última línea del registro. */
  private got = 0;
  private errT = 0;
  private frames = 0;
  private framesT = 0;
  private pad: Object3D | null = null;
  private padWas = true;
  private readonly ray = new Raycaster();
  private readonly hits: { point: Vector3; distance: number }[] = [];
  /** Los aros (el que viene y el siguiente), el haz de luz sobre el que viene (se ve de lejos), el que se abre al pasarlo,
   * la flecha que señala al que viene y los créditos. */
  private rings: Mesh[] = [];
  private beam!: Mesh;
  /** Las columnas de luz (las térmicas del parapente) y la sombra del que vuela, sobre los tejados. */
  private readonly cols: Mesh[] = [];
  private shade!: Mesh;
  private shadeT = 0;
  /** Las frutas (en cuanto su kit esté cargado: una por hueco de la hilera, con su halo) y cuándo se mide la siguiente. */
  private readonly fruitG: Group[] = [];
  private fruitT = 0;
  private fruitI = 0;
  /** Los golpes de los voladores que ya se han cobrado (frenas). */
  private hurtSeen = 0;
  private hurtCool = 0;
  private shadeY = NaN;
  private pop!: Mesh;
  private popT = -1;
  private arrow!: Mesh;
  private credits!: Mesh;
  private creditTex!: CanvasTexture;
  private creditText = '';
  private creditT = 0;
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private readonly q = new Quaternion();
  private readonly attr: { type: string; value: unknown }[] = [];
  private draco: NapDraco | null = null;
  /** Que se vea antes (map-load.ts): el boceto, la alfombra y lo que se baja en el menú (con su cámara, en el sitio de salida). */
  private readonly sketch = new Sketch();
  private carpet: CarpetPlugin | null = null;
  private carpetT = 0;
  private readonly wish = new WarmWish();
  private warmCam: PerspectiveCamera | null = null;
  private warmFlight: MapFlight | null = null;
  private warmDone = false;
  private warmBad = false;
  private warmT = 0;
  private holdSaid = 0;
  /** Lo que manda el cuerpo (sin crear nada en cada fotograma). */
  /** Las veces que se ha dicho la subida brusca o el picado (solo las primeras). */
  private toldJolt = 0;
  private readonly inp: MapIn = { live: false, steer: 0, head: 0, ref: 0, lean: 0, kick: false };

  init(): void {
    this.root = new Group();
    this.root.visible = false;
    this.root.userData.noComic = true;
    this.world.createTransformEntity(this.root);
    this.room = new Group();
    this.room.visible = false;
    this.world.createTransformEntity(this.room);
    (this.ray as Raycaster & { firstHitOnly?: boolean }).firstHitOnly = true; // (solo lo primero que toca: más ligero)
    const ringMat = new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide });
    const ringGeo = new TorusGeometry(MAP.ringR, 2.6, 10, 64);
    for (let i = 0; i < 2; i++) {
      const m = new Mesh(ringGeo, ringMat.clone());
      m.userData.noInk = true;
      m.renderOrder = 6;
      m.visible = false;
      this.root.add(m);
      this.rings.push(m);
    }
    // las térmicas: columnas de aire que sube (una espiral de luz turquesa, que gira despacio)
    const colTex = thermalTexture();
    for (let i = 0; i < MAPPILOT.cols.length; i++) {
      const m = new Mesh(new CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0), new MeshBasicMaterial({ map: colTex, color: 0x9fffe8, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide }));
      m.userData.noInk = true;
      m.renderOrder = 6;
      m.visible = false;
      this.root.add(m);
      this.cols.push(m);
    }
    // la sombra de la vela: una mancha oscura con su forma, tendida sobre lo que haya
    this.shade = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: wingShadowTexture(), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.shade.userData.noInk = true;
    this.shade.renderOrder = 5;
    this.shade.visible = false;
    this.root.add(this.shade);
    // el haz de luz: sube desde lo alto del aro que viene (se ve de lejos, por encima de los edificios)
    this.beam = new Mesh(new CylinderGeometry(3, 3, 1, 10, 1, true).translate(0, 0.5, 0), new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide }));
    this.beam.userData.noInk = true;
    this.beam.renderOrder = 6;
    this.beam.visible = false;
    this.root.add(this.beam);
    this.pop = new Mesh(ringGeo, ringMat.clone());
    this.pop.userData.noInk = true;
    this.pop.visible = false;
    this.root.add(this.pop);
    // la flecha al aro que viene: en el suelo de la habitación, por delante de las manos (en plancha se mira ahí)
    this.arrow = new Mesh(new ConeGeometry(0.06, 0.2, 3).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x39ff88, toneMapped: false, fog: false }));
    this.arrow.userData.noInk = true;
    this.room.add(this.arrow);
    // los créditos del mapa (Google y los demás que pide): un letrero pequeño junto a la flecha
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 96;
    this.creditTex = new CanvasTexture(cv);
    this.credits = new Mesh(new PlaneGeometry(0.6, 0.056).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: this.creditTex, transparent: true, toneMapped: false, fog: false, depthWrite: false }));
    this.credits.userData.noInk = true;
    this.room.add(this.credits);
  }

  update(dt: number): void {
    const T = this.world.getSystem(TrekSystem), R = T?.runner;
    // (solo en la Travesía: el corredor se queda con el modo del mapa al cambiar a otro modo)
    const trekOn = !!R && R.mapMode && settings.mode === 'trek' && GAME.phase === 'playing';
    // (o en Barras, el parapente del remo invertido: lo pilota BarsSystem por `MAPPILOT`)
    const para = !trekOn && MAPPILOT.on && settings.mode === 'bars' && GAME.phase === 'playing';
    if (!trekOn && !para) {
      if (this.active) this.end();
      this.warm(dt);
      return;
    }
    if (this.active && para !== this.para) this.end(); // (de un mando al otro: se empieza de nuevo)
    this.para = para;
    if (!this.active && !this.start()) return;
    const F = this.flight!, tiles = this.tiles!;
    // (sin ver aún lo que hay debajo, no se echa a volar: unos segundos como mucho)
    const hold = !F.placed && this.waitT < LOAD.holdMax;
    if (hold && this.waitT > this.holdSaid) {
      this.holdSaid = this.waitT + 4;
      HOOKS.say('Cargando el mapa…', '#3cf0c6', 3, false);
    }
    // (sin nada del mapa en un rato: la clave mal pegada, sin permiso para esta dirección o sin wifi)
    this.waitT += dt;
    this.frames++;
    this.framesT += dt;
    this.sqN++;
    this.sqT += dt;
    if (!this.loaded && !this.errSaid && this.waitT > WAIT) this.fail(`sin ningún trozo en ${WAIT} s${this.asked ? ' (pedidos)' : ' (ni pedidos)'}`);
    // (lo de las marchas, un poco después de lo de la altura)
    if (!para && !this.gearSaid && this.waitT > 9 && T!.playing()) {
      this.gearSaid = true;
      HOOKS.say('Impulso adelante: una marcha más · Echarte atrás: frenas', '#3cf0c6', 5, false);
    }
    // (y cómo va, cada rato: para saber dónde se atasca o si la memoria se llena)
    if (this.waitT > this.nextState && this.nextState < 200) {
      // (al principio, más a menudo: es cuando se ve si lo de cerca tarda en afinarse)
      this.nextState += !this.loaded ? 15 : this.waitT < 40 ? 12 : 45;
      this.log(this.stateOf(tiles));
    }
    // el vuelo: lo que manda el cuerpo (el planeador de la Travesía: lo que te escoras y lo que subes o bajas) y la marcha
    if (!GAME.paused) {
      // lo que manda el cuerpo: escorarte (el cuello, no las gafas: girar la cabeza no desvía), la flexión entera (subir,
      // recto, bajar, el picado) y la cabeza adelante y atrás (las marchas)
      const I = this.inp, g0 = Math.floor(F.gear + 1e-6);
      if (para) {
        // el parapente: lo que vira, sube y corre ya viene decidido (para.ts); en el descanso planea solo
        I.live = !hold;
        I.steer = MAPPILOT.steer;
        I.head = I.ref = I.lean = 0;
        I.kick = false;
        this.ctl.climb = MAPPILOT.climb;
        this.ctl.gear = MAPPILOT.gear;
        I.ctl = this.ctl;
        F.step(dt, I);
        MAPPILOT.flown = F.flown;
        MAPPILOT.px = F.x;
        MAPPILOT.pz = F.z;
        MAPPILOT.heading = F.heading;
        MAPPILOT.bank = F.bank;
        MAPPILOT.agl = F.agl;
        MAPPILOT.speed = F.speed;
        MAPPILOT.scale = F.scale;
      } else if (R!.standMap) {
        // de pie: la postura de esquiador vuela recto (levantarte sube, bajar baja), la zancada lateral vira, el salto es una subida
        // brusca, la sentadilla honda aguantada, el picado, la zancada adelante, una marcha y el burpee, el cohete
        // (y las paradas en azoteas: posado, el vuelo se para y toca la tanda)
        // (con el asistente de calibración: midiendo, quieto en el aire; en su vuelo de prueba, se vuela aunque no haya empezado la ronda)
        const live = (T!.playing() || R!.calTesting) && !R!.calHold && !hold, H = R!.env.head, RS = this.roof, rev = RS.step(dt, live, F, H.y, T!.calibRef, R!.standDeep), up = !RS.grounded;
        R!.stand.power = RS.power;
        if (rev.takeoff) {
          R!.stand.quiet();
          this.joltNext = 1.5;
        }
        const o = R!.stand.step(dt, H.x, H.y, H.z, live && up, R!.lunge, R!.standDeep, H.yaw);
        const C = this.sctl;
        C.climb = o.climb;
        C.gear = o.gear;
        C.dive = o.dive;
        I.ctl = C;
        I.live = live;
        I.steer = o.steer;
        I.jolt = o.jolt || this.joltNext;
        this.joltNext = 0;
        I.head = H.y;
        I.ref = T!.calibRef;
        I.lean = 0;
        I.kick = false;
        if (up) F.step(dt, I);
        else F.vs = 0; // (posado: lo mueve `RoofStop`)
        I.jolt = 0;
        R!.mapFlown = F.flown;
        this.standCues(F, o, live && up);
        this.roofCues(RS, rev);
        this.stepCompass(R!, live || R!.coaching);
        // (lo que entiende el mando, en el suelo)
        if (live && up) {
          const tn = this.eTurn.step(o.steer, 0.5, 0.25, 'Giro a la derecha ►', '◄ Giro a la izquierda');
          if (tn) echo(tn, ECHO_COL.turn);
          const P = R!.stand.pose;
          if (P !== this.ePose) {
            this.ePose = P;
            echo(P === 'up' ? '▲ Subes (de pie)' : P === 'down' ? '▼ Bajas (agachado)' : 'Recto (esquiador)', P === 'up' ? ECHO_COL.up : P === 'down' ? ECHO_COL.down : '#ffffff');
          }
          if (o.kick) echo(`Acelerón · marcha ${Math.round(o.gear)}`, ECHO_COL.gear);
          if (o.braking && !this.eBrk) echo(`Frenada · marcha ${Math.floor(o.gear)}`, ECHO_COL.brake);
          this.eBrk = o.braking;
          if (o.diving && !this.eDive) echo('▼▼ Picado', ECHO_COL.down);
          this.eDive = o.diving;
          if (o.jolt > 0) echo(o.rocket ? '¡Cohete!' : '¡Subida brusca!', ECHO_COL.jolt);
        }
      } else {
        const G = R!.glider, L = R!.handLine;
        I.ctl = null;
        I.live = (T!.playing() || R!.calTesting) && !R!.calHold && !hold;
        I.steer = G.tgtU / FLY.uMax;
        I.head = R!.env.head.y;
        I.ref = T!.calibRef;
        I.lean = L.lean;
        I.kick = L.kick;
        I.pop = R!.moves.takeoff;
        I.wing = R!.wingOn;
        I.flapK = Math.max(0.1, (num('flyFlap') || 100) / 100);
        I.brakeOn = R!.plankCal.brakeOn;
        I.brakeHold = R!.plankCal.brakeHold;
        F.step(dt, I);
        R!.mapFlown = F.flown;
        // (lo que entiende el mando, en el suelo: el giro, la altura y la frenada)
        if (I.live) {
          const tn = this.eTurn.step(I.steer, 0.5, 0.25, 'Giro a la derecha ►', '◄ Giro a la izquierda');
          if (tn) echo(tn, ECHO_COL.turn);
          // (como un ave: cada aletazo y el picado, no cada vaivén de la flexión)
          const bird = !!I.wing, al = bird ? this.eAlt.step(-F.dive, 0.25, 0.05, '', '▼ Picado', '') : this.eAlt.step(F.climb, 0.3, 0.12, '▲ Subes', '▼ Bajas', 'Recto');
          if (bird && F.wing.beat) {
            if (!F.jolted) echo('▲ Aletazo', ECHO_COL.up);
            SND.flap(head.p);
            haptic('left', 0.35, 60);
            haptic('right', 0.35, 60);
          }
          if (al) echo(al, al === '▲ Subes' ? ECHO_COL.up : al === '▼ Bajas' || al === '▼ Picado' ? ECHO_COL.down : '#ffffff');
          if (F.braking && !this.eBrk) echo(`Frenada · marcha ${Math.floor(F.gear)}`, ECHO_COL.brake);
          this.eBrk = F.braking;
          if (I.kick) echo(`Acelerón · marcha ${Math.round(F.gear)}`, ECHO_COL.gear);
          if (F.jolted) echo(F.jolted > 0 ? '¡Subida brusca!' : '¡Picado!', ECHO_COL.jolt);
        }
        // el impulso se nota: vibración, un golpe de aire y la marcha que llevas
        if (I.live && I.kick) {
          haptic('left', 0.7, 90);
          haptic('right', 0.7, 90);
          SND.boost(head.p);
          HOOKS.say(`¡Impulso! Marcha ${Math.round(F.gear)}`, '#3cf0c6', 1.2, false);
        } else if (I.live && g0 > 0 && F.gear <= 0) HOOKS.say('Frenado · un impulso adelante para arrancar', '#ffd166', 2.5, false);
        // la flexión de golpe: una subida brusca o un picado (vibración fuerte y golpe de aire; las primeras veces, dicho)
        if (I.live && F.jolted) {
          haptic('left', 0.8, 180);
          haptic('right', 0.8, 180);
          SND.gust(head.p);
          if (this.toldJolt++ < 4) HOOKS.say(F.jolted > 0 ? '¡Arriba!' : '¡Picado!', '#3cf0c6', 1.2, false);
          diagEvent(`mapa: ${F.jolted > 0 ? 'subida brusca' : 'picado'} · a ${Math.round(F.alt - F.ground)} m del suelo`);
        }
      }
      if (F.judge()) this.passed(F);
      if (!para) {
        this.stepFruits(F, dt);
        // los voladores (los del vuelo de la Travesía, en la sala, a tu lado): su marco y, si te dan, frenas
        R!.ffMap(dt, F, T!.playing() && !this.roof.grounded);
        this.foeFloors(R!, T!, F);
        if (R!.standMap) this.stepPad(F, dt);
        // (si te dan: algo más despacio y una marcha menos, como mucho una vez por ráfaga. Antes, cada bola te dejaba a la
        // mitad y el dragón escupe de tres en tres y aguanta ocho rayos: mientras peleaba, el vuelo se quedaba casi parado —el
        // usuario: «cuando sale el dragón no hay avance»—; sobre el mapa no hay paso que cortar)
        this.hurtCool -= dt;
        if (R!.ffHurt !== this.hurtSeen) {
          this.hurtSeen = R!.ffHurt;
          if (this.hurtCool <= 0) {
            this.hurtCool = 1.5;
            F.speed *= 0.8;
            F.gear = Math.max(MAP.gear0, F.gear - 1);
          }
        }
      }
      // (la Tierra es redonda: lejos del punto del mapa, se vuelve a anclar debajo de ti)
      const ax = F.x, az = F.z;
      if (F.reanchor()) {
        this.roof.shift(ax, az); // (el helipuerto, respecto al ancla nueva)
        if (this.reorient) {
          this.reorient.transformLatLonHeightToOrigin(F.anchor.lat * DEG, F.anchor.lon * DEG);
          this.groundT = this.aheadT = this.ringT = 0;
        }
      }
      // ante una pared, parado: se dice (de vez en cuando)
      this.wallT -= dt;
      if (F.ahead - MAP.stopAt < 2 && F.gear > 0.2 && I.live && this.wallT <= 0) {
        this.wallT = 5;
        HOOKS.say('¡Un edificio! Vira o sube', '#ff8a3d', 1.8, true);
        haptic('left', 0.5, 120);
        haptic('right', 0.5, 120);
      }
    }
    // lo que hay debajo (el suelo o el tejado: te sostiene), por delante (una pared: frenas) y bajo los aros (van por encima)
    this.groundT -= dt;
    if (this.groundT <= 0) {
      this.groundT = GROUND_T;
      const g = this.topAt(F.x, F.z, F.alt);
      if (!Number.isNaN(g)) F.setGround(g);
    }
    // (los rayos cuestan: lo de delante, solo en marcha y cerca del suelo; los aros, un punto cada vez y solo de cerca)
    this.aheadT -= dt;
    if (this.aheadT <= 0) {
      this.aheadT = AHEAD_T;
      F.ahead = (F.speed > 2 || F.gear > 0.05) && F.agl < 3000 ? this.aheadOf(F) : Infinity;
    }
    this.ringT -= dt;
    if (this.ringT <= 0) {
      this.ringT = RING_T;
      if (F.rings.length && F.toward.dist < 5000) for (let k = PARA_RING_PTS; k > 0; k--) this.measureRing(F, F.next);
    }
    // donde lo dejas (para «Donde lo dejaste»): cada pocos segundos, ya sobre el suelo de verdad
    this.lastT -= dt;
    if (this.lastT <= 0 && F.placed && (para || T!.playing())) {
      this.lastT = 5;
      const W = F.where(this.spot);
      setMapLast({ lat: +W.lat.toFixed(6), lon: +W.lon.toFixed(6), agl: Math.round(F.agl), heading: +F.heading.toFixed(3) });
    }
    // el mapa, girado (y ladeado un poco al virar, como un ave) y desplazado para que donde vuelas quede en tu cabeza (el
    // centro del vuelo, quieto: lo de la Travesía)
    // (en el parapente, el punto del vuelo es tu cabeza al colgarte y se vuela hacia tus pies: `MAPPILOT`)
    const cx = para ? MAPPILOT.x : R!.flyBody.x0, cz = para ? MAPPILOT.z : R!.flyBody.z0, eye = para ? MAPPILOT.y : T!.calibRef;
    this.root.quaternion.setFromAxisAngle(AX_Z, (R?.standMap ? isOn('flyStandBank') : isOn('flyMapBank')) ? F.bank * MAP.roll : 0).multiply(this.q.setFromAxisAngle(AX_Y, -F.heading));
    if (para) {
      this.root.quaternion.premultiply(this.q.setFromAxisAngle(AX_Y, MAPPILOT.yaw));
      // (boca arriba se mira al techo: el mapa se levanta hacia tu vista, girando sobre tu derecha; lo de delante y abajo
      // queda donde miras, el cielo hacia lo alto de tu cabeza y el suelo hacia tus pies)
      if (MAPPILOT.pitch) this.root.quaternion.premultiply(this.q.setFromAxisAngle(this.axR.set(Math.cos(MAPPILOT.yaw), 0, -Math.sin(MAPPILOT.yaw)), MAPPILOT.pitch));
    }
    this.v.set(F.x, F.alt, F.z).applyQuaternion(this.root.quaternion);
    this.root.position.set(cx - this.v.x, eye - this.v.y, cz - this.v.z);
    this.root.updateMatrixWorld(true);
    // los aros: el que viene y el siguiente, por encima de lo que tengan debajo y de cara a ti (se entra por donde vengas)
    // (en el parapente, desde un lugar cualquiera no hay ruta: ni aros ni flecha; en la Travesía, salen solos)
    const route = F.rings.length > 0;
    for (let k = 0; k < 2; k++) {
      const m = this.rings[k];
      m.visible = route;
      if (!route) continue;
      const i = (F.next + k) % F.rings.length, r = F.rings[i];
      m.position.set(r.x, F.ringAlt(i), r.z);
      m.rotation.set(0, headingTo(F.x, F.z, r.x, r.z), 0);
      (m.material as MeshBasicMaterial).opacity = k ? 0.4 : 0.9;
    }
    this.beam.position.copy(this.rings[0].position);
    this.beam.position.y += MAP.ringR;
    this.beam.scale.set(1, 2500, 1);
    this.beam.visible = route;
    // lo que pide el piloto del parapente: las térmicas (columnas de luz) y su sombra, por delante (el sol, a la espalda)
    for (let i = 0; i < this.cols.length; i++) {
      const m = this.cols[i], c = MAPPILOT.cols[i];
      m.visible = para && !!c?.on;
      if (!m.visible) continue;
      m.position.set(c.x, F.ground - 120, c.z);
      m.scale.set(c.r, 5000, c.r);
      m.rotation.y += dt * 0.5;
    }
    const sh = para && MAPPILOT.shadow && F.placed && F.agl < 1500;
    this.shade.visible = sh;
    if (sh) {
      const d = F.agl * 1.1, sx = F.x - Math.sin(F.heading) * d, sz = F.z - Math.cos(F.heading) * d;
      this.shadeT -= dt;
      if (this.shadeT <= 0) {
        this.shadeT = 0.5;
        const g = this.topAt(sx, sz, F.alt);
        if (!Number.isNaN(g)) this.shadeY = g;
      }
      if (Number.isNaN(this.shadeY)) this.shadeY = F.ground;
      const span = Math.max(14, F.agl * 0.11);
      this.shade.position.set(sx, this.shadeY + 2, sz);
      this.shade.rotation.set(0, F.heading, F.bank * 0.3, 'YXZ');
      this.shade.scale.set(span, 1, span * 0.5);
    }

    if (this.popT >= 0) {
      this.popT += dt;
      const k = this.popT / 0.8;
      this.pop.visible = k < 1;
      this.pop.scale.setScalar(1 + 1.5 * k);
      (this.pop.material as MeshBasicMaterial).opacity = 0.9 * (1 - k);
      if (k >= 1) this.popT = -1;
    }
    // la flecha al aro que viene y los créditos, en el suelo de la habitación por delante de las manos
    const toward = F.toNext();
    // (pedido del usuario: la flecha y el letrero de Google estorbaban, grandes y justo delante de la cara al mirar abajo)
    this.room.visible = true;
    if (para) {
      this.room.position.set(cx, eye, cz);
      this.room.rotation.set(0, MAPPILOT.yaw, 0);
    } else {
      this.room.position.set(cx, 0.015, cz);
      this.room.rotation.set(0, Math.atan2(-R!.flyBody.fx, -R!.flyBody.fz), 0);
    }
    // la flecha: pequeña, más adelante, y solo cuando el aro no te queda de frente (yendo hacia él no hace falta)
    // (de pie, con el helipuerto fuera: la flecha, naranja, a él)
    const P = this.roof.pad, toPad = !para && R!.standMap && P.on && this.roof.phase === 'fly';
    const bearing = toPad ? Math.atan2(Math.sin(headingTo(F.x, F.z, P.x, P.z) - F.heading), Math.cos(headingTo(F.x, F.z, P.x, P.z) - F.heading)) : toward.bearing;
    const off = Math.abs(bearing);
    if (off > ARROW_ON) this.arrowOn = true;
    else if (off < ARROW_OFF) this.arrowOn = false;
    this.arrow.visible = (route || toPad) && this.arrowOn && !para; // (boca arriba el suelo no se ve: sin flecha)
    (this.arrow.material as MeshBasicMaterial).color.setHex(toPad ? 0xffa020 : 0x39ff88);
    this.arrow.position.set(0, 0, -ARROW_AT);
    this.arrow.scale.setScalar(ARROW_K);
    this.arrow.rotation.set(0, bearing, 0);
    // los créditos: pequeños y hacia los pies, bajo el cuerpo (a la vista si miras atrás; Google pide que se vean)
    // (en el parapente, boca arriba: de pie y pequeños, hacia los pies y por debajo de la vista)
    if (para) {
      // (hacia los pies y a unos 40° sobre ellos: abajo en lo que ves mirando al techo, de cara a ti)
      // (bajo el horizonte del mapa, hacia tus pies y de cara a ti: al pie de la vista, sin estorbar)
      const e = MAPPILOT.pitch - PARA_CREDITS_LOW;
      this.credits.position.set(0, PARA_CREDITS_AT * Math.sin(e), -PARA_CREDITS_AT * Math.cos(e));
      this.credits.rotation.set(e + Math.PI / 2, 0, 0);
      this.credits.scale.setScalar(1);
    } else {
      this.credits.position.set(0, 0.002, CREDITS_AT);
      this.credits.rotation.set(0, 0, 0);
      this.credits.scale.setScalar(CREDITS_K);
    }
    this.creditT -= dt;
    if (this.creditT <= 0) {
      this.creditT = 2;
      this.drawCredits(tiles);
    }
    // el cielo (EnvSystem): solo cielo y mapa, más oscuro cuanto más alto
    MAPVIEW.on = true;
    MAPVIEW.flat = para; // (con el mapa inclinado, el cielo de un solo color: su horizonte ya no es el de la sala)
    // (sobre el mapa, la vista periférica con menos resolución: aligera sin tocar el centro; la resolución no se cambia)
    const xr0 = (this.world.renderer as WebGLRenderer).xr;
    if (!xr0.isPresenting) this.fovWas = -1;
    else if (this.fovWas < 0) {
      this.fovWas = xr0.getFoveation() ?? 0;
      xr0.setFoveation(1);
    }
    MAPVIEW.alt = F.agl;
    // lo lejos que se pinta (y se pide mapa): unas 30 veces tu altura y, como mucho, el horizonte, con calima al fondo (a
    // saltos: no en cada fotograma)
    const h = Math.max(0, F.agl), far = Math.min(Math.max(FAR_MIN, FAR_K * h), 1.2 * Math.sqrt(2 * RE * h + h * h) + 2000, FAR_MAX), wc = this.world.camera as PerspectiveCamera;
    const fog = (this.world.scene as unknown as { fog: { color: Color; density: number } | null }).fog;
    if (far > this.farNow * 1.2 || far < this.farNow / 1.4) {
      this.farNow = far;
      wc.far = far * 1.2;
      wc.updateProjectionMatrix();
    }
    if (fog) {
      fog.density = HAZE / (this.farNow * 1.2);
      fog.color.copy(this.hazeC.setRGB(MAPVIEW.haze[0], MAPVIEW.haze[1], MAPVIEW.haze[2]));
    }
    // la nitidez: cerca, la del ajuste (algo menos solo volando muy deprisa para tu altura); lejos, menos detalle (y, con
    // mucha cola, menos todavía). Antes se aflojaba todo el mapa mientras hubiera cola: la ciudad se cargaba tres veces y
    // lo de cerca se veía «fundido» un par de minutos
    const S0 = (tiles as unknown as { stats: Record<string, number> }).stats;
    if (this.sketch.step(dt, !!tiles.root, tiles.visibleTiles.size, S0.parsing + S0.queued + S0.downloading)) {
      this.log(`boceto a los ${this.waitT.toFixed(1)} s (${S0.loaded} trozos)`);
      this.applyDetail(tiles, F.agl, true);
    }
    this.errT -= dt;
    if (this.errT <= 0 && tiles.root) {
      const step = 0.5 - this.errT, k = 1 - Math.exp(-step / DETAIL_TAU);
      this.errT = 0.5;
      const S = (tiles as unknown as { stats: Record<string, number> }).stats, wait = S.parsing + S.queued + S.downloading;
      // la memoria: lo que está en uso manda en el detalle (llena, la librería se bloquea y no carga nada más)
      const C = tiles.lruCache as unknown as { usedSet: Set<unknown>; bytesMap: Map<unknown, number>; maxBytesSize: number; isFull(): boolean };
      let used = 0;
      for (const it of C.usedSet) used += C.bytesMap.get(it) ?? 0;
      this.usedMB = used / MB;
      const fps = this.sqT > 1 ? this.sqN / this.sqT : 0;
      tiles.parseQueue.maxJobs = parseJobs(!hold && !this.sketch.on && (para || T!.playing()), fps);
      if (this.sqT > 2) this.sqN = this.sqT = 0;
      this.squeeze = squeezeStep(this.squeeze, this.usedMB, fps, wait > 8, step, this.mem.budget);
      if (C.isFull()) {
        // (no debería pasar; si pasa, más tope: lleno no carga nada, y el apretón ya está bajando lo que se pide)
        this.fullT += step;
        if (this.fullT > 1.5 && C.maxBytesSize < this.mem.ceil * MB) {
          C.maxBytesSize += this.mem.bump * MB;
          this.fullT = 0;
          this.squeeze = Math.min(2, this.squeeze + 0.5);
          this.log(`memoria llena: tope a ${Math.round(C.maxBytesSize / MB)} MB`);
        }
      } else this.fullT = 0;
      this.errK += (nearRelax(F.speed, F.agl) - this.errK) * k;
      this.farK += (Math.max(farFactor(wait), squeezeFar(this.squeeze)) - this.farK) * k;
      this.applyDetail(tiles, F.agl);
    }
    // los mapas: desde la cámara de ahora (en las gafas, la de los dos ojos)
    const r = this.world.renderer as WebGLRenderer, cam = (r.xr.isPresenting ? r.xr.getCamera() : this.world.camera) as PerspectiveCamera;
    if (cam !== this.cam) {
      if (this.cam) tiles.deleteCamera(this.cam);
      tiles.setCamera(cam);
      this.cam = cam;
    }
    tiles.setResolutionFromRenderer(cam, r);
    this.layCarpet(dt, cam, F.agl);
    this.clockOf(r);
    tiles.update();
  }

  /** Las colas de descarga de la librería van con el reloj de la página, que en las gafas se para dentro de la VR: con el de la
   * sesión de VR (si no, el índice llegaba y los trozos se quedaban en cola para siempre). */
  private clockOf(r: WebGLRenderer): void {
    Scheduler.setXRSession((r.xr.isPresenting ? r.xr.getSession() : null) as XRSession);
  }

  /** La alfombra (map-load.ts): dónde estás y hasta dónde llega, cada medio segundo (en cuanto está el boceto). */
  private layCarpet(dt: number, cam: PerspectiveCamera, agl: number): void {
    const C = this.carpet;
    if (!C || this.sketch.on) return;
    this.carpetT -= dt;
    if (C.on && this.carpetT > 0) return;
    this.carpetT = 0.5;
    C.on = true;
    (this.world.renderer as WebGLRenderer).getSize(this.size);
    C.aim(this.v.setFromMatrixPosition(cam.matrixWorld), this.tiles!.group, carpetRadius(agl), (this.size.y * Math.abs(cam.projectionMatrix.elements[5])) / 2, agl);
  }

  /** En el menú (y entre ronda y ronda), con el vuelo sobre el mapa elegido: el sitio de salida se va bajando, sin verse. */
  private warm(dt: number): void {
    const r = this.world.renderer as WebGLRenderer, inGame = r.xr.isPresenting || document.documentElement.classList.contains('stage');
    const para = paraWanted() && !paraSky(), wanted = para || mapWanted(), other = GAME.phase === 'playing' && !wanted;
    const from = inGame && wanted ? mapStart(para ? str('barPara') : undefined) : null, key = from ? mapKey() : '';
    const want = from && key ? `${from.city.id}:${from.city.lat},${from.city.lon}` : '';
    const what = this.wish.step(dt, want, this.cityId, other);
    if (what === 'drop') this.release();
    else if (what === 'open') this.open(from!.city, key);
    const tiles = this.tiles;
    if (!tiles || !from || (what !== 'keep' && what !== 'open')) return;
    if (!this.warmFlight) {
      // (el sitio de salida: donde empezará el vuelo, mirando adelante y un poco abajo, con un campo tan ancho como el de las gafas)
      this.warmFlight = new MapFlight(from.city);
      this.warmDone = false;
      this.warmT = 0;
      this.reorient?.transformLatLonHeightToOrigin(from.city.lat * DEG, from.city.lon * DEG);
      if (!this.warmCam) this.warmCam = new PerspectiveCamera(100, 1.1, 1, FAR_MIN * 1.2);
      const F = this.warmFlight, C = this.warmCam;
      if (from.heading !== undefined) F.heading = from.heading;
      if (this.cam && this.cam !== C) tiles.deleteCamera(this.cam);
      this.cam = C;
      tiles.setCamera(C);
      this.root.position.set(0, 0, 0);
      this.root.quaternion.identity();
      this.root.updateMatrixWorld(true);
      C.rotation.set(-0.3, F.heading, 0, 'YXZ');
      C.position.set(F.x, F.city.h + (from.agl ?? MAP.alt0), F.z);
      C.updateMatrixWorld(true);
      if (this.carpet) this.carpet.on = false;
      this.carpetT = 0;
      tiles.parseQueue.maxJobs = LOAD.jobsMenu;
      this.setNear = 0;
      this.errK = LOAD.menuK;
      this.farK = DETAIL.far;
      this.squeeze = 0;
      tiles.lruCache.minBytesSize = LOAD.menuMB * MB;
    }
    if (this.warmDone) return;
    this.warmT += dt;
    const S = (tiles as unknown as { stats: Record<string, number> }).stats, C = tiles.lruCache as unknown as { cachedBytes: number }, wait = S.parsing + S.queued + S.downloading;
    if (this.sketch.step(dt, !!tiles.root, tiles.visibleTiles.size, wait)) {
      this.setNear = 0;
      this.carpetT = 0;
    }
    if (tiles.root) this.applyDetail(tiles, from.agl ?? MAP.alt0);
    tiles.setResolutionFromRenderer(this.warmCam!, r);
    this.layCarpet(dt, this.warmCam!, from.agl ?? MAP.alt0);
    this.clockOf(r);
    tiles.update();
    // listo (o lo que cabe): se deja como está hasta que empiece la ronda, y los descompresores se echan a dormir
    if (this.sketch.on || this.warmT < 3 || (wait > 0 && (C.cachedBytes < LOAD.menuMB * MB || this.warmT < 20))) return;
    if (wait === 0) this.draco?.nap();
    this.warmDone = true;
    this.log(`listo en el menú a los ${this.warmT.toFixed(1)} s · ${S.loaded} trozos · ${Math.round(C.cachedBytes / MB)} MB`);
  }

  /** Abre los mapas de un sitio (con la clave del jugador). */
  private open(city: { lat: number; lon: number; id: string }, key: string): void {
    this.disposeTiles();
    const tiles = new TilesRenderer();
    tiles.registerPlugin(new RootKeepPlugin() as never);
    tiles.registerPlugin(ionPlugin(key, GOOGLE_3D_ASSET));
    if (!this.draco) this.draco = new NapDraco().setDecoderPath(`${import.meta.env.BASE_URL}draco/`) as NapDraco;
    this.draco.preload(); // (el descompresor, mientras llega el índice)
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: this.draco }));
    this.reorient = new ReorientationPlugin({ lat: city.lat * DEG, lon: city.lon * DEG, height: 0, recenter: true });
    tiles.registerPlugin(this.reorient);
    this.carpet = new CarpetPlugin();
    tiles.registerPlugin(this.carpet as never);
    // los cambios de detalle, fundidos (sin el salto de un trozo borroso a uno nítido)
    tiles.registerPlugin(new TilesFadePlugin({ maximumFadeOutTiles: 30 }));
    // (la memoria de los mapas: con poca, se llenaba y la ciudad se quedaba borrosa)
    tiles.lruCache.maxBytesSize = this.mem.hard * MB;
    tiles.lruCache.minBytesSize = this.mem.keep * MB;
    // solo lo que se va a ver y lo más cercano primero (lo de serie carga además todos los trozos de menos detalle de
    // cada sitio, de lejos a cerca: lo de debajo de ti llegaba lo último)
    (tiles as unknown as { loadAncestors: boolean }).loadAncestors = false;
    tiles.addEventListener('load-root-tileset', () => {
      // la nitidez: la que elijas (lo de Google pone la suya al recibir el índice)
      this.applyDetail(tiles, this.flight?.agl ?? MAP.alt0, true);
      this.log('índice del mapa recibido');
    });
    tiles.addEventListener('tile-download-start', () => {
      if (!this.asked) {
        this.asked = true;
        this.log('pidiendo trozos del mapa');
      }
    });
    tiles.addEventListener('load-model', (e: { scene: Object3D }) => {
      // (fotos de verdad: sin cómic, sin contorno de tinta y sin la niebla de la Travesía)
      if (!this.loaded) this.log('primer trozo del mapa cargado');
      this.loaded = true;
      this.got++;
      e.scene.traverse((o) => {
        o.userData.noInk = true;
        const ms = (o as Mesh).material;
        if (ms)
          for (const m of Array.isArray(ms) ? ms : [ms]) {
            (m as Material & { fog?: boolean }).fog = true; // (la calima del fondo)
            // (las fotos de los tejados y las calles, nítidas también de lado: se miran desde arriba y de lejos)
            const map = (m as MeshBasicMaterial).map;
            if (map) map.anisotropy = this.aniso;
          }
      });
    });
    tiles.addEventListener('load-error', (e: { error: Error; url: string | URL }) => {
      let host = '';
      try {
        host = new URL(String(e.url)).host;
      } catch {
        /* (sin dirección) */
      }
      this.fail(`${String(e.error?.message ?? e.error).slice(0, 90)}${host ? ` · ${host}` : ''}`);
    });
    tiles.group.userData.noComic = true;
    this.root.add(tiles.group);
    this.tiles = tiles;
    this.cityId = `${city.id}:${city.lat},${city.lon}`;
    this.loaded = this.asked = this.warmBad = false;
    this.warmFlight = null;
    this.sketch.reset();
    this.setNear = 0;
    this.aniso = Math.min(ANISO, (this.world.renderer as WebGLRenderer).capabilities.getMaxAnisotropy());
  }

  /** Suelta los mapas (otra cosa elegida) y sus descompresores: ocupan mucha memoria. */
  private release(): void {
    const info = (this.world.renderer as WebGLRenderer).info.memory, g0 = info.geometries, t0 = info.textures;
    this.disposeTiles();
    this.draco?.dispose();
    this.draco = null;
    this.reorient = null;
    this.carpet = null;
    this.log(`se sueltan los mapas · en la gráfica, ${g0}→${info.geometries} geometrías y ${t0}→${info.textures} texturas${jsHeap()}`);
    Scheduler.setXRSession(null as unknown as XRSession); // (vuelve al reloj de la página)
  }

  /** Empieza el vuelo sobre el mapa: la ciudad, sus mapas (con la clave del jugador) y lo lejos que se ve. */
  private start(): boolean {
    const from = mapStart(this.para ? str('barPara') : undefined), key = mapKey();
    if (!from || !key) return false;
    const city = from.city, cid = `${city.id}:${city.lat},${city.lon}`;
    this.active = true;
    this.errSaid = false;
    if (!this.tiles || this.cityId !== cid || (this.warmBad && !this.loaded)) this.open(city, key);
    const tiles = this.tiles!;
    this.warmFlight = null; // (al acabar, el menú vuelve a poner su cámara)
    tiles.lruCache.maxBytesSize = this.mem.hard * MB;
    tiles.lruCache.minBytesSize = this.mem.keep * MB;
    tiles.parseQueue.maxJobs = LOAD.jobsWait;
    if (this.carpet) this.carpet.on = false;
    this.carpetT = 0;
    this.holdSaid = 2.5;
    this.errK = 1;
    this.setNear = this.setFar = this.setFall = 0;
    this.farK = DETAIL.far;
    this.got = 0;
    this.squeeze = this.usedMB = this.fullT = this.sqN = this.sqT = 0;
    this.errT = 0;
    this.frames = this.framesT = 0;
    const fog = (this.world.scene as unknown as { fog: { color: Color; density: number } | null }).fog;
    if (fog) this.fogWas = { color: fog.color.getHex(), density: fog.density };
    this.flight = new MapFlight(city, Math.random, !this.para); // (los aros en cualquier lugar y las frutas, en la Travesía)
    this.roof.reset();
    this.joltNext = 0;
    for (const g of this.fruitG) g.visible = false;
    // («donde lo dejaste»: a la altura y con el rumbo que llevabas)
    if (from.agl !== undefined) this.flight.startAgl = Math.max(30, Math.min(20000, from.agl));
    if (from.heading !== undefined) this.flight.heading = from.heading;
    this.lastT = 8;
    this.reorient?.transformLatLonHeightToOrigin(city.lat * DEG, city.lon * DEG);
    this.waitT = 0;
    this.nextState = 6;
    this.groundT = this.aheadT = this.ringT = this.wallT = 0;
    this.ringPt = 0;
    this.ringFor = -1;
    this.gearSaid = false;
    this.root.visible = true;
    // (solo el cielo y el mapa: sin la plataforma de debajo de los pies)
    this.pad = this.world.getSceneEntity('player-pad')?.object3D ?? null;
    if (this.pad) {
      this.padWas = this.pad.visible;
      this.pad.visible = false;
    }
    const cam = this.world.camera as PerspectiveCamera;
    this.farWas = cam.far;
    this.farNow = 0;
    HOOKS.say(this.flight.rings.length ? `${city.name} · vuelo libre · sigue los aros` : `${city.name} · vuelo libre`, '#3cf0c6', 4, false);
    this.log(`${city.name}: empieza (clave …${key.slice(-4)})${this.loaded ? ' · ya bajado en el menú' : ''}`);
    return true;
  }

  /** Lo que enseñan el marcador y el panel de la ronda (null: sin mapa). Sin crear nada en cada fotograma. */
  private readonly hudOut = { city: '', next: '', dist: 0, dy: 0, kmh: 0, agl: 0, vs: 0, got: 0, gear: 0, lat: 0, lon: 0, fruity: false, energy: 0, turbo: 0, fuel: -1, roof: '' };
  hud(): { city: string; next: string; dist: number; dy: number; kmh: number; agl: number; vs: number; got: number; gear: number; lat: number; lon: number; fruity: boolean; energy: number; turbo: number; fuel: number; roof: string } | null {
    const F = this.flight;
    if (!this.active || !F) return null;
    const H = this.hudOut;
    H.city = F.city.name;
    // (desde un lugar cualquiera, los aros van numerados)
    H.next = F.free ? `n.º ${F.got + 1}` : F.city.route[F.next]?.name ?? '';
    H.fruity = F.fruity;
    H.energy = F.energy;
    H.turbo = F.turboT;
    // (de pie: el combustible y, posado, la tanda; o a cuánto queda el helipuerto)
    const RS = this.roof, R = this.world.getSystem(TrekSystem)?.runner, P = RS.pad;
    H.fuel = R?.standMap ? RS.fuel : -1;
    H.roof = !R?.standMap ? '' : RS.phase === 'set' ? `Repostando: ${RS.n} de ${RS.of}` : RS.phase === 'go' ? '¡Salta para despegar!' : P.on ? `Helipuerto: ${Math.round(Math.hypot(P.x - F.x, P.z - F.z) / 10) * 10} m` : '';
    H.gear = F.gear;
    F.where(H);
    H.dist = F.toward.dist;
    H.dy = F.toward.dy;
    H.kmh = F.speed * 3.6;
    H.agl = F.agl;
    H.vs = F.vs;
    H.got = F.got;
    return H;
  }

  /** La brújula del suelo (de pie): tu sitio en el centro, MARCHA delante, FRENO detrás y VIRA a cada lado, girada hacia tu
   * frente de ahora (te sigue al girarte: stand-pilot.ts), y un punto donde está tu cabeza (verde en tu sitio). */
  private stepCompass(R: Runner, show: boolean): void {
    if (!this.compass) {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const g = c.getContext('2d')!, C = 256, px = 256 / 0.6; // (el lienzo, 1,2 m de lado)
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(60,240,198,0.9)';
      g.beginPath();
      g.arc(C, C, 0.13 * px, 0, Math.PI * 2); // (tu sitio: la zona sin mando)
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.arc(C, C, 0.42 * px, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.font = 'bold 34px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lab = (t: string, x: number, y: number, rot: number, col: string): void => {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.fillStyle = col;
        g.fillText(t, 0, 0);
        g.restore();
      };
      lab('▲ MARCHA', C, C - 0.3 * px, 0, '#c8ff3a');
      lab('FRENO ▼', C, C + 0.3 * px, 0, '#ffb04a');
      lab('◄ VIRA', C - 0.29 * px, C, -Math.PI / 2, '#7fd4ff');
      lab('VIRA ►', C + 0.29 * px, C, Math.PI / 2, '#7fd4ff');
      const tex = new CanvasTexture(c);
      const plane = new Mesh(new PlaneGeometry(1.2, 1.2), new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, fog: false }));
      plane.rotation.x = -Math.PI / 2;
      plane.userData.noInk = true;
      plane.renderOrder = 7;
      this.compass = new Group();
      this.compass.add(plane);
      this.compassDot = new Mesh(new CircleGeometry(0.035, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x3cf0c6, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false }));
      this.compassDot.userData.noInk = true;
      this.compassDot.renderOrder = 8;
      // (en el mundo, donde está tu cabeza: no en el grupo de la sala, que va contigo)
      const G = new Group();
      G.add(this.compass, this.compassDot);
      this.world.createTransformEntity(G);
    }
    const S = R.stand, on = show && R.standMap;
    this.compass.visible = this.compassDot!.visible = on;
    if (!on) return;
    this.compass.position.set(S.cx, 0.01, S.cz);
    this.compass.rotation.y = Math.atan2(-S.dirX, -S.dirZ);
    this.compassDot!.position.set(head.p.x, 0.015, head.p.z);
    (this.compassDot!.material as MeshBasicMaterial).color.setHex(S.home ? 0x3cf0c6 : 0xffb04a);
  }

  private end(): void {
    this.active = false;
    MAPVIEW.on = false;
    MAPVIEW.flat = false;
    if (this.fovWas >= 0) {
      (this.world.renderer as WebGLRenderer).xr.setFoveation(this.fovWas);
      this.fovWas = -1;
    }
    this.root.visible = this.room.visible = false;
    if (this.compass) this.compass.visible = this.compassDot!.visible = false;
    if (this.pad) this.pad.visible = this.padWas;
    const fog = (this.world.scene as unknown as { fog: { color: Color; density: number } | null }).fog;
    if (fog && this.fogWas) {
      fog.color.setHex(this.fogWas.color);
      fog.density = this.fogWas.density;
    }
    this.fogWas = null;
    const cam = this.world.camera as PerspectiveCamera;
    if (this.farWas) {
      cam.far = this.farWas;
      cam.updateProjectionMatrix();
    }
    // (al acabar la partida, los mapas se quedan solo con lo del sitio de salida, por si hay «Otra ronda»: `warm` pide menos y suelta
    // lo demás; y sus descompresores se cierran. Al elegir otra cosa o empezar otra partida, se sueltan del todo (`release`): con
    // el diagnóstico del usuario, con todo guardado, después de volar sobre Nueva York el juego iba a saltos)
    this.warmFlight = null;
    this.log('fin del vuelo');
  }

  private disposeTiles(): void {
    if (!this.tiles) return;
    if (this.cam) this.tiles.deleteCamera(this.cam);
    this.cam = null;
    this.root.remove(this.tiles.group);
    this.tiles.dispose();
    this.tiles = null;
    this.warmFlight = null;
    this.cityId = '';
  }

  private fail(why: string): void {
    this.log(`no carga: ${why}`);
    if (!this.loaded) forgetVisit(); // (la próxima, a entrar desde el principio)
    if (!this.active) {
      this.warmBad = true; // (en el menú, sin avisos: al empezar se prueba otra vez)
      return;
    }
    if (this.errSaid) return;
    this.errSaid = true;
    HOOKS.say('Mapa: no carga · mira la página', '#ff8a3d', 4, true);
  }

  /** Pone en la librería la nitidez de cerca (el ajuste) y la de lejos (su `errorFalloff`: menos detalle con la distancia). */
  private applyDetail(tiles: TilesRenderer, agl: number, force = false): void {
    const near = (num('flyMapSharp') || 8) * DETAIL.errK * this.errK * this.sketch.k * squeezeNear(this.squeeze), T = tiles as unknown as { errorFalloff: number; errorFalloffDensity: number };
    const far = near * (this.farK - 1), fall = fallDist(agl);
    // (a saltos y con margen: lo que se pide se mueve un poco todo el rato —la velocidad, la altura, la cola— y cada retoque
    // cambiaba el detalle de los trozos del borde, que parpadeaban)
    const off = (a: number, b: number): boolean => !(b > 0) || Math.max(a / b, b / a) > DETAIL_STEP;
    if (!force && !off(near, this.setNear) && !off(Math.max(1, far), Math.max(1, this.setFar)) && !off(fall, this.setFall)) return;
    this.setNear = near;
    this.setFar = far;
    this.setFall = fall;
    tiles.errorTarget = near;
    T.errorFalloff = far;
    T.errorFalloffDensity = 1 / fall;
  }

  /** Cómo va la carga: la raíz (0 sin pedir, 2 bajando, 4 recibida, −1 fallida), los trozos en cada paso, lo que ocupan en
   * memoria, la nitidez y la resolución. */
  private stateOf(tiles: TilesRenderer): string {
    const S = (tiles as unknown as { stats: Record<string, number> }).stats, r = this.world.renderer as WebGLRenderer, C = tiles.lruCache as unknown as { cachedBytes: number; isFull(): boolean };
    r.getSize(this.size);
    const info = r.info.render;
    const fps = this.framesT > 0 ? Math.round(this.frames / this.framesT) : 0, rate = this.framesT > 0 ? (this.got / this.framesT).toFixed(1) : '0';
    this.frames = this.framesT = this.got = 0;
    return `a los ${Math.round(this.waitT)} s · ${fps} img/s · raíz ${(tiles as unknown as { rootLoadingState: number }).rootLoadingState} · en cola ${S.queued} · bajando ${S.downloading} · procesando ${S.parsing} · cargados ${S.loaded} (${rate} por s) · fallidos ${S.failed} · visibles ${tiles.visibleTiles.size} · pinta ${info.calls} piezas y ${Math.round(info.triangles / 1000)} mil triángulos · memoria ${Math.round(C.cachedBytes / 1e6)} MB (en uso ${Math.round(this.usedMB)}${C.isFull() ? ', llena' : ''}) · apretón ${this.squeeze.toFixed(1)} · nitidez ${Math.round(tiles.errorTarget)} (lejos ${Math.round(tiles.errorTarget + (tiles as unknown as { errorFalloff: number }).errorFalloff)}) · se ve a ${Math.round(this.farNow / 1000)} km · ${this.size.x}×${this.size.y}${r.xr.isPresenting ? ' (VR)' : ''}`;
  }

  /** Al diagnóstico y al registro del mapa (que enseña la página: no se borra a los 30 s). */
  private log(text: string): void {
    diagEvent(`Mapa: ${text}`);
    mapLog(text);
  }

  /** Un rayo contra el mapa desde `o` hacia `d` (los dos, en el mapa; `d`, de largo 1), hasta `far` m: a cuánto toca (m) o
   * NaN. El punto tocado queda en `this.v`, en el mapa. */
  private cast(o: Vector3, d: Vector3, far: number): number {
    if (!this.tiles) return NaN;
    this.root.localToWorld(o);
    d.transformDirection(this.root.matrixWorld);
    this.ray.set(o, d);
    this.ray.far = far;
    this.hits.length = 0;
    this.ray.intersectObject(this.tiles.group, true, this.hits as never);
    if (!this.hits.length) return NaN;
    this.root.worldToLocal(this.v.copy(this.hits[0].point));
    return this.hits[0].distance;
  }

  /** Los voladores, sólidos con el mapa (pedido del usuario: «los edificios han de ser sólidos, de modo que los enemigos no
   * pueden meterse dentro y atravesarlos»): de uno en uno (una consulta por fotograma), lo más alto que tiene debajo cada uno
   * y, de ahí, lo más bajo que puede ir (por encima del tejado, con su margen; el dragón, más). */
  private foeI = 0;
  private foeFloors(R: Runner, T: TrekSystem, F: MapFlight): void {
    const list = R.ffoes.foes, n = list.length;
    for (let k = 0; k < n; k++) {
      const Q = list[(this.foeI + k) % n];
      if (Q.st === 'off' || Q.st === 'fall') continue;
      this.foeI = (this.foeI + k + 1) % n;
      const p = this.root.worldToLocal(T.ffRoom(Q.u, Q.a, Q.z, this.u3));
      const top = this.topAt(p.x, p.z, F.alt);
      if (Number.isNaN(top)) return;
      const clear = Q.kind === 'boss' ? FOE_CLEAR.boss : FOE_CLEAR.foe;
      Q.minA = Q.a + (top + clear - p.y);
      return;
    }
  }
  private readonly u3 = new Vector3();

  /** La altura de lo más alto que hay en (x, z), en el mapa (m: el suelo o el tejado), o NaN si aún no hay mapa ahí. Se mira
   * desde arriba del todo (por si un tejado te quedara encima). */
  private topAt(x: number, z: number, alt: number): number {
    const y0 = Math.max(alt + 20, 9000);
    return Number.isNaN(this.cast(this.v.set(x, y0, z), this.w.set(0, -1, 0), y0 + 2000)) ? NaN : this.v.y;
  }

  /** Lo libre que queda por delante, hacia donde vuelas (m; Infinity: nada cerca). */
  private aheadOf(F: MapFlight): number {
    const far = Math.max(MAP.aheadMin, F.speed * MAP.aheadT * 1.6) + MAP.stopAt;
    // (hacia donde vas de verdad: adelante y lo que subes o bajas)
    const sp = Math.max(8, F.speed);
    this.w.set(-Math.sin(F.heading) * sp, F.vs, -Math.cos(F.heading) * sp).normalize();
    const d = this.cast(this.v.set(F.x, F.alt, F.z), this.w, far);
    return Number.isNaN(d) ? Infinity : d;
  }

  /** El aro `i`, por encima de lo más alto que tenga alrededor (`PARA_RING_AT`: en el parapente y en la Travesía). */
  private measureRing(F: MapFlight, i: number): void {
    if (i !== this.ringFor) {
      this.ringFor = i;
      this.ringPt = 0;
    }
    const r = F.rings[i], n = this.ringPt++;
    // (también en la Travesía, pedido del usuario: «es mejor que los aros salgan del edificio»)
    const [a, b] = PARA_RING_AT[n % PARA_RING_AT.length], o = Math.floor(n / PARA_RING_AT.length) % 2 ? PARA_RING_STEP / 2 : 0;
    const g = this.topAt(r.x + a + o, r.z + b + o, 0);
    if (Number.isNaN(g)) return;
    const y = g + PARA_RING_CLEAR + MAP.ringR, y0 = F.ringY[i];
    if (Number.isNaN(y0) || y > y0) F.ringY[i] = y;
  }

  /** Las frutas, en cuanto su kit esté cargado (¿ya?): una por hueco de la hilera, a su tamaño, con un halo que se ve de
   * lejos. */
  private buildFruits(): boolean {
    if (this.fruitG.length) return true;
    const kit = kitParts('food');
    if (!kit) return false;
    // (el halo, un resplandor suave que asoma por detrás de la fruta: con una bola de luz alrededor, se veía lavada)
    const halo = new SpriteMaterial({ map: roundGlowTex(), color: 0xffd98a, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    for (let i = 0; i < MAP.fruitN; i++) {
      const P = kit[MAP_FRUITS[i % MAP_FRUITS.length]][0], g = new Group(), body = new Group();
      body.add(new Mesh(P.geo, P.mat), new Mesh(P.far ?? P.geo, P.mat));
      // (a su tamaño: lo más largo, `FRUIT_SIZE`; centrada)
      const box = new Box3().setFromObject(body), size = box.getSize(this.v), c = box.getCenter(this.w), k = FRUIT_SIZE / Math.max(0.05, size.x, size.y, size.z);
      body.position.set(-c.x * k, -c.y * k, -c.z * k);
      body.scale.setScalar(k);
      const h = new Sprite(halo);
      h.scale.setScalar(FRUIT_SIZE * 2.6);
      h.userData.noInk = true;
      g.add(body, h);
      g.visible = false;
      this.root.add(g);
      this.fruitG.push(g);
    }
    return true;
  }

  /** Las frutas: su altura (una cada vez: por encima de lo que tengan debajo) y dónde se ven, girando y flotando. */
  private stepFruits(F: MapFlight, dt: number): void {
    const ok = F.fruity && this.buildFruits();
    this.fruitT -= dt;
    if (this.fruitT <= 0) {
      this.fruitT = FRUIT_T;
      for (let k = 0; k < F.fruits.length; k++) {
        const i = (this.fruitI + k) % F.fruits.length, f = F.fruits[i];
        if (!f.on || !Number.isNaN(f.y)) continue;
        this.fruitI = i + 1;
        const g = this.topAt(f.x, f.z, F.alt);
        if (!Number.isNaN(g)) f.y = g + MAP.fruitUp;
        break;
      }
    }
    const t = performance.now() / 1000;
    for (let i = 0; i < this.fruitG.length; i++) {
      const g = this.fruitG[i], f = F.fruits[i];
      g.visible = ok && !!f && f.on && !Number.isNaN(f.y);
      if (!g.visible) continue;
      g.position.set(f.x, f.y + Math.sin(t * 2 + i) * 1.2, f.z);
      g.rotation.set(0, t * 1.5 + i, 0);
      const [near, far] = g.children[0].children;
      far.visible = !(near.visible = Math.hypot(f.x - F.x, f.y - F.alt, f.z - F.z) < FRUIT_FAR);
    }
    // lo que ha pasado: cada fruta, sus puntos y su sonido; llena la energía, el turbo
    const E = F.ev;
    if (E.fruit) {
      HOOKS.score(MAP.fruitPts * E.fruit, false);
      SND.fruit(head.p);
      HOOKS.sparks(this.v.set(head.p.x, head.p.y - 0.3, head.p.z - 1.2), 14, 0xffd166);
      haptic('left', 0.3, 50);
      haptic('right', 0.3, 50);
      if (!E.turbo) HOOKS.say(`Energía ${Math.round(F.energy * 100)} %`, '#ffd166', 0.9, false);
    }
    if (E.turbo) {
      HOOKS.say('¡TURBO!', '#3cf0c6', 1.6, false);
      SND.turbo();
      haptic('left', 0.9, 200);
      haptic('right', 0.9, 200);
    }
  }

  /** De pie: el helipuerto (en cuanto hace falta: su disco con la H, su aro y su haz de luz, que se ve de lejos), su altura
   * (lo más alto que haya debajo: una azotea o el suelo; se vuelve a medir de vez en cuando, que el mapa se afina) y dónde se
   * ve. */
  private stepPad(F: MapFlight, dt: number): void {
    const P = this.roof.pad;
    if (!this.padG) {
      if (!P.on) return;
      this.padG = padLook();
      this.root.add(this.padG);
    }
    this.padMeasT -= dt;
    if (P.on && this.roof.phase === 'fly' && this.padMeasT <= 0) {
      this.padMeasT = Number.isNaN(P.y) ? 0.3 : 2;
      const g = this.topAt(P.x, P.z, Math.max(F.alt, F.ground + 200));
      if (!Number.isNaN(g)) P.y = g;
    }
    const show = P.on && !Number.isNaN(P.y);
    this.padG.visible = show;
    if (!show) return;
    this.padG.position.set(P.x, P.y + 0.6, P.z);
    this.padG.children[2].visible = this.roof.phase === 'fly'; // (posado, sin el haz: te envolvía de amarillo)
    const ring = this.padG.children[1];
    const t = performance.now() / 1000;
    ring.scale.setScalar(1 + 0.06 * Math.sin(t * 3));
  }

  /** De pie: lo que pasa en las paradas (el helipuerto, posarse, cada una de la tanda, depósito lleno y despegar). */
  private roofCues(RS: RoofStop, E: RoofEv): void {
    const name = { push: 'flexiones', burpee: 'burpees', jsquat: 'sentadillas con salto' }[RS.kind];
    if (E.pad) HOOKS.say('¡Poco combustible! Busca el helipuerto', '#ffa020', 3, false);
    if (E.landed) {
      SND.land(head.p);
      haptic('left', 0.6, 120);
      haptic('right', 0.6, 120);
    }
    if (RS.phase === 'set' && RS.n === 0 && !E.count && this.roof.of && this.lastSetSaid !== RS.stops) {
      this.lastSetSaid = RS.stops;
      const how = RS.kind === 'push' ? 'Al suelo: ' : '';
      HOOKS.say(`¡Repostaje! ${how}${RS.of} ${name}`, '#ffd166', 4, false);
    }
    if (E.count && !E.done) {
      SND.orb(head.p, false);
      haptic('left', 0.4, 60);
      haptic('right', 0.4, 60);
      HOOKS.say(`${RS.n} de ${RS.of} ${name}`, '#3cf0c6', 1.4, false);
    }
    if (E.done) {
      HOOKS.score(ROOF.pts, true);
      SND.ready();
      haptic('left', 0.9, 200);
      haptic('right', 0.9, 200);
      HOOKS.say(`¡Depósito lleno! +${ROOF.pts} · Salta para despegar`, '#ffd166', 4, false);
      diagEvent(`mapa de pie: parada ${RS.stops} hecha (${name})`);
    }
    if (E.takeoff) {
      SND.takeoff(head.p);
      haptic('left', 0.8, 160);
      haptic('right', 0.8, 160);
      HOOKS.say('¡Despegas!', '#3cf0c6', 1.2, false);
    }
  }

  /** De pie: lo que se nota de cada mando (vibración, un golpe de aire y, las primeras veces, dicho). */
  private wasBraking = false;
  private standCues(F: MapFlight, o: StandOut, live: boolean): void {
    const S = this.toldStand;
    if (!live) {
      o.flap = false;
      this.wasDiving = false;
      return;
    }
    o.flap = false;
    // (la zancada atrás: frenas; parado, se dice cómo arrancar)
    if (o.braking && !this.wasBraking) {
      haptic('left', 0.4, 80);
      haptic('right', 0.4, 80);
      SND.gust(head.p, 0.7);
    }
    if (o.braking && o.gear <= 0 && S.flap++ % 400 === 0) HOOKS.say('Parado · zancada adelante para arrancar', '#ffd166', 2.5, false);
    this.wasBraking = o.braking;
    if (o.kick) {
      haptic('left', 0.7, 90);
      haptic('right', 0.7, 90);
      SND.boost(head.p);
      HOOKS.say(`¡Impulso! Marcha ${Math.round(o.gear)}`, '#3cf0c6', 1.2, false);
    }
    if (o.rocket) {
      haptic('left', 1, 260);
      haptic('right', 1, 260);
      SND.takeoff(head.p);
      HOOKS.say('¡COHETE!', '#ffd166', 1.6, false);
      diagEvent(`mapa de pie: cohete · a ${Math.round(F.alt - F.ground)} m del suelo`);
    } else if (o.jolt) {
      haptic('left', 0.8, 180);
      haptic('right', 0.8, 180);
      SND.gust(head.p);
      if (this.toldJolt++ < 4) HOOKS.say('¡Arriba!', '#3cf0c6', 1.2, false);
    }
    if (o.diving && !this.wasDiving) {
      haptic('left', 0.6, 120);
      haptic('right', 0.6, 120);
      SND.gust(head.p);
      if (S.dive++ < 3) HOOKS.say('¡Picado! Levántate para remontar', '#3cf0c6', 1.4, false);
      diagEvent('mapa de pie: picado');
    }
    this.wasDiving = o.diving;
    // (para el diagnóstico: abajo de verdad y sin picado, por qué —lo que bajas, lo que pide y lo que te apartas—)
    const P = this.world.getSystem(TrekSystem)?.runner;
    if (P && !o.diving && P.stand.down > 0.3) {
      this.lowT += 1 / 72;
      if (this.lowT > 1.5 && this.lowDiagT <= 0) {
        this.lowDiagT = 6;
        diagEvent(`mapa de pie: abajo ${Math.round(P.stand.down * 100)} cm (picado desde ${Math.round(P.standDeep * 85)} cm), de lado ${Math.round(P.stand.dx * 100)} cm, sin picado`);
      }
    } else this.lowT = 0;
    this.lowDiagT -= 1 / 72;
    if (Math.abs(o.steer) > 0.5 && S.turn++ === 0) HOOKS.say('Zancada a un lado: viras', '#3cf0c6', 1.4, false);
  }

  /** Aro pasado: se abre y se desvanece, puntos, sonido y vibración, y el nombre del monumento. */
  private passed(F: MapFlight): void {
    const done = (F.next + F.rings.length - 1) % F.rings.length;
    this.pop.position.copy(this.rings[0].position);
    this.pop.rotation.copy(this.rings[0].rotation);
    this.pop.visible = true;
    this.popT = 0;
    HOOKS.score(F.lastPts, true);
    SND.hoop();
    haptic('left', 0.6, 80);
    haptic('right', 0.6, 80);
    HOOKS.say(F.free ? `¡Aro ${F.got}! +${F.lastPts}` : `¡${F.city.route[done].name}!`, '#3cf0c6', 1.6, false);
  }

  private drawCredits(tiles: TilesRenderer): void {
    this.attr.length = 0;
    tiles.getAttributions(this.attr);
    let t = 'Mapa: Google';
    for (const a of this.attr) if (a.type === 'string' && typeof a.value === 'string' && !t.includes(a.value)) t += ` · ${a.value}`;
    if (t === this.creditText) return;
    this.creditText = t;
    const cv = this.creditTex.image as HTMLCanvasElement, c = cv.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = 'rgba(10,8,20,0.6)';
    c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#ffffff';
    c.font = '40px sans-serif';
    c.textBaseline = 'middle';
    c.fillText(t.length > 70 ? `${t.slice(0, 68)}…` : t, 16, cv.height / 2, cv.width - 32);
    this.creditTex.needsUpdate = true;
  }
}

/** El helipuerto (de pie sobre el mapa: las paradas en azoteas): un disco con la H, un aro de luz que gira y un haz que sube
 * (se ve de lejos, por encima de los edificios). Se hace la primera vez que hace falta. */
function padLook(): Group {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(20,24,40,0.85)';
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#ffa020';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(128, 128, 108, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffd166';
  g.font = 'bold 150px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('H', 128, 136);
  const disk = new Mesh(new CircleGeometry(14, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, toneMapped: false, fog: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  const ring = new Mesh(new TorusGeometry(16, 0.6, 8, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  const beam = new Mesh(new CylinderGeometry(4, 4, 1, 12, 1, true).translate(0, 0.5, 0), new MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide }));
  beam.scale.set(1, 2500, 1);
  const G = new Group();
  for (const m of [disk, ring, beam]) {
    m.userData.noInk = true;
    m.renderOrder = 6;
    G.add(m);
  }
  G.visible = false;
  return G;
}
