/**
 * La reserva de dibujos ya pintados de los menús (las teclas y los textos), pura: cuál se guarda, cuál está en uso y cuál se tira. Los
 * que lleva puestos un menú no se tiran nunca; los sueltos se guardan hasta `max` píxeles y, si sobran, se van los que llevan más tiempo
 * sin usarse.
 *
 * Uno recién pintado entra ya en uso (`add`): antes entraba suelto y sin fecha, así que contaba como el más viejo y, con la reserva
 * llena, se tiraba al nacer. Desde ese momento ningún dibujo nuevo se reaprovechaba —cada menú los pintaba y los subía todos otra
 * vez— ni se soltaba de la tarjeta gráfica al quitar el menú: unos 10 MB por ronda.
 */
export interface Kept {
  /** Cuántos lo llevan puesto. */
  refs: number;
  /** La última vez que se usó (ms). */
  t: number;
  /** Lo que ocupa, en píxeles. */
  readonly px: number;
}

export class TexKeep<T extends Kept> {
  private readonly map = new Map<string, T>();
  constructor(
    readonly max: number,
    /** Lo que hay que hacer con el que se tira (soltarlo de la tarjeta gráfica). */
    private readonly drop: (e: T) => void,
  ) {}
  get size(): number {
    return this.map.size;
  }
  /** Los píxeles de los que no lleva nadie. */
  get loose(): number {
    let px = 0;
    for (const e of this.map.values()) if (!e.refs) px += e.px;
    return px;
  }
  /** El de esa firma, si está guardado: cuenta como en uso hasta que se suelta (`free`). */
  take(sig: string, now: number): T | undefined {
    const e = this.map.get(sig);
    if (e) {
      e.refs++;
      e.t = now;
    }
    return e;
  }
  /** Guarda uno recién pintado, ya en uso, y hace sitio. */
  add(sig: string, e: T, now: number): T {
    e.refs++;
    e.t = now;
    this.map.set(sig, e);
    this.trim();
    return e;
  }
  /** Quien lo llevaba lo suelta (sigue guardado por si vuelve a hacer falta). */
  free(e: T, now: number): void {
    e.refs = Math.max(0, e.refs - 1);
    e.t = now;
  }
  private trim(): void {
    let px = this.loose;
    if (px <= this.max) return;
    for (const [k, e] of [...this.map].sort((a, b) => a[1].t - b[1].t)) {
      if (px <= this.max) break;
      if (e.refs) continue;
      this.map.delete(k);
      this.drop(e);
      px -= e.px;
    }
  }
}
