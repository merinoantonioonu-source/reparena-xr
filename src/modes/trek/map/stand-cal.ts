/**
 * El asistente de calibración del vuelo de pie (sentadillas o zancadas sobre el mapa; pedido del usuario: «quiero que el
 * asistente también aparezca en vuelo de sentadillas»; el motor, src/core/move-cal.ts): cada postura y cada movimiento que
 * se mide, y lo que cambia del vuelo (`StandPilot.k`).
 *
 * - **De esquiador** y **agachado**, aguantando: las tres posturas (de pie, subes; de esquiador, recto; agachado, bajas) se
 *   separan a medio camino entre lo que haces tú.
 * - **La zancada lateral** (en zancada, inclinar el tronco) a cada lado: el viraje del todo, con lo que te apartas.
 * - **La zancada adelante** (la marcha) y **atrás** (frenar), y **el salto** (la subida brusca): cuentan desde algo menos de
 *   lo que haces.
 *
 * Lógica pura, sin IWSDK (se prueba en tests/unit/move-cal.test.ts).
 */
import { clamp, fmt, type CalMove, type StandCal } from '../../../core/move-cal.js';
import type { StandTune } from './stand-pilot.js';

/** Lo que se lee de pie en cada fotograma: a un lado (m, + derecha), adelante (m), la fracción de tu altura de pie, lo que
 * sube la cabeza sobre ella (m) y lo deprisa (m/s, + arriba). */
export interface StandSig {
  dx: number;
  dz: number;
  r: number;
  up: number;
  vy: number;
}

/** Aguantar una postura: la cabeza quieta (±`still` de la fracción) `need` s, dentro de lo que pide `ok`. */
class HoldMove implements CalMove<StandSig> {
  private t = 0;
  private ref = NaN;
  private got = NaN;
  constructor(
    readonly text: string,
    private readonly ok: (r: number) => boolean,
    private readonly done: (r: number) => { text: string; ok: boolean },
    private readonly need = 1.2,
  ) {}
  begin(): void {
    this.t = 0;
    this.ref = this.got = NaN;
  }
  feed(dt: number, s: StandSig): string | null {
    if (!Number.isNaN(this.got)) return null;
    if (!this.ok(s.r) || Number.isNaN(this.ref) || Math.abs(s.r - this.ref) > 0.03) {
      this.ref = s.r;
      this.t = 0;
      return null;
    }
    this.t += dt;
    if (this.t < this.need) return null;
    this.got = s.r;
    return null;
  }
  ready(): boolean {
    return !Number.isNaN(this.got);
  }
  fit(): { text: string; ok: boolean } {
    return Number.isNaN(this.got) ? { text: 'No te he visto quieto en esa postura: ponte y aguanta', ok: false } : this.done(this.got);
  }
}

/** Ir a un sitio y volver (`axis`: lo que se mide, desde donde estabas al empezar): lo más lejos, al volver. */
class OutBack implements CalMove<StandSig> {
  private base = NaN;
  private cur = 0;
  readonly got: number[] = [];
  constructor(
    readonly text: string,
    private readonly read: (s: StandSig) => number,
    private readonly min: number,
    private readonly n: number,
    private readonly done: (v: number[]) => { text: string; ok: boolean },
  ) {}
  begin(): void {
    this.base = NaN;
    this.cur = 0;
    this.got.length = 0;
  }
  feed(_dt: number, s: StandSig): string | null {
    const v0 = this.read(s);
    if (Number.isNaN(this.base)) this.base = v0;
    const v = v0 - this.base;
    if (v > this.cur) this.cur = v;
    if (v > this.min * 0.4 || this.cur < this.min) return null;
    this.got.push(this.cur);
    this.cur = 0;
    return this.got.length < this.n ? `${this.got.length} de ${this.n}` : null;
  }
  ready(): boolean {
    return this.got.length >= this.n;
  }
  fit(): { text: string; ok: boolean } {
    return this.got.length ? this.done(this.got) : { text: 'No lo he visto: hazlo más marcado y vuelve a tu sitio', ok: false };
  }
}

/** Los pasos del vuelo de pie (en zancada, el tronco en vez de los pasos). Lo medido va a `c`. */
export function standMoves(c: StandCal, lunge: boolean): CalMove<StandSig>[] {
  const pct = (r: number): string => `${Math.round(r * 100)} %`;
  const ski = new HoldMove(
    'De esquiador: media sentadilla, y aguanta',
    (r) => r > 0.5 && r < 0.93,
    (r) => {
      c.ski = r;
      return { text: `De esquiador, al ${pct(r)} de tu altura: así vuelas recto`, ok: true };
    },
  );
  const low = new HoldMove(
    'Agáchate del todo (sentadilla) y aguanta',
    (r) => r < (c.ski ?? 0.7) - 0.06 && r > 0.3,
    (r) => {
      c.low = r;
      return { text: `Agachado, al ${pct(r)} de tu altura: así bajas (y aguantando, el picado)`, ok: true };
    },
  );
  const side = (k: 1 | -1): OutBack =>
    new OutBack(
      lunge ? `Inclina el tronco a la ${k > 0 ? 'derecha' : 'izquierda'} y vuelve` : `Zancada lateral a la ${k > 0 ? 'derecha' : 'izquierda'} y vuelve`,
      (s) => k * s.dx,
      lunge ? 0.05 : 0.1,
      1,
      (v) => {
        const prev = lunge ? c.lean : c.side, m = v[0];
        // (los dos lados, la media)
        const both = prev && k < 0 ? (prev + m) / 2 : m;
        if (lunge) c.lean = both;
        else c.side = both;
        return { text: `Te apartas ${Math.round(m * 100)} cm · viras del todo con ${Math.round(both * 90)} cm`, ok: true };
      },
    );
  const fwd = new OutBack(lunge ? 'Echa el tronco adelante y vuelve (dos veces)' : 'Zancada hacia delante y vuelve (dos veces)', (s) => s.dz, lunge ? 0.06 : 0.12, 2, (v) => {
    const m = Math.min(...v);
    if (lunge) c.fwdL = m;
    else c.fwd = m;
    return { text: `Adelante ${Math.round(m * 100)} cm · cada vez, una marcha más (desde ${Math.round(m * 70)} cm)`, ok: true };
  });
  const back = new OutBack('Zancada hacia atrás y vuelve (dos veces)', (s) => -s.dz, 0.1, 2, (v) => {
    const m = Math.min(...v);
    c.back = m;
    return { text: `Atrás ${Math.round(m * 100)} cm · así frenas (desde ${Math.round(m * 70)} cm)`, ok: true };
  });
  const jump = new OutBack('Salta (dos veces)', (s) => (s.vy > -0.2 ? s.up : 0), 0.03, 2, (v) => {
    const m = Math.min(...v);
    c.jump = m;
    return { text: `Saltas ${Math.round(m * 100)} cm · cada salto, una subida brusca (desde ${fmt(m * 50, 0)} cm)`, ok: true };
  });
  const m: CalMove<StandSig>[] = [ski, low, side(1), side(-1), fwd];
  if (!lunge) m.push(back);
  m.push(jump);
  return m;
}

/** Lo medido, en los números del vuelo de pie (lo que falte, como estaba). */
export function tuneStand(k: StandTune, c: StandCal, base: StandTune): void {
  Object.assign(k, base);
  if (c.ski !== undefined && c.low !== undefined && c.ski - c.low > 0.08) {
    // (las posturas, a medio camino entre lo que haces: de pie y esquiador, y esquiador y agachado; con su margen)
    k.upIn = c.ski + 0.55 * (1 - c.ski);
    k.upOut = k.upIn - 0.04;
    k.downIn = c.low + 0.5 * (c.ski - c.low);
    k.downOut = k.downIn + 0.04;
    k.ski = c.ski;
  }
  if (c.side) {
    k.sideFull = clamp(c.side * 0.9, 0.2, 0.7);
    k.sideDead = clamp(c.side * 0.3, 0.06, 0.2);
  }
  if (c.lean) {
    k.lungeFull = clamp(c.lean * 0.9, 0.1, 0.4);
    k.lungeDead = clamp(c.lean * 0.3, 0.03, 0.12);
  }
  if (c.fwd) k.fwdNeed = clamp(c.fwd * 0.7, 0.12, 0.4);
  if (c.fwdL) k.fwdLunge = clamp(c.fwdL * 0.7, 0.06, 0.25);
  if (c.back) k.backNeed = clamp(c.back * 0.7, 0.1, 0.35);
  if (c.jump) k.jumpH = clamp(c.jump * 0.5, 0.03, 0.12);
}
