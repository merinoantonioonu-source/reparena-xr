/**
 * Los retos de la batalla diminuta (RepArena XR): cada uno pide hacer la flexión de otra manera, y todos se leen de la altura de la cabeza,
 * sin nada que las gafas puedan confundir:
 *  - **el del casco** (un bicho con un cubo en la cabeza; en el cementerio, una calabaza): los disparos sueltos rebotan; hay que **aguantar
 *    abajo** hasta cargar ×2 (o darle tres veces: `HELM`, en src/combat/hatch.ts);
 *  - **el corro de setitas**: salen en fila de una trampilla y se te meten debajo del pecho; las chafas todas a la vez **bajando hondo**,
 *    hasta el aro dorado;
 *  - **la bomba**: sale de una trampilla con la mecha encendida y rueda hasta tus manos; **bajando a tiempo**, el golpe la devuelve;
 *  - **el ladrón dorado**: cruza corriendo de una trampilla a otra; hay que acabar **una flexión antes de que se meta**;
 *  - y el jefe, que además de saltarte a la cara tira bombas y, de un pisotón, manda una onda por el suelo: **hay que estar arriba** cuando
 *    pasa (`Surge`).
 * Lo que cuestan: los cubos van en la cola de siempre (como los de élite de las compuertas); el corro, la bomba y el ladrón no cuentan para
 * la oleada, que pide las mismas repeticiones. Ninguno da más daño: dan puntos. En coordenadas de la arena (delante, −Z). Lógica pura, sin
 * IWSDK (tests/unit/tiny-dares.test.ts).
 */
import { Vector3 } from 'three';
import { floorBoardKeep, floorDetour, RIM, RIM_Y } from './hatch.js';
import type { WaveSpec } from './waves.js';

export type Dare = 'cubs' | 'thief' | 'bomb';
/** Lo que los retos cuentan a la partida, que pone los puntos y los avisos: has bajado y un volador te ha pasado por encima (`dodge`), o te
 * han mordido (`bite`; 1, un volador); un casco, abollado o fuera (`dent`, `helm`); las setitas, chafadas (cuántas) o que te han mordido; la bomba, devuelta (`back`; `boom`, cuando
 * revienta entre ellos: 1, en el jefe) o en tus manos (`hands`); la onda del jefe, saltada o no; el ladrón, que se ha escapado; y el jefe,
 * que pide ayuda. */
export type DareTold = 'dodge' | 'bite' | 'dent' | 'helm' | 'cubs' | 'cubsBite' | 'back' | 'boom' | 'hands' | 'surge' | 'surgeHit' | 'gone' | 'call';

/** El terremoto (tres perfectas seguidas): por cuánto va el golpe de la flexión. */
export const QUAKE_K = 1.7;
/** Los puntos de cada reto. */
export const DARE_PTS = { bucket: 150, cub: 60, cubsAll: 200, bomb: 300, bossBomb: 500, surge: 150, dodge: 100, quake: 250 } as const;

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** De la cola de la oleada `i` (desde 0), a quién se le pone un cubo: ninguno en la primera (salvo en los rangos altos); luego uno o dos,
 * separados y nunca el primero en salir ni el jefe. */
export function bucketWave(list: WaveSpec[], E: { i: number; rank: number; ground: (kind: string) => boolean; rnd: () => number }): number {
  const want = Math.min((E.i < 1 ? 0 : 1) + (E.i >= 2 ? 1 : 0) + (E.rank >= 4 ? 1 : 0), Math.floor(list.length / 4));
  const ok: number[] = [];
  for (let j = 1; j < list.length; j++) if (!list[j].elite && E.ground(list[j].kind)) ok.push(j);
  let n = 0;
  while (n < want && ok.length) {
    const j = ok.splice(Math.floor(E.rnd() * ok.length), 1)[0];
    if (list[j - 1]?.elite || list[j + 1]?.elite) continue; // (nunca dos seguidos)
    list[j].elite = 'bucket';
    n++;
  }
  return n;
}

/** Lo que se lleva el jefe de su oleada (casi la mitad) y, como mucho, cuántos disparos: con menos caía en diez segundos, sin que diera tiempo a
 * verle las mañas. */
export const BOSS_SHARE = { k: 0.45, max: 14 } as const;
/** El jefe, el último de la cola, se queda con la resistencia de los que saldrían justo antes que él: la oleada pide las mismas repeticiones. */
export function bossWave(list: WaveSpec[]): void {
  const b = list[list.length - 1];
  if (!b) return;
  let sum = 0;
  for (const w of list) sum += w.hp;
  const want = Math.min(BOSS_SHARE.max, Math.round(sum * BOSS_SHARE.k));
  while (b.hp < want && list.length > 3) b.hp += list.splice(list.length - 2, 1)[0].hp;
}

export interface PlannedDare {
  kind: Dare;
  /** Cuándo: la parte de las repeticiones de la oleada que llevas hechas (0 a 1). */
  at: number;
}
/** Los que puede haber en cada ejercicio: el corro, solo en flexiones (en la plancha con un brazo no se baja); en el inchworm vas y vienes. */
export const DARES_OF: Record<string, readonly Dare[]> = { pushup: ['cubs', 'thief', 'bomb'], plank1: ['thief', 'bomb'] };

/** Los retos de la oleada `i`: uno en la primera, dos en las demás y tres desde la cuarta o con rango alto; repartidos, y sin repetir el
 * último (`last`) mientras haya otro. Con jefe, uno antes de que salga. */
export function darePlan(E: { i: number; rank: number; bossWave: boolean; ex: string; last: Dare | ''; rnd: () => number }): PlannedDare[] {
  const pool = DARES_OF[E.ex] ?? [];
  if (!pool.length) return [];
  const n = E.bossWave || E.i < 1 ? 1 : E.i >= 3 || E.rank >= 4 ? 3 : 2, out: PlannedDare[] = [];
  let last = E.last, bag: Dare[] = [];
  for (let k = 0; k < n; k++) {
    if (!bag.length) bag = [...pool];
    const can = bag.filter((d) => d !== last), from = can.length ? can : pool.filter((d) => d !== last), kind = from[Math.floor(E.rnd() * from.length)] ?? bag[0];
    bag = bag.filter((d) => d !== kind);
    last = kind;
    out.push({ kind, at: (E.bossWave ? 0.3 : (k + 0.8) / (n + 0.7)) + (E.rnd() - 0.5) * 0.08 });
  }
  return out;
}

// ---------------------------------------------------------------- la bomba

export const BOMB = {
  /** Su radio (m), lo que arde la mecha desde que sale (s, de Recluta a General), lo que vuela y lo que tarda en volver (s). */
  r: 0.055,
  fuse: [4.2, 2.9] as const,
  fly: 0.62,
  back: 0.58,
  /** Dónde se queda: por delante de tu cara y a un lado (m), entre el aro de la perfecta y tu mano; y hasta dónde aturde al reventar de
   * vuelta. */
  ahead: 0.36,
  aside: 0.17,
  blast: 0.55,
};

/** La bomba: vuela desde la trampilla (o de la boca del jefe, que te la escupe), bota, rueda hasta tus manos y revienta; el golpe de tu flexión la
 * devuelve por el aire. */
export class Bomb {
  state: 'off' | 'fly' | 'roll' | 'back' = 'off';
  readonly pos = new Vector3();
  /** Lo que le queda de mecha (s) y lo que tenía. */
  fuse = 0;
  fuse0 = 1;
  /** Lo que ha rodado (rad) y hacia dónde va (rad). */
  roll = 0;
  yaw = 0;
  /** ¿La ha tirado el jefe? (vuelve hacia él) */
  boss = false;
  /** Lo que ha pasado en el último paso: un bote (la fuerza) y el reventón: de vuelta entre ellos, o en tus manos. */
  evBump = 0;
  evBoom: '' | 'back' | 'you' = '';
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly rest = new Vector3();
  private st = 0;
  private vy = 0;
  private v = 0;
  private up = 0.34;

  get on(): boolean {
    return this.state !== 'off';
  }
  /** Sale de `from` hacia tus manos (`HL`, tu cabeza), por el lado `side` (−1 o 1). `hard`, de 0 (Recluta) a 1 (General). */
  start(from: Vector3, HL: Vector3, side: number, hard: number, boss = false): void {
    this.state = 'fly';
    this.st = 0;
    this.boss = boss;
    this.fuse = this.fuse0 = lerp(BOMB.fuse[0], BOMB.fuse[1], hard);
    this.from.copy(from);
    this.up = boss ? 0.1 : 0.34; // (la del jefe, de la boca a tus manos: más alta, no se ve mirando al suelo)
    this.rest.set(HL.x + side * BOMB.aside, BOMB.r, HL.z - BOMB.ahead);
    // (cae un poco antes de donde se para, viniendo de donde viene, y el resto lo rueda)
    const dx = from.x - this.rest.x, dz = from.z - this.rest.z, l = Math.hypot(dx, dz) || 1, d = boss ? l * 0.15 : Math.min(0.3, l * 0.5);
    this.to.set(this.rest.x + (dx / l) * d, BOMB.r, this.rest.z + (dz / l) * d);
    this.pos.copy(from);
    this.yaw = Math.atan2(this.to.x - from.x, this.to.z - from.z);
    this.vy = this.v = 0;
  }
  off(): void {
    this.state = 'off';
  }
  private arc(u: number, h: number): void {
    this.pos.lerpVectors(this.from, this.to, u);
    this.pos.y += 4 * h * u * (1 - u);
  }
  step(dt: number): void {
    this.evBump = 0;
    this.evBoom = '';
    if (this.state === 'off') return;
    this.st += dt;
    if (this.state === 'back') {
      const u = clamp(this.st / BOMB.back, 0, 1);
      this.arc(u, this.boss ? 0.14 : 0.42);
      this.roll += dt * 16;
      if (u >= 1) {
        this.evBoom = 'back';
        this.state = 'off';
      }
      return;
    }
    this.fuse -= dt;
    if (this.state === 'fly') {
      const u = clamp(this.st / (this.boss ? 0.42 : BOMB.fly), 0, 1);
      this.arc(u, this.up);
      this.roll += dt * 11;
      if (u < 1) return;
      this.state = 'roll';
      this.vy = 0.85;
      this.v = 0.75;
      this.evBump = 1;
      return;
    }
    // rueda, botando cada vez menos, hasta pararse en su sitio
    const dx = this.rest.x - this.pos.x, dz = this.rest.z - this.pos.z, d = Math.hypot(dx, dz);
    this.v = Math.max(0.05, this.v * Math.exp(-dt * 1.6));
    const s = Math.min(d, this.v * dt * Math.min(1, 0.25 + d * 6));
    if (d > 1e-4) {
      this.pos.x += (dx / d) * s;
      this.pos.z += (dz / d) * s;
      this.yaw = Math.atan2(dx, dz);
      this.roll += s / BOMB.r;
    }
    if (d < 0.08) this.roll += (Math.round(this.roll / TAU) * TAU - this.roll) * Math.min(1, dt * 5); // (se para con la mecha hacia arriba)
    this.pos.y += this.vy * dt;
    this.vy -= 7.5 * dt;
    if (this.pos.y <= BOMB.r) {
      this.pos.y = BOMB.r;
      if (this.vy < -0.3) this.evBump = clamp(-this.vy, 0.2, 1);
      this.vy = this.vy < -0.3 ? -this.vy * 0.42 : 0;
    }
    if (this.fuse <= 0) {
      this.evBoom = 'you';
      this.state = 'off';
    }
  }
  /** El golpe de tu flexión en (x, z), con alcance `reach`: si la pilla en el suelo, sale por los aires hacia `to`. */
  tremor(x: number, z: number, reach: number, to: { x: number; y?: number; z: number }): boolean {
    if (this.state !== 'roll' || Math.hypot(this.pos.x - x, this.pos.z - z) > reach) return false;
    this.state = 'back';
    this.st = 0;
    this.from.copy(this.pos);
    this.to.set(to.x, Math.max(0.06, to.y ?? 0), to.z);
    this.yaw = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
    return true;
  }
}

// ---------------------------------------------------------------- el corro de setitas

export const CUBS = {
  /** Cuántas, su tamaño (respecto al de una seta), cada cuánto sale una (s) y lo que aguantan debajo antes de morderte (s, por rango). */
  n: 5,
  s: 0.52,
  every: 0.24,
  stay: [10, 6.5] as const,
  /** Dónde hacen el corro: por delante de la cara (m) y de qué radio. */
  ahead: 0.25,
  r: 0.085,
  /** Cada salto: lo que dura (s), lo que avanza (m) y lo alto que es (m). */
  hop: 0.25,
  step: 0.125,
  up: 0.045,
  /** Lo que se quedan chafadas (s). */
  flat: 0.85,
};
export interface Cub {
  /** ¿Está fuera? ¿Y ya no sale (se ha vuelto a meter, o no le dio tiempo a salir)? */
  on: boolean;
  gone: boolean;
  readonly pos: Vector3;
  yaw: number;
  /** El salto: por dónde va (0 a 1; −1, en el suelo) y lo aplastada que está (−) o estirada (+). */
  hop: number;
  k: number;
  /** Chafada: lo que lleva (s; −1, no). */
  flat: number;
}

/** El corro: salen en fila, van a saltos hasta debajo de tu cara, bailan en corro… y las chafas bajando hondo, o te muerden. */
export class Cubs {
  state: 'off' | 'come' | 'flat' | 'go' = 'off';
  readonly list: Cub[] = Array.from({ length: CUBS.n }, () => ({ on: false, gone: false, pos: new Vector3(), yaw: 0, hop: -1, k: 0, flat: -1 }));
  /** Cuántas han llegado debajo, y si ya están todas (bailan). */
  under = 0;
  /** Lo que ha pasado en el último paso: una sale o cae de un salto (cuál; −1, ninguna), una se chafa (cuál) y te muerden. */
  evHop = -1;
  evPop = -1;
  evBite = false;
  private readonly home = new Vector3();
  private readonly from = five();
  private readonly to = five();
  private readonly way = new Vector3();
  private t = 0;
  private waitT = 0;
  private stay = 8;
  private HL = new Vector3();

  get on(): boolean {
    return this.state !== 'off';
  }
  /** Salen de la trampilla (x, z). `hard`, de 0 a 1. */
  start(x: number, z: number, hard: number): void {
    this.state = 'come';
    this.home.set(x, 0, z);
    this.t = this.waitT = this.under = 0;
    this.stay = lerp(CUBS.stay[0], CUBS.stay[1], hard);
    for (const c of this.list) Object.assign(c, { on: false, gone: false, hop: -1, k: 0, flat: -1 });
  }
  off(): void {
    this.state = 'off';
    for (const c of this.list) c.on = false;
  }
  /** Su sitio en el corro. */
  spot(i: number, out: Vector3): Vector3 {
    const a = (i / CUBS.n) * TAU + Math.PI / 2;
    return out.set(this.HL.x + Math.cos(a) * CUBS.r * 1.25, 0, this.HL.z - CUBS.ahead - Math.sin(a) * CUBS.r);
  }

  step(dt: number, env: { HL: Vector3; board: boolean; play: boolean }): void {
    this.evHop = this.evPop = -1;
    this.evBite = false;
    if (this.state === 'off') return;
    this.HL.copy(env.HL);
    this.t += dt;
    if (this.state === 'flat') {
      let left = 0;
      this.list.forEach((c, i) => {
        if (!c.on) return;
        const was = c.flat;
        c.flat += dt;
        if (was < 0 && c.flat >= 0) {
          this.evPop = i;
          c.hop = -1;
          c.pos.y = 0;
        }
        c.k = c.flat < 0 ? c.k : -0.86 + 0.05 * Math.exp(-c.flat * 9) * Math.cos(c.flat * 50);
        if (c.flat > CUBS.flat) c.on = false;
        else left++;
      });
      if (!left) this.off();
      return;
    }
    const go = this.state === 'go';
    let here = 0, out = 0;
    this.list.forEach((c, i) => {
      if (!c.on) {
        if (go || c.gone || this.t < i * CUBS.every) return;
        // (salta fuera de la trampilla, por encima del brocal)
        c.on = true;
        const a = Math.atan2(this.HL.x - this.home.x, this.HL.z - this.home.z) + (i - 2) * 0.16;
        c.pos.copy(this.home);
        this.leap(i, this.home.x + Math.sin(a) * (RIM + 0.07), this.home.z + Math.cos(a) * (RIM + 0.07));
        this.evHop = i;
      }
      out++;
      const spot = go ? this.way.copy(this.home) : this.spot(i, this.way), d = Math.hypot(spot.x - c.pos.x, spot.z - c.pos.z);
      if (c.hop >= 0) {
        const near = d < 0.06 && !go; // (en el corro, botan en el sitio, más despacio)
        c.hop += dt / (near ? CUBS.hop * 1.35 : CUBS.hop);
        const u = Math.min(1, c.hop), f = this.from[i], g = this.to[i];
        c.pos.x = lerp(f.x, g.x, u);
        c.pos.z = lerp(f.z, g.z, u);
        c.pos.y = 4 * u * (1 - u) * (f.y > 0 ? 0.13 : near ? CUBS.up * 1.3 : CUBS.up);
        c.k = u < 0.2 ? -0.22 * (1 - u / 0.2) : 0.14 * Math.sin(u * Math.PI);
        if (c.hop < 1) return void (near && here++);
        c.hop = -1;
        c.k = -0.26;
        c.pos.y = 0;
        if (this.evHop < 0) this.evHop = i;
      }
      if (go && d < RIM + 0.1) {
        c.on = false; // (de cabeza a su trampilla)
        c.gone = true;
        return;
      }
      if (d < 0.05 && !go) here++;
      // (el siguiente salto, hacia su sitio rodeando el marcador; en el corro, en el sitio y por turnos)
      c.k += (0 - c.k) * Math.min(1, dt * 16);
      if (d < 0.05 && !go) {
        c.yaw = Math.atan2(this.HL.x - c.pos.x, this.HL.z + 0.05 - c.pos.z);
        if (Math.sin(this.t * 7.5 - i * 1.25) > 0.35) this.leap(i, spot.x, spot.z);
        return;
      }
      if (c.k < -0.06) return; // (se recoge antes de volver a saltar)
      const w = floorDetour(env.board, c.pos, spot, 0.05), wd = Math.hypot(w.x - c.pos.x, w.z - c.pos.z) || 1, s = Math.min(wd, CUBS.step);
      c.yaw = Math.atan2(w.x - c.pos.x, w.z - c.pos.z);
      this.leap(i, c.pos.x + ((w.x - c.pos.x) / wd) * s, c.pos.z + ((w.z - c.pos.z) / wd) * s);
      floorBoardKeep(env.board, this.to[i], 0.05); // (ni por la esquina del marcador)
    });
    this.under = here;
    if (go) {
      if (!out) this.off();
      return;
    }
    if (here >= CUBS.n && env.play) this.waitT += dt;
    if (this.waitT >= this.stay) {
      this.evBite = true;
      this.state = 'go';
    }
  }
  private leap(i: number, x: number, z: number): void {
    const c = this.list[i];
    this.from[i].set(c.pos.x, Math.hypot(c.pos.x - this.home.x, c.pos.z - this.home.z) < RIM ? RIM_Y : 0, c.pos.z);
    this.to[i].set(x, 0, z);
    c.hop = 0;
  }
  /** ¿Cuántas tienes debajo ahora? (las que se pueden chafar) */
  get reachable(): number {
    return this.state === 'come' ? this.under : 0;
  }
  /** Bajas hondo: las de debajo, chafadas una detrás de otra; las que aún venían, a correr. Devuelve cuántas. */
  squash(): number {
    if (this.state !== 'come' || !this.under) return 0;
    let n = 0;
    this.list.forEach((c, i) => {
      if (!c.on) {
        c.gone = true;
        return;
      }
      const spot = this.spot(i, this.way);
      if (Math.hypot(spot.x - c.pos.x, spot.z - c.pos.z) < 0.16) c.flat = -0.055 * n++ - 1e-4;
      else c.on = false;
    });
    if (!n) return 0;
    this.state = 'flat';
    return n;
  }
  /** Se van (se acaba la oleada). */
  flee(): void {
    if (this.state === 'come') this.state = 'go';
  }
}
function five(): Vector3[] {
  return Array.from({ length: CUBS.n }, () => new Vector3());
}

// ---------------------------------------------------------------- la onda del pisotón del jefe

/** Lo deprisa que corre (m/s), lo que tiene que haber bajado la cabeza para que te pille (parte de la flexión) y hasta dónde llega (m). */
export const SURGE = { v: 0.85, low: 0.45, reach: 1.25 };
/** La onda que manda el jefe por el suelo: hay que estar arriba cuando pasa. */
export class Surge {
  on = false;
  r = 0;
  readonly at = new Vector3();
  /** Ha llegado a ti en este paso. */
  evReach = false;
  private done = false;
  start(x: number, z: number): void {
    this.on = true;
    this.done = false;
    this.r = 0.1;
    this.at.set(x, 0, z);
  }
  off(): void {
    this.on = false;
  }
  step(dt: number, HL: Vector3): void {
    this.evReach = false;
    if (!this.on) return;
    this.r += SURGE.v * dt;
    if (!this.done && this.r >= Math.hypot(HL.x - this.at.x, HL.z - 0.1 - this.at.z)) this.done = this.evReach = true;
    if (this.r > SURGE.reach) this.on = false;
  }
}
