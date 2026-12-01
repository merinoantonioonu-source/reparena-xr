/**
 * Flow con bastones (elegido por el usuario: «la del bastón, más enérgica, con vibración en los mandos al golpear, con
 * algunas dianas que requieren más fuerza en el golpe», como el Flow de Supernatural, al ritmo de la música; y los
 * triángulos por los que meter el cuerpo). La lógica, sin IWSDK (se prueba en tests/unit/flow-bat.test.ts):
 *
 * - **La coreografía** (`batChart`): compás a compás (4 pulsos), con figuras que encadenan los golpes en arcos amplios (los
 *   brazos barren, no pican): alternos, a la vez, dos de una mano, la **diana fuerte** en el primer pulso y el **triángulo**
 *   (sentadilla o zancada a un lado) con sus dianas bajas detrás. Más densa con el rango.
 * - **Las dianas** llegan de frente y pasan por el plano del golpe (`BAT.hitZ` por delante de ti) justo en su pulso; cada una,
 *   del color de su mano: solo la rompe su bastón. Cuenta **lo deprisa que va la punta** (más deprisa, más puntos y más
 *   vibración); **la fuerte** pide un golpe de verdad (`BAT.powerV`): flojo, se agrieta y sigue (otra vez, más fuerte).
 * - **El triángulo**: al pasar por ti, la cabeza dentro (abajo; en el de zancada, además, a ese lado).
 *
 * El marco (como el de los voladores): `u` a tu derecha (m), `y` sobre el suelo (m) y `z` por delante (m), respecto a donde
 * calibraste y hacia donde mirabas.
 */

export type BatKind = 'orb' | 'power' | 'tri';
export type TriShape = 'squat' | 'lungeL' | 'lungeR';

/** Una nota: cuándo pasa por el plano del golpe (s, en el reloj de la ronda), qué es, de qué mano (0 izquierda, 1 derecha) y
 * dónde (m: `u` y `y`); el triángulo, su forma. */
export interface BatNote {
  t: number;
  k: BatKind;
  hand: 0 | 1;
  u: number;
  y: number;
  tri: TriShape;
}

/** Los números (m, m/s, s). */
export const BAT = {
  /** Lo que se adelantan (s) y lo deprisa que llegan (m/s): salen a `lead × speed` m. */
  lead: 2.2, speed: 8,
  /** El plano del golpe (m por delante), el radio de la diana y de la fuerte (m), cuándo se puede dar (m por delante y por
   * detrás del plano) y cuándo se da por perdida (m por detrás). */
  hitZ: 0.55, r: 0.13, rPower: 0.2, near: 1.4, far: -0.45, lost: -0.9,
  /** El bastón: su largo (m) y dónde empieza (m del puño hacia delante). */
  len: 0.72, base: 0.06,
  /** Lo deprisa que tiene que ir la punta para romper una diana (m/s), la fuerte (m/s, «Flow: fuerza de las fuertes») y la
   * que da todos los puntos (m/s). */
  minV: 0.9, powerV: 3.2, topV: 4.5,
  /** Sus puntos (la fuerte, más; el triángulo) y lo que añade golpear deprisa (× hasta). */
  pts: 50, ptsPower: 150, ptsTri: 100, fast: 1,
  /** El triángulo: lo que hay que bajar (× la bajada de tu sentadilla) y apartarte en el de zancada (m), y dónde se mira (m
   * al pasar por tu cabeza). */
  triDown: 0.55, triSide: 0.18,
  /** Una racha: cada 8 seguidas, el multiplicador sube uno (hasta ×4). */
  comboStep: 8, comboMax: 4,
} as const;

/** Lo de tu cuerpo que hace falta para colocar las dianas (m): tu altura de pie (los ojos) y la bajada de tu sentadilla. */
export interface BatBody {
  ref: number;
  depth: number;
}

/** Las figuras de un compás: cada una, sus golpes (pulso, mano, ángulo en el arco) o el triángulo. */
type Fig = 'alt' | 'pair' | 'double' | 'power' | 'tri' | 'cross';

/** El arco de cada mano: el ángulo (rad, 0 delante del hombro, + hacia fuera y arriba) da dónde va la diana, para que los
 * golpes seguidos de una mano barran en un arco amplio. */
function arcPoint(hand: 0 | 1, a: number, B: BatBody, low: boolean, out: { u: number; y: number }): void {
  const sh = B.ref - 0.18, side = hand ? 1 : -1, R = low ? 0.42 : 0.55;
  out.u = side * (0.22 + R * Math.sin(a) * 0.9 + 0.1);
  out.y = (low ? sh - B.depth * 0.9 : sh) + R * Math.cos(a) * 0.75 - 0.18;
  out.u = Math.max(-0.95, Math.min(0.95, out.u));
  out.y = Math.max(0.55, Math.min(B.ref + 0.3, out.y));
}

/**
 * La coreografía de una oleada: `bars` compases a partir de `t0` (s), con el pulso `beat` (s). `rank` (0-6) la hace más
 * densa (más golpes por pulso, más fuertes y triángulos). Determinista con el mismo azar.
 */
export function batChart(t0: number, beat: number, bars: number, rank: number, B: BatBody, rnd: () => number): BatNote[] {
  const out: BatNote[] = [], p = { u: 0, y: 0 };
  const ang = [0.2, 0.2];
  const dense = rank >= 3, figs: Fig[] = ['alt', 'alt', 'pair', 'double', 'power', 'tri', 'alt', 'double'];
  let lastTri = -9;
  const push = (t: number, k: BatKind, hand: 0 | 1, low: boolean): void => {
    // (el arco: cada golpe de una mano gira algo más, arriba y abajo, para barrer)
    ang[hand] = ((ang[hand] + 0.9 + rnd() * 0.6) % (Math.PI * 1.6)) - 0.3;
    arcPoint(hand, ang[hand], B, low, p);
    out.push({ t, k, hand, u: p.u, y: p.y, tri: 'squat' });
  };
  for (let b = 0; b < bars; b++) {
    const tb = t0 + b * 4 * beat;
    // (el primer compás, para entrar: alternos; el triángulo, como mucho cada 3 compases)
    let f: Fig = b === 0 ? 'alt' : figs[Math.floor(rnd() * figs.length) % figs.length];
    if (f === 'tri' && b - lastTri < 3) f = 'alt';
    if (f === 'power' && rank < 1 && rnd() < 0.5) f = 'alt';
    const h0: 0 | 1 = rnd() < 0.5 ? 0 : 1, h1: 0 | 1 = h0 ? 0 : 1;
    if (f === 'tri') {
      lastTri = b;
      const r = rnd(), shape: TriShape = r < 0.4 ? 'squat' : r < 0.7 ? 'lungeL' : 'lungeR';
      out.push({ t: tb, k: 'tri', hand: h0, u: shape === 'lungeL' ? -BAT.triSide * 1.6 : shape === 'lungeR' ? BAT.triSide * 1.6 : 0, y: B.ref - B.depth, tri: shape });
      // (abajo todavía: dos golpes bajos)
      push(tb + 2 * beat, 'orb', h0, true);
      push(tb + 3 * beat, 'orb', h1, true);
      continue;
    }
    for (let i = 0; i < 4; i++) {
      const t = tb + i * beat;
      if (f === 'alt') push(t, 'orb', i % 2 ? h1 : h0, false);
      else if (f === 'pair') {
        if (i % 2 === 0) {
          push(t, 'orb', 0, false);
          push(t, 'orb', 1, false);
        } else if (dense) push(t, 'orb', i === 1 ? h0 : h1, false);
      } else if (f === 'double') {
        // (dos de la misma mano: ida y vuelta)
        push(t, 'orb', i < 2 ? h0 : h1, false);
        if (dense && i % 2 === 1) push(t + beat / 2, 'orb', i < 2 ? h0 : h1, false);
      } else if (f === 'power') {
        if (i === 0) push(t, 'power', h0, false);
        else if (i >= 2) push(t, 'orb', i === 2 ? h1 : h0, false);
      } else push(t, 'orb', i % 2 ? h1 : h0, false);
      // (más arriba en el rango, a veces medio pulso de más)
      if (rank >= 5 && f === 'alt' && i === 3 && rnd() < 0.5) push(t + beat / 2, 'orb', h0, false);
    }
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

/** Una nota en juego: la de la coreografía, dónde va (m por delante del plano), si ya se rompió, se agrietó o se perdió. */
export interface BatLive extends BatNote {
  z: number;
  done: boolean;
  ok: boolean;
  cracked: boolean;
  id: number;
}

/** Lo que pasa en un fotograma (para lo que se ve y se oye): rota (con lo deprisa que iba la punta), agrietada (la fuerte,
 * floja), perdida, el triángulo pasado o fallado. */
export interface BatEv {
  k: 'hit' | 'crack' | 'miss' | 'tri' | 'triMiss';
  n: BatLive;
  v: number;
  pts: number;
}

/** El bastón de una mano en este fotograma (en el marco del Flow): el puño, la punta y si se ve. */
export interface BatPose {
  ok: boolean;
  bx: number;
  by: number;
  bz: number;
  tx: number;
  ty: number;
  tz: number;
}

const segDist2 = (px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = dx * dx + dy * dy + dz * dz;
  let k = L > 1e-9 ? ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / L : 0;
  k = Math.max(0, Math.min(1, k));
  const ex = ax + dx * k - px, ey = ay + dy * k - py, ez = az + dz * k - pz;
  return ex * ex + ey * ey + ez * ez;
};

/** La partida de bastones: las notas, la racha, los puntos y lo que va pasando. */
export class BatRun {
  readonly live: BatLive[] = [];
  readonly ev: BatEv[] = [];
  private chart: BatNote[] = [];
  /** (las notas que ya pasaron, para reutilizarlas: en plena partida no se crea nada) */
  private readonly pool: BatLive[] = [];
  private next = 0;
  private ids = 0;
  /** Las posiciones del bastón del fotograma anterior (para el barrido) y la velocidad de su punta (m/s, suavizada). */
  private readonly prev = [new Float32Array(6), new Float32Array(6)];
  private readonly had = [false, false];
  readonly tipV = [0, 0];
  combo = 0;
  best = 0;
  hits = 0;
  misses = 0;
  score = 0;
  /** La fuerza para la fuerte (m/s: el ajuste). */
  powerV: number = BAT.powerV;

  /** Una oleada nueva: su coreografía. */
  load(chart: BatNote[]): void {
    this.chart = chart;
    this.next = 0;
    this.live.length = 0;
  }
  /** ¿Se acabó? (todas pasadas) */
  get done(): boolean {
    return this.next >= this.chart.length && this.live.every((n) => n.done);
  }
  get mult(): number {
    return Math.min(BAT.comboMax, 1 + Math.floor(this.combo / BAT.comboStep));
  }

  /**
   * Un fotograma en `t` (s, el reloj de la ronda): salen las que tocan, avanzan, y se miran los dos bastones (`L`, `R`) y la
   * cabeza (`hu` a un lado, `hy` de alto) contra ellas. `B`, tu cuerpo.
   */
  step(t: number, dt: number, L: BatPose, R: BatPose, hu: number, hy: number, B: BatBody): BatEv[] {
    this.ev.length = 0;
    while (this.next < this.chart.length && this.chart[this.next].t - BAT.lead <= t) {
      const c = this.chart[this.next++], n = this.pool.pop() ?? ({} as BatLive);
      Object.assign(n, c);
      n.z = 0;
      n.done = n.ok = n.cracked = false;
      n.id = ++this.ids;
      this.live.push(n);
    }
    // la punta de cada bastón: lo deprisa que va (suavizado)
    const P = [L, R];
    for (let s = 0; s < 2; s++) {
      const p = P[s], q = this.prev[s];
      if (p.ok && this.had[s] && dt > 0) {
        const v = Math.hypot(p.tx - q[3], p.ty - q[4], p.tz - q[5]) / dt;
        this.tipV[s] += (v - this.tipV[s]) * Math.min(1, dt / 0.03);
      } else this.tipV[s] = 0;
    }
    for (const n of this.live) {
      if (n.done) continue;
      n.z = BAT.hitZ + (n.t - t) * BAT.speed;
      if (n.k === 'tri') {
        // el triángulo: al pasar por ti, la cabeza dentro
        if (n.z < 0) {
          n.done = true;
          const down = B.ref - hy >= B.depth * BAT.triDown;
          const side = n.tri === 'squat' || (n.tri === 'lungeL' ? hu < -BAT.triSide : hu > BAT.triSide);
          n.ok = down && side;
          if (n.ok) {
            this.good();
            const pts = BAT.ptsTri * this.mult;
            this.score += pts;
            this.ev.push({ k: 'tri', n, v: 0, pts });
          } else {
            this.bad();
            this.ev.push({ k: 'triMiss', n, v: 0, pts: 0 });
          }
        }
        continue;
      }
      const dz = n.z - BAT.hitZ;
      if (dz < BAT.lost) {
        n.done = true;
        this.bad();
        this.ev.push({ k: 'miss', n, v: 0, pts: 0 });
        continue;
      }
      if (dz > BAT.near || dz < BAT.far) continue;
      // su bastón (el de su mano): el barrido de este fotograma contra la diana
      const p = P[n.hand], q = this.prev[n.hand];
      if (!p.ok || !this.had[n.hand]) continue;
      const r = (n.k === 'power' ? BAT.rPower : BAT.r) + 0.03, r2 = r * r;
      let touch = false;
      for (let i = 0; i <= 4 && !touch; i++) {
        const k = i / 4;
        // (un punto del bastón ahora y en el fotograma anterior: el tramo que ha barrido)
        const ax = q[0] + (q[3] - q[0]) * k, ay = q[1] + (q[4] - q[1]) * k, az = q[2] + (q[5] - q[2]) * k;
        const bx = p.bx + (p.tx - p.bx) * k, by = p.by + (p.ty - p.by) * k, bz = p.bz + (p.tz - p.bz) * k;
        touch = segDist2(n.u, n.y, n.z, ax, ay, az, bx, by, bz) < r2;
      }
      if (!touch) continue;
      const v = this.tipV[n.hand];
      if (v < BAT.minV) continue; // (apoyar el bastón no la rompe: hay que golpear)
      if (n.k === 'power' && v < this.powerV) {
        // la fuerte, floja: se agrieta y sigue (una vez por golpe)
        if (!n.cracked) {
          n.cracked = true;
          this.ev.push({ k: 'crack', n, v, pts: 0 });
        }
        continue;
      }
      n.done = true;
      n.ok = true;
      this.good();
      const fast = Math.min(1, Math.max(0, (v - BAT.minV) / (BAT.topV - BAT.minV)));
      const pts = Math.round((n.k === 'power' ? BAT.ptsPower : BAT.pts) * (1 + BAT.fast * fast) * this.mult);
      this.score += pts;
      this.ev.push({ k: 'hit', n, v, pts });
    }
    for (let s = 0; s < 2; s++) {
      const p = P[s], q = this.prev[s];
      this.had[s] = p.ok;
      q[0] = p.bx;
      q[1] = p.by;
      q[2] = p.bz;
      q[3] = p.tx;
      q[4] = p.ty;
      q[5] = p.tz;
    }
    // (las ya pasadas, fuera)
    for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].done && this.live[i].z < -3) this.pool.push(this.live.splice(i, 1)[0]);
    for (const n of this.live) if (n.done) n.z = BAT.hitZ + (n.t - t) * BAT.speed;
    return this.ev;
  }

  private good(): void {
    this.hits++;
    this.combo++;
    this.best = Math.max(this.best, this.combo);
  }
  private bad(): void {
    this.misses++;
    this.combo = 0;
  }
}
