/**
 * Arcos con abdominales (RepArena XR; pedido del usuario: «un modo que obligue a esquivar elementos, más o menos como en los
 * arcos, pero estando tumbado, medio tumbado y sentado… esquivar los obstáculos haciendo abdominales, oblicuos, etc.»;
 * elegidos los cuatro grupos de retos). Tumbado boca arriba con los pies hacia las compuertas, lo que llega viene por encima
 * de las piernas hacia la cara y se juzga por dónde va la cabeza (las gafas no ven el tronco):
 *
 * - **Vigas y suelo**: la **viga** pasa a media altura (túmbate: por debajo; en el río, un puente de piedra largo, aguantando
 *   tumbado todo su largo); la **ola** corre a ras de suelo (incorpórate: por encima; en el río, una fruta que se come con la
 *   cabeza: si no, solo se rompe la racha); y el **abdominal completo**, una viga y enseguida una ola (o al revés).
 * - **La liana** con hormigas: muy alta (la cabeza por encima, apoyándote en las manos detrás de la cadera y estirando los
 *   brazos); si no, muerden.
 * - **Oblicuos**: el **arco inclinado**, con su campo de fuerza en el lado bajo y la ola debajo: inclinar o girar el tronco
 *   hacia el lado libre, sin tumbarse.
 * - **Aguante a media altura**: el **túnel de cuchillas**, con cuchillas arriba y la ola abajo todo su largo: medio tumbado,
 *   sin subir ni bajar, mientras pasa.
 * - **Tocar con las manos**: el **orbe sobre las rodillas** (incorporarte con los brazos estirados hasta tocarlo) y las
 *   **dianas a los lados**, junto a la cadera, que se tocan con la mano contraria (el giro ruso).
 *
 * Las alturas, en tu cuerpo (`AbsBody`): tumbado y sentado (lo que suben los ojos al incorporarte del todo), que se mide al
 * calibrar (tumbado) y se afina solo al sentarte. Cada reto pasado, una repetición; los de esquivar, si te dan, una vida y la
 * racha, como los arcos; las dianas no tocadas, solo la racha. Sin IWSDK (se prueba en tests/unit/arcs-abs.test.ts).
 */
import type { AbsXKind } from './abs-plus.js';
import type { ArcOutcome, ArcPoint } from './arc.js';
import type { ArcsEnv } from './env.js';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Los retos. */
export type AbsKind = 'beam' | 'wave' | 'tilt' | 'tunnel' | 'reach' | 'twist' | 'grab' | 'liana';
export const ABS_KINDS: AbsKind[] = ['beam', 'wave', 'tilt', 'tunnel', 'reach', 'twist', 'grab', 'liana'];

/** Los números (las alturas, en fracción de lo que subes del todo: 0, tumbado; 1, sentado). */
export const ABS = {
  /** La viga, a esta altura (por encima, a medias, te da) y la ola, hasta esta (por debajo, te da). */
  beamF: 0.42,
  waveF: 0.36, // (el tronco que rueda, algo más bajo: pedido del usuario, «está demasiado alto»)
  /** Lo que se perdona por encima y por debajo de los ojos (m: la cara). */
  face: 0.05,
  /** La viga es un puente de piedra largo (pedido del usuario: «con cierta longitud para que tenga que mantener la postura un
   * rato»): lo que mide (m). */
  bridgeLen: 1.9,
  /** La ola es una fruta que se come con la cabeza (pedido del usuario: «cuando tiene que incorporarse, que sea para llevar su
   * cabeza a una fruta»): lo que se puede apartar de lado la cabeza (m). */
  fruitX: 0.3,
  /** La liana con hormigas (pedido del usuario: «una subida aún mayor… apoyándose sobre los brazos atrasados, a un lado y a
   * otro de la cadera, y estirarlos»): a esta altura (fracción de lo que subes) y lo que hay que pasar por encima (m). */
  lianaF: 0.9,
  lianaOver: 0.03,
  /** El oblicuo: la reja de Arcos con un hueco a un lado (pedido del usuario: el inclinado con la ola «es muy confuso…
   * mejor las rejillas de Arcos, en las que queda un hueco claro por el que pasar la cabeza»): dónde está el hueco (m a un
   * lado), su ancho (m) y, para no pasarlo tumbado, la reja cierra el hueco por abajo hasta esta altura (fracción). */
  gapX: 0.22,
  gapW: 0.36,
  sillF: 0.42,
  /** El túnel: lo que mide (m) y su franja (la ola, abajo; arriba, cuchillas en horizontal por debajo de tu cabeza sentado
   * —pedido del usuario: «las cuchillas en vertical habrían destrozado la cabeza… en horizontal y algo más bajas»—). */
  tunnelLen: 2.4,
  tunnelLo: 0.25,
  tunnelHi: 0.68,
  /** El orbe a un lado, tras la reja (estirar el brazo): a qué lado (m), por debajo de tu cabeza sentado (m) y por delante. */
  grabX: 0.6,
  grabY: 0.12,
  grabZ: 0.15,
  /** El orbe sobre las rodillas: por delante de tu cabeza sentado (m), por debajo de ella (m), lo cerca que hay que tocarlo
   * (m) y lo que espera (s). */
  reachZ: 0.45,
  reachY: 0.12,
  reachR: 0.22,
  wait: 3,
  /** Las dianas del giro: a cada lado (m), por encima del suelo (m: junto a la cadera) y lo cerca que hay que tocarlas (m). */
  twistX: 0.34,
  twistY: 0.22,
  twistR: 0.22,
  /** Lo que va de deprisa lo que llega (× la de los arcos; antes, 0,8: el usuario lo quería «todo un poco más deprisa»). */
  speedK: 1,
  /** Dónde se paran el orbe y las dianas, y desde dónde se acercan (s antes). */
  settle: 0.9,
} as const;

/** Tu cuerpo en el suelo: la altura de los ojos tumbado y sentado (m) y lo adelantada que va la cabeza sentado (m, hacia los
 * pies: −z). Tumbado, se mide al calibrar; sentado, se afina solo (sube enseguida a lo más alto que llegas, quieto un
 * instante) y se guarda para la próxima vez. */
export class AbsBody {
  lie = 0.15;
  sit = 0.75;
  sitZ = -0.4;
  private lastY = NaN;
  private stillT = 0;

  /** Al calibrar, tumbado: tu altura y, si se sabe, lo que subes al sentarte (m). */
  reset(lie: number, rise = 0.55): void {
    this.lie = lie;
    this.sit = lie + clamp(rise, 0.2, 0.9); // (desde 20 cm: quien sube poco, con lo suyo)
    this.sitZ = -0.4;
    this.lastY = NaN;
    this.stillT = 0;
  }

  /** Lo que subes del todo (m). */
  get rise(): number {
    return this.sit - this.lie;
  }

  /** La altura (m) de una fracción de lo que subes. */
  y(f: number): number {
    return this.lie + f * (this.sit - this.lie);
  }

  /** Lo incorporado que vas (0, tumbado; 1, sentado). */
  f(y: number): number {
    return (y - this.lie) / Math.max(0.2, this.sit - this.lie);
  }

  /** Un fotograma con la cabeza: se afina lo de sentado (y, si te tumbas más, lo de tumbado). */
  step(dt: number, x: number, y: number, z: number): void {
    const v = Number.isNaN(this.lastY) || dt <= 0 ? 0 : Math.abs(y - this.lastY) / dt;
    this.lastY = y;
    this.stillT = v < 0.08 ? this.stillT + dt : 0;
    if (y < this.lie - 0.02 && this.stillT > 0.5) this.lie += (y - this.lie) * Math.min(1, dt * 2);
    // (sentado del todo y quieto: lo más alto, enseguida; y lo adelantada que va la cabeza)
    if (this.stillT > 0.4 && y > this.sit - 0.03 && Math.abs(x) < 0.15) {
      if (y > this.sit) this.sit += (y - this.sit) * Math.min(1, dt * 3);
      this.sitZ += (z - this.sitZ) * Math.min(1, dt * 2);
    }
  }
}

/** Las manos (en la arena), para los toques. */
export interface AbsHands {
  l: { ok: boolean; x: number; y: number; z: number };
  r: { ok: boolean; x: number; y: number; z: number };
}

/** Lo que pasa al juzgarlo: como el de un arco y, si no tocaste una diana, `miss` (se rompe la racha, sin quitar vida). */
export interface AbsOutcome extends ArcOutcome {
  miss: boolean;
}

/** Un reto de los abdominales: dónde va, cómo es y si ya se ha juzgado. */
export class AbsCore {
  readonly kind: AbsKind;
  /** El lado (+1, a tu derecha): el lado libre del inclinado y el de la diana del giro. */
  readonly side: 1 | -1;
  z: number;
  readonly speed: number;
  t = 0;
  /** Las alturas (m, en la arena): la viga (o las cuchillas del túnel; NaN, sin ella) y la ola (NaN, sin ella). */
  barY = NaN;
  lowY = NaN;
  /** El túnel: su largo (m: va de `z` hacia atrás). */
  len = 0;
  /** El orbe y las dianas: dónde se paran (en la arena), cuánto llevan esperando y si se han tocado. */
  readonly at: ArcPoint = { x: 0, y: 0, z: 0 };
  waitT = 0;
  got = false;
  /** Lo de este fotograma: si te va a dar (para encender la luz y el pitido) y su pitido (0: ninguno). */
  danger = false;
  beep = 0;
  hit = false;
  judged = false;
  alive = true;
  private warnT = 0;
  private hitMsg = '';
  private minClear = 1;

  constructor(kind: AbsKind, side: 1 | -1, body: AbsBody, env: ArcsEnv, speed: number) {
    this.kind = kind;
    this.side = side;
    this.speed = speed * ABS.speedK;
    this.z = -env.arenaDepth + 0.9;
    if (kind === 'beam') {
      this.barY = body.y(ABS.beamF);
      this.len = ABS.bridgeLen;
    } else if (kind === 'wave') this.lowY = body.y(ABS.waveF);
    else if (kind === 'liana') this.lowY = body.y(ABS.lianaF);
    else if (kind === 'tilt') this.lowY = body.y(ABS.sillF);
    else if (kind === 'tunnel') {
      this.barY = body.y(ABS.tunnelHi);
      this.lowY = body.y(ABS.tunnelLo);
      this.len = ABS.tunnelLen;
    } else if (kind === 'reach') {
      this.at.x = 0;
      this.at.y = body.sit - ABS.reachY;
      this.at.z = body.sitZ - ABS.reachZ;
    } else if (kind === 'grab') {
      this.at.x = side * ABS.grabX;
      this.at.y = body.sit - ABS.grabY;
      this.at.z = body.sitZ - ABS.grabZ;
    } else {
      this.at.x = side * ABS.twistX;
      this.at.y = body.lie - 0.1 + ABS.twistY;
      this.at.z = body.sitZ + 0.1;
    }
  }

  /** ¿Un premio que, si no se coge, solo rompe la racha (sin quitar vida)? La ola del río, que es una fruta (fuera del río, las
   * sierras, hacen daño). Lo pone la partida. */
  prize = false;

  /** ¿Un toque (el orbe y las dianas) en vez de algo que esquivar? */
  get touch(): boolean {
    return this.kind === 'reach' || this.kind === 'twist' || this.kind === 'grab';
  }

  /** La reja del oblicuo: el centro de su hueco (x). */
  get gapAt(): number {
    return this.side * ABS.gapX;
  }

  /** ¿Te daría con la cabeza donde está? (los de esquivar) Y, si sí, qué hay que hacer. */
  private wrong(x: number, y: number, body: AbsBody): string {
    const F = ABS.face;
    if (this.kind === 'beam') return y + F > this.barY ? '¡Túmbate y aguanta debajo!' : '';
    if (this.kind === 'wave' && !this.prize) return y - F < this.lowY ? '¡Incorpórate!' : '';
    if (this.kind === 'wave') return y - F < this.lowY ? '¡Incorpórate y cómela!' : Math.abs(x) > ABS.fruitX ? '¡La cabeza, a la fruta!' : '';
    if (this.kind === 'liana') return y - ABS.lianaOver < this.lowY ? '¡Manos atrás, estira los brazos y sube!' : '';
    if (this.kind === 'tilt') {
      if (y - F < this.lowY) return '¡Arriba, sin tumbarte!';
      return Math.abs(x - this.gapAt) > ABS.gapW / 2 - 0.06 ? `¡Por el hueco: inclínate a la ${this.side > 0 ? 'derecha' : 'izquierda'}!` : '';
    }
    if (this.kind === 'tunnel') return y + F > this.barY ? '¡Más abajo, a media altura!' : y - F < this.lowY ? '¡Más arriba, a media altura!' : '';
    void body;
    return '';
  }

  /** Avanza dt s con tu cabeza y tus manos. Devuelve el resultado el fotograma en que se juzga (si se juega o en el descanso:
   * `playing`); cuando ya ha pasado, `alive` pasa a false. */
  update(dt: number, env: ArcsEnv, body: AbsBody, hands: AbsHands, playing = true): AbsOutcome | null {
    this.t += dt;
    const H = env.head, hz = H.z;
    this.beep = 0;
    if (this.touch) return this.stepTouch(dt, env, body, hands, playing);
    this.z += this.speed * dt;
    // (lo que ocupa: del frente, `z`, hacia atrás lo que mida)
    const front = this.z, back = this.z - this.len;
    const near = !this.judged && front > hz - 2.4 && back < hz + 0.15;
    const msg = this.wrong(H.x, H.y, body);
    this.danger = near && !!msg && !this.prize; // (la fruta no pita: no hace daño)
    if (this.danger) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        const d = Math.max(0, hz - front);
        this.warnT = clamp(d * 0.18, 0.08, 0.4);
        this.beep = 1 + (2.4 - d) * 0.25;
      }
    }
    // al pasar por tu cabeza (el túnel, todo su largo)
    if (!this.judged && front > hz - 0.15 && back < hz + 0.15) {
      if (msg && !this.hit) {
        this.hit = true;
        this.hitMsg = msg;
      }
      // (lo justo que pasaste: con margen, la perfecta)
      const up = Number.isNaN(this.barY) ? 1 : this.barY - H.y - ABS.face, dn = Number.isNaN(this.lowY) ? 1 : H.y - ABS.face - this.lowY;
      const c = this.kind === 'tilt' ? Math.min(dn, ABS.gapW / 2 - 0.06 - Math.abs(H.x - this.gapAt)) : Math.min(up, dn);
      this.minClear = Math.min(this.minClear, c);
    }
    let out: AbsOutcome | null = null;
    if (!this.judged && back > hz + 0.15) {
      this.judged = true;
      out = playing ? this.result(env, body) : null;
    }
    if (back > hz + 3.5) this.alive = false;
    return out;
  }

  private out(env: ArcsEnv, y: number): AbsOutcome {
    const H = env.head;
    return { kind: 'pass', perfect: false, say: null, cheer: null, hurt: false, rep: false, scoreBase: 0, sound: null, perfectSound: false, hitPoint: { x: H.x, y, z: H.z - 0.1 }, miss: false };
  }

  private result(env: ArcsEnv, body: AbsBody): AbsOutcome {
    const o = this.out(env, Number.isNaN(this.barY) ? this.lowY : this.barY);
    if (this.hit && this.prize) {
      // (la fruta que no se come: solo se rompe la racha)
      Object.assign(o, { kind: 'lane', miss: true, say: [this.hitMsg, '#ff8a3d', 1.3, true] });
      return o;
    }
    if (this.hit) {
      Object.assign(o, { kind: 'hurt', hurt: true, sound: 'zap', say: [this.kind === 'liana' ? `¡Te han mordido! ${this.hitMsg}` : this.hitMsg, '#ff3b5c', 1.3, true] });
      return o;
    }
    const perfect = this.minClear >= 0.06 || this.prize;
    const ok = this.kind === 'tunnel' || this.kind === 'beam' ? '¡Aguantado!' : this.kind === 'tilt' ? '¡Oblicuo!' : this.kind === 'wave' ? '¡Fruta!' : this.kind === 'liana' ? '¡Por encima!' : '¡Esquivado!';
    Object.assign(o, { kind: 'pass', perfect, rep: true, sound: 'whoosh', perfectSound: perfect, say: [perfect ? '¡PERFECTA!' : ok, perfect ? '#3cf0c6' : '#ffffff', 0.9, false] });
    void body;
    return o;
  }

  /** El orbe y las dianas: llegan, se paran a tu alcance y esperan a que los toques. */
  private stepTouch(dt: number, env: ArcsEnv, body: AbsBody, hands: AbsHands, playing: boolean): AbsOutcome | null {
    const A = this.at;
    // (se acercan hasta su sitio, frenando al final)
    const togo = A.z - this.z, stopIn = this.speed * ABS.settle;
    if (togo > 0) this.z += Math.min(togo, Math.max(0.15 * this.speed, this.speed * Math.min(1, togo / stopIn)) * dt);
    if (this.judged) {
      this.waitT += dt;
      if (this.waitT > 0.6) this.alive = false;
      return null;
    }
    const here = A.z - this.z < 0.05;
    if (here) this.waitT += dt;
    // ¿tocado? (el orbe, con cualquier mano; la diana del giro, con la contraria: cruzando; sin manos a la vista, la cabeza)
    const R2 = (this.kind === 'twist' ? ABS.twistR : ABS.reachR) ** 2;
    const d2 = (p: { x: number; y: number; z: number }): number => (p.x - A.x) ** 2 + (p.y - A.y) ** 2 + (p.z - this.z) ** 2;
    const L = hands.l, Rr = hands.r;
    let got = false;
    if (this.kind !== 'twist') got = (L.ok && d2(L) < R2) || (Rr.ok && d2(Rr) < R2);
    else {
      const cross = this.side > 0 ? L : Rr;
      got = cross.ok && d2(cross) < R2;
    }
    if (!got && !L.ok && !Rr.ok) {
      const H = env.head;
      got = this.kind === 'reach' ? body.f(H.y) > 0.85 && H.z < body.sitZ - 0.05 : this.side * H.x > 0.15 && body.f(H.y) > 0.5;
    }
    if (got && this.z > A.z - 0.6) {
      this.got = this.judged = true;
      this.waitT = 0;
      if (!playing) return null;
      const o = this.out(env, A.y);
      o.hitPoint.x = A.x;
      o.hitPoint.y = A.y;
      o.hitPoint.z = this.z;
      Object.assign(o, { kind: 'pass', perfect: true, rep: true, sound: 'whoosh', perfectSound: true, say: [this.kind === 'twist' ? '¡Giro!' : '¡Tocado!', '#3cf0c6', 0.9, false] });
      return o;
    }
    if (here && this.waitT > ABS.wait) {
      this.judged = true;
      this.waitT = 0;
      if (!playing) return null;
      const o = this.out(env, A.y);
      const msg = this.kind === 'reach' ? '¡Incorpórate y tócalo!' : this.kind === 'grab' ? '¡Estira el brazo y tócalo!' : `¡Con la mano ${this.side > 0 ? 'izquierda' : 'derecha'}, girando!`;
      Object.assign(o, { kind: 'lane', miss: true, say: [msg, '#ff8a3d', 1.3, true] });
      return o;
    }
    return null;
  }
}

/** Lo que sale en una oleada de abdominales: un reto (y su lado) y, si va pegado al siguiente, `gap` (× el intervalo). */
export interface AbsSpec {
  kind: AbsKind | AbsXKind;
  side: 1 | -1;
  gap?: number;
}

/**
 * La cola de una oleada (`total` retos, cada uno una repetición). La primera, siempre la ola (te incorporas: así se mide lo
 * que subes sentado); luego, de todo, y con la dificultad (`hard`, de 0 a 1) más abdominales completos (viga y ola pegadas)
 * y giros dobles (una diana a cada lado, seguidas). Con `extra`, los retos nuevos (abs-plus.ts: la serpiente, el meteorito, el
 * escudo y los bichos), cada uno con su probabilidad (0 a 1) en lugar de uno de los de siempre.
 */
export function buildAbsWave(total: number, hard: number, rnd: () => number, extra: Partial<Record<AbsXKind, number>> = {}): AbsSpec[] {
  const q: AbsSpec[] = [];
  const side = (): 1 | -1 => (rnd() < 0.5 ? -1 : 1);
  const pick = (): AbsKind => {
    const w: [AbsKind, number][] = [['beam', 3], ['wave', 3], ['tilt', 2], ['tunnel', 1.2], ['reach', 1.6], ['twist', 1.6], ['liana', 1.2]];
    let r = rnd() * w.reduce((a, b) => a + b[1], 0);
    for (const [k, n] of w) if ((r -= n) <= 0) return k;
    return 'beam';
  };
  let last: AbsKind | AbsXKind | null = null;
  while (q.length < total) {
    if (!q.length) {
      q.push({ kind: 'wave', side: 1 });
      last = 'wave';
      continue;
    }
    // los retos nuevos (sin ninguno, ni se tira el dado: la cola de siempre)
    const ex = Object.entries(extra).filter(([, p]) => (p ?? 0) > 0) as [AbsXKind, number][];
    if (ex.length) {
      let r = rnd(), k: AbsXKind | null = null;
      for (const [kx, p] of ex) if ((r -= p) < 0) {
        k = kx;
        break;
      }
      if (k && k !== last) {
        q.push({ kind: k, side: side() });
        last = k;
        continue;
      }
    }
    // el abdominal completo: una viga y enseguida una ola (o al revés)
    if (q.length + 1 < total && rnd() < 0.12 + 0.25 * hard) {
      const first: AbsKind = rnd() < 0.5 ? 'beam' : 'wave';
      // (tras el puente, lo que tarda en pasar entero; tras la fruta, enseguida)
      q.push({ kind: first, side: 1, gap: first === 'beam' ? 1.05 - 0.1 * hard : 0.45 - 0.1 * hard }, { kind: first === 'beam' ? 'wave' : 'beam', side: 1 });
      last = q[q.length - 1].kind;
      continue;
    }
    let k = pick();
    if (k === last && (k === 'tunnel' || k === 'reach' || k === 'liana' || k === 'beam')) k = pick(); // (dos aguantes seguidos, mejor no)
    if (k === 'grab') k = 'tilt'; // (el orbe a un lado sale con su reja)
    if (k === 'tilt' && q.length + 1 < total) {
      // la reja y, tras ella, del lado del hueco, el orbe al que estirar el brazo
      const s = side();
      q.push({ kind: 'tilt', side: s, gap: 0.5 }, { kind: 'grab', side: s });
    } else if (k === 'twist' && q.length + 1 < total && rnd() < 0.35 + 0.3 * hard) {
      const s = side();
      q.push({ kind: 'twist', side: s, gap: 0.6 }, { kind: 'twist', side: (-s) as 1 | -1 });
    } else q.push({ kind: k, side: side() });
    last = q[q.length - 1].kind;
  }
  return q.slice(0, total);
}

/** Lo que tarda el siguiente tras uno (× el intervalo de salida): el túnel y los toques dejan más hueco. */
export const absGap = (s: AbsSpec): number =>
  s.gap ?? (s.kind === 'tunnel' || s.kind === 'beam' ? 1.5 : s.kind === 'liana' ? 1.3 : s.kind === 'snake' || s.kind === 'shield' ? 1.7 : s.kind === 'bugs' ? 1.5 : s.kind === 'reach' || s.kind === 'twist' ? 1.2 : 1);
