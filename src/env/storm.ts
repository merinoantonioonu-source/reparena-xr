/**
 * La tormenta roja de la fiebre de Arcos (RepArena: STORM en src/30_env.js y arxStorm en src/71_arcs.js): el cielo de cualquier
 * entorno se cierra en nubarrones rojos que corren, la niebla se vuelve roja y más espesa, y caen relámpagos cada pocos segundos
 * con su trueno detrás, flojo (pedido del usuario: «deberían oírse al caer el rayo, pero algo leve»), más cerca o más lejos cada vez. Empieza de
 * golpe, con un relámpago enorme y un trueno cercano.
 * Aquí, sus tiempos y colores, sin IWSDK (se prueba en tests/unit/storm.test.ts); la pide quien la quiera (`STORM.want`), la
 * pinta src/env/storm-look.ts y EnvSystem (`stepStorm`) la mueve y enrojece lo demás.
 */

/** La niebla en plena tormenta (la de RepArena), cuánto más cerrada y la que hay como poco (exponencial, por metro). */
export const STORM_FOG = 0x5c0a06, STORM_THICK = 1.2, STORM_MIN = 0.02;

export const STORM = {
  /** Alguien la pide (la fiebre). */
  want: false,
  /** Cuánta hay (0 a 1), lo que ha corrido el viento (s) y la luz del relámpago de ahora (0 a 1,8). */
  k: 0,
  t: 0,
  f: 0,
  /** El último rayo: cuánto hace (s), su fuerza, hacia dónde (rad desde el frente; + a la derecha) y su semilla. */
  age: 9,
  pow: 0,
  az: 0,
  seed: 0,
  /** Lo que falta para el siguiente (s) y lo cerca que ha caído el último (0, a lo lejos; 1, encima). */
  next: 0,
  near: 0,
};
export type Storm = typeof STORM;

/**
 * La luz de un rayo a los `t` s de caer: un fogonazo, un instante casi a oscuras y otro más flojo que se apaga (la descarga de
 * vuelta: lo que hace reconocible un relámpago). Por el reloj, no por fotogramas: igual a 72 que a 120 imágenes por segundo.
 */
export function boltLight(t: number): number {
  if (t < 0 || t > 0.8) return 0;
  return Math.exp(-t / 0.045) + (t > 0.12 ? 0.75 * Math.exp(-(t - 0.12) / 0.09) : 0);
}

/** Lo que tarda en oírse un rayo según lo cerca que cae (s): el de encima, casi con el fogonazo; el de lejos, más de un segundo después. */
export const boomDelay = (near: number): number => 0.15 + 1.05 * (1 - near);

/** Cae un rayo de fuerza `pow`, hacia el fondo (a un lado u otro: nunca justo detrás de lo que llega). */
function strike(S: Storm, pow: number, rnd: () => number): void {
  S.age = 0;
  S.pow = pow;
  S.az = (rnd() < 0.5 ? -1 : 1) * (0.28 + 0.5 * rnd());
  S.seed = Math.floor(rnd() * 97) + 1;
}

/** Empieza de golpe: el relámpago enorme y el rojo ya casi entero (quien la pide pone el trueno cercano, que suena siempre). */
export function stormStart(S: Storm, rnd: () => number): void {
  S.want = true;
  S.k = Math.max(S.k, 0.75);
  strike(S, 1.8, rnd);
  S.next = 1.6 + 0.8 * rnd();
  S.near = 1;
}

/** Un paso. Devuelve cuánto tarda en oírse el trueno del rayo que acaba de caer (s; lo cerca que ha sido, en `near`), o −1 si no hay. */
export function stormStep(S: Storm, dt: number, rnd: () => number): number {
  S.k += ((S.want ? 1 : 0) - S.k) * Math.min(1, dt * (S.want ? 1.6 : 0.8));
  if (!S.want && S.k < 0.002) S.k = 0;
  if (S.k > 0) S.t = (S.t + dt * (1 + 2 * S.k)) % 4096;
  S.age += dt;
  let boom = -1;
  if (S.want && dt > 0) {
    S.next -= dt;
    if (S.next <= 0) {
      S.next = 1.6 + 1.8 * rnd();
      S.near = rnd();
      strike(S, 0.95 + 0.3 * S.near, rnd);
      boom = boomDelay(S.near);
    }
  }
  S.f = S.k > 0 ? S.pow * boltLight(S.age) : 0;
  return boom;
}

/** Lo que tiñe la tormenta lo dibujado: cuánto se apagan los verdes y los azules (`w`; la hierba no se queda verde) y por cuánto
 * se multiplica cada canal (sobre 1): rojo y más oscuro y, con el relámpago, un instante de luz. */
export function stormTint(k: number, f: number, out: { x: number; y: number; z: number; w: number }): void {
  const l = Math.min(1, f) * k;
  out.x = 1 + 0.1 * k + 0.4 * l;
  out.y = 1 - 0.47 * k + 0.32 * l;
  out.z = 1 - 0.5 * k + 0.3 * l;
  out.w = 0.9 * k;
}
