/**
 * ¿Un gesto de golpe hacia arriba? (la flexión explosiva al volar). Se mide la velocidad más alta de cada subida y se aprende
 * la de tus subidas normales (`typ`): es de golpe la que pasa de `k` veces eso (y como poco de `min`), desde donde empiece.
 * Pedido del usuario: «a veces hago la flexión desde la mitad del recorrido del cuerpo hacia arriba de forma brusca y, sin
 * embargo, no subo». Lógica pura, sin IWSDK.
 */
export class UpBurst {
  /** Lo que sube deprisa una subida normal (lo aprendido), lo más deprisa de la subida de ahora o de la última y si acaba de
   * acabarse una (este fotograma). */
  typ: number;
  peak = 0;
  done = false;
  /** Si la subida de ahora (o la última) fue de golpe. */
  fired = false;
  private going = false;
  /** Lo que pide, fijado por el asistente de calibración (NaN: lo aprendido). */
  private fix = NaN;

  constructor(
    private readonly min: number,
    private readonly k: number,
    private typ0: number,
    /** Desde qué velocidad empieza una subida. */
    private readonly on: number,
    /** Lo que pesa cada subida normal en lo aprendido (0-1). */
    private readonly learn = 0.2,
  ) {
    this.typ = typ0;
  }

  /** Lo que hay que pasar ahora para que sea de golpe. */
  get need(): number {
    return Number.isFinite(this.fix) ? this.fix : Math.max(this.min, this.typ * this.k);
  }

  /** Lo medido por el asistente: lo que sube una normal y lo que pide la de golpe (sin ellos, lo de serie y aprendido). */
  tune(typ?: number, need?: number): void {
    if (typ !== undefined && typ > 0) this.typ = this.typ0 = typ;
    this.fix = need !== undefined && need > 0 ? need : NaN;
  }

  reset(): void {
    this.typ = this.typ0;
    this.peak = 0;
    this.going = this.fired = this.done = false;
  }

  /** Un fotograma con la velocidad hacia arriba (+); true el fotograma en que la subida resulta de golpe. */
  step(v: number): boolean {
    this.done = false;
    if (!this.going && v > this.on) {
      this.going = true;
      this.fired = false;
      this.peak = v;
    }
    if (!this.going) return false;
    this.peak = Math.max(this.peak, v);
    let hit = false;
    if (!this.fired && v > this.need) hit = this.fired = true;
    if (v <= 0) {
      this.going = false;
      this.done = true;
      // (lo que sueles subir, de las subidas normales: una de golpe no lo sube)
      if (!this.fired) this.typ += (this.peak - this.typ) * this.learn;
    }
    return hit;
  }
}
