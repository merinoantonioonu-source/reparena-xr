/**
 * Tu marca, en la partida (la carrera, pura, en `src/core/marks.ts`; qué ronda es y dónde se guarda, en `src/core/mark-now.ts`). Cuatro
 * veces por segundo mira qué parte de la oleada llevas hecha y lo que has conseguido, y:
 *  - dice lo que pasa en la carrera: te pones por delante, la tienes a tiro, la superas (el cartel dorado);
 *  - le da al marcador cómo vas (el texto y su color) y la muesca del rosco.
 * Es la misma en todos los modos: solo cambia en qué se cuenta lo que queda de la oleada (`RaceHost.left`). Con «Carrera contra tu
 * marca» apagada no enseña nada, pero la marca se guarda igual.
 */
import { SND } from '../audio/sound.js';
import { raceBegin, raceEnd, RACE } from '../core/mark-now.js';
import { markAmount, markNum, raceShort, raceTxt, type MarkEnd, type MarkEv } from '../core/marks.js';
import { GAME } from '../core/state.js';
import { on } from '../core/values.js';
import { haptic } from '../input/hand-system.js';

/** Lo que la carrera pide a la partida. */
export interface RaceHost {
  /** Lo que queda de la oleada, en lo que se cuente en ese modo (objetivos, metros…); −1, por repeticiones. */
  left(): number;
  /** ¿A tu aire, sobre el mapa? (sin oleadas) */
  free(): boolean;
  /** Los segundos de la ronda. */
  time(): number;
  /** ¿Está diciendo algo el marcador? (lo de la carrera espera: no le quita el sitio a «¡TERREMOTO LISTO! Baja») */
  busy(): boolean;
  message(text: string, secs: number, color: string): void;
  trophy(title: string, sub: string, color: string): void;
  sparks(n: number, color: number): void;
}

/** Los colores de la carrera: por delante, por detrás, superada y aún sin saberlo. */
export const RACE_COL = { ahead: '#3cf0c6', behind: '#ffb36b', beaten: '#ffd166', even: '#eeeaff' };
/** A tu aire no hay oleadas: se mira cada tantos segundos como si las hubiera. */
const FREE_WAVE = 180;
/** Lo más que se espera a que calle el marcador (en miradas: 3 s). */
const HOLD = 12;

export class RaceHud {
  private left0 = 0;
  /** Lo que está por decir, en cuanto calle el marcador, y las miradas que lleva esperando. */
  private due: MarkEv = '';
  private held = 0;

  constructor(private readonly host: RaceHost) {}

  private get show(): boolean {
    return RACE.on && on('ghost');
  }
  private got(): number {
    return RACE.secs ? GAME.reps : GAME.score;
  }

  /** Empieza la ronda. */
  begin(): void {
    raceBegin();
    this.left0 = 0;
    this.due = '';
  }
  waveStart(): void {
    this.left0 = 0;
    this.due = '';
  }

  /** En plena oleada: cómo vas. `done` y `target`, las repeticiones hechas y las que pide. */
  step(done: number, target: number): void {
    if (!RACE.on || GAME.wave < 1) return;
    if (this.host.free()) {
      const t = Math.max(0, this.host.time()), w = Math.floor(t / FREE_WAVE);
      this.tell(RACE.step(w + 1, t / FREE_WAVE - w, this.got()));
      return;
    }
    const left = this.host.left();
    this.left0 = Math.max(this.left0, left);
    this.tell(RACE.step(GAME.wave, left < 0 ? done / Math.max(1, target) : this.left0 > 0 ? 1 - left / this.left0 : 0, this.got()));
  }
  /** La oleada, superada (`last`: con ella se acaba la ronda, y lo que haya pasado lo dice el final). */
  waveEnd(last: boolean): void {
    const e = RACE.waveEnd(GAME.wave, this.got());
    if (!last) this.tell(e);
  }
  /** Se acaba la ronda (`quit`: la has terminado tú): se guarda y dice cómo ha quedado. */
  end(quit: boolean): MarkEnd | null {
    return raceEnd(this.got(), quit);
  }

  // (superarla se dice al momento, en grande; lo demás, cuando calle el marcador y si sigue siendo verdad)
  private tell(e: MarkEv): void {
    if (e === 'beat' || (e && this.due !== 'near')) {
      this.due = e;
      this.held = 0;
    }
    const d = this.due, M = RACE.mark, H = this.host;
    if (!d || !M || !this.show || (d !== 'beat' && H.busy() && this.held++ < HOLD)) return;
    this.due = '';
    if (d === 'lead') {
      if ((RACE.gap ?? 0) <= 0) return;
      SND.lead();
      H.message('¡Vas por delante!', 2, RACE_COL.ahead);
    } else if (d === 'near') {
      SND.nearMark();
      // (sin decir cuánto: lo que vas por delante o por detrás ya lo dice el marcador, y serían dos números; colgado, los segundos)
      const left = M.s - this.got();
      H.message(left <= 0 ? '¡Igualas tu marca!' : RACE.secs ? `¡A ${markAmount(left, true)} de tu marca!` : '¡Tu marca, a tiro!', 2.6, RACE_COL.beaten);
    } else {
      H.trophy('¡NUEVA MARCA!', `${markAmount(this.got(), RACE.secs)} · antes, ${markNum(M.s, RACE.secs)}`, RACE_COL.beaten);
      H.message('¡NUEVA MARCA!', 2.4, RACE_COL.beaten);
      H.sparks(40, 0xffd14d);
      haptic('left', 0.6, 120);
      haptic('right', 0.6, 120);
    }
  }

  // ---------------------------------------------------------------- para el marcador

  /** Cómo vas, en una línea y en corto, y su color; null, nada que enseñar. */
  line(): { text: string; short: string; col: string } | null {
    const text = this.show ? raceTxt(RACE) : '';
    return text ? { text, short: raceShort(RACE), col: this.col() } : null;
  }
  private col(): string {
    const g = RACE.gap;
    return RACE.beaten ? RACE_COL.beaten : g === null || Math.round(g) === 0 ? RACE_COL.even : g > 0 ? RACE_COL.ahead : RACE_COL.behind;
  }
  /** Por dónde va tu mejor ronda en el rosco (0 a 1; −1, sin muesca); `k`, por dónde vas tú. */
  notch(k: number): number {
    return this.show && !this.host.free() ? RACE.notch(GAME.wave, k) : -1;
  }
  /** ¿Vas por delante? (la punta del rosco, dorada) */
  ahead(): boolean {
    return this.show && (RACE.beaten || (RACE.gap ?? 0) > 0);
  }
  /** Tu marca en esta ronda, si su carrera se enseña (0: no hay): superarla ya se celebra aquí. */
  mark(): number {
    return this.show && RACE.mark && !RACE.full ? RACE.mark.s : 0;
  }
}
