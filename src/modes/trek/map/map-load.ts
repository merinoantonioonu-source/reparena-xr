/**
 * Que el mapa se vea antes (pedido del usuario: «mira los mapas, que siguen tardando bastante en cargarse»). Lógica pura, con
 * pruebas (`tests/unit/map-load.test.ts`); la usa `MapSystem`.
 *
 * Tardaba por tres cosas: no se pedía nada hasta empezar la ronda; al acabarla se tiraba todo y «Otra ronda» lo bajaba
 * entero otra vez; y de cada sitio solo se pedía la versión definitiva, así que hasta que llegaba no había nada debajo
 * (huecos de cielo durante más de diez segundos). Ahora:
 *
 * - **El boceto primero** (`Sketch`): la ciudad entera con poco detalle —son muy pocos trozos— y, en cuanto está, la nitidez
 *   de siempre, de una vez. Los trozos del boceto se quedan a la vista hasta que llega lo que los sustituye.
 * - **La alfombra** (`carpetError`): el boceto, también a los lados y detrás: al girar la cabeza ya hay ciudad.
 * - **Desde el menú** (`warmWish`): con el vuelo elegido, el sitio de salida se va bajando mientras eliges, y entre ronda y
 *   ronda no se tira.
 * - **La misma visita** (`Visit`): entrar en los mapas de Google son varias idas y vueltas (Cesium, Google y el índice); en la
 *   misma sesión de juego se entra una vez, y el navegador reconoce los trozos que ya bajó.
 */

export const LOAD = {
  /** El boceto: cuántas veces más error que la nitidez elegida, y lo que se le espera como mucho (s, desde el índice). */
  sketch: 6,
  sketchMax: 5,
  /** La alfombra: hasta dónde llega (m; y tantas veces tu altura) y lo que se retrasa en la cola (m de más). */
  carpetR: 2500,
  carpetAlt: 5,
  carpetLate: 1e5,
  /** Los trozos que se preparan a la vez: esperando a volar, en el menú y volando (con pocas y con muchas imágenes por segundo). */
  jobsWait: 20,
  jobsMenu: 4,
  jobsLow: 6,
  jobsHigh: 12,
  /** En el menú: lo que se espera quieto con el mismo sitio elegido (s), cuánto más error que volando, lo que puede ocupar
   * (MB) y lo que se guarda al irte a otra cosa (s). */
  menuAfter: 1.2,
  menuK: 1.6,
  menuMB: 150,
  menuKeep: 15,
  /** Lo que dura una visita (s: las de Google valen bastante más). */
  visit: 2.5 * 3600,
  /** Lo que se espera a ver suelo antes de echar a volar (s). */
  holdMax: 8,
} as const;

/** El boceto: por cuánto se multiplica el error mientras dura (1: ya no). */
export class Sketch {
  on = true;
  private t = 0;
  private quiet = 0;

  reset(on = true): void {
    this.on = on;
    this.t = this.quiet = 0;
  }
  /** Un fotograma: `root`, si ya ha llegado el índice; los trozos a la vista y los que esperan. Devuelve si acaba de acabar. */
  step(dt: number, root: boolean, visible: number, waiting: number): boolean {
    if (!this.on || !root) return false;
    this.t += dt;
    this.quiet = visible > 0 && waiting === 0 ? this.quiet + 1 : 0;
    // (dos fotogramas seguidos sin nada pendiente: entre un índice y el siguiente hay uno vacío)
    if (this.quiet < 2 && this.t < LOAD.sketchMax) return false;
    this.on = false;
    return true;
  }
  get k(): number {
    return this.on ? LOAD.sketch : 1;
  }
}

/** Hasta dónde llega la alfombra (m) a `agl` m del suelo. */
export const carpetRadius = (agl: number): number => Math.max(LOAD.carpetR, LOAD.carpetAlt * Math.max(0, agl));

/** El error (px) que cuenta para la alfombra: el que tendría mirándolo, entre lo que vale el boceto. `k`: los píxeles por
 * unidad de tangente (el alto de la imagen entre dos veces la tangente de medio campo de visión). */
export function carpetError(geometricError: number, dist: number, k: number): number {
  return (geometricError * k) / Math.max(1, dist) / LOAD.sketch;
}

/** Cuántos trozos se preparan a la vez. `flying`: ya vuelas (antes, que la imagen baje un poco no molesta). */
export function parseJobs(flying: boolean, fps: number): number {
  if (!flying) return LOAD.jobsWait;
  if (!(fps > 0)) return LOAD.jobsLow;
  return Math.round(LOAD.jobsLow + (LOAD.jobsHigh - LOAD.jobsLow) * Math.max(0, Math.min(1, (fps - 30) / 30)));
}

/** Lo que toca en el menú con los mapas: nada, abrir (`open`), seguir (`keep`) o soltarlos (`drop`). */
export type WarmDo = 'none' | 'open' | 'keep' | 'drop';
export class WarmWish {
  private want = '';
  private t = 0;
  private idle = 0;

  /** `want`: el sitio elegido ('' si no se va a volar sobre el mapa); `have`: el que hay cargado (''); `other`: ha empezado
   * una partida de otra cosa (se sueltan ya). */
  step(dt: number, want: string, have: string, other = false): WarmDo {
    if (want !== this.want) {
      this.want = want;
      this.t = 0;
    } else this.t += dt;
    if (have && have === want) {
      this.idle = 0;
      return 'keep';
    }
    if (have) {
      this.idle += dt;
      if (!other && !(want && this.t >= LOAD.menuAfter) && this.idle < LOAD.menuKeep) return 'none';
      this.idle = 0;
      return 'drop';
    }
    return want && !other && this.t >= LOAD.menuAfter ? 'open' : 'none';
  }
}

/** La visita a los mapas: lo que devolvieron Cesium y Google al entrar (solo mientras dura el juego: no se guarda). */
export class Visit {
  private key = '';
  private at = -Infinity;
  /** Lo de Cesium (la dirección de los mapas de Google) y el índice de Google, con su pase. */
  ion: unknown = null;
  root = '';
  pass = '';

  /** ¿Vale para esta clave? (si no, se empieza otra) */
  fresh(key: string, now: number): boolean {
    if (this.key === key && now - this.at < LOAD.visit) return true;
    this.clear();
    this.key = key;
    this.at = now;
    return false;
  }
  clear(): void {
    this.key = '';
    this.at = -Infinity;
    this.ion = null;
    this.root = this.pass = '';
  }
}
