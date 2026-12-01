/**
 * El asistente de calibración del vuelo en plancha (sobre el recorrido y sobre el mapa; el motor, src/core/move-cal.ts):
 * cada movimiento que se mide y lo que cambia del vuelo. Pedido del usuario: el retroceso para coger impulso frenaba y la
 * flexión de golpe desde la mitad no subía; en vez de adivinar los números, se miden con tus movimientos.
 *
 * - **A un lado** (escorarte a la derecha y a la izquierda): «Vuelo: recorrido de lado» = lo que te escoras de verdad.
 * - **Subir y bajar** (sobre el recorrido): «Vuelo: recorrido para bajar» = lo que bajas el pecho de verdad.
 * - **Tres flexiones normales** y **dos explosivas** (de golpe, desde la mitad): la subida brusca pide algo menos que tus
 *   explosivas y bastante más que tus normales.
 * - **Dos impulsos adelante** (la marcha): lo deprisa y lo lejos que echas la cabeza; y lo que te echas atrás antes para coger
 *   impulso, que nunca frenará.
 * - **Frenar** (la cabeza atrás, aguantando): desde dónde frena.
 *
 * Lógica pura, sin IWSDK (se prueba en tests/unit/move-cal.test.ts).
 */
import { clamp, fmt, lerp, mean, type CalMove, type PlankCal } from '../../../core/move-cal.js';

/** Lo que lee el vuelo en plancha en cada fotograma. */
export interface PlankSig {
  /** Lo que te escoras (m, + derecha), lo que baja la cabeza bajo arriba de la plancha (m), lo deprisa que sube (m/s, + arriba),
   * lo que vas atrás respecto a como sueles estar (m) y lo deprisa que va la cabeza hacia delante (m/s). */
  side: number;
  down: number;
  vy: number;
  back: number;
  fwdV: number;
}

/** Lo que se va midiendo (lo comparten los pasos: las explosivas se comparan con las normales; el freno, con el retroceso de
 * los impulsos) y lo que se cambia: los números del vuelo y los ajustes (en el borrador, hasta «Todo bien»). */
export interface PlankDraft {
  cal: PlankCal;
  set: Record<string, number>;
  normals: number[];
  windup: number;
}

/** Los números de serie que se comparan (si no se han medido): lo que sube una flexión normal (m/s). */
const UP_TYP = 0.25;

/** Las subidas de la cabeza: cuándo empieza una (m/s), cuánto tiene que subir para contar (m) y lo más deprisa que fue. */
class Rises {
  peaks: number[] = [];
  private going = false;
  private peak = 0;
  private tr = 0;
  constructor(private readonly minTr: number) {}
  reset(): void {
    this.peaks = [];
    this.going = false;
  }
  /** Un fotograma: true si acaba de contar una subida. */
  step(dt: number, vy: number): boolean {
    if (!this.going) {
      if (vy > 0.06) {
        this.going = true;
        this.peak = vy;
        this.tr = 0;
      } else return false;
    }
    this.peak = Math.max(this.peak, vy);
    this.tr += Math.max(0, vy) * dt;
    if (vy > 0) return false;
    this.going = false;
    if (this.tr < this.minTr) return false;
    this.peaks.push(this.peak);
    return true;
  }
}

/** Escorarse a cada lado: lo más lejos que llegas, al volver al centro. */
class SideMove implements CalMove<PlankSig> {
  text = 'Escórate a la derecha y vuelve; luego a la izquierda y vuelve';
  private r = 0;
  private l = 0;
  private cur = 0;
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.r = this.l = this.cur = 0;
  }
  feed(_dt: number, s: PlankSig): string | null {
    if (Math.abs(s.side) > Math.abs(this.cur)) this.cur = s.side;
    if (Math.abs(s.side) > 0.02 || Math.abs(this.cur) < 0.03) return null;
    // (de vuelta en el centro: cuenta lo más lejos que llegaste)
    const c = this.cur;
    this.cur = 0;
    if (c > 0 && !this.r) {
      this.r = c;
      return this.l ? null : '✓ Derecha · ahora a la izquierda';
    }
    if (c < 0 && !this.l) {
      this.l = -c;
      return this.r ? null : '✓ Izquierda · ahora a la derecha';
    }
    return null;
  }
  ready(): boolean {
    return this.r > 0 && this.l > 0;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.ready()) return { text: 'Escórate más: unos centímetros a cada lado, y vuelve al centro', ok: false };
    const cm = clamp(Math.round(mean([this.r, this.l]) * 100 * 0.9), 8, 30);
    this.D.set.flySide = cm;
    return { text: `Te escoras ${Math.round(this.r * 100)} cm a la derecha y ${Math.round(this.l * 100)} a la izquierda · de lado del todo, con ${cm} cm`, ok: true };
  }
}

/** Subir y bajar: lo más abajo que llevas el pecho (sobre el recorrido: «Vuelo: recorrido para bajar»). */
class DownMove implements CalMove<PlankSig> {
  text = 'Brazos estirados y baja el pecho todo lo que puedas; vuelve arriba (dos veces)';
  private n = 0;
  private low = 0;
  private cur = 0;
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.n = this.low = this.cur = 0;
  }
  feed(_dt: number, s: PlankSig): string | null {
    this.cur = Math.max(this.cur, s.down);
    if (s.down > 0.02 || this.cur < 0.05) return null;
    this.low = Math.max(this.low, this.cur);
    this.cur = 0;
    this.n++;
    return this.n < 2 ? `${this.n} de 2` : null;
  }
  ready(): boolean {
    return this.n >= 2;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.ready()) return { text: 'Baja más el pecho y vuelve arriba con los brazos estirados', ok: false };
    const cm = clamp(Math.round(this.low * 100 * 0.85), 4, 35);
    this.D.set.flyDown = cm;
    return { text: `Bajas ${Math.round(this.low * 100)} cm · subes con los brazos estirados, recto a media flexión y bajas desde ${Math.round(cm / 2)} cm`, ok: true };
  }
}

/** Tres flexiones normales: lo deprisa que sube la cabeza en ellas. */
class NormalMove implements CalMove<PlankSig> {
  text = 'Haz 3 flexiones normales, a tu ritmo';
  private readonly R = new Rises(0.05);
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.R.reset();
  }
  feed(dt: number, s: PlankSig): string | null {
    return this.R.step(dt, s.vy) && this.R.peaks.length < 3 ? `${this.R.peaks.length} de 3` : null;
  }
  ready(): boolean {
    return this.R.peaks.length >= 3;
  }
  fit(): { text: string; ok: boolean } {
    const P = this.R.peaks;
    if (!P.length) return { text: 'No he visto flexiones: baja y sube el pecho', ok: false };
    this.D.normals = P.slice();
    this.D.cal.upTyp = mean(P);
    return { text: `Tus flexiones normales suben a ${fmt(mean(P))} m/s (la más rápida, ${fmt(Math.max(...P))})`, ok: true };
  }
}

/** Dos explosivas, desde la mitad: la subida brusca pide algo menos que ellas y bastante más que las normales. */
class PopMove implements CalMove<PlankSig> {
  text = 'Haz 2 flexiones explosivas: desde la mitad, sube de golpe';
  private readonly R = new Rises(0.03);
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.R.reset();
  }
  feed(dt: number, s: PlankSig): string | null {
    return this.R.step(dt, s.vy) && this.R.peaks.length < 2 ? '1 de 2' : null;
  }
  ready(): boolean {
    return this.R.peaks.length >= 2;
  }
  fit(): { text: string; ok: boolean } {
    const P = this.R.peaks, top = this.D.normals.length ? Math.max(...this.D.normals) : UP_TYP * 1.2;
    if (!P.length) return { text: 'No he visto ninguna: sube de golpe desde la mitad de la flexión', ok: false };
    const lo = Math.min(...P);
    if (lo < top * 1.15) return { text: `Tus explosivas (${fmt(lo)} m/s) van casi como las normales (${fmt(top)}): hazlas más de golpe`, ok: false };
    const need = lerp(top, lo, 0.4);
    this.D.cal.popNeed = need;
    return { text: `Explosivas a ${fmt(lo)} m/s; normales, hasta ${fmt(top)} · la subida brusca, desde ${fmt(need)} m/s`, ok: true };
  }
}

/** Dos impulsos adelante (la marcha): lo deprisa y lo lejos que va la cabeza; y lo que te echas atrás antes de cada uno. */
class KickMove implements CalMove<PlankSig> {
  text = 'Da 2 impulsos: un empujón brusco de la cabeza hacia delante, sin subir ni bajar';
  private v: number[] = [];
  private d: number[] = [];
  private going = false;
  private peak = 0;
  private tr = 0;
  private backT = 0;
  private wind = 0;
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.v = [];
    this.d = [];
    this.going = false;
    this.backT = this.wind = 0;
  }
  feed(dt: number, s: PlankSig): string | null {
    // (lo que llevas echado atrás antes del empujón: el retroceso para coger impulso)
    if (!this.going) this.backT = s.back > 0.025 ? this.backT + dt : Math.max(0, this.backT - dt * 0.5);
    if (!this.going) {
      if (s.fwdV > 0.15) {
        this.going = true;
        this.peak = s.fwdV;
        this.tr = 0;
      } else return null;
    }
    this.peak = Math.max(this.peak, s.fwdV);
    this.tr += Math.max(0, s.fwdV) * dt;
    if (s.fwdV > 0.05) return null;
    this.going = false;
    if (this.tr < 0.04) return null;
    this.v.push(this.peak);
    this.d.push(this.tr);
    this.wind = Math.max(this.wind, this.backT);
    this.backT = 0;
    return this.v.length < 2 ? '1 de 2' : null;
  }
  ready(): boolean {
    return this.v.length >= 2;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.v.length) return { text: 'No he visto el empujón: echa la cabeza adelante de golpe, unos centímetros', ok: false };
    const v = Math.min(...this.v), d = Math.min(...this.d);
    this.D.cal.kickV = clamp(v * 0.6, 0.15, 0.6);
    this.D.cal.kickD = clamp(d * 0.6, 0.04, 0.12);
    this.D.windup = this.wind;
    return { text: `Empujones de ${Math.round(d * 100)} cm a ${fmt(v)} m/s · cada uno, una marcha más${this.wind > 0.1 ? ` (antes te echas atrás ${fmt(this.wind, 1)} s: eso no frenará)` : ''}`, ok: true };
  }
}

/** Frenar: la cabeza atrás y aguantando. */
class BrakeMove implements CalMove<PlankSig> {
  text = 'Frena: echa la cabeza atrás y aguanta 2 segundos (dos veces)';
  private n = 0;
  private t = 0;
  private sum = 0;
  private got: number[] = [];
  constructor(private readonly D: PlankDraft) {}
  begin(): void {
    this.n = this.t = this.sum = 0;
    this.got = [];
  }
  feed(dt: number, s: PlankSig): string | null {
    if (s.back > 0.02) {
      this.t += dt;
      this.sum += s.back * dt;
      if (this.t >= 1.5 && this.t - dt < 1.5) {
        this.got.push(this.sum / this.t);
        return this.got.length < 2 ? '✓ Vuelve y otra vez' : null;
      }
    } else this.t = this.sum = 0;
    return null;
  }
  ready(): boolean {
    return this.got.length >= 2 && this.t === 0;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.got.length) return { text: 'Echa la cabeza más atrás, por detrás de las manos, y aguanta', ok: false };
    const b = Math.min(...this.got);
    this.D.cal.brakeOn = clamp(b * 0.6, 0.02, 0.08);
    this.D.cal.brakeHold = clamp(Math.max(0.6, this.D.windup * 1.4 + 0.2), 0.6, 1.4);
    return { text: `Te echas atrás ${Math.round(b * 100)} cm · frenas desde ${Math.round(this.D.cal.brakeOn * 100)} cm, aguantando ${fmt(this.D.cal.brakeHold, 1)} s`, ok: true };
  }
}

/** Los pasos del vuelo en plancha (sobre el mapa no hay «recorrido para bajar»: la altura se afina sola). */
export function plankMoves(D: PlankDraft, map: boolean): CalMove<PlankSig>[] {
  const m: CalMove<PlankSig>[] = [new SideMove(D)];
  if (!map) m.push(new DownMove(D));
  m.push(new NormalMove(D), new PopMove(D), new KickMove(D), new BrakeMove(D));
  return m;
}

/** Un borrador nuevo, desde lo guardado. */
export const plankDraft = (cal: PlankCal | undefined): PlankDraft => ({ cal: { ...cal }, set: {}, normals: [], windup: 0 });
