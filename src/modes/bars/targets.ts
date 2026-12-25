/**
 * Los objetivos del modo Barras que se revientan con la cabeza, como en RepArena (src/72_bars.js: TGT, barGap,
 * frontTarget, barTopPoint, barLat, barNextSide, barSlot, barFront, HeadTarget, barRep, barBlast y buildBarWave; con los
 * mismos números y el azar en el mismo orden). Sin lo que se ve (la pompa irisada, la avispa y sus huesos, la guía): de
 * cada uno sale dónde pintarlo (`disp`, en la arena) y lo que hace falta para animarlo (`curl`, `ch`, `rotY`, `rotX`,
 * `shell`, `fade`, `scale`, `glowOn`, `guide`).
 *  - Cada uno espera en el punto más alto previsto de la cabeza (o apartado a un lado, con «Por los lados»); el siguiente,
 *    detrás. Llegan en lo que dura una repetición (±15 %): nunca dos a la vez.
 *  - Revienta al llegar arriba (la repetición le da) o si la cabeza lo alcanza subiendo (esa subida cuenta).
 *  - Si esperas más de «Espera» (barWait), la pompa se escapa y la avispa te pica; vuelven a la cola de la oleada.
 *  - Las avispas amagan picarte mientras esperan (más a menudo cuanto más esperas).
 *  - Para que no sean todas iguales (RepArena XR): a veces llegan dos seguidas y luego hay un respiro; a veces la pompa es un racimo, que
 *    al reventar suelta tres pequeñas delante de la cara y estallan una a una mientras aguantas arriba (puntos de más; si bajas, se van);
 *    y la última de cada oleada sin jefe es dorada (el triple).
 * Lógica pura, sin IWSDK (con pruebas en tests/unit).
 */
import { Vector3 } from 'three';
import { standOff } from '../../combat/skim.js';
import { type BarDetector, type BarHits, barPose, barReq, POW_DMG, powRgb } from './detect.js';
import { type BarEvent, type BarsEnv, clamp, fwdH, rand, smooth, TAU, toArena, toWorld, UP } from './env.js';
import { dipOne, eqAxes, eqKind, eqLocal, eqWorld } from './equip.js';

/** Cada clase de objetivo (RepArena: TGT): su radio de choque con la cabeza, su modelo, su tamaño y si es jefe. */
export interface TargetKind {
  r: number;
  rig?: 'stinger' | 'drone' | 'carrier';
  scale?: number;
  wasp?: boolean;
  boss?: boolean;
}
export const TGT: Record<string, TargetKind> = {
  bubble: { r: 0.1 },
  bigbubble: { r: 0.17, boss: true },
  wasp: { rig: 'stinger', scale: 1.0, r: 0.11, wasp: true },
  queen: { rig: 'stinger', scale: 1.8, r: 0.19, wasp: true, boss: true },
  drone: { rig: 'drone', scale: 0.65, r: 0.13 },
  hornet: { rig: 'stinger', scale: 0.8, r: 0.09, wasp: true },
  carrier: { rig: 'carrier', scale: 1.3, r: 0.28, boss: true },
  mini: { r: 0.06 },
};
/** El racimo: cuántas pequeñas suelta, lo que hay que aguantar arriba para cada una (s), lo que da cada una y todas. */
export const CLUSTER = { n: 3, hold: 0.4, pts: 50, all: 150 };
/** Las gotas de colores al reventar una pompa (RepArena: BUBBLE_SPLASH). */
export const BUBBLE_SPLASH: [number, number, number][] = [[1, 0.45, 0.85], [0.45, 0.85, 1], [1, 0.95, 0.45], [0.55, 1, 0.6]];

export interface TargetSpec {
  kind: string;
  hp: number;
  /** Su fuerza (las vidas que quita cada golpe), si la tiene. */
  fk?: string;
  /** Lo que se espera tras ella hasta la siguiente, en veces lo que dura una repetición. */
  wait?: number;
  /** Las pequeñas que suelta al reventar y si es la dorada. */
  split?: number;
  gold?: boolean;
  /** Una de las pequeñas: de dónde sale y dónde se queda (en la arena), y si es la última. */
  at?: Vector3;
  to?: Vector3;
  last?: boolean;
  /** Hace falta ya (estás subiendo): sale de cerca, nunca de una compuerta. */
  now?: boolean;
}

/** Lo que dura una repetición de cada ejercicio de barras (RepArena: repTimeOf(ex, 'bars')). */
export const BAR_REP_T: Record<string, number> = { row: 2.6, pullup: 3.2, hang: 1 };
/** Entre un objetivo y el siguiente, lo que dura una repetición (`rep`, la tuya; ±15 %): llegan espaciados de forma pareja sin ser un
 * metrónomo. */
export const barGap = (env: BarsEnv, wait = 1, rep = BAR_REP_T[env.str('exercise')] ?? 3.2): number => rep * wait * rand(env, 0.85, 1.15);
/** Tras reventar uno, lo que tarda en salir el siguiente (s) y, tras una pareja, el respiro (en veces lo que dura tu repetición). */
const NEXT = 0.3, BREATH = 0.75;
/** Subiendo con el siguiente aún de camino, acude a donde llegará tu cabeza (s: lo que tarda en recorrer casi dos tercios de lo que le
 * queda): reventarlo es con la cabeza y a la vista, no de lejos. */
const DASH = 0.1;
/** Reventarlo con la cabeza cuenta si te falta menos que esto para la altura pedida (m). */
const TOUCH = 0.06;
/** Lo que se aparta de su sitio cada uno que espera detrás, en el remo (m, hacia los pies y hacia arriba): por donde se mira. */
const ROW_NEXT = [0.36, 0.2];

/** Las repeticiones, si es jefe y los segundos de colgado de la oleada i (RepArena: waveReps, isBossWave, hangSecs). */
export const waveReps = (env: BarsEnv, i: number): number => env.sesWave(i) || Math.max(1, Math.round(env.s('repsWave') + env.s('repsInc') * i));
export const isBossWave = (env: BarsEnv, i: number): boolean => (env.nWaves() ? i === env.nWaves() - 1 : (i + 1) % 5 === 0);
export const hangSecs = (env: BarsEnv, i: number): number => env.sesWave(i) || env.s('hangTime') + env.s('hangInc') * i;

/** La cola de la oleada i: tantos como repeticiones y, en la del jefe, uno grande que aguanta varios cabezazos
 * (RepArena: buildBarWave; colgado, ninguno). */
export function buildBarWave(env: BarsEnv, i: number): TargetSpec[] {
  if (env.str('exercise') === 'hang') return [];
  let total = waveReps(env, i);
  const list: TargetSpec[] = [], bugs = env.str('barTarget') === 'bugs';
  let boss: TargetSpec | null = null;
  if (isBossWave(env, i)) {
    const b = Math.min(total, Math.min(5, Math.max(3, Math.round(total * 0.2))));
    boss = { kind: bugs ? 'queen' : 'bigbubble', hp: b };
    total -= b;
  }
  // sueltas, de dos en dos o, las pompas, en racimo (de media, al mismo ritmo); nunca dos racimos seguidos: aguantar arriba cansa
  let prev = '';
  while (total > 0) {
    const r = env.rnd(), fig = r < 0.3 && total > 1 && list.length ? 'dos' : r < 0.55 && !bugs && prev !== 'racimo' && list.length ? 'racimo' : 'una', kind = bugs ? 'wasp' : 'bubble';
    if (fig === 'dos') list.push({ kind, hp: 1, wait: 0.25 }, { kind, hp: 1, wait: 1.75 });
    else list.push({ kind, hp: 1, ...(fig === 'racimo' ? { split: CLUSTER.n } : null) });
    total -= fig === 'dos' ? 2 : 1;
    prev = fig;
  }
  if (boss) list.push(boss);
  else if (!bugs && list.length) list[list.length - 1] = { kind: 'bubble', hp: 1, gold: true };
  return list;
}

const _bt = new Vector3(), _bq = new Vector3(), _bw = new Vector3(), _ba = new Vector3(), _bf = new Vector3(), _tA = new Vector3(), _tG = new Vector3(), _ce = new Vector3();
/** En el remo, el objetivo espera casi a la altura de la barra (ROW_TOP por debajo: el usuario los quiere ahí, para
 * obligar a subir del todo). */
export const ROW_TOP = 0.06;
const rowTopY = (bar: BarDetector, env: BarsEnv): number => Math.max(bar.ref + barReq(env) + 0.04, env.s('dipH') / 100 - ROW_TOP);

/** El punto más alto previsto de la cabeza (en la arena) (RepArena: barTopPoint). En el remo, pasado el borde de la
 * barra hacia tu cabeza (con una paralela, al otro lado de la barra; con dos, más allá de su extremo), que es donde llega
 * la cabeza al subir. */
export function barTopPoint(out: Vector3, bar: BarDetector, env: BarsEnv): Vector3 {
  if (env.str('exercise') === 'row') {
    const e = barPose(env), L = env.s('dipLen') / 200, l = eqLocal(e, _bt.copy(bar.mountXZ), _bt), y = rowTopY(bar, env);
    if (dipOne(env.str('dipBars'))) eqWorld(e, (Math.sign(l.x) || 1) * 0.12, y, clamp(l.z, -L, L), out);
    else eqWorld(e, l.x, y, (Math.sign(l.z) || 1) * (L + 0.1), out);
    return toArena(env.arena, out, out);
  }
  out.set(bar.refXZ.x + bar.drift.x + bar.front.x, bar.ref + barReq(env) + 0.04, bar.refXZ.z + bar.drift.z + bar.front.z);
  out.y = Math.min(out.y, env.s('doorH') / 100 - 0.06);
  return out;
}
/** Hacia los lados del cuerpo (en la arena, en horizontal): a lo largo de la barra de dominadas; en el remo, de una
 * paralela a la otra (con una sola, a lo largo de ella: estás tumbado cruzado debajo) (RepArena: barLat). */
export function barLat(out: Vector3, env: BarsEnv): Vector3 {
  const e = barPose(env);
  if (eqKind(env.str('exercise')) === 'dip' && dipOne(env.str('dipBars'))) eqAxes(e, null, out);
  else eqAxes(e, out);
  return out.applyAxisAngle(UP, -env.arena.ry);
}
/** «Por los lados»: cada objetivo se para apartado barOffset cm hacia su lado (RepArena: barSidesOn). */
export const barSidesOn = (env: BarsEnv): boolean => env.s('barMix') > 0 && env.str('exercise') !== 'hang';
/** ¿Este llega por un lado? Se reparten por igual (los del centro, entre medias) y los de los lados alternan izquierda y
 * derecha (RepArena: barNextSide): −1, 1 o 0 (al centro). */
export function barNextSide(bar: BarDetector, env: BarsEnv): number {
  if (!barSidesOn(env)) return 0;
  bar.acc = (bar.acc === undefined ? 0.5 : bar.acc) + env.s('barMix') / 100;
  if (bar.acc < 1 - 1e-6) return 0;
  bar.acc -= 1;
  return (bar.side = -(bar.side || 1));
}
/** El sitio donde espera el idx-ésimo de la fila (en la arena): el primero, arriba; los demás, al lado (en la barra) o hacia los pies (en
 * el remo), 42 cm cada uno y algo más altos. */
export function barSlot(idx: number, out: Vector3, side: number, bar: BarDetector, env: BarsEnv): Vector3 {
  barTopPoint(out, bar, env);
  if (barSidesOn(env) && side) {
    out.addScaledVector(barLat(_bq, env), side * (env.s('barOffset') / 100 + 0.42 * idx));
    if (idx) out.y += 0.06;
    return out;
  }
  if (!idx) return out;
  const e = barPose(env), w = toWorld(env.arena, out, _bw);
  if (eqKind(env.str('exercise')) === 'door') {
    eqAxes(e, _ba);
    w.addScaledVector(_ba, 0.42 * idx);
    w.y += 0.06;
  } else {
    // (en el remo, hacia los pies y algo más altos: detrás de la coronilla no se veían)
    w.addScaledVector(barFront(w, _ba, env), ROW_NEXT[0] * idx);
    w.y += ROW_NEXT[1] * idx;
  }
  return toArena(env.arena, w, out);
}
/** Hacia dónde está «delante» para los que llegan (en el mundo, desde su sitio w): en la barra, hacia donde miras (o la
 * normal de la puerta, si se parece); en el remo, hacia los pies (RepArena: barFront). */
export function barFront(w: Vector3, dir: Vector3, env: BarsEnv): Vector3 {
  const e = barPose(env);
  if (eqKind(env.str('exercise')) === 'door') {
    fwdH(env.head.q, dir);
    eqAxes(e, null, _bf);
    if (_bf.dot(dir) < 0) _bf.negate();
    if (_bf.dot(dir) > 0.5) dir.copy(_bf);
  } else {
    dir.set(e.x - w.x, 0, e.z - w.z);
    if (dir.lengthSq() < 1e-4) eqAxes(e, null, dir);
    dir.normalize();
  }
  return dir;
}

/** Lo cerca de tus ojos que se planta la abeja al picarte (m, más lo que abulta). */
const STING_AT = 0.2;
/** En el remo, lo que se adelantan hacia tus pies al salir (m): a unos 45° por encima del suelo, a la vista. */
const ROW_FROM = 1.5;
/** Una compuerta de las que tienes delante (al azar), o −1: la barra está donde está tu puerta, y las compuertas pueden quedarte a un
 * lado o a la espalda. w: desde dónde (en el mundo); dir: hacia dónde miras. */
export function gateAhead(w: Vector3, dir: Vector3, env: BarsEnv): number {
  let n = 0, pick = -1;
  for (let i = 0; i < env.gates.length; i++) {
    const g = env.gates[i];
    toWorld(env.arena, _tG.set(g.x, 0, g.z), _tG);
    const dx = _tG.x - w.x, dz = _tG.z - w.z, d = Math.hypot(dx, dz) || 1;
    if ((dx * dir.x + dz * dir.z) / d < 0.75) continue; // (a más de unos 41° de donde miras)
    n++;
    if (env.rnd() * n < 1) pick = i;
  }
  return pick;
}

export type TargetMode = 'approach' | 'wait' | 'attack' | 'flee' | 'leave' | 'mini';

export class HeadTarget {
  readonly type = 'target';
  readonly K: TargetKind;
  readonly kind: string;
  /** Pompa (sin modelo) o bicho. */
  readonly bubble: boolean;
  hp: number;
  readonly maxHp: number;
  fk?: string;
  alive = true;
  mode: TargetMode = 'approach';
  t = 0;
  waitT = 0;
  readonly radius: number;
  /** Su sitio de espera y dónde está (en la arena), de dónde salió al atacar o huir. */
  readonly slot = new Vector3();
  readonly pos = new Vector3();
  readonly from = new Vector3();
  /** Hacia dónde se va tras picarte (en la arena, en horizontal). */
  readonly away = new Vector3(0, 0, -1);
  /** El destello de un golpe (s). */
  flick = 0;
  readonly ph: number;
  /** Avispa: amagos de picar (se lanza hacia tu cara y se retira) y el abdomen que se dobla para clavar el aguijón. */
  feint = 0;
  feintT: number;
  feintOn = false;
  curl = 0;
  ch = 0;
  readonly off = new Vector3();
  /** La fase de la película de la pompa (RepArena: uPh del material). */
  readonly uPh: number;
  /** −1, 1: llega por ese lado; 0, al centro. */
  readonly side: number;
  speed: number;
  /** Donde reventó (en el mundo). */
  deadAt: Vector3 | null = null;
  /** Lo que se ve: dónde pintarlo (en la arena), su giro (avispa), la forma de la pompa, su transparencia al escaparse,
   * su tamaño al huir, si brilla (parpadea tras un golpe), si se ve su guía (la línea hacia tu cara en la barra) y si
   * zumba. */
  readonly disp = new Vector3();
  rotY = 0;
  rotX = 0;
  readonly shell = new Vector3();
  fade = 1;
  scale: number;
  glowOn = true;
  guide = false;
  readonly hasGuide: boolean;
  readonly buzz: boolean;
  /** La dorada, las que suelta al reventar y, si es una de ellas, si es la última. */
  readonly gold: boolean;
  private readonly split: number;
  private readonly last: boolean;
  /** Las pequeñas: por encima de esta altura (m sobre la de abajo) cuenta como aguantar arriba. */
  private upTo = 0;
  /** Lo que lleva acudiendo a tu cabeza (s). */
  private dashT = 0;

  constructor(spec: TargetSpec, private field: BarField, env: BarsEnv, out: BarEvent[]) {
    const K = TGT[spec.kind], bar = field.bar, door = eqKind(env.str('exercise')) === 'door';
    this.K = K;
    this.kind = spec.kind;
    this.bubble = !K.rig;
    this.hp = this.maxHp = spec.hp;
    this.radius = K.r;
    this.ph = rand(env, 0, TAU);
    this.feintT = rand(env, 1.2, 2.2);
    this.uPh = this.bubble ? rand(env, 0, 6) : 0;
    this.scale = K.scale || 1;
    this.shell.setScalar(K.r);
    this.gold = !!spec.gold;
    this.split = spec.split ?? 0;
    this.last = !!spec.last;
    if (spec.at && spec.to) {
      // (una de las pequeñas del racimo: sale de donde reventó la grande y se queda delante de la cara)
      this.hasGuide = this.buzz = false;
      this.side = this.speed = 0;
      this.mode = 'mini';
      // (arriba es donde reventó la grande, que se alcanza con la cabeza antes de acabar la subida)
      this.upTo = Math.min(barReq(env) - 0.05, env.head.p.y - bar.ref - 0.02);
      this.pos.copy(spec.at);
      this.disp.copy(spec.at);
      this.slot.copy(spec.to);
      return;
    }
    this.hasGuide = door;
    this.side = barNextSide(bar, env); // por un lado (izquierda y derecha, por turnos: los dos brazos por igual) o al centro
    barSlot(this.slotIndex(), this.slot, this.side, bar, env);
    let gate = false, gi = -1;
    // en el remo (RepArena XR) bajan de lo alto y de hacia los pies, por donde se mira: colgado boca arriba no se mira al techo, sino
    // hacia adelante y unos 30° hacia arriba (lo dijo el usuario en el parapente); a plomo, o a ras de las piernas, no se veían venir
    const fromTop = !door;
    if (this.side && fromTop) {
      const w = toWorld(env.arena, this.slot, _bw);
      w.addScaledVector(barFront(w, _bq, env), ROW_FROM);
      w.addScaledVector(barLat(_ba, env).applyAxisAngle(UP, env.arena.ry), this.side * 0.9);
      w.y += rand(env, 1.2, 1.5);
      toArena(env.arena, w, this.pos);
      if (!this.bubble && K.wasp) out.push({ type: 'snd', name: 'hiss', args: [toWorld(env.arena, this.pos, new Vector3()), K.boss ? 0.6 : 0.9, 'wasp'] });
    } else if (fromTop) {
      const w = toWorld(env.arena, this.slot, _bw), dir = barFront(w, _ba, env);
      const a = rand(env, -0.3, 0.3) * -dir.z, b = rand(env, 1.3, 1.6), c = rand(env, -0.3, 0.3) * dir.x;
      w.addScaledVector(dir, ROW_FROM).add(_bq.set(a, b, c));
      toArena(env.arena, w, this.pos);
      if (!this.bubble && K.wasp) out.push({ type: 'snd', name: 'hiss', args: [toWorld(env.arena, this.pos, new Vector3()), K.boss ? 0.6 : 0.9, 'wasp'] });
    } else if (this.side) {
      // (en la barra) por los lados: llega en diagonal, desde delante y desde su lado (algo por encima), y se para apartado
      // del centro; así se le ve venir sin girar mucho la cabeza
      const F = barFront(toWorld(env.arena, barTopPoint(_bw, bar, env), _bw), _bq, env), L = barLat(_ba, env).applyAxisAngle(UP, env.arena.ry);
      const w = toWorld(env.arena, this.slot, _bw);
      w.addScaledVector(F, 1.9).addScaledVector(L, this.side * 1.5);
      w.y += rand(env, 0.15, 0.35);
      toArena(env.arena, w, this.pos);
      if (!this.bubble && K.wasp) out.push({ type: 'snd', name: 'hiss', args: [toWorld(env.arena, this.pos, new Vector3()), K.boss ? 0.6 : 0.9, 'wasp'] });
    } else if (this.bubble || spec.now || (gi = gateAhead(toWorld(env.arena, this.slot, _bw), barFront(_bw, _ba, env), env)) < 0) {
      // (en la barra) llega flotando desde delante, desde donde miras (sin compuertas a la vista, también los bichos)
      const w = toWorld(env.arena, this.slot, _bw), dir = barFront(w, _ba, env);
      const a = rand(env, -0.5, 0.5) * -dir.z, b = rand(env, 0.1, 0.4), c = rand(env, -0.5, 0.5) * dir.x;
      w.addScaledVector(dir, 3.2).add(_bq.set(a, b, c));
      toArena(env.arena, w, this.pos);
    } else gate = true;
    if (gate) {
      // sale de una compuerta y vuela recto
      const g = env.gates[gi], r = g.ry;
      out.push({ type: 'gate', index: gi, openT: Math.min(10, 1.2 + env.dv('barArrive')) });
      this.pos.set(g.x - 0.6 * Math.sin(r), 1.5 * g.scale, g.z - 0.6 * Math.cos(r));
      if (K.wasp) out.push({ type: 'snd', name: 'hiss', args: [toWorld(env.arena, this.pos, new Vector3()), K.boss ? 0.6 : 0.9, 'wasp'] });
    }
    this.buzz = !this.bubble;
    this.speed = Math.max(0.2, this.pos.distanceTo(this.slot) / env.dv('barArrive'));
    this.disp.copy(this.pos);
  }

  /** Dónde está en el mundo (reventado: donde estaba) (RepArena: center). */
  center(out: Vector3, env: BarsEnv): Vector3 {
    if (this.deadAt) return out.copy(this.deadAt);
    return toWorld(env.arena, this.disp, out);
  }
  /** Su sitio en la fila: cuántos llegando o esperando van delante (RepArena: slotIndex). */
  slotIndex(): number {
    let i = 0;
    for (const o of this.field.targets) {
      if (o === this) break;
      if (o.alive && (o.mode === 'approach' || o.mode === 'wait')) i++;
    }
    return i;
  }

  /** Cada fotograma (RepArena: update, sin lo que se ve). `HL`: la cabeza en la arena. */
  update(dt: number, t: number, env: BarsEnv, out: BarEvent[]): void {
    const bar = this.field.bar, HL = bar.hl;
    this.t += dt;
    const play = env.state === 'play', idx = this.slotIndex();
    // (mientras estás arriba, el siguiente espera apartado: en su sitio te quedaría dentro de la cara, y delante del racimo)
    const back = play && bar.det === 'top' ? (this.field.firstMini() ? 2 : 1) : 0;
    if (this.mode === 'approach' || this.mode === 'wait') barSlot(idx + back, this.slot, this.side, bar, env);
    // si la cabeza lo alcanza mientras subes, revienta aunque no haya llegado a su sitio y esa subida cuenta como
    // repetición. Solo subiendo (colgado o bajando, un roce no regala nada) y ya casi arriba: si no, media subida valía o no según
    // hubiera llegado la pompa
    if (play && this.alive && (this.mode === 'approach' || this.mode === 'wait') && !bar.contact && bar.det === 'rising' && env.head.p.y - bar.ref >= barReq(env) - TOUCH && toWorld(env.arena, this.pos, _bw).distanceTo(env.head.p) < this.radius + 0.09) {
      // cuenta como la repetición de esta subida (si era el último, la oleada acaba ya y la subida no llegaría a contar)
      bar.contact = true;
      this.field.last = this;
      this.field.beat();
      out.push({ type: 'rep', perfect: false, fast: false, contact: true });
      this.onHit(1, false, env, out);
      if (!this.alive) {
        out.push({ type: 'killed', target: this });
        return;
      } // el jefe necesita varios cabezazos
    }
    if (this.mode === 'approach') {
      if (play || env.state === 'mount') {
        const to = _tA.subVectors(this.slot, this.pos), d = to.length();
        if (d < 0.03) {
          this.mode = 'wait';
          this.waitT = 0;
        } else {
          this.dashT = play && !idx && this.field.up ? this.dashT + dt : 0;
          const v = Math.max(this.speed, (d / DASH) * Math.min(1, this.dashT / 0.1));
          this.pos.addScaledVector(to.divideScalar(d), Math.min(d, v * dt));
        }
      }
    } else if (this.mode === 'wait') {
      this.pos.lerp(this.slot, 1 - Math.exp(-dt * 6));
      if (!idx && play && env.s('barWait') > 0) {
        this.waitT += dt;
        if (this.waitT > env.s('barWait')) this.timeout(env, out);
      }
    } else if (this.mode === 'attack' && this.K.wasp) {
      // carga (se echa atrás doblada) y se lanza a picarte: baja hasta plantarse delante de tus ojos (dentro de la cara no se ve nada)
      const W = 0.45, aim = toArena(env.arena, _ba.set(0, -0.12, -1).applyQuaternion(env.head.q).multiplyScalar(this.scale * 0.17 + STING_AT).add(env.head.p), _ba), back = _bq.subVectors(aim, this.from).normalize().multiplyScalar(-0.12);
      if (this.t < W) {
        const k = smooth(this.t / W);
        this.ch = k;
        this.curl = Math.max(this.curl, 0.85);
        this.pos.copy(this.from).addScaledVector(back, k);
      } else {
        const k = Math.min(1, (this.t - W) / 0.3);
        this.ch = 1;
        this.curl = 1;
        this.pos.copy(this.from).add(back).lerp(aim, smooth(k));
        if (k >= 1) {
          const c = this.center(new Vector3(), env);
          out.push({ type: 'hurt', target: this });
          out.push({ type: 'say', text: '¡Te ha picado!', col: '#ff3b5c', dur: 1.2, toast: true });
          out.push({ type: 'snd', name: 'hiss', args: [c, 0.5, 'wasp'] });
          out.push({ type: 'fx', name: 'ichor', at: c, args: [6, 0.6] });
          out.push({ type: 'fx', name: 'glow', at: c, args: [[0.4, 1, 0.3], 0.25, 0.15] });
          this.mode = 'flee';
          this.t = 0;
          this.from.copy(this.pos);
          // (y se va por delante de ti, nunca a través)
          fwdH(env.head.q, this.away).applyAxisAngle(UP, -env.arena.ry);
        }
      }
    } else if (this.mode === 'flee') {
      const k = Math.min(1, this.t / 1.2);
      this.curl = Math.max(0, 1 - this.t * 2);
      this.ch = Math.max(0, 1 - this.t * 3);
      const A = this.away, sd = Math.sin(this.ph) * 1.5 * k;
      this.pos.copy(this.from).add(_bq.set(A.x * 2.2 * k - A.z * sd, 1.2 * k, A.z * 2.2 * k + A.x * sd));
      this.scale = (this.K.scale || 1) * (1 - k * 0.7);
      if (k >= 1) {
        this.alive = false;
        return;
      }
    } else if (this.mode === 'attack') {
      const k = Math.min(1, this.t / 0.3);
      this.pos.lerpVectors(this.from, HL, k);
      if (k >= 1) {
        const c = this.center(new Vector3(), env);
        out.push({ type: 'fx', name: 'explosion', at: c, args: [0.3, false] });
        out.push({ type: 'snd', name: 'explosion', args: [c, false] });
        out.push({ type: 'hurt', target: this });
        this.alive = false;
        return;
      }
    } else if (this.mode === 'mini') {
      // las del racimo: mientras aguantas arriba, revienta la primera que quede; al bajar, se escapan
      this.pos.lerp(this.slot, 1 - Math.exp(-dt * 9));
      if (bar.det === 'down' || !play) {
        this.mode = 'leave';
        this.t = 0;
      } else if (env.head.p.y - bar.ref >= this.upTo && this.field.firstMini() === this) {
        this.waitT += dt;
        if (this.waitT >= CLUSTER.hold) {
          this.alive = false;
          this.deadAt = this.center(new Vector3(), env);
          out.push({ type: 'snd', name: 'pop', args: [this.deadAt, false] }, { type: 'bonus', pts: this.last ? CLUSTER.pts + CLUSTER.all : CLUSTER.pts, text: this.last ? '¡RACIMO ENTERO!' : '' });
          for (const col of BUBBLE_SPLASH) out.push({ type: 'fx', name: 'droplets', at: this.deadAt, args: [3, col, 1, 0.02] });
          return;
        }
      }
    } else if (this.mode === 'leave') {
      const k = Math.min(1, this.t / 1.1);
      this.pos.y += dt * 0.5;
      this.fade = 1 - k;
      if (k >= 1) {
        if (this.kind !== 'mini') out.push({ type: 'snd', name: 'pop', args: [this.center(new Vector3(), env), false] });
        this.alive = false;
        return;
      }
    }
    // aspecto
    const wait = this.mode === 'wait';
    this.disp.copy(this.pos);
    if (wait) this.disp.y += Math.sin(t * 2.4 + this.ph) * 0.012;
    if (this.flick > 0) this.flick = Math.max(0, this.flick - dt);
    if (this.bubble) {
      const w = Math.sin(t * 7 + this.ph) * 0.06, r = this.K.r * (1 - this.flick * 0.8);
      this.shell.set(r * (1 + w), r * (1 - w), r * (1 + w * 0.5));
    } else if (this.K.wasp) this.animWasp(dt, t, idx, play, env, out);
    else this.glowOn = this.flick <= 0 || env.rnd() < 0.5;
    this.guide = this.hasGuide && (this.mode === 'wait' || this.mode === 'approach') && !idx;
  }

  /** Avispa: vuela nivelada, girada hacia ti; el abdomen va doblado por debajo con el aguijón apuntando a tu cara. En su
   * sitio amaga picarte: se lanza hacia ti y se retira, más a menudo cuanto más esperas. El cabezazo cuenta en su sitio,
   * no en el amago (RepArena: animWasp, sin los huesos: flapStinger y poseStinger, con curl y ch). */
  private animWasp(dt: number, t: number, idx: number, play: boolean, env: BarsEnv, out: BarEvent[]): void {
    const bar = this.field.bar, HL = bar.hl, wait = this.mode === 'wait', toH = _bq.subVectors(HL, this.pos), dist = toH.length();
    // amago: carga (se echa un poco atrás con el aguijón y la cabeza cargados), se lanza hacia ti y vuelve
    if (wait && play && !idx) {
      this.feintT -= dt * (1 + Math.min(2, this.waitT / 4));
      if (!this.feintOn && this.feintT <= 0 && bar.det !== 'rising' && dist > 0.4) {
        this.feintOn = true;
        this.feint = 0;
        if (env.rnd() < 0.6) out.push({ type: 'snd', name: 'hiss', args: [this.center(new Vector3(), env), this.K.boss ? 0.6 : 0.9, 'wasp'] });
      }
      if (this.feintOn) {
        const was = this.feint;
        this.feint += dt / 1.0;
        if (was < 0.45 && this.feint >= 0.45) out.push({ type: 'snd', name: 'whoosh', args: [this.center(new Vector3(), env)] });
        if (this.feint >= 1 || bar.det === 'rising') {
          this.feintOn = false;
          this.feint = 0;
          this.feintT = rand(env, 1.2, 2.6);
        }
      }
    } else {
      this.feintOn = false;
      this.feint = 0;
    }
    const p = this.feint, F = this.feintOn;
    const lunge = !F ? 0 : p < 0.45 ? -smooth(p / 0.45) * 0.3 : p < 0.6 ? -0.3 + 1.3 * smooth((p - 0.45) / 0.15) : p < 0.75 ? 1 : 1 - smooth((p - 0.75) / 0.25);
    if (this.mode !== 'attack' && this.mode !== 'flee') this.ch += ((F ? (p < 0.75 ? Math.min(1, p / 0.4) : 1 - smooth((p - 0.75) / 0.25)) : 0) - this.ch) * Math.min(1, dt * 12);
    const ch = this.ch, reach = Math.max(0, dist - 0.3) * 0.75;
    const zig = this.mode === 'approach' ? 0.12 : 0.025 * (1 - ch);
    this.off.set(Math.sin(t * 3.1 + this.ph) * zig, Math.sin(t * 4.3 + this.ph * 2) * zig * 0.6, Math.sin(t * 2.3 + this.ph) * zig * 0.5);
    if (dist > 1e-3) this.off.addScaledVector(toH, (lunge > 0 ? lunge * reach : lunge * 0.3) / dist);
    this.disp.add(this.off);
    if (this.mode === 'attack' || this.mode === 'flee') standOff(this.disp, HL, STING_AT + this.scale * 0.06);
    if (this.mode === 'approach' || this.mode === 'wait') this.curl += ((F ? 1 : 0.85 + 0.08 * Math.sin(t * 2 + this.ph)) - this.curl) * Math.min(1, dt * 8);
    // el cuerpo, girado hacia ti; encima de tu cabeza se inclina para mirarte a la cara (si no, solo se le veía la barriga)
    const rp = this.disp, lx = HL.x - rp.x, ly = HL.y - rp.y, lz = HL.z - rp.z, hd = Math.hypot(lx, lz), pitch = Math.atan2(ly, Math.max(1e-3, hd));
    this.rotY = Math.atan2(lx, lz);
    this.rotX = -clamp(pitch, -1, 0.35);
    this.glowOn = this.flick <= 0 || env.rnd() < 0.5;
  }

  /** Un golpe (RepArena: onHit): si no le quedan, revienta (pop). */
  onHit(dmg: number, _perfect: boolean, env: BarsEnv, out: BarEvent[]): void {
    this.hp -= dmg;
    this.flick = 0.3;
    if (this.hp <= 0) {
      this.pop(env, out);
      return;
    }
    const c = this.center(new Vector3(), env);
    if (this.bubble) {
      out.push({ type: 'snd', name: 'pop', args: [c, false] });
      out.push({ type: 'fx', name: 'droplets', at: c, args: [8, [0.45, 1, 0.85], 1, 0.025] });
    } else {
      out.push({ type: 'snd', name: 'metalHit', args: [c, false] });
      out.push({ type: 'fx', name: 'sparks', at: c, args: [8, [1, 0.6, 0.2], 2, 0.03] });
    }
  }
  /** Revienta (RepArena: pop): la pompa salpica gotas irisadas y un destello; el bicho, sus trozos (fx 'debris': fuerza,
   * subida y material, como rigDebris). */
  private pop(env: BarsEnv, out: BarEvent[]): void {
    this.alive = false;
    this.field.next(env);
    const c = this.center(new Vector3(), env), big = !!this.K.boss;
    this.deadAt = c.clone();
    if (this.bubble) {
      out.push({ type: 'snd', name: 'pop', args: [c, big] });
      for (const col of BUBBLE_SPLASH) out.push({ type: 'fx', name: 'droplets', at: c, args: [big ? 14 : 8, col, big ? 2.4 : 1.9, big ? 0.04 : 0.032] });
      out.push({ type: 'fx', name: 'glow', at: c, args: [[1, 1, 1], big ? 0.5 : 0.3, 0.1] }); // (solo revienta: sin chispas ni estrellas de cómic)
      if (this.split) this.field.cluster(this.split, this.pos, env, out);
    } else if (this.K.wasp) {
      out.push({ type: 'fx', name: 'ichor', at: c, args: [big ? 30 : 20, big ? 1.8 : 1.3] });
      out.push({ type: 'fx', name: 'glow', at: c, args: [[0.6, 1, 0.3], big ? 0.5 : 0.3, 0.12] });
      out.push({ type: 'snd', name: 'squish', args: [c] });
      out.push({ type: 'fx', name: 'debris', at: c, args: [big ? 2.4 : 1.7, 0, 'wasp'] });
    } else {
      out.push({ type: 'fx', name: 'explosion', at: c, args: [big ? 0.7 : 0.35, big] });
      out.push({ type: 'snd', name: 'explosion', args: [c, big] });
      out.push({ type: 'fx', name: 'debris', at: c, args: [big ? 2.4 : 1.6, 0.5, 'carbon'] });
    }
  }
  /** No llegaste a tiempo: vuelve a la cola de la oleada (la dorada sigue siendo la última); el bicho te pica y la pompa se escapa. */
  private timeout(env: BarsEnv, out: BarEvent[]): void {
    const q = this.field.queue, gold = q.length > 0 && !!q[q.length - 1].gold;
    q.splice(gold ? q.length - 1 : q.length, 0, { kind: this.kind, hp: this.hp, ...(this.gold ? { gold: true } : null), ...(this.split ? { split: this.split } : null) });
    this.hp = 0;
    out.push({ type: 'comboReset' });
    this.t = 0;
    if (this.bubble) {
      this.mode = 'leave';
      out.push({ type: 'say', text: 'Se escapó', col: '#ff8a3d', dur: 1.0, toast: true });
      out.push({ type: 'snd', name: 'miss', args: [] });
    } else {
      this.mode = 'attack';
      this.from.copy(this.pos);
      out.push({ type: 'snd', name: 'whoosh', args: [this.center(new Vector3(), env)] });
      if (this.K.wasp) out.push({ type: 'snd', name: 'hiss', args: [this.center(new Vector3(), env), 0.7, 'wasp'] });
    }
  }
}

/**
 * Los objetivos de la oleada: los que hay (en su orden, como `enemies` en RepArena), la cola de los que faltan
 * (spawnQueue) y el reloj hasta el siguiente (spawnTimer). Recibe las repeticiones y las ondas del detector (BarHits).
 */
export class BarField implements BarHits {
  readonly targets: HeadTarget[] = [];
  queue: TargetSpec[] = [];
  spawnTimer = 0;
  /** El último que ha recibido un cabezazo. */
  last: HeadTarget | null = null;
  /** Lo que dura una repetición de esta persona (s; 0, aún no se sabe), lo que ha pasado desde la última y lo que pedía esperar el último
   * que salió. */
  pace = 0;
  private since = 99;
  private lull = 1;
  /** ¿Estás subiendo a por el siguiente? Desde que arrancas: el detector lo da por subida a los 10 cm, y a buen ritmo ya es tarde. */
  up = false;
  private y0 = 0;
  private vy = 0;
  /** ¿Ya se ha dicho qué se hace con un racimo? */
  private told = false;

  constructor(readonly bar: BarDetector) {}

  /** Al empezar la oleada i (RepArena: startWave con buildWave): su cola, el colgado que pide y el primero a los 0,6 s
   * (la partida le suma lo que dure el panel de la oleada). */
  startWave(env: BarsEnv, i: number): void {
    this.queue = buildBarWave(env, i);
    this.bar.startWave(env.str('exercise') === 'hang' ? hangSecs(env, i) : 0);
    this.spawnTimer = 0.6;
  }
  /** Al empezar y al acabar la ronda: fuera todos (y el ritmo, por aprender: el del remo no es el de las dominadas). */
  clear(): void {
    this.targets.length = 0;
    this.queue = [];
    this.pace = 0;
    this.since = 99;
  }
  /** El primero de la fila (RepArena: frontTarget). */
  front(): HeadTarget | undefined {
    for (const e of this.targets) if (e.alive && (e.mode === 'approach' || e.mode === 'wait')) return e;
    return undefined;
  }
  /** Los que quedan por reventar (sin las pequeñas de los racimos, que son de regalo). */
  alive(): number {
    let n = 0;
    for (const e of this.targets) if (e.alive && e.kind !== 'mini') n++;
    return n;
  }
  /** La primera de las pequeñas del racimo que sigue ahí. */
  firstMini(): HeadTarget | undefined {
    for (const e of this.targets) if (e.alive && e.mode === 'mini') return e;
    return undefined;
  }
  /** Un racimo revienta en `at` (en la arena): sus n pequeñas se abren en fila delante de la cara, a dos palmos, en lo más alto. */
  cluster(n: number, at: Vector3, env: BarsEnv, out: BarEvent[]): void {
    const top = toWorld(env.arena, barTopPoint(_bw, this.bar, env), _bw), F = barFront(top, _tG, env), L = _tA.set(-F.z, 0, F.x);
    if (env.str('exercise') === 'row') F.set(F.x * 0.7, 0.7, F.z * 0.7); // (colgado boca arriba se mira hacia los pies y algo hacia arriba)
    for (let i = 0; i < n; i++) {
      const to = top.clone().addScaledVector(F, 0.42).addScaledVector(L, (i - (n - 1) / 2) * 0.18);
      to.y += 0.05;
      this.targets.push(new HeadTarget({ kind: 'mini', hp: 1, at: at.clone(), to: toArena(env.arena, to, to), last: i === n - 1 }, this, env, out));
    }
    if (!this.told) out.push({ type: 'say', text: '¡Aguanta arriba!', col: '#3cf0c6', dur: 1.4, toast: true });
    this.told = true;
  }
  /** ¿Superada la oleada? (sin cola ni objetivos; colgado, cuando `bar.hold >= bar.need`). */
  cleared(): boolean {
    return !this.queue.length && !this.targets.some((e) => e.alive);
  }
  /** Lo que dura tu repetición (s): la que se va aprendiendo o, al empezar, la de siempre. */
  repT(env: BarsEnv): number {
    return this.pace || (BAR_REP_T[env.str('exercise')] ?? 3.2);
  }
  /** Has hecho otra repetición: de ahí sale tu ritmo (un parón largo no cuenta). */
  beat(): void {
    if (this.since < 9) this.pace += (clamp(this.since, 1.4, 7) - this.pace) * (this.pace ? 0.35 : 1);
    this.since = 0;
  }
  /** Uno ha reventado: el siguiente sale ya, para que lo tengas esperando arriba (tras una pareja, un respiro). Con el reloj solo, a
   * buen ritmo la mitad no llegaban a verse: reventaban de lejos, nada más salir. */
  next(env: BarsEnv): void {
    this.spawnTimer = Math.min(this.spawnTimer, this.lull > 1 ? BREATH * this.repT(env) : NEXT);
  }
  /** Sale el siguiente de la cola (`now`: hace falta ya). */
  spawn(env: BarsEnv, out: BarEvent[], now = false): HeadTarget | undefined {
    const spec = this.queue.shift();
    if (!spec) return undefined;
    const e = new HeadTarget(now ? { ...spec, now } : spec, this, env, out);
    if (spec.fk) e.fk = spec.fk;
    this.targets.push(e);
    this.lull = spec.wait ?? 1;
    this.spawnTimer = barGap(env, spec.wait, this.repT(env));
    return e;
  }
  /** Con state === 'play', cada fotograma: sale otro cuando toca y hay menos de dos (`k`, lo que aceleran las mejoras; `beatOk`, si toca
   * por el ritmo) o, si estás subiendo y no hay ninguno a la vista, ya. */
  spawnStep(dt: number, env: BarsEnv, out: BarEvent[], k = 1, beatOk = true): void {
    this.spawnTimer -= dt * k;
    this.since += dt;
    if (!this.queue.length) return;
    if (this.up && !this.front()) this.spawn(env, out, true);
    else if (this.spawnTimer <= 0 && this.alive() < 2 && beatOk) this.spawn(env, out);
  }
  /** Cada fotograma (detrás del detector): mueve a los vivos y quita los que ya no están. */
  update(dt: number, t: number, env: BarsEnv, out: BarEvent[]): void {
    toArena(env.arena, env.head.p, this.bar.hl);
    const y = env.head.p.y, det = this.bar.det;
    this.vy += ((y - this.y0) / Math.max(1e-3, dt) - this.vy) * Math.min(1, dt * 25);
    this.y0 = y;
    this.up = env.state === 'play' && !this.bar.contact && (det === 'rising' || (det === 'down' && this.vy > 0.15 && y > this.bar.ref + 0.015));
    for (const e of this.targets) if (e.alive) e.update(dt, t, env, out);
    let j = 0;
    for (const e of this.targets) if (e.alive) this.targets[j++] = e;
    this.targets.length = j;
  }

  /** La repetición le da al primero (RepArena: barRep, tras registerRep): si no ha llegado, la onda del cabezazo lo
   * alcanza igual; si no hay ninguno, sale ya el siguiente (ninguna repetición se pierde). */
  rep(o: { perfect: boolean; fast: boolean }, env: BarsEnv, out: BarEvent[]): void {
    this.beat();
    const tg = this.front() ?? this.spawn(env, out, true);
    if (!tg) return;
    const c = tg.center(new Vector3(), env), h = env.head.p.clone().add(_ce.set(0, 0.08, 0));
    if (c.distanceTo(h) > 0.35) for (let i = 0; i <= 10; i++) out.push({ type: 'fx', name: 'trail', at: h.clone().lerp(c, i / 10), args: [[0.3, 1, 0.85], 0.06, 0.3] });
    this.last = tg;
    tg.onHit(o.perfect ? 2 : 1, o.perfect, env, out);
    if (!tg.alive) out.push({ type: 'killed', target: tg });
  }
  /** Esa repetición era perfecta: si el que la recibió sigue en pie (el jefe), le quita el otro punto. */
  better(env: BarsEnv, out: BarEvent[]): void {
    const tg = this.last;
    if (!tg?.alive || tg !== this.front()) return;
    tg.onHit(1, true, env, out);
    if (!tg.alive) out.push({ type: 'killed', target: tg });
  }
  /** La onda al bajar con carga (RepArena: barBlast): ×2, ×3, más daño al que viene; con ×4, a todos los que esperan. */
  blast(p: number, h: Vector3, env: BarsEnv, out: BarEvent[]): void {
    const list: HeadTarget[] = [];
    if (p >= 4) {
      for (const e of this.targets) if (e.alive && (e.mode === 'approach' || e.mode === 'wait')) list.push(e);
    } else {
      const f = this.front();
      if (f) list.push(f);
    }
    const rgb = powRgb(p);
    for (const tg of list) {
      const c = tg.center(new Vector3(), env);
      for (let i = 0; i <= 8; i++) out.push({ type: 'fx', name: 'trail', at: h.clone().lerp(c, i / 8), args: [rgb, 0.07, 0.3] });
      tg.onHit(POW_DMG[p - 1], false, env, out);
      if (!tg.alive) out.push({ type: 'killed', target: tg });
    }
  }
}
