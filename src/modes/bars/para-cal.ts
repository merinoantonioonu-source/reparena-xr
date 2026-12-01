/**
 * El asistente de calibración del parapente (propuesto por el usuario: «en el parapente, le pedirá al usuario que haga una
 * flexión explosiva y… tras hacer todos los movimientos, hará un vuelo de prueba»; el motor, src/core/move-cal.ts): cada
 * movimiento que se mide colgado de las paralelas y lo que cambia del vuelo.
 *
 * - **Tres remos normales** y **dos explosivos**: el explosivo (el acelerón; en el combate, la subida brusca y el disparo
 *   fuerte) es el que sube en menos de lo que está entre tus explosivos y tus normales (el usuario: con 0,22 s no salía nunca;
 *   con 0,3, salía sin querer).
 * - **Tirar más de un brazo** y del otro: el viraje del todo, con lo que se va tu pecho a cada lado.
 * - **Aguantar arriba**: desde dónde frena.
 * - En el combate, **dejarse caer de golpe** (el picado): en cuánto bajas tú de golpe.
 *
 * Lógica pura, sin IWSDK (se prueba en tests/unit/move-cal.test.ts).
 */
import { clamp, fmt, lerp, mean, type CalMove, type ParaCal } from '../../core/move-cal.js';
import { PARA } from './para.js';

/** Lo que se lee colgado en cada fotograma: un remo acabado (y lo que tardó en subir, s), lo subido que va el pecho (0, brazos
 * estirados; 1, en las barras; sin recortar en `rise`) y lo que se va la cabeza a un lado (m, + derecha). */
export interface ParaSig {
  rep: boolean;
  dur: number;
  up: number;
  rise: number;
  side: number;
}

/** Remos: lo que tarda cada uno en subir. */
class Rows implements CalMove<ParaSig> {
  readonly got: number[] = [];
  constructor(
    readonly text: string,
    private readonly n: number,
    private readonly done: (d: number[]) => { text: string; ok: boolean },
  ) {}
  begin(): void {
    this.got.length = 0;
  }
  feed(_dt: number, s: ParaSig): string | null {
    if (!s.rep || !(s.dur > 0)) return null;
    this.got.push(s.dur);
    return this.got.length < this.n ? `${this.got.length} de ${this.n}` : null;
  }
  ready(): boolean {
    return this.got.length >= this.n;
  }
  fit(): { text: string; ok: boolean } {
    return this.got.length ? this.done(this.got) : { text: 'No he visto remos: tira hasta el pecho en las barras', ok: false };
  }
}

/** Ir a un lado y volver: lo más lejos que se va el pecho. */
class Side implements CalMove<ParaSig> {
  private cur = 0;
  got = 0;
  constructor(
    readonly text: string,
    private readonly k: 1 | -1,
    private readonly done: (v: number) => { text: string; ok: boolean },
  ) {}
  begin(): void {
    this.cur = this.got = 0;
  }
  feed(_dt: number, s: ParaSig): string | null {
    const v = this.k * s.side;
    if (v > this.cur) this.cur = v;
    if (v < 0.015 && this.cur > 0.04 && !this.got) this.got = this.cur;
    return null;
  }
  ready(): boolean {
    return this.got > 0;
  }
  fit(): { text: string; ok: boolean } {
    return this.got ? this.done(this.got) : { text: 'Tira más de ese brazo: el pecho hacia esa barra, y vuelve', ok: false };
  }
}

/** Aguantar arriba: lo subido que llegas, aguantando. */
class Hold implements CalMove<ParaSig> {
  text = 'Aguanta arriba, con el pecho en las barras, 2 segundos';
  private t = 0;
  private sum = 0;
  got = 0;
  constructor(private readonly c: ParaCal) {}
  begin(): void {
    this.t = this.sum = this.got = 0;
  }
  feed(dt: number, s: ParaSig): string | null {
    if (this.got) return null;
    if (s.up < 0.55) {
      this.t = this.sum = 0;
      return null;
    }
    this.t += dt;
    this.sum += s.up * dt;
    if (this.t >= 1.5) this.got = this.sum / this.t;
    return null;
  }
  ready(): boolean {
    return this.got > 0;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.got) return { text: 'Sube del todo y aguanta arriba un par de segundos', ok: false };
    this.c.brakeUp = clamp(this.got * 0.9, 0.5, 0.95);
    return { text: `Aguantando arriba llegas al ${Math.round(this.got * 100)} % · frenas desde el ${Math.round(this.c.brakeUp * 100)} %`, ok: true };
  }
}

/** Dejarse caer de golpe (el picado del combate): lo que tardas de arriba a los brazos estirados. */
class Drop implements CalMove<ParaSig> {
  text = 'Déjate caer de golpe: de arriba a los brazos estirados (dos veces)';
  private clock = 0;
  private topAt = -1;
  readonly got: number[] = [];
  constructor(private readonly c: ParaCal) {}
  begin(): void {
    this.clock = 0;
    this.topAt = -1;
    this.got.length = 0;
  }
  feed(dt: number, s: ParaSig): string | null {
    this.clock += dt;
    if (s.rise >= PARA.dropFrom) {
      this.topAt = this.clock;
      return null;
    }
    if (this.topAt < 0 || s.rise > PARA.lowUp) return null;
    this.got.push(this.clock - this.topAt);
    this.topAt = -1;
    return this.got.length < 2 ? '1 de 2' : null;
  }
  ready(): boolean {
    return this.got.length >= 2;
  }
  fit(): { text: string; ok: boolean } {
    if (!this.got.length) return { text: 'Sube y suéltate de golpe hasta estirar los brazos', ok: false };
    const m = Math.max(...this.got);
    if (m > 0.45) return { text: `Bajas en ${fmt(m)} s: suéltate más de golpe (una bajada normal tarda medio segundo)`, ok: false };
    this.c.dropT = clamp(m * 1.25, 0.2, 0.4);
    return { text: `Te dejas caer en ${fmt(m)} s · el picado, si bajas en menos de ${fmt(this.c.dropT)} s`, ok: true };
  }
}

/** Los pasos del parapente (el picado, solo en el combate). Lo medido va a `c`. */
export function paraMoves(c: ParaCal, sky: boolean): CalMove<ParaSig>[] {
  let normal: number[] = [];
  const rows = new Rows('Haz 3 remos normales, a tu ritmo', 3, (d) => {
    normal = d.slice();
    c.rowTyp = mean(d);
    return { text: `Tus remos normales suben en ${fmt(Math.min(...d))}-${fmt(Math.max(...d))} s`, ok: true };
  });
  const fast = new Rows('Haz 2 remos explosivos: sube de golpe', 2, (d) => {
    const slow = normal.length ? Math.min(...normal) : PARA.fastTypical, hi = Math.max(...d);
    if (hi > slow * 0.8) return { text: `Tus explosivos (${fmt(hi)} s) van casi como los normales (${fmt(slow)} s): súbelos más de golpe`, ok: false };
    c.fastNeed = lerp(hi, slow, 0.4);
    return { text: `Explosivos en ${fmt(hi)} s; normales, desde ${fmt(slow)} · explosivo, si subes en menos de ${fmt(c.fastNeed)} s`, ok: true };
  });
  let first = 0;
  const side = (k: 1 | -1): Side =>
    new Side(`Tira más del brazo ${k > 0 ? 'derecho' : 'izquierdo'} (el pecho hacia esa barra) y vuelve`, k, (v) => {
      if (k > 0) first = v;
      const both = first && k < 0 ? (first + v) / 2 : v;
      c.sideFull = clamp(both * 0.9, 0.06, 0.3);
      return { text: `El pecho se va ${Math.round(v * 100)} cm · viras del todo con ${Math.round(c.sideFull * 100)} cm`, ok: true };
    });
  const m: CalMove<ParaSig>[] = [rows, fast, side(1), side(-1), new Hold(c)];
  if (sky) m.push(new Drop(c));
  return m;
}
