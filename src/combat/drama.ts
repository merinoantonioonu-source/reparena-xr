/**
 * El genio de los de tierra (pedido del usuario: «darles más dramatismo, agresividad y realismo»): lo que sienten y deciden mientras
 * vienen a por ti, encima de su marcha (src/combat/gait.ts). Lógica pura (tests/unit/drama.test.ts):
 *  - la furia (`Temper`): sube al cargar y al pegar, cuando les das o cae uno a su lado, y, cuanto más heridos (o si es el último en
 *    pie), menos se les pasa; se ve en los ojos, en la respiración y en cómo tiemblan (src/style/flesh.ts);
 *  - el amago (`Feint`): a mitad de camino, algunos dan un arranque hacia ti y se clavan en seco, enseñando los dientes. De media van a su
 *    paso: llegan cuando pide «Tiempo llegada»;
 *  - el golpe (`pickBlow`, `lungeAt`): con una garra, con la otra o el mazazo a dos manos, echándose atrás y lanzándose encima;
 *  - el acecho (`Prowl`): los que esperan su turno no se quedan plantados; van y vienen despacio delante de ti, sin quitarte ojo;
 *  - la cojera (`limpAt`): los malheridos arrastran una pierna;
 *  - las pisadas (`Footfall`), que levantan polvo al correr y, las de los pesados, siempre.
 */
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Cómo está en cada momento, para su furia. */
export interface Mood {
  /** Lo que le queda de vida (1, entero), si carga contra ti, si está dando el golpe y si es el último en pie de la oleada. */
  life: number;
  charging: boolean;
  blow: boolean;
  last: boolean;
}
export class Temper {
  /** Su furia (0, tranquilo; 1, fuera de sí). */
  rage = 0;
  private spike = 0;
  /** Algo lo enfurece: le dan, cae uno a su lado… */
  provoke(k: number): void {
    this.spike = Math.min(1, this.spike + k);
  }
  step(dt: number, m: Mood): number {
    this.spike = Math.max(0, this.spike - dt * 0.4);
    const calm = 0.5 * (1 - clamp(m.life, 0, 1)) + (m.last ? 0.5 : 0), want = clamp(Math.max(calm + this.spike, m.charging ? 0.8 : 0, m.blow ? 1 : 0), 0, 1);
    this.rage += (want - this.rage) * Math.min(1, dt * (want > this.rage ? 6 : 1.8)); // (se enfurece deprisa y se le pasa despacio)
    return this.rage;
  }
}

/** El amago: cuánto dura el arranque (s), lo que se queda clavado (s) y lo deprisa que arranca (respecto a su paso: lo que corre de
 * más lo gasta parado). */
export const FEINT = { dash: 0.34, hold: 0.52, odds: 0.55 } as const;
export class Feint {
  /** A qué distancia de su puesto lo hace (m; NaN, este no amaga). */
  readonly at: number;
  private t = -1;
  constructor(chargeD: number, far: number, rnd: () => number = Math.random) {
    const a = chargeD + 0.6, b = Math.min(far - 1.2, chargeD + 3.2);
    this.at = b > a && rnd() < FEINT.odds ? a + (b - a) * rnd() : NaN;
  }
  /** ¿Está en pleno amago? ('dash', arrancando; 'hold', clavado; '', no) */
  get phase(): '' | 'dash' | 'hold' {
    return this.t < 0 || this.t >= FEINT.dash + FEINT.hold ? '' : this.t < FEINT.dash ? 'dash' : 'hold';
  }
  /** Un paso; d: lo que le falta hasta su puesto; ok: puede empezar. Devuelve por cuánto va su paso (1, normal). `bark`: acaba de
   * clavarse (es cuando enseña los dientes). */
  bark = false;
  step(dt: number, d: number, ok: boolean): number {
    this.bark = false;
    if (this.t < 0) {
      if (!ok || !(d < this.at)) return 1; // (con NaN, nunca)
      this.t = 0;
    }
    const was = this.t;
    if (was >= FEINT.dash + FEINT.hold) return 1;
    this.t += dt;
    if (was < FEINT.dash && this.t >= FEINT.dash) this.bark = true;
    return this.t < FEINT.dash ? (FEINT.dash + FEINT.hold) / FEINT.dash : 0;
  }
}

/** Con qué golpea: los pesados y los jefes, casi siempre el mazazo; los demás, una garra o la otra y, de vez en cuando, las dos. */
export function pickBlow(heavy: boolean, has2: boolean, hasSmash: boolean, rnd: () => number = Math.random): 'attack' | 'attack2' | 'smash' {
  if (hasSmash && rnd() < (heavy ? 0.65 : 0.2)) return 'smash';
  return has2 && rnd() < 0.5 ? 'attack2' : 'attack';
}

/** Lo que se adelanta el cuerpo en el golpe (m): se echa atrás al prepararlo, se lanza al darlo y vuelve. t: lo que lleva (s). */
export function lungeAt(t: number, windup: number, strike: number, recover: number, reach: number): number {
  const sm = (x: number): number => (x = clamp(x, 0, 1)) * x * (3 - 2 * x), back = -0.45 * reach;
  if (t < windup) return back * sm(t / (windup * 0.85));
  if (t < windup + strike) return back + (reach - back) * sm((t - windup) / strike);
  return reach * (1 - sm((t - windup - strike) / recover));
}

/** El acecho del que espera su turno: unos pasos a un lado de su puesto, se para a mirarte, y otra vez. */
export const PROWL = { reach: 0.85, min: 0.55, stare: [0.7, 2.2] as [number, number], speed: 0.75 } as const;
export class Prowl {
  /** Lo que se aparta de su puesto (m, + a su derecha según te mira) y si está mirándote parado. */
  at = 0;
  still = true;
  private t: number;
  constructor(private rnd: () => number = Math.random) {
    this.t = this.pause();
  }
  private pause(): number {
    return PROWL.stare[0] + this.rnd() * (PROWL.stare[1] - PROWL.stare[0]);
  }
  /** Un paso; `there`: ya ha llegado a donde iba. */
  step(dt: number, there: boolean): void {
    if (this.still) {
      this.t -= dt;
      if (this.t > 0) return;
      // (al otro lado, o más allá: siempre un trecho que se vea)
      const s = this.at > 0.1 ? -1 : this.at < -0.1 ? 1 : this.rnd() < 0.5 ? -1 : 1;
      this.at = Math.max(-PROWL.reach, Math.min(PROWL.reach, s * (PROWL.min + (PROWL.reach - PROWL.min) * this.rnd())));
      this.still = false;
    } else if (there) {
      this.still = true;
      this.t = this.pause();
    }
  }
}

/** La cojera de uno al que le queda `life` (0 a 1) de vida, en el punto `at` (0 a 1) de su paso; `side`, la pierna mala (1 o −1). `k`, por
 * cuánto va su animación (con la mala pasa deprisa y en la buena se demora; de media, 1) y `lean`, lo que se vence. */
export function limpAt(life: number, at: number, side: number, out: { k: number; lean: number }): void {
  const a = clamp((0.55 - life) / 0.35, 0, 1), s = Math.sin(at * Math.PI * 2) * side;
  out.k = 1 + 0.45 * a * s;
  out.lean = a * Math.max(0, s) * side;
}

/** Las pisadas: dos por vuelta de su animación de andar o de correr. */
export class Footfall {
  private n = -1;
  /** at: por dónde va la vuelta (0 a 1). Devuelve si acaba de plantar un pie. */
  step(at: number): boolean {
    const n = Math.floor(at * 2) % 2, hit = this.n >= 0 && n !== this.n;
    this.n = n;
    return hit;
  }
  stop(): void {
    this.n = -1;
  }
}
