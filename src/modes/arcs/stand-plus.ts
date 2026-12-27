/**
 * Los retos nuevos de Arcos de pie (RepArena XR; pedido del usuario: «algún obstáculo o elemento más para arcos de pie… para
 * hacerlo más divertido»; elegidos «del 1 al 5», con los biombos en vez de los carriles de lava). Se suman a la cola de
 * RepArena sin tocarla (`standMix`, como las cuchillas):
 *  - **El techo que baja** (`roof`): un techo de energía largo, a la altura de una sentadilla, que pasa unos segundos sobre
 *    ti: hay que bajar y aguantar abajo todo lo que dura (levantarse a medias, choque).
 *  - **Salta y coge** (`leap`): un orbe turquesa muy alto, por encima de la cabeza: se coge saltando con el brazo estirado.
 *    Es un premio: si se escapa no quita vida ni rompe la racha.
 *  - **Los biombos** (`screen`): el ancho de la pista, en tres partes; cada biombo tapa una (de arriba abajo: ni por
 *    debajo ni por encima) y hay que apartarse a otra. Llegan sueltos o en fila y **van a por tu tercio** (pedido del
 *    usuario: al azar, quieto en el centro podían pasar uno a la izquierda y otro a la derecha sin moverse): mientras
 *    llegan, se deslizan al tercio donde estás y, a `SCREEN.lock` s de llegarte, se quedan quietos; en fila, el siguiente no
 *    se fija hasta que te has apartado del anterior: de lado a lado. Cuatro modelos lacados, al azar (elegido por el
 *    usuario: «que se vayan alternando aleatoriamente los 4»).
 *  - **El hueco que se mueve** (`slide`): las paredes de siempre (obstacles.ts), pero su hueco se desliza de lado mientras
 *    llega: hay que seguirlo hasta que pasa.
 *  - **El eslalon** (`slalom`): una ráfaga de arcos inclinados alternos, a un lado y al otro, muy seguidos: esquivar en U,
 *    como un boxeador.
 * Lógica pura (sin IWSDK), con pruebas en tests/unit/arcs-stand-plus.test.ts; lo pinta src/modes/arcs/arcs-system.ts.
 */
import { randIn } from './arc.js';
import { HEAD_TOP, type ArcsEnv } from './env.js';
import { reachTouch, type ArcHands, type ObsFrame, type ObsOutcome } from './obstacles.js';
import type { ArcSpec } from './patterns.js';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export type StandXKind = 'roof' | 'leap' | 'screen';

/** Los biombos: el ancho de la pista que se reparte en tres (m), el ancho de cada biombo, su fondo (las hojas en zigzag),
 * el radio de la cabeza y su alto (por encima de cualquier salto). Los que van a por ti: a cuántos segundos de llegarte se
 * quedan quietos (con la dificultad, `lockHard` menos), a cuántos se quedan quietos aunque no te hayas apartado del
 * anterior, lo deprisa que se deslizan (m/s) y lo mínimo entre uno y el siguiente de una fila (s: para apartarte). */
export const SCREEN = { lane: 2.2, w: 0.72, depth: 0.26, head: 0.1, h: 2.3, lock: 1.3, lockHard: 0.2, lockLast: 0.6, slide: 2.2, next: 1.2 } as const;
/** El centro (x) de cada tercio: −1 izquierda, 0 centro, 1 derecha. */
export const thirdX = (k: number): number => k * SCREEN.lane / 3;
/** El tercio donde está la cabeza (x). */
export const thirdOf = (x: number): number => clamp(Math.round(x / (SCREEN.lane / 3)), -1, 1);
/** Cuántos modelos de biombo hay (A1-A4: rojo y grullas, negro y montañas, celosía y dragón dorado). */
export const SCREEN_LOOKS = 4;

/** El techo: lo que se aguanta abajo (s; con la dificultad, más), sus largos mínimo y máximo (m) y su holgura sobre la cabeza. */
export const ROOF = { hold: [1.8, 3.2] as [number, number], len: [2.5, 9] as [number, number] } as const;
/** El orbe alto: lo que sube sobre los ojos (m; con la dificultad, más), de dónde se coge con la mano (la muñeca) y con
 * la cabeza, y sus puntos. */
export const LEAP = { up: [0.55, 0.68] as [number, number], hand: 0.24, head: 0.28, pts: 150 } as const;

/** Lo que se juzga, con los puntos del orbe alto. */
export interface StandOutcome extends ObsOutcome {
  pts: number;
}
export interface StandFrame extends ObsFrame {
  outcome: StandOutcome | null;
}

export class StandXCore {
  alive = true;
  judged = false;
  checked = false;
  hit = false;
  t = 0;
  z: number;
  readonly speed: number;
  /** El techo: su largo (m, hacia atrás desde `z`), su altura por debajo (y) y lo que se aguanta abajo. */
  len = 0;
  ceilY = 0;
  /** Lo más alto que ha estado la cabeza bajo el techo, sobre su altura (para el aviso): >0, ha chocado. */
  private over = -9;
  /** Choque al entrar o ya dentro. */
  private lateHit = false;
  /** El orbe alto y el biombo: dónde (x, y), su tercio y su modelo. */
  x = 0;
  y = 0;
  third = 0;
  look = 0;
  /** El biombo va a por tu tercio (los de la cola: `screenRun`) hasta quedarse quieto (`locked`); `prev`, el de delante en la
   * fila que aún no ha pasado (lo pone la partida al sacarlo, `follow`): mientras sigas en su tercio, este no se fija. */
  aim = false;
  locked = true;
  prev: StandXCore | null = null;
  private lockT: number = SCREEN.lock;
  private coin = 1;
  private warnT = 0;
  readonly frame: StandFrame = { danger: false, beep: 0, whoosh: false, outcome: null };

  /** Sale al fondo de la pista a la velocidad de ahora; `hard`, lo difícil de la partida (de 0 a 1: `arxHard`). */
  constructor(readonly kind: StandXKind, env: ArcsEnv, speed: number, hard: number, spec?: Partial<ArcSpec>) {
    this.z = -env.arenaDepth + 0.9;
    this.speed = speed;
    const top = env.calibRef + HEAD_TOP;
    if (kind === 'roof') {
      const hold = ROOF.hold[0] + (ROOF.hold[1] - ROOF.hold[0]) * hard;
      this.len = clamp(speed * hold, ROOF.len[0], ROOF.len[1]);
      // (a la altura de los arcos bajos: lo que piden «Bajada mínima/máxima», hacia lo hondo)
      const lo = Math.min(env.dv('arcMin'), env.dv('arcMax')) / 100, hi = Math.max(env.dv('arcMin'), env.dv('arcMax')) / 100;
      const drop = clamp(spec?.drop || randIn(env, (lo + hi) / 2, hi), 0.15, 0.7);
      this.ceilY = Math.max(0.6, top - drop);
    } else if (kind === 'leap') {
      this.x = spec?.tilt ? clamp(spec.tilt, -0.5, 0.5) : randIn(env, -0.45, 0.45);
      this.y = Math.min(2.6, env.calibRef + LEAP.up[0] + (LEAP.up[1] - LEAP.up[0]) * hard);
    } else {
      this.look = Math.floor(clamp(spec?.look ?? 0, 0, SCREEN_LOOKS - 1));
      this.aim = !!spec?.aim;
      this.locked = !this.aim;
      this.lockT = SCREEN.lock - SCREEN.lockHard * hard;
      this.coin = env.rnd() < 0.5 ? -1 : 1;
      // (el que va a por ti sale ya en tu tercio; el fijo, en el suyo)
      this.third = this.aim ? this.target(env.head.x) : clamp(Math.round(spec?.third ?? 0), -1, 1);
      this.x = thirdX(this.third);
    }
  }

  /** Lo que ocupa a lo largo de la pista, hacia atrás desde `z` (m). */
  get depth(): number {
    return this.kind === 'roof' ? this.len : this.kind === 'screen' ? SCREEN.depth : 0.3;
  }

  /** ¿La cabeza está dentro del biombo? */
  screenHits(hx: number): boolean {
    return Math.abs(hx - this.x) < SCREEN.w / 2 + SCREEN.head;
  }

  /** En fila: el de delante que aún no ha pasado (sale ya fuera de su tercio). */
  follow(prev: StandXCore | null, hx: number): void {
    this.prev = prev;
    if (!this.aim) return;
    this.third = this.target(hx);
    this.x = thirdX(this.third);
  }

  /** El tercio al que va: el tuyo; si es el del biombo de delante (aún te tiene que pasar), uno de los otros dos: hacia donde
   * estás de él y, justo en medio, a un lado al azar. */
  private target(hx: number): number {
    const k = thirdOf(hx), P = this.prev;
    if (!P || P.judged || !P.alive || k !== P.third) return k;
    const d = hx - thirdX(P.third), side = Math.abs(d) > 0.05 ? Math.sign(d) : this.coin;
    const o = k + side;
    return o >= -1 && o <= 1 ? o : k - side;
  }

  /** El que va a por ti: se desliza hacia tu tercio y, a `lockT` s de llegarte (y apartado ya del de delante), se queda. */
  private aimStep(dt: number, env: ArcsEnv): void {
    const H = env.head, tArr = (H.z - this.z) / Math.max(0.1, this.speed), P = this.prev;
    if (!this.locked) {
      this.third = this.target(H.x);
      const clear = !P || P.judged || !P.alive || !P.screenHits(H.x);
      if ((tArr <= this.lockT && clear) || tArr <= SCREEN.lockLast) this.locked = true;
    }
    const gx = thirdX(this.third), step = SCREEN.slide * dt;
    this.x += clamp(gx - this.x, -step, step);
  }

  /** Un fotograma. `live`: en partida o en el descanso; `hands`: las manos que se ven (para el orbe alto). */
  update(dt: number, env: ArcsEnv, live: boolean, hands: ArcHands = {}): StandFrame {
    const f = this.frame, H = env.head;
    f.beep = 0;
    f.whoosh = false;
    f.outcome = null;
    this.t += dt;
    this.z += this.speed * dt;
    const hz = H.z, inLane = Math.abs(H.x) < 1.1, front = this.z, back = this.z - this.depth;
    if (this.kind === 'leap') {
      if (!this.judged && live) {
        const dz = this.z - hz;
        let got = Math.hypot(H.x - this.x, H.y - 0.05 - this.y, dz) < LEAP.head;
        for (const h of [hands.left, hands.right]) if (!got && h && Math.hypot(h.x - this.x, h.y - this.y, h.z - this.z) < LEAP.hand) got = true;
        if (!got) got = reachTouch(hands, this, LEAP.hand, this.speed); // (también con los dedos y con el retraso de las gafas)
        if (got) {
          this.judged = true;
          this.alive = false;
          f.outcome = { kind: 'pass', hurt: false, rep: true, perfect: true, say: [`+${LEAP.pts} · ¡ARRIBA!`, '#7ff7e0', 0.9, false], sounds: ['orb'], electric: false, at: { x: this.x, y: this.y, z: this.z }, pts: LEAP.pts };
          return f;
        }
      }
      if (!this.judged && this.z > hz + 0.3) {
        this.judged = true;
        // (un premio: si se escapa, ni vida ni racha; solo cómo se hace)
        if (live) f.outcome = { kind: 'lane', hurt: false, rep: false, perfect: false, say: ['¡Salta y estira el brazo!', '#ff8a3d', 1.2, true], sounds: [], electric: false, at: { x: this.x, y: this.y, z: hz - 0.3 }, pts: 0 };
      }
      if (this.z > hz + 3) this.alive = false;
      return f;
    }
    if (this.kind === 'screen' && this.aim && !this.judged) this.aimStep(dt, env);
    const bad = this.kind === 'roof' ? H.y + HEAD_TOP > this.ceilY - 0.02 : this.screenHits(H.x);
    const coming = front < hz && front > hz - 2.4, inside = front >= hz - 0.12 && back <= hz + 0.12;
    f.danger = !this.judged && (coming || inside) && bad;
    if (f.danger && inLane) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        const d = Math.max(0, hz - front);
        this.warnT = clamp(d * 0.18, 0.08, 0.4);
        f.beep = 1 + (2.4 - d) * 0.25;
      }
    }
    if (!this.judged && front > hz - 1.2 && front - this.speed * dt <= hz - 1.2) f.whoosh = true;
    if (!this.judged && inside && inLane) {
      this.checked = true;
      if (this.kind === 'roof') {
        const o = H.y + HEAD_TOP - this.ceilY;
        this.over = Math.max(this.over, o);
        if (o > 0) {
          if (!this.hit && front > hz + 0.6) this.lateHit = true; // (ya estaba dentro: se levantó a medias)
          this.hit = true;
        }
      } else if (bad) this.hit = true;
    }
    if (!this.judged && back > hz + 0.15) {
      this.judged = true;
      f.outcome = this.resolve(env, live);
    }
    if (back > hz + 3.5) this.alive = false;
    return f;
  }

  private resolve(env: ArcsEnv, live: boolean): StandOutcome | null {
    if (!live) return null;
    const H = env.head, at = { x: H.x, y: H.y, z: H.z - 0.3 };
    const o: StandOutcome = { kind: 'pass', hurt: false, rep: true, perfect: true, say: ['', '#3cf0c6', 0.9, false], sounds: ['whoosh', 'perfect'], electric: false, at, pts: 0 };
    if (!this.checked) return Object.assign(o, { kind: 'lane', rep: false, perfect: false, say: ['Quédate en el carril', '#ff8a3d', 1.2, true], sounds: [] });
    if (this.hit) {
      const say = this.kind === 'roof' ? (this.lateHit ? '¡Aguanta abajo hasta el final!' : '¡Agáchate y aguanta!') : `¡Apártate a otro lado del biombo!`;
      return Object.assign(o, { kind: 'hit', hurt: true, rep: false, perfect: false, say: [say, '#ff3b5c', 1.3, true], sounds: ['zap'], electric: true });
    }
    o.say[0] = this.kind === 'roof' ? '¡Aguantado!' : '¡Esquivado!';
    return o;
  }
}

/** Cuántos biombos seguidos y el hueco entre uno y otro (en veces el intervalo medio; la partida le da al menos
 * `SCREEN.next` s). Cada uno va a por tu tercio (`aim`): el `third` de aquí es solo el de partida. */
export function screenRun(env: ArcsEnv, hard: number): ArcSpec[] {
  const series = env.rnd() < 0.45 + 0.3 * hard;
  const n = series ? 2 + Math.floor(env.rnd() * (2 + (hard > 0.5 ? 1 : 0))) : 1; // (de 2 a 3; con la dificultad, hasta 4)
  const out: ArcSpec[] = [];
  let k = Math.floor(env.rnd() * 3) - 1;
  for (let i = 0; i < n; i++) {
    if (i) {
      // (cada uno en otro tercio, si no lo hubiera a por ti)
      const others = [-1, 0, 1].filter((v) => v !== k);
      k = others[Math.floor(env.rnd() * 2)];
      out[i - 1].gap = Math.max(0.42, 0.55 - 0.08 * hard);
    }
    out.push({ kind: 'screen', drop: 0, tilt: 0, hp: 1, third: k, aim: true, look: Math.floor(env.rnd() * SCREEN_LOOKS), gap: 1.1 });
  }
  return out;
}

/** El eslalon: de 4 a 6 arcos inclinados, a un lado y al otro, muy seguidos. */
export function slalomRun(env: ArcsEnv, hard: number): ArcSpec[] {
  const n = 4 + Math.floor(env.rnd() * (2 + (hard > 0.5 ? 1 : 0))), out: ArcSpec[] = [];
  const lo = Math.min(env.dv('arcMin'), env.dv('arcMax')) / 100, hi = Math.max(env.dv('arcMin'), env.dv('arcMax')) / 100;
  const tmax = Math.max(12, env.s('arcTiltMax')) * Math.PI / 180;
  let g = env.rnd() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    out.push({ kind: 'single', drop: randIn(env, lo, (lo + hi) / 2), tilt: g * randIn(env, 0.7, 1) * tmax, hp: 1, gap: i < n - 1 ? 0.5 - 0.08 * hard : 1.3 });
    g = -g;
  }
  return out;
}

/** Lo que piden los ajustes (de 0 a 1 cada uno): «Techo que baja», «Salta y coge», «Biombos», «Hueco que se mueve», «Eslalon» y los de
 * fuerza (stand-force.ts): «Muelle y campana», «Prensa» y «Aspas». */
export interface StandMixP {
  roof: number;
  leap: number;
  screens: number;
  slide: number;
  slalom: number;
  spring?: number;
  press?: number;
  vanes?: number;
}

/**
 * Mete los retos nuevos en la cola de la oleada (la de RepArena no se toca: se le cambian o añaden piezas). Por cada arco
 * suelto y recto de la cola, uno de los retos según su probabilidad: el techo, los biombos, el hueco que se mueve, el
 * eslalon, la prensa y las aspas lo sustituyen (la oleada pide lo mismo); el orbe alto y la campana del muelle, premios, van detrás de él.
 */
export function standMix(queue: ArcSpec[], env: ArcsEnv, hard: number, p: StandMixP): ArcSpec[] {
  const P = [p.roof, p.leap, p.screens, p.slide, p.slalom, p.spring ?? 0, p.press ?? 0, p.vanes ?? 0].map((v) => clamp(v, 0, 0.6));
  const sum = P.reduce((a, b) => a + b, 0);
  if (sum <= 0) return queue;
  const out: ArcSpec[] = [];
  let lastSwap = -9;
  queue.forEach((q, i) => {
    // (solo los arcos sueltos y rectos; nunca dos retos nuevos pegados)
    if (q.kind !== 'single' || q.tilt || q.low || i - lastSwap < 2 || env.rnd() >= Math.min(0.7, sum)) {
      out.push(q);
      return;
    }
    let r = env.rnd() * sum, which = 0;
    for (; which < P.length - 1; which++) if ((r -= P[which]) <= 0) break;
    lastSwap = i;
    const gap = q.gap;
    if (which === 0) out.push({ kind: 'roof', drop: q.drop, tilt: 0, hp: 1, gap: Math.max(1.2, gap ?? 1) });
    else if (which === 1) {
      out.push(q);
      out.push({ kind: 'leap', drop: 0, tilt: 0, hp: 1, gap: Math.max(1.1, gap ?? 1) });
      if (q.gap !== undefined) q.gap = Math.max(0.8, q.gap);
    } else if (which === 2) {
      const run = screenRun(env, hard);
      run[run.length - 1].gap = Math.max(1.1, gap ?? 1);
      out.push(...run);
    } else if (which === 3) out.push({ kind: 'slide', drop: q.drop, tilt: 0, hp: 1, gap: Math.max(1.2, gap ?? 1) });
    else if (which === 4) out.push(...slalomRun(env, hard));
    // (los de fuerza: el muelle —el arco, hondo, y su campana— y los dos que se paran contigo)
    else if (which === 5) out.push({ kind: 'spring', drop: q.drop, tilt: 0, hp: 1, gap: Math.max(1.2, gap ?? 1) });
    else out.push({ kind: which === 6 ? 'press' : 'vanes', drop: q.drop, tilt: 0, hp: 1, gap: 1.2 });
  });
  return out;
}
