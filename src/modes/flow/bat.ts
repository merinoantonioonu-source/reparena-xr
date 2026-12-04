/**
 * Flow con bastones (elegido por el usuario: «la del bastón, más enérgica, con vibración en los mandos al golpear, con
 * algunas dianas que requieren más fuerza en el golpe», como el Flow de Supernatural, al ritmo de la música; y los
 * triángulos por los que meter el cuerpo). La lógica, sin IWSDK (se prueba en tests/unit/flow-bat.test.ts):
 *
 * - **La coreografía** (`batChart`): compás a compás (4 pulsos), con figuras que encadenan los golpes en arcos amplios (los
 *   brazos barren, no pican): alternos, a la vez, la **diana fuerte** y el **triángulo** (sentadilla o zancada a un lado) con
 *   sus dianas bajas detrás. **Sin agobiar** (pedido del usuario: «no deberían llegar tantísimas bolas, que son muy seguidas»):
 *   dos golpes por compás en los rangos bajos, tres en los medios y cuatro en los altos.
 * - **Cada diana, con su dirección** (pedido del usuario: «una bola con un capirote que indica la dirección del golpe»; elegido
 *   «golpear hacia la punta»): el capirote señala hacia dónde tiene que ir el golpe (`dx`, `dy`, en tu plano); a lo largo de su
 *   arco, ida y vuelta, de modo que cada golpe lleva hacia la siguiente de esa mano. Un golpe hacia otro lado no la rompe.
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
  /** Hacia dónde tiene que ir el golpe (unitario, en tu plano: a tu derecha y hacia arriba). */
  dx: number;
  dy: number;
}

/** Los números (m, m/s, s). */
export const BAT = {
  /** Lo que se adelantan (s) y lo deprisa que llegan (m/s): salen a `lead × speed` m. */
  lead: 2.2, speed: 8,
  /** El plano del golpe (m por delante), el radio de la diana y de la fuerte (m), cuándo se puede dar (m por delante y por
   * detrás del plano) y cuándo se da por perdida (m por detrás). */
  hitZ: 0.55, r: 0.19, rPower: 0.19, near: 1.4, far: -0.45, lost: -0.9,
  /** El capirote también cuenta (el usuario: «les doy y no se revientan»; se ve y se golpea como parte de la bola): su centro y
   * su radio (× el de la bola), hacia su punta. La dorada, del mismo tamaño que las demás (pedido del usuario: la diferencia es
   * el color y el golpe fuerte que pide). */
  capC: 1.5, capR: 0.5,
  /** Lo que se perdona alrededor de la diana (m: vale darle con cualquier parte de ella, y un poco más; pedido del usuario: «no
   * se debe ser tan exacto: que golpee cualquier parte de la pelota»; insistido: «sigue siendo muy difícil acertar») y la
   * dirección del golpe, más o menos la del capirote (coseno: hasta unos 105° de desvío), medida con lo que se movió la punta
   * en las últimas décimas (no en un fotograma); si la punta va sobre todo hacia delante o hacia atrás (menos de `dirPlane` de
   * su velocidad de lado y de alto), no se mira la dirección. */
  slack: 0.12, dirMin: -0.25, dirTau: 0.08, dirPlane: 0.5,
  /** El bastón: su largo (m; un 10 % más, pedido del usuario) y dónde empieza (m del puño hacia delante). Como un bate:
   * fino hasta la mitad (`thinR`) y cada vez más grueso hasta la punta (`tipR`, m de radio): lo grueso también golpea. */
  thinR: 0.021, tipR: 0.046, thickFrom: 0.45,
  len: 0.79, base: 0.06,
  /** Lo deprisa que tiene que ir la punta para romper una diana (m/s), la fuerte (m/s, «Flow: fuerza de las fuertes») y la
   * que da todos los puntos (m/s). */
  minV: 0.6, powerV: 3.2, topV: 4.5,
  /** Sus puntos (la fuerte, más; el triángulo) y lo que añade golpear deprisa (× hasta). */
  pts: 50, ptsPower: 150, ptsTri: 100, fast: 2,
  /** El triángulo: lo que hay que bajar (× la bajada de tu sentadilla) y apartarte en el de zancada (m), y dónde se mira (m
   * al pasar por tu cabeza). */
  triDown: 0.4, triSide: 0.12,
  /** Mientras pasa el triángulo (m por delante y por detrás de ti), basta estar dentro en algún momento. */
  triFrom: 0.7, triTo: -0.35,
  /** Una racha: cada 8 seguidas, el multiplicador sube uno (hasta ×4). */
  comboStep: 8, comboMax: 4,
} as const;

/** El radio del bastón a lo largo (`k`, de 0 en el puño a 1 en la punta). */
const batR = (k: number): number => (k < BAT.thickFrom ? BAT.thinR : BAT.thinR + ((k - BAT.thickFrom) / (1 - BAT.thickFrom)) * (BAT.tipR - BAT.thinR));

/** Lo de tu cuerpo que hace falta para colocar las dianas (m): tu altura de pie (los ojos) y la bajada de tu sentadilla. */
export interface BatBody {
  ref: number;
  depth: number;
  /** Medio brazo en cruz (m, de tu medida: de la mano al centro); sin medir, de tu altura. */
  arm?: number;
}
/** Lo que se abren las dianas a los lados con tu medida (× las de un brazo de 85 cm), entre esto. */
const REACH = { arm: 0.85, min: 0.8, max: 1.2 };

/** Las figuras de un compás. */
type Fig = 'alt' | 'pair' | 'power' | 'tri';

/** El arco de cada mano: el ángulo (rad, 0 delante del hombro, + hacia fuera y arriba) da dónde va la diana y hacia dónde va
 * el golpe (la tangente del arco: los golpes seguidos de una mano barren, ida y vuelta). */
function arcPoint(hand: 0 | 1, a: number, s: number, B: BatBody, low: boolean, out: { u: number; y: number; dx: number; dy: number }): void {
  // (más abiertas y más bajas, pedido del usuario: «las esferas aparecen todas muy cerca del cuerpo, el ejercicio no exige
  // estirarse a los lados… deberían aparecer algo más abajo, para que tuviera que agacharse un poco»: de unos 10 cm a algo
  // más de un metro a cada lado, y desde encima de la cabeza hasta poco más de la cadera)
  const sh = B.ref - 0.18, side = hand ? 1 : -1, R = low ? 0.5 : 0.7;
  // (a tu alcance: con los brazos más largos, más abiertas; con los cortos, más cerradas)
  const k = B.arm ? Math.max(REACH.min, Math.min(REACH.max, B.arm / REACH.arm)) : 1;
  out.u = Math.max(-1.2 * k, Math.min(1.2 * k, side * (0.4 + R * Math.sin(a)) * k));
  out.y = Math.max(0.55, Math.min(B.ref + 0.3, (low ? sh - B.depth * 0.9 : sh) + R * Math.cos(a) * 0.85 - 0.3));
  const du = side * R * Math.cos(a) * s, dv = -R * 0.85 * Math.sin(a) * s, L = Math.hypot(du, dv) || 1;
  out.dx = du / L;
  out.dy = dv / L;
}

/** Los golpes de un compás (en pulsos) según el rango: dos, tres o cuatro. */
const BEATS: number[][] = [[0, 2], [0, 2, 3], [0, 1, 2, 3]];

/**
 * La coreografía de una oleada: `bars` compases a partir de `t0` (s), con el pulso `beat` (s). `rank` (0-6) la hace más
 * densa (más golpes por compás, más fuertes y triángulos). Determinista con el mismo azar.
 */
export function batChart(t0: number, beat: number, bars: number, rank: number, B: BatBody, rnd: () => number): BatNote[] {
  const out: BatNote[] = [], p = { u: 0, y: 0, dx: 0, dy: 0 };
  const ang = [0.3, 0.3], sgn = [1, 1], beats = BEATS[rank < 3 ? 0 : rank < 5 ? 1 : 2];
  let lastTri = -9, lastPow = -9, hand: 0 | 1 = rnd() < 0.5 ? 0 : 1;
  const push = (t: number, k: BatKind, h: 0 | 1, low0: boolean): void => {
    // (de vez en cuando, una baja también fuera de los triángulos: agacharse un poco)
    const low = low0 || (k === 'orb' && rnd() < 0.15);
    // (el arco: cada golpe de una mano va hacia la siguiente; al llegar al borde, se da la vuelta)
    let a = ang[h] + sgn[h] * (0.7 + rnd() * 0.4);
    if (a > 1.9 || a < -0.5) {
      sgn[h] = -sgn[h];
      a = ang[h] + sgn[h] * (0.7 + rnd() * 0.4);
    }
    arcPoint(h, a, sgn[h], B, low, p);
    ang[h] = a;
    out.push({ t, k, hand: h, u: p.u, y: p.y, tri: 'squat', dx: p.dx, dy: p.dy });
  };
  for (let b = 0; b < bars; b++) {
    const tb = t0 + b * 4 * beat;
    let f: Fig = 'alt';
    const r = rnd();
    if (b > 0) f = r < 0.18 ? 'tri' : r < 0.32 ? 'power' : r < 0.45 ? 'pair' : 'alt';
    if (f === 'tri' && b - lastTri < 3) f = 'alt';
    if (f === 'power' && (b - lastPow < 3 || (rank < 1 && rnd() < 0.5))) f = 'alt';
    if (f === 'tri') {
      lastTri = b;
      const q = rnd(), shape: TriShape = q < 0.4 ? 'squat' : q < 0.7 ? 'lungeL' : 'lungeR';
      // (la base, siempre en el centro y paralela al suelo: lo que cambia es la punta, que se aparta al lado de la zancada)
      out.push({ t: tb, k: 'tri', hand, u: 0, y: B.ref - B.depth, tri: shape, dx: 0, dy: 0 });
      // (abajo todavía: uno o dos golpes bajos)
      push(tb + 2 * beat, 'orb', hand, true);
      if (beats.length > 2) push(tb + 3 * beat, 'orb', (hand = hand ? 0 : 1), true);
      hand = hand ? 0 : 1;
      continue;
    }
    if (f === 'power') lastPow = b;
    beats.forEach((k, i) => {
      const t = tb + k * beat;
      if (f === 'pair' && i === 0) {
        push(t, 'orb', 0, false);
        push(t, 'orb', 1, false);
        return;
      }
      push(t, f === 'power' && i === 0 ? 'power' : 'orb', hand, false);
      hand = hand ? 0 : 1;
    });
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
  /** Ya se le dio una vez hacia otro lado (para decirlo una sola vez). */
  wrong: boolean;
  /** Lo más cerca que pasó su bastón de ella (m, desde su borde; para el diagnóstico de las que se pierden). */
  near: number;
  id: number;
}

/** Lo que pasa en un fotograma (para lo que se ve y se oye): rota (con lo deprisa que iba la punta), agrietada (la fuerte,
 * floja), perdida, el triángulo pasado o fallado. */
export interface BatEv {
  k: 'hit' | 'crack' | 'miss' | 'tri' | 'triIn' | 'triMiss' | 'wrong' | 'other';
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
  /** Hacia dónde se ha movido la punta (m/s en tu plano, suavizado: la dirección del golpe). */
  private readonly tipU = [0, 0];
  private readonly tipY = [0, 0];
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
      n.done = n.ok = n.cracked = n.wrong = false;
      n.near = Infinity;
      n.id = ++this.ids;
      this.live.push(n);
    }
    // la punta de cada bastón: lo deprisa que va (suavizado)
    const P = [L, R];
    for (let s = 0; s < 2; s++) {
      const p = P[s], q = this.prev[s];
      if (p.ok && this.had[s] && dt > 0) {
        const v = Math.hypot(p.tx - q[3], p.ty - q[4], p.tz - q[5]) / dt, k = Math.min(1, dt / BAT.dirTau);
        this.tipV[s] += (v - this.tipV[s]) * Math.min(1, dt / 0.03);
        this.tipU[s] += ((p.tx - q[3]) / dt - this.tipU[s]) * k;
        this.tipY[s] += ((p.ty - q[4]) / dt - this.tipY[s]) * k;
      } else this.tipV[s] = this.tipU[s] = this.tipY[s] = 0;
    }
    for (const n of this.live) {
      if (n.done) continue;
      n.z = BAT.hitZ + (n.t - t) * BAT.speed;
      if (n.k === 'tri') {
        // el triángulo: mientras pasa por ti, la cabeza dentro en algún momento (no en un instante justo)
        if (n.z < BAT.triFrom && !n.ok) {
          const down = B.ref - hy >= B.depth * BAT.triDown;
          const side = n.tri === 'squat' || (n.tri === 'lungeL' ? hu < -BAT.triSide : hu > BAT.triSide);
          if (down && side) {
            n.ok = true;
            // (se dice al momento, delante de ti: al juzgarlo ya ha pasado y queda detrás, donde no se ve)
            this.ev.push({ k: 'triIn', n, v: 0, pts: 0 });
          }
        }
        if (n.z < BAT.triTo) {
          n.done = true;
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
      const R0 = n.k === 'power' ? BAT.rPower : BAT.r;
      const touch = p.ok && this.had[n.hand] && this.sweep(n, p, q, dt, R0, true);
      if (!touch) {
        // (con el bastón del otro color no se rompe: se dice, cada vez, para que no parezca que el golpe no ha contado)
        const o = 1 - n.hand, po = P[o];
        if (!n.wrong && po.ok && this.had[o] && this.tipV[o] >= BAT.minV && this.sweep(n, po, this.prev[o], dt, R0, false)) {
          n.wrong = true;
          this.ev.push({ k: 'other', n, v: this.tipV[o], pts: 0 });
        }
        continue;
      }
      const v = this.tipV[n.hand];
      if (v < BAT.minV) continue; // (apoyar el bastón no la rompe: hay que golpear)
      // más o menos hacia la punta del capirote (en tu plano: hacia dónde va la punta del bastón estas últimas décimas)
      const mu = this.tipU[n.hand], my = this.tipY[n.hand], ml = Math.hypot(mu, my);
      if (ml > 1e-4 && ml > BAT.dirPlane * v && (mu * n.dx + my * n.dy) / ml < BAT.dirMin) {
        if (!n.cracked && !n.wrong) {
          n.wrong = true;
          this.ev.push({ k: 'wrong', n, v, pts: 0 });
        }
        continue;
      }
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

  /** ¿El barrido de este fotograma del bastón (`p`, y `q` el de antes) toca la diana o su capirote? Contra la diana, que
   * también se ha movido: puntos a lo largo del bastón y en varios instantes del fotograma, para que un golpe rápido no la
   * «atraviese». Con `near`, apunta lo cerca que pasó (para el diagnóstico). */
  private sweep(n: BatLive, p: BatPose, q: Float32Array, dt: number, R0: number, near: boolean): boolean {
    const r = R0 + BAT.slack, cr = R0 * BAT.capR + BAT.slack, cu = n.u + n.dx * R0 * BAT.capC, cy = n.y + n.dy * R0 * BAT.capC;
    const z0 = n.z + BAT.speed * dt;
    let best = Infinity;
    for (let j = 0; j <= 4; j++) {
      const tj = j / 4, oz = z0 + (n.z - z0) * tj;
      for (let i = 0; i <= 8; i++) {
        const k = i / 8;
        const ax = q[0] + (q[3] - q[0]) * k, ay = q[1] + (q[4] - q[1]) * k, az = q[2] + (q[5] - q[2]) * k;
        const bx = p.bx + (p.tx - p.bx) * k, by = p.by + (p.ty - p.by) * k, bz = p.bz + (p.tz - p.bz) * k;
        const px = ax + (bx - ax) * tj, py = ay + (by - ay) * tj, z = az + (bz - az) * tj - oz, br = batR(k);
        const x = px - n.u, y = py - n.y, d2 = x * x + y * y + z * z;
        if (d2 < best) best = d2;
        if (d2 < (r + br) * (r + br)) return true;
        // (el capirote)
        const cx = px - cu, cyy = py - cy;
        if (cx * cx + cyy * cyy + z * z < (cr + br) * (cr + br)) return true;
      }
    }
    if (near) n.near = Math.min(n.near, Math.sqrt(best) - R0 - BAT.thinR);
    return false;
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
