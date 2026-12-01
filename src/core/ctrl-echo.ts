/**
 * Lo que entiende el mando, dicho en el suelo (pedido del usuario: «en los juegos que tienen asistente —vuelo en sentadillas,
 * en flexiones, parapente—, que en el suelo aparezca el resultado de cada movimiento: giro a la izquierda, acelerón 1,
 * acelerón 2, frenada 1…, para que le sea más fácil entender qué movimientos de su cuerpo se traducen en mando y están bien
 * hechos»). Cada vuelo dice lo que ha pasado (`echo`); `EchoSystem` (src/ui/echo-system.ts) lo pinta: de pie y en plancha,
 * en el suelo por delante; en el parapente, entre las manos. Sin IWSDK.
 */

/** Lo último que se dijo: el texto, su color y su número (cambia con cada uno: se repinta solo entonces). */
export const ECHO = { text: '', col: '#ffffff', n: 0, at: 0 };

/** Dice lo que ha entendido el mando (`now`: la hora, s). */
export function echo(text: string, col = '#ffffff', now = 0): void {
  ECHO.text = text;
  ECHO.col = col;
  ECHO.at = now;
  ECHO.n++;
}

/** Un mando con estados (girar a un lado u otro, subir o bajar…): dice solo los cambios, con un margen para no ir y venir. */
export class EchoTrack {
  state = '';
  /** El estado nuevo si este valor (`v`) pasa de `on` (y deja el de ahora si baja de `off`), o null si no cambia. */
  step(v: number, on: number, off: number, pos: string, neg: string, mid = ''): string | null {
    let s = this.state;
    if (s === pos && v < off) s = mid;
    else if (s === neg && v > -off) s = mid;
    if (s !== pos && v > on) s = pos;
    else if (s !== neg && v < -on) s = neg;
    if (s === this.state) return null;
    this.state = s;
    return s || null;
  }
}

/** Los colores: lo que gira, lo que sube o baja, lo que acelera, lo que frena. */
export const ECHO_COL = { turn: '#7fd4ff', up: '#3cf0c6', down: '#ffd166', gear: '#c8ff3a', brake: '#ffb04a', jolt: '#ff7fd8' } as const;
