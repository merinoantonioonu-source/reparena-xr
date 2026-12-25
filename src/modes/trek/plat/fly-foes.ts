/**
 * Los voladores enemigos del vuelo sobre el recorrido (pedido del usuario: «añadamos también enemigos volantes, siendo el dragón
 * oriental de barras el jefe final… la misma dinámica que en plancha a un brazo: cuando el usuario levante el brazo salga un
 * rayo; no muchos enemigos, solo un par por tramo, configurable»):
 *
 * - **Salen por delante y se te ponen delante, algo por debajo** (en plancha se mira al suelo: lo que hay que ver va por
 *   debajo de ti), y te siguen a tu lado con algo de retraso.
 * - **De uno en uno, se echan atrás y rugen** (el aviso) y atacan: los pequeños (la abeja, el murciélago) **se lanzan a por
 *   ti**, el pulpo y el jefe **escupen**. Apuntan adonde vas a estar si sigues igual: **se esquiva cambiando de lado o de
 *   altura** al oír el rugido. Si te dan, frenas y se rompe la racha (sin vidas); esquivado, unos puntos.
 * - **Tu rayo**: levantar un brazo (`ArmShot`, como en la plancha a un brazo) lanza un rayo al que va a atacar o, si no, al más
 *   cercano. Los pequeños caen de uno; el pulpo, de dos.
 * - **El jefe**: el dragón oriental de Barras (rojo y oro), en el último tramo: te corta el paso (el mundo espera) y escupe
 *   ráfagas de tres bolas de fuego hasta que lo derribas.
 *
 * Todo en el marco del vuelo: `u` a un lado (m, el del recorrido: el tuyo es `Glider.u`), `a` la altura sobre el sendero (m,
 * como `Glider.alt`) y `z` lo que va por delante de ti (m). Lógica pura (sin IWSDK), con pruebas en
 * `tests/unit/fly-foes.test.ts`; lo que se ve, `fly-foes-look.ts`. Nada se crea en cada fotograma: los voladores, las bolas y los
 * sucesos salen de un montón reservado al empezar.
 */

export type FfKind = 'bee' | 'bat' | 'cthulhu' | 'boss';
export interface FfKindDef {
  /** Su vida (rayos), su tamaño (m), si se lanza o escupe y sus puntos al derribarlo. */
  hp: number;
  size: number;
  act: 'lunge' | 'spit';
  pts: number;
}
/** Cada volador: los pequeños se lanzan; el pulpo escupe plasma; el jefe, el dragón oriental, ráfagas de fuego. */
export const FF_KIND: Record<FfKind, FfKindDef> = {
  bee: { hp: 1, size: 0.9, act: 'lunge', pts: 150 },
  bat: { hp: 1, size: 0.95, act: 'lunge', pts: 150 },
  cthulhu: { hp: 2, size: 1.3, act: 'spit', pts: 250 },
  boss: { hp: 8, size: 1.6, act: 'spit', pts: 1000 },
};

export const FF = {
  /** Dónde salen (m por delante), dónde se quedan (m por delante; el jefe, más lejos), lo que bajan respecto a ti (m, entre
   * estos dos: por debajo de tus ojos), lo que se apartan a un lado (m, como mucho), lo que tardan en seguirte (s) y su vaivén. */
  spawnZ: [45, 60] as const,
  keepZ: [8, 12] as const,
  bossZ: 16,
  below: [1, 2.6] as const,
  side: 2.2,
  follow: 0.9,
  sway: 0.5,
  /** Sus ataques: cada cuánto ataca uno (s, entre estos dos; nunca dos a la vez; el primero, antes), lo que dura el aviso
   * (s: se echan atrás y rugen) y la carrerilla que cogen en él (m), lo que tarda en llegarte el que se lanza y la bola (s: con 0,9
   * y 1,3 s, escorarse del todo en cuanto se lanzaba llegaba siempre tarde), lo cerca que tiene que pasar para darte (m) y lo que se
   * adelanta su puntería (s de tu vuelo). */
  cool: [3.2, 5.5] as const,
  coolFirst: [2, 3] as const,
  windup: 1.2,
  runUp: 5,
  lungeT: 1.4,
  shotT: 1.5,
  hitR: 1.05,
  lead: 0.5,
  /** El jefe: su ráfaga (bolas y lo que pasa entre una y otra, s) y cada cuánto ataca (s). */
  salvo: 3,
  salvoGap: 0.55,
  bossCool: [2.4, 3.6] as const,
  /** Lo que tarda en caer uno derribado y en irse uno que se marcha (s). */
  fallT: 2.2,
  leaveT: 2,
  /** Los límites del vuelo (a un lado, m; la altura, m): la puntería no apunta fuera. */
  uMax: 3,
  aMin: 2,
  aMax: 11,
  /** Lo deprisa que sube por encima de un tejado (1/s). */
  climbK: 6,
} as const;

export type FfState = 'off' | 'in' | 'hold' | 'wind' | 'go' | 'back' | 'fall' | 'leave';
export interface FfFoe {
  id: number;
  kind: FfKind;
  st: FfState;
  hp: number;
  hpMax: number;
  u: number;
  a: number;
  z: number;
  /** Lo que lleva en este estado (s), lo que le falta para atacar (s) y las bolas que le quedan de la ráfaga (el jefe). */
  t: number;
  cool: number;
  salvo: number;
  /** Dónde se queda respecto a ti (m: a un lado, por debajo, por delante) y su vaivén (rad). */
  du: number;
  da: number;
  dz: number;
  ph: number;
  /** De dónde sale y adónde va al lanzarse (m). */
  fu: number;
  fa: number;
  fz: number;
  tu: number;
  ta: number;
  /** El golpe que acaba de recibir (s: un destello). */
  flash: number;
  /** Lo más bajo que puede ir (m, en el marco del vuelo): sobre el mapa, por encima de los tejados que tiene debajo (pedido
   * del usuario: «los edificios han de ser sólidos, los enemigos no pueden meterse dentro»); −Infinity, sin límite. */
  minA: number;
  minS: number;
}
export interface FfShot {
  on: boolean;
  from: number;
  big: boolean;
  u: number;
  a: number;
  z: number;
  fu: number;
  fa: number;
  fz: number;
  tu: number;
  ta: number;
  t: number;
  dur: number;
}
export type FfEvKind = 'spawn' | 'wind' | 'go' | 'fire' | 'hurt' | 'dodge' | 'shot' | 'hit' | 'kill' | 'leave';
/** Un suceso: quién (id y clase), dónde (m, en el marco del vuelo) y un número (los puntos, el daño…); `big`, el del jefe. */
export interface FfEv {
  k: FfEvKind;
  id: number;
  kind: FfKind | '';
  u: number;
  a: number;
  z: number;
  n: number;
  big: boolean;
}

/** Lo que manda en cada fotograma: dónde vas (m), lo deprisa que vas de lado y arriba (m/s) y si se pelea (si no, esperan). */
export interface FfIn {
  u: number;
  a: number;
  vu: number;
  va: number;
  fight: boolean;
}

const FOES = 6, SHOTS = 8, EVS = 32;
const r01 = (rnd: () => number, a: number, b: number): number => a + (b - a) * rnd();
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const ease = (x: number): number => x * x * (3 - 2 * x);

export class FlyFoes {
  readonly foes: FfFoe[] = [];
  readonly shots: FfShot[] = [];
  readonly ev: FfEv[] = [];
  private readonly evPool: FfEv[] = [];
  private nextId = 1;
  /** Derribados en la ronda. */
  kills = 0;
  /** Dónde estás (m), del último fotograma. */
  private pu = 0;
  private pa = 0;

  constructor(private readonly rnd: () => number = Math.random) {
    for (let i = 0; i < FOES; i++) this.foes.push({ id: 0, kind: 'bee', st: 'off', hp: 0, hpMax: 0, u: 0, a: 0, z: 0, t: 0, cool: 0, salvo: 0, du: 0, da: 0, dz: 0, ph: 0, fu: 0, fa: 0, fz: 0, tu: 0, ta: 0, flash: 0, minA: -Infinity, minS: -Infinity });
    for (let i = 0; i < SHOTS; i++) this.shots.push({ on: false, from: 0, big: false, u: 0, a: 0, z: 0, fu: 0, fa: 0, fz: 0, tu: 0, ta: 0, t: 0, dur: 1 });
    for (let i = 0; i < EVS; i++) this.evPool.push({ k: 'spawn', id: 0, kind: '', u: 0, a: 0, z: 0, n: 0, big: false });
  }

  /** Otra ronda: sin nadie. */
  reset(): void {
    for (const F of this.foes) F.st = 'off';
    for (const S of this.shots) S.on = false;
    this.ev.length = 0;
    this.kills = 0;
  }

  /** Los que vuelan (sin contar los que caen o se van). */
  get alive(): number {
    let n = 0;
    for (const F of this.foes) if (F.st !== 'off' && F.st !== 'fall' && F.st !== 'leave') n++;
    return n;
  }
  /** El jefe, si vuela. */
  get boss(): FfFoe | null {
    return this.foes.find((F) => F.kind === 'boss' && F.st !== 'off' && F.st !== 'fall' && F.st !== 'leave') ?? null;
  }

  private emit(k: FfEvKind, F: FfFoe | null, u: number, a: number, z: number, n = 0, big = false): void {
    if (this.ev.length >= EVS) return;
    const E = this.evPool[this.ev.length];
    E.k = k;
    E.id = F?.id ?? 0;
    E.kind = F?.kind ?? '';
    E.u = u;
    E.a = a;
    E.z = z;
    E.n = n;
    E.big = big;
    this.ev.push(E);
  }

  /** Sale uno (de `kind`), por delante. ¿Ha salido? */
  spawn(kind: FfKind): boolean {
    const F = this.foes.find((q) => q.st === 'off');
    if (!F) return false;
    const R = this.rnd, D = FF_KIND[kind], boss = kind === 'boss';
    F.id = this.nextId++;
    F.kind = kind;
    F.hp = F.hpMax = D.hp;
    F.du = boss ? 0 : r01(R, -FF.side, FF.side);
    F.da = boss ? -1.2 : -r01(R, FF.below[0], FF.below[1]);
    F.dz = boss ? FF.bossZ : r01(R, FF.keepZ[0], FF.keepZ[1]);
    F.u = this.pu + F.du * 2;
    F.a = clamp(this.pa + F.da + 3, FF.aMin, FF.aMax + 3);
    F.z = r01(R, FF.spawnZ[0], FF.spawnZ[1]);
    F.st = 'in';
    F.t = 0;
    F.flash = 0;
    F.minA = F.minS = -Infinity;
    F.salvo = 0;
    F.ph = R() * 6.28;
    F.cool = boss ? r01(R, FF.bossCool[0], FF.bossCool[1]) : r01(R, FF.coolFirst[0], FF.coolFirst[1]);
    this.emit(boss ? 'spawn' : 'spawn', F, F.u, F.a, F.z, 0, boss);
    return true;
  }

  /** Se van todos los que vuelan (al cruzar el portal: no te siguen al tramo siguiente); el jefe, no. */
  leaveAll(): void {
    for (const F of this.foes)
      if (F.st !== 'off' && F.st !== 'fall' && F.st !== 'leave' && F.kind !== 'boss') {
        F.st = 'leave';
        F.t = 0;
        this.emit('leave', F, F.u, F.a, F.z);
      }
    for (const S of this.shots) S.on = false;
  }

  /** Dónde se queda `F` ahora (m): a tu lado, por debajo y por delante, con su vaivén (sin salirse del vuelo). */
  private keepU(F: FfFoe): number {
    return clamp(this.pu + F.du + Math.sin(F.ph) * FF.sway, -FF.uMax - 1, FF.uMax + 1);
  }
  private keepA(F: FfFoe): number {
    return clamp(this.pa + F.da + Math.sin(F.ph * 0.7 + 1) * FF.sway * 0.6, 0.6, FF.aMax);
  }

  /** Un fotograma. */
  step(dt: number, I: FfIn): void {
    this.ev.length = 0;
    if (dt <= 0) return;
    this.pu = I.u;
    this.pa = I.a;
    // (lo que ataca: nunca dos a la vez)
    let busy = false;
    for (const F of this.foes) if (F.st === 'wind' || F.st === 'go' || (F.kind === 'boss' && F.salvo > 0)) busy = true;
    for (const S of this.shots) if (S.on) busy = true;
    for (const F of this.foes) if (F.st !== 'off') busy = this.foeStep(F, dt, I, busy);
    // (sin meterse en los edificios: por debajo de lo que tienen debajo, suben suave hasta pasar por encima)
    for (const F of this.foes) {
      if (F.st === 'off' || F.st === 'fall' || F.minA === -Infinity) {
        F.minS = -Infinity;
        continue;
      }
      // (el suelo que sube, suave: sin saltos al llegar a un edificio alto; el que baja, enseguida)
      if (F.minS === -Infinity) F.minS = Math.min(F.a, F.minA);
      F.minS = F.minA > F.minS ? F.minS + (F.minA - F.minS) * Math.min(1, dt * FF.climbK) : F.minA;
      if (F.a < F.minS) F.a = F.minS;
    }
    for (const S of this.shots) if (S.on) this.shotStep(S, dt, I);
  }

  /** Lo más bajo que puede ir el volador `id` ahora (m, en el marco del vuelo). */
  floor(id: number, minA: number): void {
    const F = this.foes.find((q) => q.id === id && q.st !== 'off');
    if (F) F.minA = minA;
  }

  private foeStep(F: FfFoe, dt: number, I: FfIn, busy: boolean): boolean {
    F.t += dt;
    F.ph += dt * 1.3;
    F.flash = Math.max(0, F.flash - dt);
    const k = 1 - Math.exp(-dt / FF.follow), boss = F.kind === 'boss';
    switch (F.st) {
      case 'in':
      case 'hold':
      case 'back': {
        // te sigue a tu lado y por debajo, con su retraso; al llegar, espera su turno
        F.u += (this.keepU(F) - F.u) * k;
        F.a += (this.keepA(F) - F.a) * k;
        F.z += (F.dz - F.z) * (1 - Math.exp(-dt / (F.st === 'in' ? 1.1 : 0.5)));
        if (F.st !== 'hold' && Math.abs(F.z - F.dz) < 0.6) {
          F.st = 'hold';
          F.t = 0;
        }
        if (F.st === 'hold' && I.fight) {
          if (boss && F.salvo > 0) {
            // la ráfaga del jefe: cada `salvoGap` s, otra bola
            F.cool -= dt;
            if (F.cool <= 0) this.fire(F, I);
            return true;
          }
          if (!busy) F.cool -= dt;
          if (F.cool <= 0 && !busy) {
            F.st = 'wind';
            F.t = 0;
            this.emit('wind', F, F.u, F.a, F.z, 0, boss);
            return true;
          }
        }
        return busy;
      }
      case 'wind': {
        // se echa atrás y ruge (el aviso): coge carrerilla y sube
        F.u += (this.keepU(F) - F.u) * k;
        F.a += (this.keepA(F) + 0.6 - F.a) * Math.min(1, dt * 3);
        F.z += (F.dz + FF.runUp - F.z) * Math.min(1, dt * 3);
        if (F.t < FF.windup) return true;
        if (FF_KIND[F.kind].act === 'lunge') {
          // se lanza adonde vas a estar
          F.st = 'go';
          F.t = 0;
          F.fu = F.u;
          F.fa = F.a;
          F.fz = F.z;
          F.tu = clamp(I.u + I.vu * FF.lead, -FF.uMax, FF.uMax);
          F.ta = clamp(I.a + I.va * FF.lead, FF.aMin, FF.aMax);
          this.emit('go', F, F.u, F.a, F.z);
        } else {
          if (boss) F.salvo = FF.salvo;
          this.fire(F, I);
          F.st = 'hold';
          F.t = 0;
        }
        return true;
      }
      case 'go': {
        const x = ease(Math.min(1, F.t / FF.lungeT));
        F.u = F.fu + (F.tu - F.fu) * x;
        F.a = F.fa + (F.ta - F.fa) * x;
        F.z = F.fz * (1 - x);
        if (F.t >= FF.lungeT) {
          this.judge(F, null, F.tu, F.ta, I);
          F.st = 'back';
          F.t = 0;
          F.cool = r01(this.rnd, FF.cool[0], FF.cool[1]);
        }
        return true;
      }
      case 'fall': {
        // derribado: cae dando vueltas y se queda atrás
        F.a -= 4.9 * dt * (1 + 2 * F.t);
        F.z -= 6 * dt;
        if (F.t > FF.fallT) F.st = 'off';
        return busy;
      }
      case 'leave': {
        F.a += 5 * dt;
        F.z += 18 * dt;
        if (F.t > FF.leaveT) F.st = 'off';
        return busy;
      }
    }
    return busy;
  }

  // una bola de `F` hacia donde vas a estar (la del jefe, más grande)
  private fire(F: FfFoe, I: FfIn): void {
    const S = this.shots.find((s) => !s.on);
    const boss = F.kind === 'boss';
    if (boss) {
      F.salvo = Math.max(0, F.salvo - 1);
      F.cool = F.salvo > 0 ? FF.salvoGap : r01(this.rnd, FF.bossCool[0], FF.bossCool[1]);
    } else F.cool = r01(this.rnd, FF.cool[0], FF.cool[1]);
    if (!S) return;
    S.on = true;
    S.from = F.id;
    S.big = boss;
    S.fu = S.u = F.u;
    S.fa = S.a = F.a;
    S.fz = S.z = F.z;
    // (la ráfaga del jefe se abre un poco: no basta con quedarse quieto ni con apartarse un palmo)
    const spread = boss ? (FF.salvo - F.salvo - 1) * 0.9 * (this.rnd() < 0.5 ? -1 : 1) : 0;
    S.tu = clamp(I.u + I.vu * FF.lead + spread * 0.5, -FF.uMax, FF.uMax);
    S.ta = clamp(I.a + I.va * FF.lead, FF.aMin, FF.aMax);
    S.t = 0;
    S.dur = FF.shotT;
    this.emit('fire', F, F.u, F.a, F.z, 0, boss);
  }

  private shotStep(S: FfShot, dt: number, I: FfIn): void {
    S.t += dt;
    const x = Math.min(1, S.t / S.dur);
    S.u = S.fu + (S.tu - S.fu) * x;
    S.a = S.fa + (S.ta - S.fa) * x;
    S.z = S.fz * (1 - x);
    if (x < 1) return;
    S.on = false;
    this.judge(null, S, S.tu, S.ta, I);
  }

  // llega a donde apuntaba: si estás ahí, te da; si no, lo has esquivado
  private judge(F: FfFoe | null, S: FfShot | null, u: number, a: number, I: FfIn): void {
    const who = F ?? this.foes.find((q) => q.id === S?.from) ?? null, big = !!S?.big;
    if (Math.hypot(I.u - u, I.a - a) < FF.hitR) this.emit('hurt', who, u, a, 0, 0, big);
    else this.emit('dodge', who, u, a, 0, 0, big);
  }

  /** Tu rayo (levantar un brazo): al que va a atacar o, si no, al más cercano de los que se ven (`see` m por delante como
   * mucho). Devuelve a quién (null: no había nadie). */
  shoot(dmg = 1, see = 40): FfFoe | null {
    let best: FfFoe | null = null, bk = Infinity;
    for (const F of this.foes) {
      if (F.st === 'off' || F.st === 'fall' || F.st === 'leave' || F.z > see) continue;
      // (primero el que ataca: así el rayo sirve para pararlo)
      const k = (F.st === 'wind' || F.st === 'go' ? 0 : 100) + F.z;
      if (k < bk) {
        bk = k;
        best = F;
      }
    }
    if (!best) {
      this.emit('shot', null, this.pu, this.pa - 1, 12);
      return null;
    }
    return this.strike(best, dmg);
  }

  /** De pie, el rayo de la sacudida va al que apuntas (`id`): si ya no vuela, nada. */
  shootAt(id: number, dmg = 1): FfFoe | null {
    const F = this.foes.find((f) => f.id === id && f.st !== 'off' && f.st !== 'fall' && f.st !== 'leave');
    return F ? this.strike(F, dmg) : null;
  }

  private strike(F: FfFoe, dmg: number): FfFoe {
    this.emit('shot', F, F.u, F.a, F.z, dmg);
    F.hp -= dmg;
    F.flash = 0.25;
    if (F.hp <= 0) {
      F.st = 'fall';
      F.t = 0;
      F.salvo = 0;
      this.kills++;
      this.emit('kill', F, F.u, F.a, F.z, FF_KIND[F.kind].pts, F.kind === 'boss');
      // (las bolas que aún vuelan siguen: ya las ha soltado)
    } else this.emit('hit', F, F.u, F.a, F.z, dmg, F.kind === 'boss');
    return F;
  }
}

/**
 * El rayo al levantar un brazo, como en la plancha a un brazo (src/exercise/floor.ts, `plank1`): cada mano tiene su suelo
 * (donde se apoya; aprendido de lo más bajo que se ve) y, si se levanta más de `LIFT` m sobre él y aguanta `HOLD` s con la otra
 * apoyada, dispara una vez (hasta que vuelve a bajar). Lógica pura.
 */
export const ARM = { lift: 0.18, hold: 0.3, lost: 0.6, floor: [0.02, 0.35] as const };
interface ArmSide {
  floor: number;
  up: boolean;
  fired: boolean;
  t: number;
  lost: number;
  seen: boolean;
}
export class ArmShot {
  private readonly s: [ArmSide, ArmSide] = [
    { floor: 0.1, up: false, fired: false, t: 0, lost: 0, seen: false },
    { floor: 0.1, up: false, fired: false, t: 0, lost: 0, seen: false },
  ];

  reset(): void {
    for (const d of this.s) Object.assign(d, { floor: 0.1, up: false, fired: false, t: 0, lost: 0, seen: false });
  }

  /** ¿Está levantada la mano `i` (0 izquierda, 1 derecha)? */
  lifted(i: number): boolean {
    return this.s[i].up;
  }

  /** Un fotograma con las muñecas (`ok`: se ve; `y`: su altura, m). Devuelve la mano que dispara (0, 1) o −1. */
  step(dt: number, l: { ok: boolean; y: number }, r: { ok: boolean; y: number }): number {
    let out = -1;
    const H = [l, r];
    // (la otra mano, levantada: con las dos arriba no se dispara; como en la plancha a un brazo, por su altura)
    const up = (i: number): boolean => H[i].ok && this.s[i].seen && H[i].y > this.s[i].floor + ARM.lift;
    const up0 = up(0), up1 = up(1);
    for (let i = 0; i < 2; i++) {
      const h = H[i], d = this.s[i], oUp = i === 0 ? up1 : up0;
      if (!h.ok) {
        d.lost += dt;
        if (d.lost > ARM.lost) {
          d.up = false;
          d.fired = false;
        }
        continue;
      }
      d.lost = 0;
      const y = h.y;
      if (!d.seen) {
        d.seen = true;
        d.floor = clamp(y, ARM.floor[0], ARM.floor[1]);
      }
      // (la muñeca apoyada: el suelo baja enseguida y sube despacio, solo con la mano abajo)
      if (y < d.floor || !d.up) d.floor = clamp(d.floor + (y - d.floor) * Math.min(1, y < d.floor ? 0.5 : dt * 0.3), ARM.floor[0], ARM.floor[1]);
      if (!d.up) {
        if (y > d.floor + ARM.lift && !oUp) {
          d.up = true;
          d.fired = false;
          d.t = 0;
        }
      } else {
        d.t += dt;
        if (y < d.floor + ARM.lift * 0.5) d.up = false;
        else if (oUp) d.fired = true; // (las dos arriba: esta subida ya no dispara)
        else if (!d.fired && d.t >= ARM.hold) {
          d.fired = true;
          out = i;
        }
      }
    }
    return out;
  }
}
