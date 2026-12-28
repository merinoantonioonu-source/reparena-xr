/**
 * El aletazo («como un ave», el mando de altura de serie del vuelo en flexiones, sobre el recorrido y sobre el mapa).
 *
 * Pedido del usuario: mejorar «la mecánica del vuelo en flexiones». Con la media flexión, descansar con los brazos estirados te
 * subía sin fin, volar recto pedía aguantar una postura isométrica y hacer flexiones de verdad solo te hacía perder altura: el
 * ejercicio no servía para volar. Ahora:
 *  - con los **brazos estirados planeas**: recto, sin hacer nada;
 *  - cada **flexión es un aletazo**: al empujar subes a la vez que tu pecho (tanto como hayas bajado) y a buen ritmo coges
 *    velocidad (`power`);
 *  - al **bajar el pecho** empiezas a bajar enseguida, pero el picado crece mientras aguantas abajo (`hold` s): una flexión
 *    seguida apenas te cuesta altura y quedarte abajo es un picado de verdad, que devuelve parte de lo caído al empujar;
 *  - **estirar los brazos despacio** te endereza sin subir: así te quedas a la altura a la que has bajado.
 *
 * Aquí, lo que se lee del pecho; cuántos metros son, cada vuelo (`Glider`, `MapFlight`). Lógica pura (tests/unit/wing.test.ts).
 */
export const WING = {
  /** Lo que se puede bajar el pecho sin que cuente (× la flexión entera) y lo que se suaviza la lectura (s). */
  dead: 0.12,
  tau: 0.05,
  /** El picado: lo que ya baja nada más bajar el pecho (× lo que baja aguantando) y lo que tarda en ser entero (s). */
  hold0: 0.12,
  hold: 1.2,
  /** Mientras aún bajas, el picado crece más despacio (×): una flexión lenta y controlada tampoco se paga cayendo. */
  going: 0.25,
  /** El empujón: lo que tiene que subir el pecho para serlo (× la flexión entera), desde lo hondo que sea como poco, y lo que
   * puede pararse a medias sin acabarse (s). */
  push: 0.08,
  from: 0.25,
  stall: 0.35,
  /** Lo deprisa que empujas (flexiones enteras por segundo, lo más de cada empujón): por debajo de `slow` te enderezas sin subir
   * (así, tras bajar, te quedas abajo); desde `slow` + `quick`, el aletazo entero (una flexión de 3 s ya lo es). */
  slow: 0.55,
  quick: 0.35,
  /** El aletazo entero: desde lo hondo que sea y hasta lo alto que llegue (× la flexión entera). */
  beatLow: 0.6,
  beatTop: 0.2,
  /** El ritmo: lo que suma cada aletazo entero (de 0 a 1) y lo que tarda en gastarse del todo (s). */
  power: 0.34,
  powerT: 9,
} as const;

const c01 = (v: number): number => Math.max(0, Math.min(1, v));

export class Wing {
  /** Lo bajo que va el pecho (0, brazos estirados; 1, la flexión entera; suavizado). */
  d = 0;
  /** Lo que se baja ahora (0-1) y lo que eso tiene de picado (0-1). */
  sink = 0;
  dive = 0;
  /** Empujando; lo que sube este fotograma (parte de un aletazo entero) y lo que llevas del empujón (parte de este). */
  pushing = false;
  lift = 0;
  part = 0;
  /** El aletazo que se acaba de completar (este fotograma) y el ritmo que llevas (0-1). */
  beat = false;
  power = 0;
  private low = 0;
  private last = 0;
  private top = 0;
  private lowT = 0;
  private stillT = 0;
  /** Lo más deprisa que ha ido este empujón (flexiones enteras por segundo) y la velocidad de ahora, suavizada. */
  private peak = 0;
  private given = 0;
  private up = 0;
  /** Lo más hondo desde que bajas (para saber si aún bajas o ya aguantas). */
  private deep = 0;
  private seen = false;

  reset(): void {
    this.d = this.sink = this.dive = this.lift = this.part = this.power = this.low = this.top = this.lowT = this.stillT = this.deep = this.peak = this.given = this.up = 0;
    this.pushing = this.beat = this.seen = false;
  }

  /** Un fotograma: `down`, lo bajo que va el pecho (0, brazos estirados; 1, la flexión entera; puede pasar de 1). */
  step(dt: number, down: number): void {
    const x = Math.max(0, down);
    this.d = this.seen ? this.d + (x - this.d) * Math.min(1, dt / WING.tau) : x;
    if (!this.seen) this.low = this.last = this.d;
    this.seen = true;
    const d = this.d;
    const was = this.last;
    this.last = d;
    this.up += (Math.max(0, was - d) / dt - this.up) * Math.min(1, dt / 0.08);
    this.beat = false;
    this.lift = this.part = 0;
    this.power = Math.max(0, this.power - dt / WING.powerT);
    if (!this.pushing) {
      this.low = d < WING.dead ? d : Math.max(this.low, d); // (arriba, el empujón siguiente empieza de cero)
      if (this.low >= WING.from && this.low - d >= WING.push) {
        this.pushing = true;
        this.top = this.low;
        this.stillT = this.peak = this.given = 0;
      }
    }
    if (this.pushing) {
      if (d < this.top) {
        // (parte del empujón; lo hondo que bajaste, lo que vale)
        // (lo deprisa, respecto a lo que bajaste: media flexión a buen ritmo también empuja; y lo que se empezó despacio cuenta
        // cuando se ve que el empujón va en serio)
        this.peak = Math.max(this.peak, this.up / Math.min(1, this.low));
        const all = ((this.low - d) / this.low) * c01((this.peak - WING.slow) / WING.quick);
        this.part = Math.max(0, all - this.given);
        this.given += this.part;
        this.lift = this.part * Math.min(1, this.low);
        if (this.top - d > 0.1 * dt) this.stillT = 0;
        this.top = d;
      } else this.stillT += dt;
      if (d < 0.05 || d > this.top + 0.06 || this.stillT > WING.stall) {
        if (this.low >= WING.beatLow && this.top <= WING.beatTop && this.peak > WING.slow + WING.quick / 2) {
          this.beat = true;
          this.power = Math.min(1, this.power + WING.power);
        }
        this.pushing = false;
        this.low = d;
      }
    }
    const going = d > this.deep + 0.15 * dt;
    this.lowT = this.pushing || d <= WING.dead ? 0 : this.lowT + dt * (going ? WING.going : 1);
    this.deep = this.lowT > 0 ? Math.max(this.deep, d) : 0;
    const u = c01(this.lowT / WING.hold);
    this.sink = this.lowT > 0 ? c01((d - WING.dead) / (1 - WING.dead)) * (WING.hold0 + (1 - WING.hold0) * u * u * (3 - 2 * u)) * (1 - c01(this.up / 0.3)) : 0; // (nada más empezar a subir, dejas de caer)
    this.dive = c01((this.sink - 0.55) / 0.4);
  }
}

/**
 * La altura que dan los aletazos, en metros: lo que baja el picado, lo que sube cada empujón y lo que devuelve de lo caído
 * (`store`), todo con su inercia. `max`, lo más que se puede devolver.
 */
export class Lift {
  /** Lo que se sube (+) o se baja (−) ahora (m/s). */
  v = 0;
  private fall = 0;
  private pool = 0;
  private saved = 0;
  private from = 0;
  private was = false;

  reset(): void {
    this.v = this.fall = this.pool = this.saved = this.from = 0;
    this.was = false;
  }

  /** Lo que cambia la altura en `dt` s: `beat` m por aletazo entero, `sink` m/s en picado entero, `store` parte de lo caído
   * que se devuelve (como mucho `max` m), `tau` s de inercia y `can` (0-1) lo que de verdad se puede bajar (0, en el suelo). */
  step(dt: number, W: Wing, K: { beat: number; sink: number; store: number; max: number; tau: number; can: number }): number {
    this.fall += (W.sink * K.sink - this.fall) * (1 - Math.exp(-dt / (W.pushing ? K.tau * 0.5 : K.tau)));
    const lost = this.fall * dt * K.can;
    if (W.pushing && !this.was) this.from = this.saved;
    this.was = W.pushing;
    if (W.pushing) {
      const back = Math.min(this.saved, this.from * W.part);
      this.saved -= back;
      this.pool += back;
    } else if (W.lift <= 0 && W.d <= WING.dead) this.saved = 0;
    else this.saved = Math.min(K.max, this.saved + lost * K.store);
    this.pool += W.lift * K.beat;
    const up = this.pool * (1 - Math.exp(-dt / K.tau));
    this.pool -= up;
    const dy = up - lost;
    this.v = dt > 0 ? dy / dt : 0;
    return dy;
  }
}
