/**
 * La batalla diminuta bajo tu cara (flexiones, plancha con un brazo e inchworm): los bichos de las trampillas (cangrejo, seta y calavera,
 * de unos 20 cm; el jefe, 2,4 veces más) y lo que tienen en la cabeza. Tú eres el gigante (pedido del usuario: «mejores… el realismo de
 * los movimientos de los enemigos»):
 *  - salen asomando los ojos bajo la reja, miran a un lado y a otro, y saltan fuera por encima del brocal;
 *  - cada uno llega con su paso (src/combat/hatch-gait.ts) a un puesto a tu alrededor, a la hora que toca («Tiempo llegada»);
 *  - esperan su turno: van y vienen sin quitarte ojo, te provocan, amagan; ataca uno cada vez (`Turns`), con su aviso: coge carrerilla, se
 *    alza temblando y te salta a la cara;
 *  - y te tienen miedo: se encogen cuando bajas, **el golpe de cada flexión los hace saltar del suelo** y a los de cerca los tumba un
 *    momento —al que iba a atacarte, le quita el ataque— (`tremor`); el que ve caer a otro a su lado, recula;
 *  - un disparo los echa atrás de un brinco y, si es el último, salen volando dando vueltas.
 * Con los retos (src/combat/tiny-dares.ts): el que lleva **casco** (los disparos sueltos rebotan), el **ladrón dorado**, que cruza corriendo
 * bajo tu cara de una trampilla a otra, y las mañas del **jefe**, que además de saltarte a la cara tira bombas y da pisotones.
 * Rodean el marcador tumbado en el suelo y los brocales, y no se pisan. En coordenadas de la arena (delante es −Z; tu cabeza, HL). Lógica
 * pura, sin IWSDK (tests/unit/hatch-foe.test.ts y hatch-slap.test.ts).
 */
import { Vector3 } from 'three';
import { Temper } from './drama.js';
import { gaitOf, SKULL_Y, type Gait, type Mover } from './hatch-gait.js';

/** Las trampillas: dos delante, detrás del marcador, y dos a los lados, donde se ven sin girar la cabeza (a 45°). En la plancha con un
 * brazo (`HATCH_SIDE`), más abiertas: atacan por el costado. */
export const HATCH_POS: [number, number][] = [[-0.75, -1.85], [0.75, -1.85], [-1.27, -1.25], [1.27, -1.25]];
export const HATCH_SIDE: [number, number][] = [[-0.95, -1.8], [0.95, -1.8], [-1.45, -1.25], [1.45, -1.25]];
/** Lo que ocupa el brocal de cada una (m de radio) y lo alto que es. */
export const RIM = 0.235, RIM_Y = 0.045;
/** El marcador tumbado en el suelo (76 × 33 cm, centrado 95 cm por delante): sólido para ellos. */
export const FLOORB = { hw: 0.4, z0: -1.13, z1: -0.77 };
/** Lo que se frenan los empujones. */
const SHOVE_K = 7;
/** El manotazo (pedido del usuario, en la plancha con un brazo): la mano tiene que llegar de verdad al bicho (a menos de su radio y
 * `SLAP_R` m de su centro) y como un golpe, no rozándolo: a `SLAP_V` m/s como poco y hacia él (o de arriba abajo, encima). Lo aleja
 * `SLAP_PUSH` m y le quita el ataque; cada bicho, uno cada `SLAP_CD` s. */
export const SLAP_R = 0.07, SLAP_V = 1.1, SLAP_PUSH = 0.35, SLAP_CD = 0.4;

export const TINY = {
  /** Lo que se asoma antes de salir y lo que dura el salto fuera (s). */
  peek: [0.45, 0.85] as const,
  leap: 0.36,
  /** El aviso antes de saltarte a la cara (s, de Recluta a General) y el salto. */
  rear: [1.2, 0.75] as const,
  lunge: 0.24,
  /** De un ataque al siguiente (s, de Recluta a General); con más delante, más seguidos. */
  gap: [3.4, 1.7] as const,
  /** Hasta dónde llega el golpe de tu flexión en el suelo (m, desde debajo de la cara) y lo que los deja tumbados (s). */
  reach: 0.72,
  stun: [1.05, 1.5] as const,
  /** La gravedad de los que vuelan por los aires (m/s²: la de verdad, algo más floja, que se vea el vuelo). */
  g: 7.5,
};
/** Dónde esperan, de más a menos a la vista (x, z), y desde dónde te saltan (a tantos metros de la cara, por el suelo). */
export const POSTS: [number, number][] = [[-0.19, -0.48], [0.19, -0.48], [-0.43, -0.53], [0.43, -0.53], [-0.64, -0.42], [0.64, -0.42], [-0.62, -0.78], [0.62, -0.78], [-0.88, -0.6], [0.88, -0.6]];
export const POSTS_SIDE: [number, number][] = [[-0.4, -0.1], [0.4, -0.1], [-0.46, -0.36], [0.46, -0.36], [-0.62, 0.02], [0.62, 0.02], [-0.66, -0.56], [0.66, -0.56], [-0.84, -0.3], [0.84, -0.3]];
export const LEAP_FROM = 0.4;
/** El casco: los disparos que aguanta y la carga que se lo arranca de golpe (y además le da). */
export const HELM = { hits: 3, pow: 2 };
/** El ladrón dorado: lo deprisa que corre (m/s, de Recluta a General), por dónde pasa (delante de tu cara, m) y lo que se para a burlarse (s). */
export const THIEF = { v: [0.4, 0.58] as const, by: 0.5, mock: 0.95 };
/** Las mañas del jefe: lo que tarda en tirar la bomba (s, de Recluta a General), lo que se agacha antes del pisotón y lo que dura el salto. */
export const TRICKS = { aim: [1.25, 0.95] as const, crouch: [0.85, 0.6] as const, jump: 0.62, up: 0.34 };

/** En qué momento del gesto escupe la bomba (de 0 a 1). */
export const SPIT = 0.72;

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (t: number): number => (t = clamp(t, 0, 1)) * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const wrapAng = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const _a = new Vector3(), _fd = new Vector3(), _sc = new Vector3(), _sd = new Vector3();

/** Rodear el marcador del suelo: si el camino lo cruza, primero de lado y luego lo bordea. */
export function floorDetour(on: boolean, p: Vector3, to: Vector3, r: number): Vector3 {
  if (!on) return to;
  const hw = FLOORB.hw + r, z0 = FLOORB.z0 - r, z1 = FLOORB.z1 + r, zm = (z0 + z1) / 2;
  if ((p.z - zm) * (to.z - zm) >= 0 || Math.abs(p.z - to.z) < 1e-4) return to; // (no lo cruza)
  const xm = p.x + ((to.x - p.x) * (zm - p.z)) / (to.z - p.z);
  if (Math.abs(xm) >= hw) return to;
  const sx = Math.sign(p.x || xm || 1), back = p.z < zm, side = Math.abs(p.x) >= hw * 0.98;
  return _fd.set(sx * hw * 1.08, 0, side ? (back ? z1 + 0.03 : z0 - 0.03) : back ? z0 - 0.01 : z1 + 0.01);
}
/** Y nunca se mete en él: sale por el lado más corto. */
export function floorBoardKeep(on: boolean, p: Vector3, r: number): void {
  if (!on) return;
  const hw = FLOORB.hw + r, z0 = FLOORB.z0 - r, z1 = FLOORB.z1 + r;
  if (Math.abs(p.x) >= hw || p.z <= z0 || p.z >= z1) return;
  const dx = hw - Math.abs(p.x), dz0 = p.z - z0, dz1 = z1 - p.z, m = Math.min(dx, dz0, dz1);
  if (m === dx) p.x = Math.sign(p.x || 1) * hw;
  else if (m === dz0) p.z = z0;
  else p.z = z1;
}
/** Ni pisa los brocales de las trampillas: los bordea. */
export function rimKeep(hatches: readonly [number, number][], p: Vector3, r: number): void {
  if (p.y > RIM_Y) return;
  for (const [x, z] of hatches) {
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = RIM + r * 0.8;
    if (d >= m) continue;
    const k = d > 1e-4 ? m / d : 0;
    p.x = k ? x + dx * k : x;
    p.z = k ? z + dz * k : z + m;
  }
}

export interface HatchEnv {
  /** Tu cabeza (en la arena), si es la partida (play) o el descanso (active), y si va el marcador del suelo. */
  HL: Vector3;
  play: boolean;
  active: boolean;
  board: boolean;
  /** Los demás (para no pisarse) y las trampillas. */
  others: readonly HatchFoe[];
  hatches: readonly [number, number][];
  /** Lo deprisa que baja tu cabeza (m/s, + hacia abajo) y la carga de la bola (0, sin bola; 1 a 4): los asustan. */
  drop: number;
  pow: number;
}

export type Beast = 'crab' | 'mushroom' | 'skull';
/** Cada cuánto da el jefe un golpe a su reja antes de reventarla (s). */
const KNOCK = 0.42;
/** A qué altura asoma cada uno (m, a su tamaño normal): los ojos, justo por encima del brocal. */
const PEEK_Y: Record<Beast, number> = { crab: -0.115, mushroom: -0.05, skull: -0.07 };
/** peek, asomado bajo la reja; emerge, saltando fuera; go, de camino a su puesto; hold, esperando en él; taunt, provocándote; feint, un
 * amago; charge, tomando carrerilla; rear, alzado, a punto de saltar; lunge, saltándote a la cara; recoil, rebotado; flung, lanzado hasta su
 * trampilla (la onda del inchworm); stun, tumbado por tu golpe; hurt, encajando un disparo; flinch, encogido; dying, muerto. El ladrón: run,
 * corriendo; dive, de cabeza a la otra trampilla. El jefe: throw, tirándote una bomba; crouch y slam, el pisotón. */
export type HatchMode = 'peek' | 'emerge' | 'go' | 'hold' | 'taunt' | 'feint' | 'charge' | 'rear' | 'lunge' | 'recoil' | 'flung' | 'stun' | 'hurt' | 'flinch' | 'dying' | 'run' | 'dive' | 'throw' | 'crouch' | 'slam';
/** Lo que le ha hecho el golpe de tu flexión: nada, un brinco, tumbado, o tumbado justo cuando iba a atacarte. */
export type Jolt = '' | 'hop' | 'stun' | 'stop';

export interface HatchSpec {
  beast: Beast;
  /** Su tamaño (1; el jefe, 2,4). */
  s: number;
  boss: boolean;
  /** Su trampilla (en la arena). */
  hatch: { x: number; z: number };
  /** En la plancha con un brazo: ataca por el costado. */
  oneArm: boolean;
  /** «Tiempo llegada» (s). */
  walkT: number;
  hp: number;
  /** De 0 (Recluta) a 1 (General). */
  hard?: number;
  /** Los disparos que aguanta su casco (0, sin casco). */
  helm?: number;
  /** El ladrón dorado: por qué trampilla se escapa. */
  exit?: { x: number; z: number } | null;
  /** El jefe: ¿sabe tirar bombas y dar pisotones? */
  tricks?: boolean;
}

/** Un bicho de las trampillas. */
export class HatchFoe implements Mover {
  readonly pos: Vector3;
  readonly beast: Beast;
  readonly s: number;
  readonly boss: boolean;
  readonly home: Vector3;
  /** Adónde va (su puesto) y cuál es (−1, ninguno). */
  readonly target = new Vector3();
  post = -1;
  readonly gait: Gait;
  readonly temper = new Temper();
  readonly pushV = new Vector3();
  mode: HatchMode = 'peek';
  /** Lo que lleva en lo que hace, lo que le dura (s) y lo que lleva vivo. */
  st = 0;
  dur = 0;
  age = 0;
  hp: number;
  readonly hp0: number;
  alive = true;
  readonly radius: number;
  yaw: number;
  /** El cuerpo: lo que se aplasta (−) o se estira (+), lo que cabecea y se ladea (rad), y las vueltas que lleva dadas por el aire. */
  k = 0;
  pitch = 0;
  roll = 0;
  spin = 0;
  /** Lo que se estrecha al salir por el hueco (1, nada): el jefe no cabe y sale apretado, como un corcho. */
  thin = 1;
  /** Lo hinchado que está antes de saltar a por ti (0 a 1). */
  swell = 0;
  /** Cuándo le tocó ponerse en su puesto (para los turnos: ataca el que más lleva esperando). */
  waitT = 0;
  /** Cuándo puede recibir otro manotazo (el reloj de quien lo llama, s). */
  slapAt = 0;
  /** Lo que ha pasado en el último paso: su voz (s: su tono), sus patitas, sale de la trampilla, cae al suelo (la fuerza), el salto a
   * morderte y el mordisco. */
  evHiss = 0;
  evSkitter = false;
  evPop = false;
  /** El jefe aporrea la reja por debajo (la fuerza). */
  evKnock = 0;
  evLand = 0;
  evWhoosh = false;
  evBite = false;
  /** Los retos: el ladrón se tira a su trampilla (`evDive`) y ya se ha ido (`gone`); el jefe suelta la bomba (`evThrow`), cae del salto
   * (`evSlam`) y, a media vida, llama a las setitas (`evCall`); y lo que le ha pasado al casco: abollado o fuera (`evHelm`). Los de un
   * disparo o un golpe los lee y los borra quien lo da. */
  evDive = false;
  evThrow = false;
  evSlam = false;
  evCall = false;
  evHelm: '' | 'dent' | 'off' = '';
  gone = false;
  helm: number;
  readonly exit: { x: number; z: number } | null;
  /** ¿Puede tirar otra bomba? (una cada vez: lo dice quien las lleva) */
  bombOk = true;
  private readonly tricks: boolean;
  private trick = 0;
  private play = false;
  private called = false;
  private leg = 0;
  private readonly walkT: number;
  private readonly hard: number;
  private readonly oneArm: boolean;
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private vy = 0;
  private arc = 0;
  private kv = 0;
  private kTo = 0;
  private pv = 0;
  private rv = 0;
  private spinTo = 0;
  private peekAt: number;
  private knocks = 0;
  private nextT: number;
  private calmT = 0;
  private seekT = 0;
  private lastPost = -1;
  private side = 0;
  private readonly vel3 = new Vector3();
  private bounces = 0;
  /** Muerto asomado a la trampilla: se cae al pozo. */
  private sunk = false;

  constructor(S: HatchSpec, readonly rnd: () => number = Math.random) {
    const { s, hatch } = S;
    this.beast = S.beast;
    this.s = s;
    this.boss = S.boss;
    this.oneArm = S.oneArm;
    this.walkT = S.walkT;
    this.hard = S.hard ?? 0.35;
    this.hp = this.hp0 = S.hp;
    this.helm = S.helm ?? 0;
    this.exit = S.exit ?? null;
    this.tricks = !!S.tricks;
    this.radius = 0.075 * s;
    this.pos = new Vector3(hatch.x, -0.26 * s, hatch.z);
    this.home = new Vector3(hatch.x, 0, hatch.z);
    this.target.set(Math.sign(hatch.x || 1) * 0.3, 0, -0.5);
    this.yaw = Math.atan2(-hatch.x, -hatch.z);
    this.dur = this.boss ? KNOCK * 3.7 : this.rand(TINY.peek[0], TINY.peek[1]);
    this.peekAt = this.rnd() * TAU;
    this.nextT = this.rand(0.5, 1.4);
    this.gait = gaitOf(S.beast, this);
    if (this.boss) this.thin = 0.6;
    if (this.exit) this.dur = 0.5; // (el ladrón: un vistazo y sale disparado)
  }

  private rand(a: number, b: number): number {
    return a + this.rnd() * (b - a);
  }

  /** ¿Está atacando? (de la carrerilla al mordisco) y ¿puede empezar? */
  get busy(): boolean {
    return this.alive && (this.mode === 'charge' || this.mode === 'rear' || this.mode === 'lunge' || this.mode === 'throw' || this.mode === 'crouch' || this.mode === 'slam');
  }
  get ready(): boolean {
    return this.alive && !this.exit && (this.mode === 'hold' || this.mode === 'taunt') && (this.tricks || this.age >= this.walkT * 0.95);
  }
  /** ¿Lo tiene el suelo? (el que está en el aire no nota el golpe) */
  private get grounded(): boolean {
    return !this.gait.air && this.pos.y < 0.05 * this.s && this.mode !== 'lunge' && this.mode !== 'emerge' && this.mode !== 'peek' && this.mode !== 'flung' && this.mode !== 'dive';
  }

  private set(m: HatchMode, dur = 0): void {
    this.mode = m;
    this.st = 0;
    this.dur = dur;
  }

  /** Le toca: coge carrerilla y ataca. El jefe, por turnos: una bomba (la primera, recién salido), un pisotón y un salto a la cara. */
  strike(): void {
    this.waitT = 0;
    if (this.tricks) {
      const k = this.trick++ % 3;
      if (k === 0 && this.bombOk) {
        this.gait.reset();
        this.evHiss = this.s;
        return this.set('throw', lerp(TRICKS.aim[0], TRICKS.aim[1], this.hard));
      }
      if (k === 1) {
        this.gait.reset();
        this.evHiss = this.s;
        return this.set('crouch', lerp(TRICKS.crouch[0], TRICKS.crouch[1], this.hard));
      }
    }
    this.set('charge', 1.6);
  }

  /** Un paso. */
  step(dt: number, env: HatchEnv): void {
    this.evHiss = this.evLand = 0;
    this.evSkitter = this.evPop = this.evWhoosh = this.evBite = this.evDive = this.evThrow = this.evSlam = false;
    this.evKnock = 0;
    this.st += dt;
    if (this.gone) return;
    if (!this.alive) {
      this.fall(dt, env);
      this.body(dt);
      return;
    }
    if (env.active) this.age += dt;
    this.play = env.play;
    this.calmT -= dt;
    const { s, pos } = this, HL = env.HL;
    let look = true;
    switch (this.mode) {
      case 'peek': {
        // los ojos, por debajo de la reja: mira a un lado y a otro antes de salir
        look = false;
        const u = this.st / this.dur;
        if (this.boss) {
          // (el jefe no se asoma: aporrea la reja desde abajo, cada golpe más fuerte, hasta que la revienta)
          const n = Math.floor(this.st / KNOCK), f = this.st / KNOCK - n;
          if (n > this.knocks && this.st < this.dur - 0.05) {
            this.knocks = n;
            this.evKnock = 0.55 + 0.2 * n;
          }
          pos.y = s * (-0.3 + 0.07 * Math.max(0, 1 - f * 4));
        } else pos.y = s * lerp(-0.26, PEEK_Y[this.beast], smooth(u * 2.2));
        this.yaw = Math.atan2(HL.x - pos.x, HL.z - pos.z) + 0.75 * Math.sin(this.peekAt + u * 5.2) * (1 - smooth(u * 1.6 - 0.6));
        this.kTo = u > 0.75 ? -0.22 : 0;
        if (this.st < this.dur) break;
        // fuera de un salto, hacia ti, por encima del brocal
        if (!this.exit) this.pick(env);
        const a = Math.atan2(HL.x - pos.x, HL.z - pos.z) + this.rand(-0.35, 0.35), d = RIM + this.radius + this.rand(0.05, 0.1) * s;
        this.leap(this.home.x + Math.sin(a) * d, this.home.z + Math.cos(a) * d, 0.13 + 0.05 * s);
        this.set('emerge', TINY.leap * Math.sqrt(s));
        this.k = 0.35;
        this.evPop = true;
        this.evHiss = s;
        break;
      }
      case 'emerge': {
        const u = this.fly(this.st / this.dur);
        this.thin = this.boss ? lerp(0.6, 1, smooth(u * 1.5 - 0.35)) : 1;
        if (u < 1) break;
        this.thin = 1;
        this.land(0.7);
        if (this.exit) this.set('run');
        else this.set(this.boss || this.rnd() < 0.4 ? 'taunt' : 'go', this.boss ? 1.1 : 0.75);
        break;
      }
      case 'run': {
        // el ladrón: corre por delante del marcador, bajo tu cara, hacia la otra trampilla; a medio camino se para a burlarse
        if (!env.active) {
          this.gait.step(dt, pos.x, pos.z, 0, 0, 0);
          break;
        }
        const E = this.exit!, mid = this.leg === 0;
        if (mid) this.target.set(HL.x * 0.5 - Math.sign(E.x - this.home.x || 1) * 0.06, 0, Math.max(FLOORB.z1 + this.radius + 0.03, HL.z - THIEF.by));
        else this.target.set(E.x, 0, E.z);
        const w = mid ? floorDetour(env.board, pos, this.target, this.radius) : this.target, d = Math.hypot(w.x - pos.x, w.z - pos.z), v = lerp(THIEF.v[0], THIEF.v[1], this.hard);
        this.gait.step(dt, w.x, w.z, d, v, 1);
        this.shuffle();
        if (this.gait.air) break;
        if (mid && w === this.target && d < 0.05) {
          this.leg = 1;
          this.taunt(THIEF.mock);
        } else if (!mid && d < RIM + this.radius + 0.06) {
          this.leap(E.x, E.z, 0.2, -0.32);
          this.set('dive', 0.42);
          this.evDive = this.evWhoosh = true;
        }
        break;
      }
      case 'dive': {
        look = false;
        const u = this.fly(this.st / this.dur);
        this.pitch = 0.9 * u;
        if (u >= 1) this.gone = true; // (se escapó)
        break;
      }
      case 'throw': {
        // el jefe abre la boca con la bomba dentro, apunta y te la escupe
        const u = this.st / this.dur;
        this.kTo = u < 0.25 ? -0.28 : u < SPIT ? 0.2 : -0.1;
        this.swell = smooth((u - 0.2) / 0.3) * (u < SPIT ? 1 : 0);
        if (!env.play) this.back();
        else if (u >= SPIT && (this.st - dt) / this.dur < SPIT) {
          this.evThrow = true;
          this.k = -0.2;
        } else if (u >= 1) this.back();
        break;
      }
      case 'crouch': {
        // el pisotón: se agacha del todo, temblando, y salta
        const u = this.st / this.dur;
        this.kTo = -0.38 * smooth(u * 2.5);
        this.swell = 0.6 * smooth(u * 1.4);
        if (!env.play) this.back();
        else if (u >= 1) {
          this.leap(pos.x, pos.z, TRICKS.up);
          this.set('slam', TRICKS.jump);
          this.k = 0.36;
          this.evWhoosh = true;
        }
        break;
      }
      case 'slam': {
        // (sube despacio y cae a plomo)
        const u = clamp(this.st / this.dur, 0, 1);
        this.fly(u < 0.62 ? 0.5 * Math.sin((u / 0.62) * 1.5708) : 0.5 + 0.5 * ((u - 0.62) / 0.38) ** 2);
        this.kTo = u > 0.6 ? 0.2 : 0;
        if (u < 1) break;
        this.land(1.25);
        this.evSlam = env.play;
        this.taunt(1);
        break;
      }
      case 'go': {
        if (!env.active) {
          this.gait.step(dt, pos.x, pos.z, 0, 0, 0);
          break;
        }
        const d = this.walk(dt, env, Math.max(0.6, this.walkT - this.age));
        if (d < 0.035 && !this.gait.air) this.set('hold');
        else if ((this.nextT -= dt) <= 0 && !this.gait.air && d > 0.25) {
          // (por el camino, alguno se para a enseñarte los dientes)
          this.nextT = this.rand(2.2, 5);
          if (this.rnd() < 0.55) this.taunt();
        }
        break;
      }
      case 'hold':
        this.waitT += dt;
        this.prowl(dt, env);
        break;
      case 'taunt':
        this.waitT += dt;
        this.gait.step(dt, pos.x, pos.z, 0, 0, 0);
        if (this.st >= this.dur && !this.gait.air) this.back();
        break;
      case 'feint': {
        // el amago: un arranque hacia ti, se clava y recula
        const t = this.st, f = t < 0.16 ? smooth(t / 0.16) : t < 0.34 ? 1 : 1 - smooth((t - 0.34) / 0.3);
        pos.x = this.from.x + this.to.x * f;
        pos.z = this.from.z + this.to.z * f;
        pos.y = t < 0.16 ? Math.sin((t / 0.16) * Math.PI) * 0.03 * s : t > 0.34 ? Math.sin(clamp((t - 0.34) / 0.3, 0, 1) * Math.PI) * 0.025 * s : 0;
        if (t >= 0.16 && t - dt < 0.16) this.evHiss = s * 0.9;
        if (t >= 0.64) this.back();
        break;
      }
      case 'charge': {
        // coge carrerilla hasta donde te alcanza de un salto
        if (!env.play) {
          this.back();
          break;
        }
        const from = LEAP_FROM + 0.05 * s, dx = this.target.x - HL.x, dz = Math.min(this.oneArm ? 0.2 : -0.12, this.target.z - HL.z), l = Math.hypot(dx, dz) || 1;
        this.to.set(HL.x + (dx / l) * from, 0, HL.z + (dz / l) * from);
        const d = Math.hypot(this.to.x - pos.x, this.to.z - pos.z);
        this.gait.step(dt, this.to.x, this.to.z, d, 0.55 * Math.sqrt(s), 1);
        this.shuffle();
        if ((d < 0.06 || this.st > this.dur) && !this.gait.air) {
          this.gait.reset();
          this.set('rear', lerp(TINY.rear[0], TINY.rear[1], this.hard) * (this.boss ? 1.15 : 1));
          this.evHiss = s;
        }
        break;
      }
      case 'rear':
        // (el aviso: se agazapa echándose atrás y luego se alza, hinchado y temblando, hasta que salta)
        {
          const u = this.st / this.dur, d = Math.hypot(pos.x - HL.x, pos.z - HL.z) || 1, back = u < 0.3 ? (0.05 * s * dt) / (0.3 * this.dur) : 0;
          pos.x += ((pos.x - HL.x) / d) * back;
          pos.z += ((pos.z - HL.z) / d) * back;
          this.kTo = u < 0.3 ? -0.3 : 0.22;
          this.swell = smooth((u - 0.3) / 0.35);
        }
        if (this.beast === 'skull') pos.y += (0.03 * s - pos.y) * Math.min(1, dt * 5);
        if (!env.play) this.back();
        else if (this.st >= this.dur) {
          // (hasta un palmo de tu cara: no se te mete dentro)
          const far = Math.max(1e-3, Math.hypot(HL.x - pos.x, HL.z - pos.z)), q = clamp(1 - (0.17 * s + 0.03) / far, 0, 0.78);
          this.leap(lerp(pos.x, HL.x, q), lerp(pos.z, HL.z, q), 0.1, (Math.max(0, HL.y - 0.25) * 0.7) / Math.max(1, s * 0.7));
          this.set('lunge', TINY.lunge);
          this.k = 0.3;
          this.evWhoosh = true;
        }
        break;
      case 'lunge': {
        const u = this.fly(this.st / this.dur);
        if (u < 1) break;
        this.evBite = env.play;
        this.evHiss = s * 0.8;
        // (rebota en ti y cae más allá de su puesto)
        const dx = this.target.x - HL.x, dz = Math.min(-0.05, this.target.z - HL.z), l = Math.hypot(dx, dz) || 1;
        this.leap(this.target.x + (dx / l) * 0.16, this.target.z + (dz / l) * 0.16, 0.1);
        this.set('recoil', 0.42);
        break;
      }
      case 'recoil':
        if (this.fly(this.st / this.dur) < 1) break;
        this.land(0.8);
        this.back();
        this.nextT = this.rand(0.8, 1.6);
        break;
      case 'flung': {
        // (lanzado por la onda del inchworm: vuela alto, dando vueltas, hasta su trampilla, y vuelta a empezar)
        look = false;
        const u = this.fly(this.st / this.dur);
        this.spin = TAU * 2 * u;
        if (u < 1) break;
        this.spin = 0;
        this.land(1);
        this.age = 0.8;
        this.pick(env);
        this.set('stun', 0.9);
        break;
      }
      case 'stun':
        look = false;
        this.loose(dt);
        if (this.st >= this.dur && pos.y <= 0) this.back();
        break;
      case 'hurt':
        this.loose(dt);
        if (this.st >= this.dur && pos.y <= 0) this.back();
        break;
      case 'flinch':
        this.kTo = -0.2;
        this.loose(dt);
        if (this.st >= this.dur && pos.y <= 0) this.back();
        break;
    }
    if (this.mode !== 'flinch' && this.mode !== 'rear' && this.mode !== 'peek' && this.mode !== 'throw' && this.mode !== 'crouch' && this.mode !== 'slam') this.kTo = 0;
    if (this.mode !== 'rear' && this.mode !== 'lunge' && this.mode !== 'throw' && this.mode !== 'crouch') this.swell = Math.max(0, this.swell - dt * 5);
    // le asusta ver bajar tu pecho: se encoge y da un pasito atrás
    if (env.play && env.drop > 0.28 && this.calmT <= 0 && this.grounded && (this.mode === 'hold' || this.mode === 'taunt' || this.mode === 'go') && Math.hypot(pos.x - HL.x, pos.z - HL.z) < 0.75) {
      this.calmT = 1.6;
      if (this.rnd() < 0.7 && !this.boss && !this.exit) this.flinch(0.05, HL);
    }
    if (this.pushV.lengthSq() > 1e-6) {
      if (this.mode !== 'lunge' && this.mode !== 'emerge' && this.mode !== 'peek' && this.mode !== 'recoil' && this.mode !== 'flung' && this.mode !== 'slam' && this.mode !== 'dive') {
        pos.addScaledVector(this.pushV, dt);
        if (this.mode === 'feint') this.from.addScaledVector(this.pushV, dt);
      }
      this.pushV.multiplyScalar(Math.exp(-dt * SHOVE_K));
    }
    this.apart(env);
    if (look) this.face(env, dt);
    this.body(dt);
  }

  // De camino a su puesto: al paso que hace falta para llegar a la hora. Devuelve lo que le falta (m)
  private walk(dt: number, env: HatchEnv, left: number): number {
    const { pos } = this;
    if ((this.seekT -= dt) <= 0) this.pick(env);
    const all = Math.hypot(this.target.x - pos.x, this.target.z - pos.z), w = floorDetour(env.board, pos, this.target, this.radius), round = w !== this.target;
    const d = Math.hypot(w.x - pos.x, w.z - pos.z), v = clamp(((round ? d + Math.hypot(this.target.x - w.x, this.target.z - w.z) : all) + 0.02) / left, 0.05, 0.7);
    this.gait.step(dt, w.x, w.z, d, v, clamp((v - 0.13) / 0.27, 0, 1));
    this.shuffle();
    return round ? 9 : all;
  }

  // Esperando su turno: va y viene a un lado y a otro de su puesto, te provoca, amaga… y, con la bola cargada, se echa un poco atrás
  private prowl(dt: number, env: HatchEnv): void {
    const { pos, s } = this, HL = env.HL, ax = this.target.x - HL.x, az = this.target.z - HL.z, l = Math.hypot(ax, az) || 1;
    if ((this.seekT -= dt) <= 0) this.pick(env);
    this.nextT -= dt;
    if (this.nextT <= 0 && env.active && !this.gait.air) {
      const r = this.rnd();
      this.nextT = this.rand(0.7, 2.1);
      if (r < 0.52) this.side = (this.side > 0 ? -1 : 1) * this.rand(0.05, 0.13) * s;
      else if (r < 0.74) return this.taunt();
      else if (r < 0.9 && env.play && Math.hypot(pos.x - HL.x, pos.z - HL.z) > 0.42) {
        const d = this.rand(0.09, 0.14) * Math.sqrt(s), hx = HL.x - pos.x, hz = HL.z - pos.z, h = Math.hypot(hx, hz) || 1;
        this.from.copy(pos).setY(0);
        this.to.set((hx / h) * d, 0, (hz / h) * d);
        this.gait.reset();
        this.set('feint');
        this.evSkitter = true;
        return;
      }
    }
    const fear = env.pow > 1 ? 0.035 * (env.pow - 1) : 0, x = this.target.x + (ax / l) * fear - (az / l) * this.side, z = this.target.z + (az / l) * fear + (ax / l) * this.side, d = Math.hypot(x - pos.x, z - pos.z);
    this.gait.step(dt, x, z, d, env.active && d > 0.03 ? 0.16 * Math.sqrt(s) : 0, 0.25);
    this.shuffle();
  }

  private taunt(secs = this.rand(0.8, 1.15)): void {
    this.gait.reset();
    this.set('taunt', secs);
    this.evHiss = this.s * 0.9;
  }

  // De vuelta a lo suyo: a su puesto, si aún no ha llegado, o a esperar en él
  private back(): void {
    this.gait.reset();
    this.pos.y = this.beast === 'skull' ? this.pos.y : 0;
    if (this.exit) return this.set('run'); // (el ladrón, a lo suyo: a escaparse)
    if (this.tricks && !this.trick && this.bombOk && this.play) return this.strike(); // (el jefe se presenta con la primera bomba)
    this.set(Math.hypot(this.target.x - this.pos.x, this.target.z - this.pos.z) > 0.2 ? 'go' : 'hold');
    // (si vuelve a andar pasada su hora, sin prisas)
    if (this.mode === 'go' && this.age > this.walkT - 1.2) this.age = Math.max(0, this.walkT - 1.2);
  }

  private shuffle(): void {
    if (this.gait.landed) this.evLand = 0.3;
    if (this.beast === 'crab' && Math.hypot(this.gait.vx, this.gait.vz) > 0.12 && this.rnd() < 0.03) this.evSkitter = true;
  }

  // Su puesto: el mejor de los que estén libres (los de delante, a la vista, antes que los de los lados), sin cruzar la arena
  private pick(env: HatchEnv): void {
    this.seekT = this.rand(1.2, 2);
    const P = this.oneArm ? POSTS_SIDE : POSTS, sx = Math.sign(this.pos.x || 1), k = this.boss ? 1.35 : 1;
    let best = -1, cost = Infinity;
    for (let i = 0; i < P.length; i++) {
      if (env.others.some((o) => o !== this && o.alive && o.post === i)) continue;
      const c = 0.16 * i + (Math.sign(P[i][0]) !== sx ? 0.5 : 0) + 0.25 * Math.hypot(P[i][0] - this.pos.x, P[i][1] - this.pos.z) + (i === this.post ? -0.2 : 0);
      if (c < cost) {
        cost = c;
        best = i;
      }
    }
    if (best < 0) best = this.post < 0 ? 0 : this.post;
    this.post = best;
    if (best !== this.lastPost) {
      this.target.set(P[best][0] * (this.boss ? 0.6 : 1), 0, P[best][1] * k);
      floorBoardKeep(env.board, this.target, this.radius + 0.01); // (el del jefe, tan ancho, caía dentro del marcador: no llegaba nunca, ni atacaba)
    }
    this.lastPost = best;
  }

  // Un salto de donde está a (x, z), a `h` m de alto por el medio; `y1`, a qué altura acaba
  private leap(x: number, z: number, h: number, y1 = 0): void {
    this.from.copy(this.pos);
    this.to.set(x, y1, z);
    this.arc = h;
  }
  private fly(u: number): number {
    u = clamp(u, 0, 1);
    this.pos.lerpVectors(this.from, this.to, u);
    this.pos.y += 4 * this.arc * u * (1 - u);
    return u;
  }
  private land(k: number): void {
    this.pos.y = 0;
    this.k = -0.34 * k;
    this.kv = 0;
    this.evLand = k;
  }
  // Por el aire, a lo que caiga (un brinco, un empujón): con su gravedad y un rebote
  private loose(dt: number): void {
    const { pos } = this;
    if (pos.y <= 0 && this.vy <= 0) return;
    pos.y += this.vy * dt;
    this.vy -= TINY.g * dt;
    if (pos.y > 0) return;
    pos.y = 0;
    if (this.vy < -0.35) this.land(clamp(-this.vy / 1.4, 0.3, 1));
    this.vy = this.vy < -0.7 ? -this.vy * 0.28 : 0;
  }

  // Muerto: sale volando, dando vueltas enteras (al caer queda como lo deja su gesto de morir), bota y se para
  private fall(dt: number, env: HatchEnv): void {
    const { pos, vel3: v } = this;
    if (this.spinTo) this.spin = this.spinTo * (1 - (1 - clamp(this.st / Math.max(0.1, this.dur), 0, 1)) ** 1.6);
    if (!this.sunk && pos.y <= 0 && v.y <= 0 && v.x * v.x + v.z * v.z < 1e-4) return;
    pos.addScaledVector(v, dt);
    v.y -= TINY.g * dt;
    if (this.sunk) return;
    if (pos.y <= 0) {
      pos.y = 0;
      if (v.y < -0.45 && this.bounces < 3) {
        this.land(clamp(-v.y / 1.6, 0.25, 1));
        v.y *= -0.34;
        this.bounces++;
      } else v.y = 0;
      const f = Math.exp(-dt * (v.y > 0 ? 40 : 9));
      v.x *= f;
      v.z *= f;
    }
    if (pos.y < 0.3) floorBoardKeep(env.board, pos, this.radius);
    rimKeep(env.hatches, pos, this.radius);
  }

  // Ni se pisan, ni se meten en el marcador, ni en los brocales
  private apart(env: HatchEnv): void {
    const { pos } = this, m = this.mode;
    if (m === 'peek' || m === 'emerge' || m === 'lunge' || m === 'flung' || m === 'recoil' || m === 'dive' || m === 'slam') return;
    for (const o of env.others) {
      if (o === this || !o.alive || o.mode === 'peek' || o.mode === 'lunge' || o.mode === 'dive' || o.pos.y > 0.1) continue;
      const dx = pos.x - o.pos.x, dz = pos.z - o.pos.z, dd = dx * dx + dz * dz, min = (this.radius + o.radius) * 1.5; // (las pinzas y las patas asoman de su radio)
      if (dd >= min * min) continue;
      const d = Math.sqrt(dd), k = ((min - d) * 0.5) / Math.max(d, 1e-3);
      pos.x += (d > 1e-3 ? dx : this.rnd() - 0.5) * k;
      pos.z += (d > 1e-3 ? dz : this.rnd() - 0.5) * k;
    }
    if (pos.y < 0.3) floorBoardKeep(env.board, pos, this.radius);
    rimKeep(env.hatches, pos, this.radius);
  }

  // Hacia dónde mira: a ti; la seta, hacia donde salta
  private face(env: HatchEnv, dt: number): void {
    const { pos } = this, HL = env.HL;
    let to = Math.atan2(HL.x - pos.x, HL.z - pos.z), q = this.mode === 'rear' ? 9 : 7;
    if ((this.beast === 'mushroom' ? this.gait.hop >= 0 : !!this.exit && this.beast === 'skull' && this.mode === 'run') && Math.hypot(this.gait.vx, this.gait.vz) > 0.05) {
      to = Math.atan2(this.gait.vx, this.gait.vz);
      q = 9;
    }
    this.yaw += wrapAng(to - this.yaw) * Math.min(1, dt * q);
  }

  // El cuerpo, a muelles: se aplasta al caer y se estira al saltar, cabecea y se ladea con lo que corre
  private body(dt: number): void {
    const hop = this.gait.hop;
    let kTo = this.kTo;
    if (this.alive && hop >= 0) kTo = hop < 0.25 ? -0.3 * (hop / 0.25) : hop < 0.75 ? 0.16 : -0.1;
    if (this.gait.landed) this.k = Math.min(this.k, -0.26);
    const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.kv += ((kTo - this.k) * 420 - this.kv * 19) * h;
      this.k += this.kv * h;
    }
    this.k = clamp(this.k, -0.45, 0.4);
    const g = this.gait, c = Math.cos(this.yaw), s = Math.sin(this.yaw), ahead = this.alive ? g.vx * s + g.vz * c : 0, lat = this.alive ? g.vx * c - g.vz * s : 0;
    const P = this.mode === 'rear' ? -0.22 * smooth(this.st / this.dur) : this.mode === 'feint' ? 0.2 : hop >= 0.25 && hop < 0.75 ? lerp(-0.28, 0.3, (hop - 0.25) * 2) : clamp(ahead * 0.5, -0.3, 0.3);
    const R = this.beast === 'skull' ? clamp(-lat * 1.6, -0.5, 0.5) : this.beast === 'crab' ? clamp(-lat * 0.35, -0.14, 0.14) : 0;
    this.pv += ((P - this.pitch) * 160 - this.pv * 18) * dt;
    this.pitch += this.pv * dt;
    this.rv += ((R - this.roll) * 120 - this.rv * 16) * dt;
    this.roll += this.rv * dt;
  }

  // Se encoge y da un pasito atrás
  private flinch(back: number, from: { x: number; z: number }): void {
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z, l = Math.hypot(dx, dz) || 1;
    this.gait.reset();
    this.set('flinch', this.rand(0.28, 0.5));
    this.vy = 0.28;
    this.pos.y = Math.max(this.pos.y, 1e-3);
    this.pushV.x += (dx / l) * back * SHOVE_K;
    this.pushV.z += (dz / l) * back * SHOVE_K;
  }

  /** El golpe de tu flexión en el suelo, desde (x, z), con alcance `reach` (m): lo hace saltar; de cerca, lo tumba. Si estaba a punto de
   * atacarte, se lo quita. El terremoto (`quake`) los tumba a todos, también al jefe, y les hace saltar el casco. */
  tremor(x: number, z: number, reach: number, power = 1, quake = false): Jolt {
    if (!this.alive || !this.grounded) return '';
    const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz), k = 1 - d / Math.max(0.1, reach);
    if (k <= 0) return '';
    const was = this.mode, weight = this.boss ? 0.4 : 1, l = d || 1;
    this.vy = (0.55 + 0.85 * k) * (0.85 + 0.15 * power) * weight;
    this.pos.y = Math.max(this.pos.y, 2e-3);
    this.pushV.x += (dx / l) * 0.07 * k * weight * SHOVE_K;
    this.pushV.z += (dz / l) * 0.07 * k * weight * SHOVE_K;
    this.gait.reset();
    const stop = was === 'rear' || was === 'charge' || was === 'throw' || was === 'crouch';
    if (quake) {
      if (this.helm) this.evHelm = 'off';
      this.helm = 0;
      this.set('stun', this.rand(1.9, 2.3));
      return stop ? 'stop' : 'stun';
    }
    if (this.boss && !stop) {
      this.set('flinch', 0.3);
      return 'hop';
    }
    if (k > 0.22 || stop) {
      this.set('stun', this.rand(TINY.stun[0], TINY.stun[1]) * (this.boss ? 0.8 : 1));
      return stop ? 'stop' : 'stun';
    }
    this.set('flinch', 0.45);
    return 'hop';
  }

  /** Un reventón a su lado (la bomba que le has devuelto): mareado `secs` s, con un brinco. */
  daze(secs: number): void {
    if (!this.alive || this.mode === 'peek' || this.mode === 'emerge' || this.mode === 'dive' || this.mode === 'flung') return;
    this.gait.reset();
    this.vy = this.boss ? 0.5 : 1;
    this.pos.y = Math.max(this.pos.y, 2e-3);
    this.set('stun', secs);
  }

  /** Cae uno cerca, en (x, z): se aparta de un brinco, o se encara. */
  mourn(x: number, z: number): void {
    if (!this.alive || !this.grounded || this.busy || this.mode === 'stun' || this.mode === 'hurt' || this.boss || this.exit) return;
    const d = Math.hypot(this.pos.x - x, this.pos.z - z);
    if (d > 0.65) return;
    this.temper.provoke(0.5);
    if (this.rnd() < 0.6) this.flinch(0.07, { x, z });
    else if (this.mode === 'hold') this.taunt();
  }

  /** La onda del inchworm: sale despedido por el aire, dando vueltas, hasta su trampilla, y vuelve a empezar desde allí. */
  sendHome(): void {
    if (!this.alive || this.mode === 'peek' || this.mode === 'emerge') return;
    const a = Math.atan2(-this.home.x, -this.home.z), d = RIM + this.radius + 0.06;
    this.gait.reset();
    this.leap(this.home.x + Math.sin(a) * d, this.home.z + Math.cos(a) * d, 0.55);
    this.set('flung', 0.9);
  }

  /** El manotazo: ¿la mano en `palm` (en la arena), que va a `vel` (m/s), le da de verdad? Si es así, sale despedido hacia donde iba la
   * mano y deja de atacar; devuelve si le ha dado. `now`: el reloj (s). */
  slap(palm: Vector3, vel: Vector3, HL: Vector3, now: number): boolean {
    if (!this.alive || this.mode === 'emerge' || this.mode === 'peek' || this.mode === 'dive' || now < this.slapAt) return false;
    const c = _sc.set(this.pos.x, Math.max(0, this.pos.y) + this.radius, this.pos.z);
    const to = _sd.subVectors(c, palm), d = to.length(), v = vel.length();
    if (d > this.radius + SLAP_R || v < SLAP_V) return false;
    // (un golpe hacia él, o de arriba abajo encima de él; no basta con apoyar la mano o pasar rozando hacia fuera)
    if (vel.dot(to) <= 0 && vel.y > -SLAP_V * 0.7) return false;
    this.slapAt = now + SLAP_CD;
    this.gait.reset();
    this.vy = 0.6;
    this.pos.y = Math.max(this.pos.y, 2e-3);
    this.set('hurt', 0.6);
    this.shove(SLAP_PUSH * (this.boss ? 0.35 : 1), HL, vel);
    return true;
  }

  /** Empujón: lo aleja de ti dist metros. */
  shove(dist: number, HL: Vector3, dir: Vector3 | null): void {
    if (!this.alive || this.mode === 'peek' || this.mode === 'emerge' || !(dist > 0)) return;
    this.pushV.addScaledVector(this.away(HL, dir), dist * SHOVE_K);
  }
  private away(HL: Vector3, dir: Vector3 | null): Vector3 {
    const b = _a.subVectors(this.pos, HL);
    b.y = 0;
    b.divideScalar(b.length() || 1);
    const dl = dir ? Math.hypot(dir.x, dir.z) : 0;
    if (dir && dl >= 0.3) {
      b.x += (dir.x / dl) * 0.8;
      b.z += (dir.z / dl) * 0.8;
      if (b.lengthSq() < 1e-4) b.set(dir.x / dl, 0, dir.z / dl);
      b.normalize();
    }
    return b;
  }

  /** Un disparo le da: un brinco hacia atrás; alzado para atacar, uno fuerte o perfecto le quita el ataque y uno flojo se lo retrasa. Si se
   * queda sin vida, sale volando. Con casco, el disparo suelto rebota (y se lo abolla; uno perfecto, el doble); cargado, se lo arranca y le
   * da. knock: «Retroceso». Devuelve si sigue vivo. */
  hit(dmg: number, perfect: boolean, pow: number, HL: Vector3, dir: Vector3 | null, knock: number): boolean {
    if (this.helm > 0) {
      const big = pow >= HELM.pow;
      this.helm = big ? 0 : Math.max(0, this.helm - (perfect ? 2 : 1));
      this.evHelm = this.helm ? 'dent' : 'off';
      if (!big) {
        this.temper.provoke(0.35);
        if (this.grounded && this.mode !== 'stun') this.flinch(0.05, HL);
        return true;
      }
    }
    this.hp -= dmg;
    this.temper.provoke(0.6);
    const b = this.away(HL, dir), k = knock * (this.boss ? 0.3 : 1);
    if (this.hp <= 0) {
      const f = (0.75 + 0.28 * pow + (perfect ? 0.2 : 0)) * (this.boss ? 0.45 : 1);
      this.sunk = this.mode === 'peek';
      this.alive = false;
      this.mode = 'dying';
      this.st = 0;
      this.gait.reset();
      // (asomado a la trampilla: se cae al pozo)
      if (this.sunk) {
        this.vel3.set(0, 0.25, 0);
        this.dur = 0.5;
        this.spinTo = 0;
      } else {
        this.vel3.set(b.x * f * 0.8, 0.95 + 0.22 * pow + (this.pos.y > 0.05 ? -0.3 : 0), b.z * f * 0.8);
        this.dur = (2 * this.vel3.y) / TINY.g + 0.12;
        this.spinTo = -TAU * (pow > 1 || perfect ? 2 : 1);
      }
      return false;
    }
    // (el jefe, a media vida, pide ayuda y se enfurece)
    if (this.tricks && !this.called && this.hp <= this.hp0 / 2 && this.mode !== 'lunge' && this.mode !== 'slam') {
      this.called = this.evCall = true;
      this.temper.provoke(1);
      this.pushV.addScaledVector(b, 0.05 * k * SHOVE_K);
      this.pos.y = this.beast === 'skull' ? this.pos.y : 0;
      this.taunt(1.3);
      return true;
    }
    if (!k || this.mode === 'peek' || this.mode === 'emerge' || this.mode === 'dive' || this.mode === 'slam') return true;
    const was = this.mode;
    this.pushV.addScaledVector(b, (0.06 + 0.03 * (pow - 1) + (perfect ? 0.02 : 0)) * k * SHOVE_K);
    // (al jefe, un disparo lo retrasa, pero no le quita el ataque: eso, el golpe de tu flexión; la bomba ya escupida, escupida está)
    if (this.boss && (was === 'rear' || was === 'crouch' || was === 'throw')) this.st = was === 'throw' && this.st / this.dur >= SPIT ? this.st : Math.max(0, this.st - 0.15 * k);
    else if (was === 'rear' && pow < 2 && !perfect) this.st = Math.max(0, this.st - 0.2 * k);
    else if (was !== 'lunge' && was !== 'recoil' && was !== 'flung' && was !== 'stun') {
      this.gait.reset();
      this.vy = 0.5 + 0.1 * pow;
      this.pos.y = Math.max(this.pos.y, 2e-3);
      this.set('hurt', this.boss ? 0.35 : 0.45);
    }
    return true;
  }
}

/** Los turnos: te ataca uno cada vez, el que más lleva esperando; y, entre un ataque y el siguiente, un respiro que se acorta con el rango
 * y con los que tengas delante. Los voladores piden el suyo (`take`). */
export class Turns {
  who: HatchFoe | null = null;
  private t = 1;
  constructor(public hard = 0.35, private rnd: () => number = Math.random) {}
  private rest(n: number): number {
    return (lerp(TINY.gap[0], TINY.gap[1], this.hard) / (1 + 0.14 * Math.max(0, n - 1))) * (0.85 + 0.35 * this.rnd());
  }
  reset(): void {
    this.who = null;
    this.t = 1;
  }
  /** Que nadie empiece un ataque en `secs` s (con una bomba o una onda en camino, que ya tienes bastante). */
  hold(secs: number): void {
    this.t = Math.max(this.t, secs);
  }
  step(dt: number, foes: readonly HatchFoe[]): void {
    if (!this.who) for (const f of foes) if (f.busy) this.who = f; // (el jefe, al salir, no pide turno)
    if (this.who && !this.who.busy) {
      this.who = null;
      this.t = this.rest(foes.length);
    }
    this.t -= dt;
    if (this.who || this.t > 0) return;
    let best: HatchFoe | null = null;
    for (const f of foes) if (f.ready && (!best || f.waitT > best.waitT)) best = f;
    if (!best) return;
    this.who = best;
    best.strike();
  }
  /** Un volador quiere atacar: ¿le toca? */
  take(n: number): boolean {
    if (this.who || this.t > 0) return false;
    this.t = this.rest(n) + 0.7;
    return true;
  }
}
export { SKULL_Y };
