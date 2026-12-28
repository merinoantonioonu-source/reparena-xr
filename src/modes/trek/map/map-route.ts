/**
 * El vuelo sobre el mapa (elegido por el usuario: «Vuelo por el mundo», con los mapas 3D de Google a través de Cesium ion): los
 * mismos mandos que el vuelo de la Travesía (el planeador de fly.ts), pero sobre una ciudad de verdad y **libre** (pedido del
 * usuario: «explorar con su cuerpo volando, sin límites»): sin tramos ni cofres, sin techo (hasta el espacio) y por todo el
 * mundo. Escorarte te ladea como a un ave y el ladeo te hace virar, con su inercia (entra y sale suave); cada flexión es un
 * aletazo que te sube y aguantar abajo, el picado (o, con el mando de antes, la media flexión manda lo que subes o bajas), más deprisa cuanto más alto vas; la marcha de la Travesía (tus flexiones, el avance solo, la cabeza
 * por delante de las manos) es el gas, y también corre más cuanto más alto. No se atraviesa nada: el suelo y los tejados te
 * sostienen, y ante una pared frenas. Una ruta de aros grandes pasa por encima de los monumentos de cada ciudad.
 *
 * Lógica pura, sin IWSDK (se prueba en tests/unit/map-route.test.ts); lo pinta src/modes/trek/map/map-system.ts. Las
 * coordenadas, en metros alrededor de un punto del mapa (el ancla: al principio, el centro de la ciudad): **x hacia el oeste
 * y z hacia el norte**, con +y arriba, como deja el mapa el ReorientationPlugin de 3d-tiles-renderer (comprobado con sus
 * números: al principio se pusieron al revés, este y sur, y los aros salían al otro lado de la ciudad, dentro de edificios).
 */
import { Lift, Wing } from '../plat/wing.js';

/** Un monumento de la ruta: su nombre y dónde está (grados). */
export interface Landmark {
  name: string;
  lat: number;
  lon: number;
}

/** Una ciudad: su nombre, su centro (donde se centra el mapa) y su ruta de aros, en orden (sin ruta: un lugar cualquiera
 * del mundo, vuelo libre sin aros). */
export interface City {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** El suelo del centro sobre el elipsoide del mapa (m, aproximado: su altitud y la del geoide); hasta medirlo con el mapa
   * cargado, para no empezar bajo tierra (Madrid está a unos 700 m). */
  h: number;
  route: Landmark[];
}

export const CITIES: readonly City[] = [
  {
    id: 'madrid',
    name: 'Madrid',
    lat: 40.4169,
    lon: -3.7035,
    h: 710,
    route: [
      { name: 'Puerta del Sol', lat: 40.4169, lon: -3.7035 },
      { name: 'Plaza Mayor', lat: 40.4155, lon: -3.7074 },
      { name: 'Palacio Real', lat: 40.418, lon: -3.7143 },
      { name: 'Templo de Debod', lat: 40.424, lon: -3.7178 },
      { name: 'Gran Vía', lat: 40.4203, lon: -3.7058 },
      { name: 'Cibeles', lat: 40.4193, lon: -3.6931 },
      { name: 'Puerta de Alcalá', lat: 40.42, lon: -3.6887 },
    ],
  },
  {
    id: 'paris',
    name: 'París',
    lat: 48.8606,
    lon: 2.3376,
    h: 80,
    route: [
      { name: 'Louvre', lat: 48.8606, lon: 2.3376 },
      { name: 'Notre-Dame', lat: 48.853, lon: 2.3499 },
      { name: 'Plaza de la Concordia', lat: 48.8656, lon: 2.3212 },
      { name: 'Arco del Triunfo', lat: 48.8738, lon: 2.295 },
      { name: 'Torre Eiffel', lat: 48.8584, lon: 2.2945 },
    ],
  },
  {
    id: 'nyc',
    name: 'Nueva York',
    lat: 40.758,
    lon: -73.9855,
    h: -15,
    route: [
      { name: 'Times Square', lat: 40.758, lon: -73.9855 },
      { name: 'Rockefeller Center', lat: 40.7587, lon: -73.9787 },
      { name: 'Central Park', lat: 40.7681, lon: -73.9819 },
      { name: 'Edificio Chrysler', lat: 40.7516, lon: -73.9755 },
      { name: 'Empire State', lat: 40.7484, lon: -73.9857 },
      { name: 'Flatiron', lat: 40.7411, lon: -73.9897 },
    ],
  },
  {
    id: 'rome',
    name: 'Roma',
    lat: 41.8946,
    lon: 12.4831,
    h: 70,
    route: [
      { name: 'Coliseo', lat: 41.8902, lon: 12.4922 },
      { name: 'Foro Romano', lat: 41.8925, lon: 12.4853 },
      { name: 'Altar de la Patria', lat: 41.8946, lon: 12.4831 },
      { name: 'Panteón', lat: 41.8986, lon: 12.4769 },
      { name: 'Plaza Navona', lat: 41.8992, lon: 12.4731 },
      { name: 'San Pedro', lat: 41.9022, lon: 12.4539 },
    ],
  },
];

export const cityOf = (id: string): City | null => CITIES.find((c) => c.id === id) ?? null;

const RE = 6371000, K = Math.PI / 180;

/** De grados a metros alrededor de un punto (aproximado, de sobra para unas decenas de kilómetros): x, oeste; z, norte. */
export function toLocal(c: { lat: number; lon: number }, lat: number, lon: number, out: { x: number; z: number }): { x: number; z: number } {
  out.x = -(lon - c.lon) * K * RE * Math.cos(c.lat * K);
  out.z = (lat - c.lat) * K * RE;
  return out;
}

/**
 * Los números del vuelo sobre el mapa.
 * - El viraje: lo que tarda el ladeo en seguir a lo que te escoras (s: la inercia), lo que vira con el ladeo entero (rad/s) y
 *   lo que se ladea el horizonte entonces (rad: unos 9°).
 * - La altura, con la flexión entera (pedido del usuario: estirar los brazos, subir; al suelo, el picado): lo alto que va la
 *   cabeza entre el suelo (`low`, m: el pecho abajo) y arriba de la plancha, de 0 a 1; por encima de `upFrom` subes (del todo
 *   en `upFull`), entre `downFrom` y `upFrom` vuelas recto (la media flexión) y por debajo bajas (del todo en `downFull`: el
 *   picado). Lo que subes y bajas con el mando entero (m/s), lo que tarda en cogerlo (s), a la que empiezas sobre el suelo
 *   (m), lo cerca que se puede pasar del suelo o de un tejado (m: el vuelo rasante), desde qué altura todo va más deprisa en
 *   proporción (m) y el techo (m: el espacio, bien lejos). «Arriba de la plancha» se afina solo (`topUp` s para subir a donde
 *   llegues, `topDown` m/s para bajar) dentro de `topSpan` m de la calibrada.
 * - La marcha, acumulativa (pedido del usuario): cada impulso adelante sube una marcha (`gearMax` como mucho) y se mantiene;
 *   echado adelante y aguantando, sube poco a poco (`hold` marchas/s); echado atrás, frena (`brake` marchas/s con el todo,
 *   desde `brakeFrom` m y del todo en `brakeFull` m). Cada marcha, `gear` m/s; lo que tarda en cogerla (s), lo que crece con la
 *   altura (exponente) y lo que añade el picado (× con el todo).
 * - Los aros: su radio (m), lo que se perdona (m), lo que su borde de abajo pasa por encima de lo más alto que haya debajo
 *   (m), su altura sobre el suelo sin medir (m) y de dónde empiezas (m antes del primero).
 * - Las paredes: lo que se mira por delante (s de vuelo y, como poco, m) y a cuánto te paras (m).
 * - El ancla: a cuánto del punto del mapa se vuelve a anclar (m: la Tierra es redonda).
 */
// (pedido del usuario con las flexiones: «reducir al menos un 50 % la inercia… dificulta mucho el vuelo» y costaba hacer
// rasantes y subidas bruscas: las inercias, a la mitad; subir y bajar, el doble de rápido y con zonas más anchas; y la
// flexión de golpe, `jolt`. El parapente de Barras, con su mando, sigue con las de antes: `slowK`)
export const MAP = {
  bankTau: 0.35, turn: 0.5, roll: 0.16,
  low: 0.17, upFrom: 0.84, upFull: 0.94, downFrom: 0.6, downFull: 0.25, topUp: 0.6, topDown: 0.002, topSpan: 0.15,
  alt0: 260, floor: 7, climb: 36, sink: 90, vsTau: 0.35, scaleAlt: 260, altMax: 3e6,
  gear: 40, gear0: 1, gearMax: 8, hold: 0.6, brake: 1.4, brakeFrom: 0.07, brakeFull: 0.18, speedTau: 0.6, scalePow: 0.92, diveK: 0.6,
  /** El parapente de Barras (su mando, `MapIn.ctl`): sus inercias y sus subidas y bajadas, × las de arriba (las de antes). */
  slowK: 2, ctlRate: 0.5,
  /** La flexión de golpe (subir o dejarte caer, en un momento): lo deprisa que tiene que ir la cabeza (veces la flexión
   * entera por segundo: una flexión normal va a 1,2; una explosiva, a 3), lo que sube o baja el vuelo (m, × lo deprisa que va
   * todo por la altura), en cuánto (s) y la espera hasta la siguiente (s). */
  joltV: 2.5, jolt: 30, joltT: 0.8, joltCool: 1,
  /** Lo que hay que aguantar echado atrás para frenar (s; pedido del usuario: el retroceso para coger impulso frenaba). La
   * subida de golpe es la flexión explosiva de la Travesía (`MapIn.pop`: se aprende de tus flexiones y la mide el asistente
   * de calibración; desde la mitad de la flexión no se llegaba a `joltV`: «hago la flexión desde la mitad del recorrido hacia
   * arriba de forma brusca y no subo»). Dejarse caer sigue pidiendo `joltV`. */
  brakeHold: 0.8,
  ringR: 40, slack: 14, ringClear: 30, ringAgl: 150, startBack: 700,
  /** Los aros de un lugar cualquiera (pedido del usuario: «elementos que le den sentido al viaje libre»; elegida la ruta de
   * aros en cualquier sitio): a cuánto sale cada uno del anterior (m: tantas veces tu altura, entre estos dos), lo que se
   * tuerce (rad, como mucho), a cuánto se da por perdido y sale otro delante (× esa distancia) y sus puntos (más el premio
   * por llegar pronto: lo que quita cada segundo). */
  freeK: 1.6, freeMin: 350, freeMax: 4000, freeBend: 0.6, freeLost: 4, ringPts: 200, fastPts: 200, fastLoss: 5,
  /** Las frutas (elegidas por el usuario: hileras a ras de tejados que piden vuelos rasantes): cuántas por hilera, a cuánto
   * sale la hilera (s de vuelo por delante, entre estos m), lo que se separan (s de vuelo, entre estos m), su vaivén de lado
   * (m), lo que van por encima de lo que tienen debajo (m), lo cerca que hay que pasar (m), cada cuánto sale otra (s), lo que
   * llena cada una la energía, sus puntos y el turbo al llenarla (s y × la velocidad); a cuánto se dan por perdidas (m). */
  fruitN: 6, fruitAheadT: 8, fruitAhead: [250, 1500] as const, fruitGapT: 0.6, fruitGap: [18, 90] as const, fruitSway: 30,
  fruitUp: 14, fruitR: 11, fruitEvery: [18, 30] as const, fruitFill: 1 / 6, fruitPts: 50, turboT: 8, turboK: 1.6, fruitLost: 2500,
  /** Como un ave (de serie en flexiones: `plat/wing.ts`; todo × lo deprisa que va según la altura): lo bajo que va el pecho con
   * la flexión entera (como `low`…`upFull`), lo que sube un aletazo entero (m), lo que se baja planeando sin flexiones (m/s), lo
   * que devuelve el empujón de lo caído y su tope (m), lo que corre de más a buen ritmo (×) y lo que tarda en gastarse la
   * velocidad del picado (s) y, tras dejarte caer de golpe, lo que hay que quedarse abajo para el picado brusco (s). */
  wingLow: 0.32, wingBeat: 42, wingGlide: 2.5, wingStore: 0.65, wingMax: 160, wingTau: 0.25, wingSpeed: 0.45, wingCoast: 2.2, wingFall: 0.35,
  aheadT: 1.3, aheadMin: 30, stopAt: 10,
  reanchor: 25000,
} as const;

/** Lo que manda el cuerpo en cada fotograma. */
export interface MapIn {
  /** Si mandas (jugando y en plancha): si no, el vuelo se queda quieto en el aire. */
  live: boolean;
  /** Lo que te escoras (de −1 a 1, + derecha). */
  steer: number;
  /** La altura de la cabeza (m) y la de arriba de la plancha, calibrada (m). */
  head: number;
  ref: number;
  /** Lo que te has echado adelante (+) o atrás (−) respecto a como sueles estar (m) y si has dado un impulso adelante. */
  lean: number;
  kick: boolean;
  /** Una flexión explosiva (la subida brusca) y el freno medido por el asistente: desde cuánto atrás (m) y aguantándolo
   * cuánto (s) (sin ellos, los de serie). */
  pop?: boolean;
  /** Como un ave: planear, aletazos y picado aguantando abajo (si no, el mando de media flexión), y la fuerza del aletazo (×). */
  wing?: boolean;
  flapK?: number;
  brakeOn?: number;
  brakeHold?: number;
  /** Con otro mando (el parapente de Barras: `para.ts`), lo que sube o baja (−1 a 1) y la marcha, ya decididos: entonces no
   * cuentan la flexión ni la cabeza adelante y atrás. */
  ctl?: { climb: number; gear: number; dive?: number; raw?: boolean } | null;
  /** De pie (`stand-pilot.ts`), con `ctl.raw` (sus inercias, las de la flexión): el picado (de 0 a 1) va en `ctl.dive`, y una
   * subida brusca (× `MAP.jolt`: el salto, 1; el cohete del burpee, más) en `jolt`. */
  jolt?: number;
}

export class MapFlight {
  /** El ancla (grados): el punto del mapa en el origen. */
  readonly anchor = { lat: 0, lon: 0 };
  /** Dónde vas (m: x oeste, z norte), a qué altura (m, la del mapa: sobre su elipsoide), hacia dónde (rad: 0 hacia −z;
   * + a la izquierda), el ladeo (de −1 a 1, + a la derecha) y las velocidades (m/s: de avance y de subida). */
  x = 0;
  z = 0;
  alt = 0;
  heading = 0;
  bank = 0;
  speed = 0;
  vs = 0;
  /** La marcha (acumulativa: cada impulso, una más; se mantiene hasta que frenes), lo que subes (+) o bajas (−) con la
   * flexión (de −1 a 1), lo que picas (de 0 a 1) y arriba de la plancha, afinado (m; NaN: la calibrada). */
  gear: number = MAP.gear0;
  climb = 0;
  dive = 0;
  top = NaN;
  /** Desde que te dejaste caer de golpe (s; −1, no). */
  private fellT = -1;
  /** El aletazo (como un ave) y los metros que da. */
  readonly wing = new Wing();
  private readonly air = new Lift();
  private readonly airK = { beat: 0, sink: 0, store: MAP.wingStore as number, max: 0, tau: MAP.wingTau as number, can: 1 };
  private nF = NaN;
  /** La flexión de golpe: lo deprisa que va la cabeza (flexiones enteras por segundo, suavizado), lo que lleva el golpe (s;
   * −1, ninguno), lo que mueve (m; −, abajo), la espera y el de este fotograma (+1 sube, −1 baja; 0, ninguno). */
  private nL = NaN;
  private nV = 0;
  private joltAt = -1;
  private joltD = 0;
  private joltCd = 0;
  jolted = 0;
  /** Lo que llevas echado atrás (s: frena aguantándolo `brakeHold`) y si ya frena (para decirlo en el suelo). */
  private backT = 0;
  braking = false;
  /** La altura sobre el suelo a la que empiezas (m) y si ya estás puesto sobre el suelo de verdad (al medirlo la primera vez). */
  startAgl: number = MAP.alt0;
  placed = false;
  /** Lo que hay debajo de ti (m, la altura de su superficie: la calle o el tejado; lo pone quien pinta el mapa) y lo libre
   * que queda por delante (m; Infinity: nada a la vista). */
  ground = 0;
  ahead = Infinity;
  /** Lo volado (m). */
  flown = 0;
  /** El aro que viene (su número en la ruta) y los pasados. */
  next = 0;
  got = 0;
  readonly rings: { x: number; z: number }[] = [];
  /** Un lugar cualquiera: sus aros salen solos, uno tras otro por delante (`MAP.free*`); y lo que llevas desde el último. */
  readonly free: boolean;
  private ringClock = 0;
  /** Los puntos del último aro pasado (con su premio por llegar pronto). */
  lastPts = 0;
  /** Las frutas (con `fruity`: en la Travesía; en el parapente, no): la hilera (y, su altura: NaN, sin medir), la energía (de 0
   * a 1), lo que le queda al turbo (s) y lo que ha pasado en este fotograma. */
  fruity = false;
  readonly fruits: { x: number; z: number; y: number; on: boolean }[] = [];
  energy = 0;
  turboT = 0;
  private fruitT = 8;
  readonly ev = { fruit: 0, turbo: false, row: false };
  /** La altura del centro de cada aro (m; NaN: sin medir, la del suelo de la ciudad más `ringAgl`). */
  readonly ringY: number[] = [];
  /** Hacia dónde queda el aro que viene (lo rellena `toNext`, sin crear nada en cada fotograma). */
  readonly toward = { bearing: 0, dist: 0, dy: 0 };

  /** `game`: con el juego del vuelo libre (la Travesía: aros también en un lugar cualquiera y frutas; en el parapente, no). */
  constructor(readonly city: City, private readonly rnd: () => number = Math.random, game = false) {
    this.anchor.lat = city.lat;
    this.anchor.lon = city.lon;
    this.free = game && !city.route.length;
    this.fruity = game;
    for (let i = 0; i < (this.free ? 2 : city.route.length); i++) {
      this.rings.push({ x: 0, z: 0 });
      this.ringY.push(NaN);
    }
    for (let i = 0; i < MAP.fruitN; i++) this.fruits.push({ x: 0, z: 0, y: NaN, on: false });
    this.place();
    this.restart();
  }

  /** Los aros, respecto al ancla. */
  private place(): void {
    if (this.free) return; // (los de un lugar cualquiera ya van respecto a él)
    const R = this.city.route;
    for (let i = 0; i < R.length; i++) toLocal(this.anchor, R[i].lat, R[i].lon, this.rings[i]);
  }

  /** Al principio de la ruta: un poco antes del primer aro, mirando hacia él, a la altura de salida. */
  restart(): void {
    if (this.rings.length && !this.free) {
      const a = this.rings[0], b = this.rings[1 % this.rings.length];
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      this.x = a.x - (dx / L) * MAP.startBack;
      this.z = a.z - (dz / L) * MAP.startBack;
      this.heading = headingTo(this.x, this.z, a.x, a.z);
    } else {
      // (un lugar sin ruta: encima de él, mirando al norte; sus aros, por delante)
      this.x = this.z = 0;
      this.heading = Math.PI;
    }
    this.placed = false;
    this.ground = this.city.h;
    this.alt = this.city.h + MAP.alt0;
    this.bank = this.speed = this.vs = this.flown = this.climb = this.dive = 0;
    this.gear = MAP.gear0;
    this.top = this.nF = this.nL = NaN;
    this.nV = this.joltCd = this.jolted = this.backT = 0;
    this.joltAt = -1;
    this.ahead = Infinity;
    this.next = 0;
    this.got = this.lastPts = this.ringClock = 0;
    this.energy = this.turboT = 0;
    this.fruitT = 8;
    for (const f of this.fruits) f.on = false;
    if (this.free) this.seedRings();
  }

  /** A cuánto sale un aro del anterior en un lugar cualquiera (m: más lejos cuanto más alto vas). */
  get freeD(): number {
    return Math.min(MAP.freeMax, Math.max(MAP.freeMin, (Number.isFinite(this.agl) ? this.agl : MAP.alt0) * MAP.freeK));
  }
  // un aro a `d` m de (x, z) hacia `dir` (rad), algo torcido
  private ringFrom(x: number, z: number, dir: number, out: { x: number; z: number }): void {
    const a = dir + (this.rnd() * 2 - 1) * MAP.freeBend, d = this.freeD * (0.8 + 0.4 * this.rnd());
    out.x = x - Math.sin(a) * d;
    out.z = z - Math.cos(a) * d;
  }
  /** Los dos aros que vienen, por delante de ti (en un lugar cualquiera). */
  private seedRings(): void {
    const [a, b] = this.rings;
    this.ringFrom(this.x, this.z, this.heading, a);
    this.ringFrom(a.x, a.z, headingTo(this.x, this.z, a.x, a.z), b);
    this.ringY[0] = this.ringY[1] = NaN;
    this.ringClock = 0;
  }

  /** La altura sobre lo que tienes debajo (m). */
  get agl(): number {
    return this.alt - this.ground;
  }
  /** Cuánto más deprisa va todo por la altura (1 hasta `scaleAlt`; luego, en proporción). */
  get scale(): number {
    return Math.max(1, this.agl / MAP.scaleAlt);
  }
  /** Lo que hay debajo (m, medido en el mapa). La primera vez, te pone a tu altura de salida sobre ese suelo (el de verdad:
   * el de una ciudad se sabe más o menos; el de un lugar cualquiera, no). */
  setGround(g: number): void {
    this.ground = g;
    if (this.placed) return;
    this.placed = true;
    this.alt = g + this.startAgl;
    this.vs = 0;
  }

  /** Dónde estás (grados), en `out`. */
  where(out: { lat: number; lon: number }): { lat: number; lon: number } {
    out.lat = this.anchor.lat + this.z / RE / K;
    out.lon = this.anchor.lon - this.x / (RE * Math.cos(this.anchor.lat * K)) / K;
    return out;
  }

  /** La altura del centro del aro `i` (m). */
  ringAlt(i: number): number {
    const y = this.ringY[i];
    return Number.isNaN(y) ? (this.free ? this.ground : this.city.h) + MAP.ringAgl : y;
  }

  /** Lo que mandan la flexión (subir, recto, bajar, el picado) y la cabeza adelante y atrás (la marcha). */
  private pilot(dt: number, I: MapIn): void {
    const c01 = (v: number): number => Math.max(0, Math.min(1, v));
    // arriba de la plancha: la calibrada, afinada con lo que llegas de verdad (sube enseguida, baja muy despacio)
    if (Number.isNaN(this.top)) this.top = I.ref;
    const hi = Math.min(I.head, I.ref + MAP.topSpan);
    if (hi > this.top) this.top += (hi - this.top) * Math.min(1, dt / MAP.topUp);
    else this.top = Math.max(I.ref - MAP.topSpan, this.top - MAP.topDown * dt);
    // lo alto que vas en la flexión (0, el pecho en el suelo; 1, los brazos estirados), suavizado
    const n = (I.head - MAP.low) / Math.max(0.2, this.top - MAP.low);
    this.nF = Number.isNaN(this.nF) ? n : this.nF + (n - this.nF) * Math.min(1, dt / 0.06);
    // la flexión de golpe: subir de golpe, una subida brusca; dejarte caer de golpe, un picado
    if (!Number.isNaN(this.nL)) this.nV += ((n - this.nL) / dt - this.nV) * Math.min(1, dt / 0.05);
    this.nL = n;
    // (como un ave, dejarte caer de golpe cuenta si te quedas abajo: al bajar deprisa en una flexión seguida, no)
    let drop = this.nV < -MAP.joltV;
    if (I.wing) {
      if (drop) this.fellT = 0;
      else if (this.fellT >= 0) this.fellT = this.wing.pushing || this.fellT > 1 ? -1 : this.fellT + dt;
      drop = this.fellT > MAP.wingFall && this.wing.d > 0.7;
      if (drop) this.fellT = -1;
    }
    if (this.joltCd <= 0 && this.joltAt < 0 && (I.pop || drop)) {
      this.jolted = drop ? -1 : 1;
      this.joltD = this.jolted * MAP.jolt * this.scale;
      this.joltAt = 0;
      this.joltCd = MAP.joltCool;
    }
    const up = c01((this.nF - MAP.upFrom) / (MAP.upFull - MAP.upFrom)), down = c01((MAP.downFrom - this.nF) / (MAP.downFrom - MAP.downFull));
    if (I.wing) {
      this.wing.step(dt, (MAP.upFull - this.nF) / (MAP.upFull - MAP.wingLow));
      this.dive = this.wing.dive;
    } else {
      this.climb = up > 0 ? up : -down;
      this.dive = c01((down - 0.6) / 0.4);
    }
    // la marcha: cada impulso, una más; adelante y aguantando, sube poco a poco; atrás, frena; si no, se mantiene
    // (echado atrás, frena solo aguantándolo: el retroceso para coger impulso, no)
    const bOn = I.brakeOn ?? MAP.brakeFrom, bFull = bOn + (MAP.brakeFull - MAP.brakeFrom);
    this.backT = I.lean < -bOn && !I.kick ? this.backT + dt : 0;
    if (I.kick) this.gear += 1;
    else if (I.lean > MAP.brakeFrom) this.gear += MAP.hold * c01((I.lean - MAP.brakeFrom) / 0.1) * dt;
    else if (this.backT >= (I.brakeHold ?? MAP.brakeHold)) this.gear -= MAP.brake * c01((-I.lean - bOn) / (bFull - bOn)) * dt;
    this.braking = this.backT >= (I.brakeHold ?? MAP.brakeHold);
    this.gear = Math.max(0, Math.min(MAP.gearMax, this.gear));
  }

  /** Un fotograma: el ladeo y el viraje, la altura y la marcha, con su inercia; el suelo sostiene y la pared frena. */
  step(dt: number, I: MapIn): void {
    if (dt <= 0) return;
    const c = (v: number): number => Math.max(-1, Math.min(1, v));
    this.jolted = 0;
    this.joltCd = Math.max(0, this.joltCd - dt);
    // (las inercias: con el mando del parapente, las de antes)
    const slow = !!I.ctl && !I.ctl.raw, k = slow ? MAP.slowK : 1, r = slow ? MAP.ctlRate : 1;
    if (I.live && I.ctl) {
      this.climb = c(I.ctl.climb);
      this.dive = Math.max(0, Math.min(1, I.ctl.dive ?? 0));
      this.gear = Math.max(0, Math.min(MAP.gearMax, I.ctl.gear));
      // (de pie, el salto y el cohete: una subida brusca, como la flexión de golpe)
      if (I.jolt && this.joltAt < 0) {
        this.jolted = 1;
        this.joltD = I.jolt * MAP.jolt * this.scale;
        this.joltAt = 0;
        this.joltCd = MAP.joltCool;
      }
    } else if (I.live) this.pilot(dt, I);
    else this.climb = this.dive = 0;
    // el ladeo sigue a lo que te escoras, con su inercia: entra y sale del viraje suave (antes viraba en seco)
    this.bank += ((I.live ? c(I.steer) : 0) - this.bank) * (1 - Math.exp(-dt / (MAP.bankTau * k)));
    this.heading -= MAP.turn * this.bank * dt; // (ladeado a la derecha, viras a la derecha)
    const f = this.scale, cl = this.climb;
    const bird = !!I.wing && I.live && !I.ctl, W = this.wing;
    if (bird) {
      // como un ave: los aletazos suben, planeando se baja muy despacio y aguantar abajo es el picado
      const K = this.airK;
      K.beat = MAP.wingBeat * (I.flapK ?? 1) * f;
      K.sink = MAP.sink * f;
      K.max = MAP.wingMax * f;
      K.can = this.alt > this.ground + MAP.floor + 0.5 ? 1 : 0;
      const dy = this.air.step(dt, W, K) - (W.sink > 0 || W.pushing ? 0 : MAP.wingGlide * f * (1 - W.power) * dt);
      this.vs = dy / dt;
      this.alt = Math.min(MAP.altMax, this.alt + dy);
      this.climb = c(this.vs / ((this.vs > 0 ? MAP.climb : MAP.sink) * f)); // (lo que se dice y se ve: subes, bajas)
    } else {
      this.air.reset();
      if (!I.live) W.reset();
      this.vs += ((cl > 0 ? MAP.climb : MAP.sink) * r * cl * f - this.vs) * (1 - Math.exp(-dt / (MAP.vsTau * k)));
      this.alt = Math.min(MAP.altMax, this.alt + this.vs * dt);
    }
    // la flexión de golpe: de golpe, pero arrancando y frenando suave (sin tirones que mareen)
    if (this.joltAt >= 0) {
      const ease = (u: number): number => u * u * (3 - 2 * u), a = this.joltAt / MAP.joltT, b = Math.min(1, (this.joltAt + dt) / MAP.joltT);
      this.alt = Math.min(MAP.altMax, this.alt + this.joltD * (ease(b) - ease(a)));
      this.joltAt = b >= 1 ? -1 : this.joltAt + dt;
    }
    // el suelo (o el tejado) te sostiene: nunca más cerca que `floor`, y te sube suave si se te echa encima
    const low = this.ground + MAP.floor;
    if (this.alt < low) {
      this.alt += (low - this.alt) * Math.min(1, dt * 4);
      if (this.vs < 0) this.vs = 0;
    }
    // la marcha, con su inercia (y el picado la aviva); ante una pared, no más de lo que da tiempo a frenar (y a `stopAt`, parado)
    let want = I.live ? MAP.gear * this.gear * (1 + MAP.diveK * this.dive) * (bird ? 1 + MAP.wingSpeed * W.power : 1) * Math.pow(f, MAP.scalePow) * (this.turboT > 0 ? MAP.turboK : 1) : 0;
    const room = this.ahead - MAP.stopAt;
    // (como un ave, la velocidad del picado se gasta poco a poco al remontar; frenando, no)
    const coast = bird && want < this.speed && !this.braking && this.gear > 0 && room > this.speed * MAP.aheadT;
    if (room < want * MAP.aheadT) want = Math.max(0, room / MAP.aheadT);
    // (frenar, más vivo que acelerar; ante una pared, en seco)
    this.speed += (want - this.speed) * (1 - Math.exp(-dt / (coast ? MAP.wingCoast : want >= this.speed ? MAP.speedTau * k : room < this.speed * MAP.aheadT ? 0.25 : (MAP.speedTau * k) / 2)));
    if (room <= 0) this.speed = 0;
    const d = this.speed * dt;
    this.x += -Math.sin(this.heading) * d;
    this.z += -Math.cos(this.heading) * d;
    this.flown += d;
    if (Number.isFinite(this.ahead)) this.ahead -= d; // (hasta que se vuelva a mirar)
    this.ringClock += dt;
    // (un lugar cualquiera: si el aro que viene se ha quedado muy lejos, sale otro por delante)
    if (this.free && Math.hypot(this.rings[0].x - this.x, this.rings[0].z - this.z) > this.freeD * MAP.freeLost) this.seedRings();
    this.fruitStep(dt, I.live);
  }

  /** Las frutas: una hilera cada poco, por delante y a ras de lo que tengan debajo (la altura la mide quien pinta el mapa);
   * se cogen pasando cerca; cada una llena algo la energía y, llena, el turbo. */
  private fruitStep(dt: number, live: boolean): void {
    const E = this.ev;
    E.fruit = 0;
    E.turbo = E.row = false;
    this.turboT = Math.max(0, this.turboT - dt);
    if (!this.fruity) return;
    let any = false, far = true;
    for (const F of this.fruits) {
      if (!F.on) continue;
      any = true;
      const dh = Math.hypot(F.x - this.x, F.z - this.z);
      if (dh < MAP.fruitLost) far = false;
      if (Number.isNaN(F.y) || !live) continue;
      if (Math.hypot(dh, F.y - this.alt) < MAP.fruitR) {
        F.on = false;
        E.fruit++;
        this.energy += MAP.fruitFill;
        if (this.energy >= 1 - 1e-6) {
          this.energy = 0;
          this.turboT = MAP.turboT;
          E.turbo = true;
        }
      }
    }
    if (any && far) for (const F of this.fruits) F.on = false; // (la hilera, muy atrás: perdida)
    if (any && !far) return;
    this.fruitT -= dt;
    if (this.fruitT > 0 || !live) return;
    this.fruitT = MAP.fruitEvery[0] + (MAP.fruitEvery[1] - MAP.fruitEvery[0]) * this.rnd();
    // la hilera: por delante, algo torcida, en una curva suave
    const sp = Math.max(8, this.speed), dir = this.heading + (this.rnd() * 2 - 1) * 0.5;
    const s0 = Math.min(MAP.fruitAhead[1], Math.max(MAP.fruitAhead[0], sp * MAP.fruitAheadT)), gap = Math.min(MAP.fruitGap[1], Math.max(MAP.fruitGap[0], sp * MAP.fruitGapT));
    const fx = -Math.sin(dir), fz = -Math.cos(dir), ph = this.rnd() * 6.28;
    for (let i = 0; i < this.fruits.length; i++) {
      const F = this.fruits[i], s = s0 + i * gap, side = Math.sin(ph + i * 0.7) * MAP.fruitSway;
      F.x = this.x + fx * s - fz * side;
      F.z = this.z + fz * s + fx * side;
      F.y = NaN;
      F.on = true;
    }
    E.row = true;
  }

  /** ¿Has pasado por el aro que viene? (Por dentro: cerca de su centro, también en altura.) Pasado, el siguiente (y, al
   * acabar la ruta, vuelta a empezar por el primero). No hay aros fallados: el que viene espera. */
  judge(): boolean {
    if (!this.rings.length) return false;
    const r = this.rings[this.next];
    if (Math.hypot(r.x - this.x, r.z - this.z, this.ringAlt(this.next) - this.alt) > MAP.ringR + MAP.slack) return false;
    this.got++;
    // (sin prisa: el que viene espera; pero llegar pronto da más puntos)
    this.lastPts = MAP.ringPts + Math.max(0, Math.round(MAP.fastPts - MAP.fastLoss * this.ringClock));
    this.ringClock = 0;
    if (this.free) {
      // un lugar cualquiera: el siguiente pasa a ser el que viene y sale otro más allá, siguiendo el camino
      const [a, b] = this.rings, dir = headingTo(a.x, a.z, b.x, b.z);
      a.x = b.x;
      a.z = b.z;
      this.ringY[0] = this.ringY[1];
      this.ringFrom(a.x, a.z, dir, b);
      this.ringY[1] = NaN;
      return true;
    }
    this.next = (this.next + 1) % this.rings.length;
    return true;
  }

  /** Hacia dónde queda el aro que viene respecto a hacia dónde vas (rad: + a la izquierda), a cuánto (m) y cuánto más alto (m). */
  toNext(): { bearing: number; dist: number; dy: number } {
    if (!this.rings.length) {
      this.toward.bearing = this.toward.dist = this.toward.dy = 0;
      return this.toward;
    }
    const r = this.rings[this.next], h = headingTo(this.x, this.z, r.x, r.z);
    this.toward.bearing = wrap(h - this.heading);
    this.toward.dist = Math.hypot(r.x - this.x, r.z - this.z);
    this.toward.dy = this.ringAlt(this.next) - this.alt;
    return this.toward;
  }

  /**
   * La Tierra es redonda: lejos del ancla, el mapa se curva hacia abajo. Pasados `reanchor` m, el ancla se pone debajo de ti
   * (true: quien pinta el mapa lo recoloca ahí): tú, al origen; la altura, la de verdad sobre ese punto; los aros, respecto a
   * él (sus alturas, por medir otra vez).
   */
  reanchor(): boolean {
    const d = Math.hypot(this.x, this.z);
    if (d < MAP.reanchor) return false;
    const lat = this.anchor.lat + this.z / RE / K;
    this.anchor.lon += -this.x / (RE * Math.cos(this.anchor.lat * K)) / K;
    this.anchor.lat = Math.max(-89, Math.min(89, lat));
    const up = Math.hypot(RE + this.alt, d) - RE - this.alt; // (lo que el mapa se había hundido bajo ti)
    this.alt += up;
    this.ground += up;
    // (los aros y las frutas de un lugar cualquiera, respecto al ancla nueva)
    if (this.free) for (const r of this.rings) (r.x -= this.x), (r.z -= this.z);
    for (const F of this.fruits) (F.x -= this.x), (F.z -= this.z), (F.y = NaN);
    this.x = this.z = 0;
    this.place();
    this.ringY.fill(NaN);
    this.ahead = Infinity;
    return true;
  }
}

/** El rumbo de (x, z) a (tx, tz) (rad: 0 hacia −z; + hacia la izquierda, −x). */
export function headingTo(x: number, z: number, tx: number, tz: number): number {
  return Math.atan2(-(tx - x), -(tz - z));
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
