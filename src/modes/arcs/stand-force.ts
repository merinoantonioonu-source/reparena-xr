/**
 * Tres retos de fuerza para los Arcos de pie (RepArena XR; elegidos por el usuario el 27/12/2026 entre las propuestas para «los arcos
 * de sentadilla, que están muy bien pero seguro que se podría mejorar»). Se suman a la cola como los demás (`standMix`, stand-plus.ts):
 *  - **El muelle** (`bell`): un arco bajo y, justo detrás, una campana en lo alto. Cuanto más hondo y más rato aguantas bajo el arco, más
 *    se carga (×2, ×3, ×4); al salir, saltas y la golpeas con la mano. El arco es uno de los de siempre (arc.ts); aquí, la campana y la
 *    carga. Si se escapa, no quita vida.
 *  - **La prensa** (`press`): un techo que llega, se queda contigo debajo y baja despacio, unos tres segundos; abajo, se retira de golpe
 *    para que subas deprisa. Si bajas a su ritmo, se ilumina y da puntos.
 *  - **Las aspas** (`vanes`): un poste que se planta delante de ti con dos brazos que giran: el de arriba pasa a la altura de la cabeza
 *    (agáchate) y el de abajo, por los tobillos (salta). De cuatro a seis pasadas alternas; con música, a compás.
 * La prensa y las aspas se paran contigo: lo que viene detrás espera a que acaben (`stay`). Lógica pura (sin IWSDK), con pruebas en
 * tests/unit/arcs-stand-force.test.ts; lo pinta stand-force-look.ts desde arcs-system.ts.
 */
import { arcJumpNeed, randIn } from './arc.js';
import { HEAD_TOP, type ArcsEnv } from './env.js';
import type { ArcHands } from './obstacles.js';
import type { ArcSpec } from './patterns.js';
import type { StandFrame, StandOutcome } from './stand-plus.js';

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export type ForceKind = 'bell' | 'press' | 'vanes';

/** El muelle: desde cuándo carga (s antes de que llegue el arco), lo que hay que bajar para que cuente (m), los segundos de carga de ×2,
 * ×3 y ×4 (con una bajada como la que pide el arco; más hondo, antes), lo que tarda la campana tras el arco (s: ponerse de pie y saltar),
 * lo que sube sobre los ojos (m; con la dificultad, más), de dónde se le da con los dedos y con la muñeca (m), el margen de tiempo (s)
 * y los puntos de cada carga. */
export const BELL = { from: 3.2, dip: 0.1, at: [0.7, 1.5, 2.3], gap: 1, up: [0.56, 0.7] as [number, number], tip: 0.26, wrist: 0.32, slack: 0.24, pts: 100 } as const;
/** La prensa: su largo (m), lo que tarda en bajar (s; con la dificultad, más), lo que se queda abajo y lo que tarda en retirarse (s), lo que
 * tienes para subir de golpe (s), lo cerca del techo que cuenta como «a su ritmo» (m), la parte del tiempo que hay que ir así, lo que se
 * le perdona al roce (m y s) y los puntos (a su ritmo y, además, subir de golpe). */
export const PRESS = { len: 1.5, down: [2.8, 3.6] as [number, number], hold: 0.4, open: 0.3, burst: 0.9, over: 0.05, band: 0.17, good: 0.6, touch: 0.04, touchT: 0.3, pts: 150, plus: 100 } as const;
/** Las aspas: a cuánto de ti se planta el poste (m), lo largo de sus brazos (m), lo que tarda en desplegarlos, entre una pasada y la
 * siguiente (s; con la dificultad, menos) y en irse (s), y lo menos que puede haber entre dos con música (s). */
export const VANES = { ahead: 0.95, r: 1.36, unfold: 0.6, step: [1.55, 1.15] as [number, number], leave: 0.9, least: 0.95 } as const;

/** Con música, lo que hay entre dos pasadas (s): los pulsos de dos en dos (medio compás, uno…) que más se acerquen a `want`. */
export function vaneStep(want: number, beatP: number): number {
  if (!beatP) return want;
  let best = 0;
  for (let n = 2; n <= 8; n += 2) {
    const s = n * beatP;
    if (s >= VANES.least && (!best || Math.abs(s - want) < Math.abs(best - want))) best = s;
  }
  return best || want;
}

const blank = (): StandOutcome => ({ kind: 'pass', hurt: false, rep: true, perfect: true, say: ['', '#3cf0c6', 0.9, false], sounds: ['whoosh', 'perfect'], electric: false, at: { x: 0, y: 0, z: 0 }, pts: 0 });

/** Lo que pasa en un fotograma, además de lo de los demás retos: la carga del muelle sube de nivel, la prensa empieza a bajar o se abre,
 * un aspa pasa por ti (`swish`) y el poste se despliega. */
export interface ForceFrame extends StandFrame {
  level: number;
  start: boolean;
  open: boolean;
  swish: '' | 'high' | 'low';
}

export class ForceCore {
  alive = true;
  judged = false;
  t = 0;
  z: number;
  readonly speed: number;
  /** Lo que ocupa hacia atrás (m): en la prensa, su techo; en el muelle, nada (el arco va delante). */
  len = 0;
  x = 0;
  /** La altura de la campana, del techo de la prensa ahora o del brazo de arriba. */
  y = 0;
  /** Dónde está: viniendo, contigo o yéndose. */
  phase: 'come' | 'with' | 'go' = 'come';
  /** Lo que lleva contigo (s) y lo que se queda (s). */
  tw = 0;
  readonly stay: number = 0;

  // el muelle
  /** A cuántos metros va el arco por delante de la campana, lo que pide bajar, la carga (s) y su nivel (1 a 4). */
  readonly lead: number = 0;
  private need = 0.3;
  charge = 0;
  level = 1;
  rung = false;

  // la prensa
  private y0 = 0;
  y1 = 0;
  down = 0;
  /** Lo que se ha ido a su ritmo y lo iluminada que está (0 a 1). */
  private onT = 0;
  private allT = 0;
  private overT = 0;
  lit = 0;
  opened = -1;
  private hurt = false;

  // las aspas
  /** Cuántas pasadas, cada cuánto, cuándo la primera, cuál empieza (0, la de arriba; 1, la de abajo), hacia dónde giran y su altura. */
  n = 0;
  step = 1.4;
  first = 0;
  readonly low0: number = 0;
  readonly dir: number = 1;
  lowY = 0.1;
  /** La pasada que toca, lo más alto que llega la cabeza en ella y si fue un salto. */
  private k = 0;
  private maxUp = -1;
  private fast = false;
  private seen = false;
  private swished = -1;
  readonly frame: ForceFrame = { danger: false, beep: 0, whoosh: false, outcome: null, level: 0, start: false, open: false, swish: '' };

  /** Sale al fondo de la pista a la velocidad de ahora; `hard`, lo difícil de la partida (de 0 a 1: `arxHard`). */
  constructor(readonly kind: ForceKind, env: ArcsEnv, speed: number, readonly hard: number, spec?: Partial<ArcSpec>) {
    this.z = -env.arenaDepth + 0.9;
    this.speed = speed;
    const top = env.calibRef + HEAD_TOP, lo = Math.min(env.dv('arcMin'), env.dv('arcMax')) / 100, hi = Math.max(env.dv('arcMin'), env.dv('arcMax')) / 100;
    const drop = clamp(spec?.drop || randIn(env, (lo + hi) / 2, hi), 0.15, 0.7);
    if (kind === 'bell') {
      this.lead = Math.max(1.4, speed * BELL.gap);
      this.z -= this.lead;
      this.need = drop;
      this.y = Math.min(2.65, env.calibRef + lerp(BELL.up[0], BELL.up[1], hard));
    } else if (kind === 'press') {
      this.len = PRESS.len;
      this.y0 = this.y = top + PRESS.over;
      // (siempre una sentadilla de verdad)
      this.y1 = top - clamp(drop, 0.28, 0.6);
      const d = lerp(PRESS.down[0], PRESS.down[1], hard);
      this.down = env.beatP ? Math.max(4, Math.round(d / env.beatP)) * env.beatP : d;
      this.stay = this.down + PRESS.hold + PRESS.burst;
    } else {
      this.n = 2 * (2 + Math.floor(env.rnd() * (1.5 + 0.5 * hard)));
      this.step = vaneStep(lerp(VANES.step[0], VANES.step[1], hard), env.beatP);
      this.low0 = env.rnd() < 0.5 ? 0 : 1;
      this.dir = env.rnd() < 0.5 ? 1 : -1;
      this.y = Math.max(0.7, top - clamp(drop, 0.2, 0.45));
      this.lowY = clamp(arcJumpNeed(env) + 0.05, 0.08, 0.3);
      this.first = VANES.unfold + this.step;
      // (la primera, la espera al pulso, las demás, y frenar)
      this.stay = this.first + env.beatP + (this.n - 1) * this.step + this.step;
    }
  }

  /** Lo que falta para que acabe del todo (s): hasta entonces no puede llegar nada más. */
  left(hz: number): number {
    if (this.kind === 'bell') return Math.max(0, (hz - this.z) / this.speed) + 0.3;
    if (this.phase === 'go') return 0;
    return (this.phase === 'come' ? Math.max(0, (hz - this.stop(hz) - this.z) / this.speed) : 0) + Math.max(0, this.stay - this.tw);
  }
  // a cuánto de tu cabeza se para
  private stop(_hz: number): number {
    return this.kind === 'press' ? -PRESS.len / 2 : VANES.ahead;
  }
  /** Lo que hay que esperar para que salga lo siguiente (s): que no llegue antes de acabar este, y un respiro. */
  get wait(): number {
    return this.kind === 'bell' ? this.lead / this.speed + 0.9 : this.stay + (this.kind === 'press' ? 1 : 0.7);
  }

  /** Un fotograma. `beat`: los pulsos que van de la canción (para que las aspas pasen a compás). */
  update(dt: number, env: ArcsEnv, live: boolean, hands: ArcHands = {}, beat = 0): ForceFrame {
    const f = this.frame, hz = env.head.z;
    f.beep = f.level = 0;
    f.danger = f.whoosh = f.start = f.open = false;
    f.swish = '';
    f.outcome = null;
    this.t += dt;
    if (this.kind === 'bell') {
      this.z += this.speed * dt;
      this.stepBell(dt, env, live, hands);
      if (this.z > hz + 3.5) this.alive = false;
      return f;
    }
    const at = hz - this.stop(hz);
    if (this.phase === 'come') {
      this.z += this.speed * dt;
      if (this.z >= at) {
        this.z = at;
        this.phase = 'with';
        f.start = true;
        // (con música, la primera pasada, justo en un pulso)
        if (this.kind === 'vanes' && env.beatP) this.first = (Math.ceil(beat + this.first / env.beatP - 1e-6) - beat) * env.beatP;
      }
      return f;
    }
    if (this.phase === 'with') {
      this.tw += dt;
      this.z += clamp(at - this.z, -1.2 * dt, 1.2 * dt); // (te acompaña si te mueves)
      if (this.kind === 'press') this.stepPress(dt, env, live);
      else this.stepVanes(env, live);
      return f;
    }
    this.tw += dt;
    if (this.kind === 'press') {
      this.z += this.speed * dt;
      if (this.z - this.len > hz + 2.5) this.alive = false;
    } else if (this.tw > VANES.leave) this.alive = false;
    return f;
  }

  // ---------------------------------------------------------------- el muelle

  private stepBell(dt: number, env: ArcsEnv, live: boolean, hands: ArcHands): void {
    const f = this.frame, H = env.head, eta = (H.z - this.z - this.lead) / this.speed, dip = env.calibRef - H.y;
    if (this.judged || !live) return;
    if (eta > -0.1 && eta < BELL.from) {
      // (cuanto más hondo, más deprisa; de pie, se va)
      this.charge = dip >= BELL.dip ? this.charge + dt * clamp(dip / this.need, 0.5, 1.5) : Math.max(0, this.charge - 2 * dt);
      const lv = 1 + BELL.at.filter((s) => this.charge >= s).length;
      if (lv > this.level) f.level = lv;
      this.level = lv;
    }
    const dz = Math.abs(this.z - H.z), near = this.speed * BELL.slack + 0.25;
    if (dz < near + 0.6) {
      const hit = (p: { x: number; y: number; z: number } | null | undefined, r: number): boolean => !!p && Math.hypot(p.x - this.x, p.y - this.y) < r && Math.abs(this.z - p.z) < near;
      let got = hit(hands.left, BELL.wrist) || hit(hands.right, BELL.wrist);
      const P = hands.pts;
      if (!got && P) for (let i = 0; i < Math.min(P.length, hands.n ?? P.length); i++) if (hit(P[i], BELL.tip)) {
        got = true;
        break;
      }
      if (got) {
        this.judged = this.rung = true;
        const pts = BELL.pts * this.level;
        f.outcome = Object.assign(blank(), { say: [this.level > 1 ? `¡TALÁN! ×${this.level} · +${pts}` : `¡TALÁN! +${pts}`, '#ffd166', 1.1, false], sounds: [], at: { x: this.x, y: this.y, z: this.z }, pts });
        return;
      }
    }
    if (this.z > H.z + near + 0.1) {
      this.judged = true;
      f.outcome = Object.assign(blank(), { kind: 'lane', rep: false, perfect: false, say: ['¡Salta y dale a la campana!', '#ff8a3d', 1.2, true], sounds: [], at: { x: this.x, y: this.y, z: H.z - 0.3 } });
    }
  }

  // ---------------------------------------------------------------- la prensa

  private stepPress(dt: number, env: ArcsEnv, live: boolean): void {
    const f = this.frame, H = env.head, t = this.tw, end = this.down + PRESS.hold;
    if (this.opened < 0) {
      this.y = lerp(this.y0, this.y1, clamp(t / this.down, 0, 1));
      const gap = this.y - H.y - HEAD_TOP, inside = Math.abs(H.x) < 1.1;
      const on = inside && gap > -PRESS.touch && gap < PRESS.band;
      this.lit += clamp((on ? 1 : 0) - this.lit, -4 * dt, 4 * dt);
      if (t > 0.35) {
        this.allT += dt;
        if (on) this.onT += dt;
      }
      f.danger = inside && gap < -PRESS.touch;
      if (f.danger) this.overT += dt;
      // (lo has parado con la cabeza: se abre y se acabó)
      if (this.overT > PRESS.touchT) this.hurt = true;
      if (t < end && !this.hurt) return;
      this.opened = 0;
      f.open = true;
      if (!this.hurt) return;
      this.judged = true;
      if (live) f.outcome = Object.assign(blank(), { kind: 'hit', hurt: true, rep: false, perfect: false, say: ['¡Baja con el techo, sin pararte!', '#ff3b5c', 1.4, true], sounds: ['zap'], electric: true, at: { x: H.x, y: H.y, z: H.z - 0.3 } });
      return;
    }
    // abierta: el techo se retira y toca subir de golpe
    this.opened += dt;
    this.y = lerp(this.y, 2.4, clamp(dt / PRESS.open * 3, 0, 1));
    this.lit = Math.max(0, this.lit - 1.5 * dt);
    if (!this.judged) {
      const up = H.y > env.calibRef - 0.08;
      if (!up && this.opened < PRESS.burst) return;
      this.judged = true;
      if (live) {
        const good = this.onT >= PRESS.good * this.allT, pts = good ? PRESS.pts + (up ? PRESS.plus : 0) : 0;
        f.outcome = Object.assign(blank(), { perfect: good, pts, at: { x: H.x, y: H.y, z: H.z - 0.4 }, say: good ? [up ? `¡PRENSA PERFECTA! +${pts}` : `¡A su ritmo! +${pts}`, '#7ff7e0', 1.2, false] : ['Pasada · baja más despacio, con el techo', '#ffffff', 1.4, false] });
      }
    }
    if (this.opened > PRESS.open) this.phase = 'go';
  }

  // ---------------------------------------------------------------- las aspas

  /** ¿La pasada `k` es de las de abajo? */
  isLow(k: number): boolean {
    return (k + this.low0) % 2 === 1;
  }
  /** El giro del brazo de la primera pasada (rad; 0: justo sobre ti): sale de un lado, coge velocidad, pasa a su hora cada media vuelta y,
   * tras la última, frena de lado. */
  angle(): number {
    const T = this.step, t = this.tw - this.first, last = (this.n - 1) * T;
    if (this.phase === 'come' || t <= -T) return -Math.PI / 2;
    if (t < 0) return Math.PI / 2 * ((1 + t / T) ** 2 - 1);
    if (t <= last || this.phase === 'go') return Math.PI * Math.min(t, last) / T + (this.phase === 'go' ? Math.PI / 2 : 0);
    return Math.PI * last / T + Math.PI / 2 * (1 - (1 - clamp((t - last) / T, 0, 1)) ** 2);
  }
  /** Lo desplegados que están los brazos (0, plegados contra el poste; 1, del todo). */
  get spread(): number {
    return this.phase === 'come' ? 0 : this.phase === 'go' ? smooth(clamp(1 - this.tw / 0.4, 0, 1)) : smooth(clamp(this.tw / VANES.unfold, 0, 1));
  }
  /** Lo hundido que está el poste al irse (0 a 1). */
  get sunk(): number {
    return this.phase === 'go' && this.kind === 'vanes' ? smooth(clamp((this.tw - 0.35) / (VANES.leave - 0.35), 0, 1)) : 0;
  }

  private stepVanes(env: ArcsEnv, live: boolean): void {
    const f = this.frame, H = env.head, need = arcJumpNeed(env);
    if (this.k < this.n) {
      const d = this.tw - this.first - this.k * this.step, low = this.isLow(this.k), up = H.y - env.calibRef, w = low ? 0.2 : 0.09, near = Math.abs(H.x) < VANES.r - 0.25;
      f.danger = d > -0.6 && d < w && near && (low ? up < need : H.y + HEAD_TOP > this.y - 0.02);
      if (d > -0.12 && this.swished < this.k) {
        this.swished = this.k;
        f.swish = low ? 'low' : 'high';
      }
      if (Math.abs(d) <= w && near) {
        this.seen = true;
        if (low) {
          this.maxUp = Math.max(this.maxUp, up);
          if (env.jumpFastT >= 0 && env.jumpFastT < 0.6) this.fast = true;
        } else this.maxUp = Math.max(this.maxUp, H.y + HEAD_TOP - this.y);
      }
      if (d > w) {
        const at = { x: H.x, y: low ? 0.3 : H.y, z: H.z - 0.3 };
        const good = low ? this.maxUp >= need && this.fast : this.maxUp <= 0, margin = low ? this.maxUp - need : -this.maxUp;
        if (live) {
          if (!this.seen) f.outcome = Object.assign(blank(), { kind: 'lane', rep: false, perfect: false, say: ['Quédate en el carril', '#ff8a3d', 1.2, true], sounds: [], at });
          else if (good) f.outcome = Object.assign(blank(), { perfect: margin >= 0.05, say: [low ? '¡Saltada!' : '¡Agachada!', '#3cf0c6', 0.6, false], at });
          else f.outcome = Object.assign(blank(), { kind: 'hit', hurt: true, rep: false, perfect: false, say: [low ? (this.maxUp >= need ? '¡Salta, no te estires!' : '¡Salta el brazo de abajo!') : '¡Agáchate bajo el brazo de arriba!', '#ff3b5c', 1.3, true], sounds: ['zap'], electric: true, at });
        }
        this.k++;
        // (te ha dado: frena, y se acabó; un golpe, no seis)
        if (f.outcome?.hurt) this.n = this.k;
        if (this.k >= this.n) this.judged = true;
        this.maxUp = -1;
        this.fast = this.seen = false;
      }
    }
    if (this.tw >= this.first + this.n * this.step) {
      this.phase = 'go';
      this.tw = 0;
      this.judged = true;
    }
  }
}
