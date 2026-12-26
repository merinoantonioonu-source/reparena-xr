/**
 * Lo que se oye de fondo en cada sitio (pedido del usuario: «cada sitio suena a lo que es»): la isla y la costa, a olas; el bosque de
 * noche, el cementerio y los sitios con árboles cuando anochece, a viento y grillos, con búhos en vez de pájaros; lo demás al aire
 * libre, a brisa y pájaros; el río, a agua que corre; y la fortaleza, a lo suyo, con sus golpes metálicos (solo allí). Encima, la
 * lluvia, si llueve. Al cambiar de sitio o de hora, un sonido se funde con el otro. Con Spotify calla todo menos la lluvia, bajita.
 *
 * Dónde estás lo dice EnvSystem en cada fotograma (`AROUND`); SoundSystem pone cada fondo a su volumen (`bedMix`) y suelta de vez en
 * cuando un pájaro, una gaviota o un búho (`callOf`). Lógica pura: se prueba en tests/unit/ambience.test.ts.
 */

/** Los sitios que suenan distinto. `night`: el bosque de noche de Barras y del taichí; `open`, a cielo abierto sin más (con una foto de
 * fondo, en la montaña de la cuerda); `map`, volando sobre el mapa. */
export type Where = 'arena' | 'nature' | 'village' | 'island' | 'cliff' | 'sky' | 'cemetery' | 'night' | 'river' | 'open' | 'map';

/** Lo de ahora: el sitio, cuánto es de noche, cuánto llueve y cuánto sopla (1, brisa viva). */
export interface Around {
  at: Where;
  night: number;
  rain: number;
  wind: number;
}
export const AROUND: Around = { at: 'arena', night: 0, rain: 0, wind: 0.6 };

/** Los fondos, en el orden de `bedMix`. */
export const BEDS = ['ambiente-arena', 'ambiente-bosque', 'ambiente-naturaleza', 'ambiente-isla', 'rio', 'lluvia'] as const;

/** La lluvia de una tormenta por debajo de una canción (elegido por el usuario: que se oiga, bajita): unos 10 dB menos que las de entrenar;
 * la lluvia corriente, unos 13. */
const RAIN_SONG = 0.55;

/** Cuánto suena cada fondo (0 a 1 o algo más), en el orden de `BEDS`, en `out`; `song`, si suena una canción de Spotify. */
export function bedMix(a: Around, out: number[], song = false): number[] {
  const wet = Math.min(1, Math.max(0, a.rain));
  if (song) {
    for (let i = 0; i < BEDS.length; i++) out[i] = 0;
    out[5] = RAIN_SONG * Math.sqrt(wet); // (la floja no baja tanto: la canción la taparía)
    return out;
  }
  const dark = a.at === 'night' || a.at === 'cemetery' ? 1 : Math.min(1, Math.max(0, a.night));
  const shore = a.at === 'island', hall = a.at === 'arena', land = !shore && !hall;
  // (la brisa, más fuerte cuanto más sopla; de noche baja y queda debajo de los grillos, que callan si llueve)
  const breeze = Math.min(1.6, 0.75 + 0.4 * a.wind), crickets = land ? dark * (1 - 0.8 * wet) : 0;
  out[0] = hall ? 1 : 0;
  out[1] = crickets;
  out[2] = land ? (1 - 0.6 * crickets) * breeze : 0;
  out[3] = shore ? Math.min(1.5, 0.85 + 0.25 * a.wind) : 0;
  out[4] = a.at === 'river' ? 0.9 : 0;
  out[5] = wet;
  return out;
}

/** Quién se oye de vez en cuando: el búho de noche; de día, las gaviotas en el mar y los pájaros donde hay árboles. Lloviendo, en la
 * fortaleza y en lo alto del mapa, nadie. */
export type Call = '' | 'bird' | 'gull' | 'owl';
export function callOf(a: Around): Call {
  if (a.at === 'arena' || a.at === 'map' || a.rain > 0.3) return '';
  const dark = a.at === 'night' || a.at === 'cemetery' || a.night > 0.5;
  return a.at === 'island' ? (dark ? '' : 'gull') : dark ? 'owl' : 'bird';
}
/** Cada uno: su archivo, cada cuánto (s, de… a…), desde dónde (a cuántos metros y a qué altura) y a qué pico se sube (los de serie
 * estaban grabados tan flojos que ni el pájaro ni el búho se oían). */
export const CALLS: Record<Exclude<Call, ''>, { file: string; every: [number, number]; far: [number, number]; up: [number, number]; peak: number }> = {
  bird: { file: 'pajaro', every: [2.5, 7], far: [8, 18], up: [3, 7], peak: 0.4 },
  gull: { file: 'gaviota', every: [3, 9], far: [12, 30], up: [5, 12], peak: 0.85 },
  owl: { file: 'buho', every: [9, 24], far: [9, 20], up: [3, 7], peak: 0.32 },
};

/** Lo que hay que subirle (o bajarle) a un archivo para que todos se oigan parecido: cada uno está grabado a su volumen y, entre el
 * fondo más fuerte y el más flojo, había veinte decibelios (el bosque no se oía). `ch`, sus muestras. Un fondo, por el volumen de su
 * cuarta parte más fuerte (`BED_LEVEL`; por la media, unos grillos que cantan y callan salían a gritos); un sonido suelto, hasta el
 * pico que se le pide (`peakTo`). */
export const BED_LEVEL = 0.1;
export function levelGain(ch: readonly ArrayLike<number>[], peakTo = 0): number {
  const BLOCKS = 96, loud: number[] = [];
  let peak = 0;
  for (const c of ch) {
    const len = Math.floor(c.length / BLOCKS), step = Math.max(1, Math.floor(len / 900)); // (una muestra de cada tantas: sobra para medirlo)
    for (let b = 0; b < BLOCKS && len > 0; b++) {
      let sum = 0, n = 0;
      for (let i = b * len; i < (b + 1) * len; i += step, n++) {
        sum += c[i] * c[i];
        if (Math.abs(c[i]) > peak) peak = Math.abs(c[i]);
      }
      loud.push(sum / n);
    }
  }
  if (!(peak > 1e-4)) return 1;
  if (peakTo > 0) return Math.min(20, Math.max(0.25, peakTo / peak));
  loud.sort((x, y) => y - x);
  const top = Math.max(1, Math.round(loud.length / 4));
  let sum = 0;
  for (let i = 0; i < top; i++) sum += loud[i];
  return Math.min(8, Math.max(0.25, Math.min(BED_LEVEL / Math.sqrt(sum / top), 0.95 / peak)));
}
