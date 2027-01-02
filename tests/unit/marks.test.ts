// Tu marca (src/core/marks.ts): qué rondas son la misma, la carrera contra tu mejor ronda en cada punto, lo que se guarda al acabar,
// de dónde sale la primera vez y cómo se juntan las de dos aparatos.
import { describe, expect, it } from 'vitest';
import { askOf, endTxt, lastTxt, markEnd, markFull, markId, markNum, markOf, MarkRace, marksMerge, marksSum, markSeed, menuTxt, NEAR, raceShort, raceTxt, STEPS, thou, type Mark, type MarkBook, type MarkEv, type RoundSpec } from '../../src/core/marks.js';

const DAY = 864e5, NOW = new Date(2027, 0, 10, 12).getTime();
const spec = (o: Partial<RoundSpec> = {}): RoundSpec => ({ mode: 'combat', ex: 'pushup', how: '', rank: 2, waves: 3, need: (i) => 12 + i, fail: false, lives: 20, secs: false, ...o });
const mark = (s: number, o: Partial<Mark> = {}): Mark => ({ s, d: NOW - DAY, t: [], n: 1, up: 0, h: [s], ld: NOW - DAY, ...o });
// una ronda entera: `got(x)`, los puntos al llevar `x` oleadas hechas (0 a `waves`); como en la partida, varias miradas por punto
function play(race: MarkRace, waves: number, got: (x: number) => number): { n: number; ev: MarkEv; gap: number | null }[] {
  const out: { n: number; ev: MarkEv; gap: number | null }[] = [];
  const add = (n: number, ev: MarkEv): void => void (ev && out.push({ n, ev, gap: race.gap }));
  for (let w = 1; w <= waves; w++) {
    for (let i = 0; i < 40; i++) add(w - 1 + i / 40, race.step(w, i / 40, Math.round(got(w - 1 + i / 40))));
    add(w, race.waveEnd(w, Math.round(got(w))));
  }
  return out;
}
/** Una ronda jugada y guardada; lo que pasó y cómo quedó el cuaderno. */
function round(book: MarkBook, r: RoundSpec, got: (x: number) => number, o: { whole?: boolean; now?: number; upTo?: number } = {}) {
  const race = new MarkRace(), id = markId(r), N = o.upTo ?? r.waves;
  race.begin(id, markOf(book, id, o.now ?? NOW), r.waves, r.secs);
  const ev = play(race, N, got), last = Math.round(got(N)), R = markEnd(book, race, last, o.whole ?? true, o.now ?? NOW);
  return { ...R, ev, race, id };
}

describe('qué rondas son la misma', () => {
  it('el modo, el ejercicio, la forma de jugarlo, el rango y el largo', () => {
    const a = markId(spec());
    expect(markId(spec())).toBe(a);
    for (const o of [{ mode: 'touch' }, { ex: 'squat' }, { how: 'vuelo' }, { rank: 3 }, { waves: 4 }, { need: () => 20 }, { waves: 0 }, { fail: true, waves: 0 }]) expect(markId(spec(o as Partial<RoundSpec>)), JSON.stringify(o)).not.toBe(a);
  });
  it('las vidas solo cuentan al fallo (en una ronda de tantas oleadas, no cambian lo que se pide)', () => {
    expect(markId(spec({ lives: 3 }))).toBe(markId(spec({ lives: 20 })));
    expect(markId(spec({ fail: true, waves: 0, lives: 3 }))).not.toBe(markId(spec({ fail: true, waves: 0, lives: 5 })));
  });
  it('lo que pide la ronda entera; sin fin, nada', () => {
    expect(askOf(spec())).toBe(12 + 13 + 14);
    expect(askOf(spec({ waves: 0 }))).toBe(0);
  });
  it('colgado, una ronda aguantada entera ya no se puede mejorar', () => {
    const h = spec({ mode: 'bars', ex: 'hang', need: () => 25, secs: true });
    expect(markFull(h, mark(75))).toBe(true);
    expect(markFull(h, mark(60))).toBe(false);
    expect(markFull({ ...h, fail: true, waves: 0 }, mark(75))).toBe(false);
    expect(markFull(spec(), mark(99999))).toBe(false);
    // (y entonces no se enseña una carrera que no se puede ganar, ni se celebra haber hecho lo mismo)
    const race = new MarkRace();
    race.begin(markId(h), mark(75), 3, true, true);
    expect(play(race, 3, (x) => 25 * x)).toEqual([]);
    expect(raceTxt(race)).toBe('');
    expect(endTxt(markEnd({}, race, 75, true, NOW).end)).toBe('');
  });
});

describe('la carrera contra tu marca', () => {
  const line = (k: number) => (x: number): number => 3000 * k * x;
  it('la primera vez no hay carrera: se estrena la marca, con sus puntos de control', () => {
    const r = round({}, spec(), line(1));
    expect(r.ev).toEqual([]);
    expect(raceTxt(r.race)).toBe('');
    expect(r.end).toMatchObject({ first: true, beat: false, got: 9000, old: 0 });
    const m = markOf(r.book, r.id)!;
    expect(m.s).toBe(9000);
    expect(m.t).toHaveLength(3 * STEPS);
    expect(m.t[STEPS - 1]).toBe(3000);
    expect(m.h).toEqual([9000]);
    expect(endTxt(r.end)).toBe('Tu primera marca: 9.000 puntos');
  });
  it('repetir lo mismo es ir igual; un poco mejor o un poco peor se ve en cada punto', () => {
    const B = round({}, spec(), line(1)).book, id = markId(spec());
    for (const [k, txt] of [[1, /^A la par$/], [1.05, /^\d+ por delante$/], [0.95, /^\d+ por detrás$/]] as [number, RegExp][]) {
      const race = new MarkRace();
      race.begin(id, markOf(B, id), 3);
      expect([raceTxt(race), raceShort(race)]).toEqual(['Tu marca: 9.000', 'marca 9.000']); // (aún no se sabe)
      for (let i = 0; i < 20; i++) race.step(1, i / 20, Math.round(line(k)(i / 20)));
      expect(raceShort(race)).toMatch(txt);
      expect(raceTxt(race)).toBe(`${raceShort(race)} de tu marca`);
    }
  });
  it('se compara por lo hecho, no por el reloj: quedarse quieto no es ir perdiendo', () => {
    const B = round({}, spec(), line(1)).book, id = markId(spec()), race = new MarkRace();
    race.begin(id, markOf(B, id), 3);
    race.step(1, 0.3, 900);
    const g = race.gap;
    for (let i = 0; i < 500; i++) race.step(1, 0.35, 900);
    expect(race.gap).toBe(g);
  });
  it('ponerse por delante tras ir por detrás se dice (una vez por oleada); ir siempre delante, no', () => {
    const B = round({}, spec(), line(1)).book;
    expect(round(B, spec(), line(1.08)).ev.filter((e) => e.ev === 'lead')).toEqual([]);
    const r = round(B, spec(), (x) => (x < 1.3 ? 2700 * x : 2700 * 1.3 + 3600 * (x - 1.3)));
    const lead = r.ev.filter((e) => e.ev === 'lead');
    expect(lead).toHaveLength(1);
    expect(lead[0].gap).toBeGreaterThan(0);
    // (arriba y abajo sin parar: nunca más de una por oleada)
    const zig = round(B, spec(), (x) => 3000 * x + 400 * Math.sin(x * 20));
    expect(zig.ev.filter((e) => e.ev === 'lead').length).toBeLessThanOrEqual(3);
  });
  it('con la marca a tiro, al final, se dice una vez; si ya es imposible, no', () => {
    const B = round({}, spec(), line(1)).book;
    for (const k of [1.02, 0.97]) {
      const near = round(B, spec(), line(k)).ev.filter((e) => e.ev === 'near');
      expect(near, String(k)).toHaveLength(1);
      expect(near[0].n).toBeGreaterThanOrEqual(2.6);
    }
    expect(round(B, spec(), line(0.7)).ev).toEqual([]);
  });
  it('superarla, una vez y en cuanto pasa; desde ahí, lo que le sacas', () => {
    const B = round({}, spec(), line(1)).book, r = round(B, spec(), line(1.1)), beat = r.ev.filter((e) => e.ev === 'beat');
    expect(beat).toHaveLength(1);
    expect(raceTxt(r.race)).toBe('¡Marca superada! +900');
    expect(r.end).toMatchObject({ beat: true, old: 9000, got: 9900 });
    expect(endTxt(r.end)).toBe('¡Nueva marca! 900 puntos más');
    expect(markOf(r.book, r.id)).toMatchObject({ s: 9900, n: 2, up: 1, h: [9000, 9900] });
  });
  it('al fallo: si pasas de donde llegaste, cuenta lo que queda hasta tu marca; a tiro, al 90 %', () => {
    const f = spec({ fail: true, waves: 0 }), B = round({}, f, line(1), { upTo: 2 }).book; // (aquella vez, dos oleadas)
    const id = markId(f), race = new MarkRace();
    race.begin(id, markOf(B, id), 0);
    const ev = play(race, 3, line(0.8)); // (más despacio, pero llegas a la tercera: la superas ahí)
    expect(ev.map((e) => e.ev)).toEqual(['near', 'beat']);
    expect(ev[0].n).toBeGreaterThan(2);
  });
  it('una marca del historial (sin puntos de control) se enseña entera, sin decir cómo vas, y también se supera', () => {
    const race = new MarkRace();
    race.begin('x', mark(9000), 3);
    const ev = play(race, 3, line(1.1));
    expect(ev.map((e) => e.ev)).toEqual(['near', 'beat']);
    const r2 = new MarkRace();
    r2.begin('x', mark(9000), 3);
    play(r2, 1, line(1.1));
    expect(raceTxt(r2)).toBe('Tu marca: 9.000');
  });
  it('colgado se cuenta tiempo: sin delante ni detrás, tu marca, los últimos segundos y superarla; la raya del aro, donde cae', () => {
    const h = spec({ mode: 'bars', ex: 'hang', need: (i) => 20 + 5 * i, secs: true, fail: true, waves: 0 });
    for (const s of [60, 30, 200]) {
      const race = new MarkRace(), txt = new Set<string>();
      race.begin(markId(h), mark(s, { t: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20] }), 0, true, false, h.need);
      let got = 0, near = -1, beat = -1;
      for (let w = 1; w <= 9 && beat < 0; w++) {
        for (let i = 0; i < h.need(w - 1) && beat < 0; i++, got++) {
          const e = race.step(w, i / h.need(w - 1), got);
          txt.add(raceTxt(race));
          if (e === 'near') near = got;
          if (e === 'beat') beat = got;
          else expect(e === '' || e === 'near', e).toBe(true);
        }
        if (beat < 0) race.waveEnd(w, got);
      }
      expect(beat).toBe(s + 1);
      expect(s - near).toBeGreaterThanOrEqual(5);
      expect(s - near).toBeLessThanOrEqual(15);
      expect([...txt]).toEqual([`Tu marca: ${s} s`, '¡Marca superada! +1 s']);
    }
    const race = new MarkRace();
    race.begin(markId(h), mark(30), 0, true, false, h.need);
    expect([1, 2, 3].map((w) => race.notch(w, 0.1))).toEqual([-1, 10 / 25, -1]); // (20 s la primera oleada; en la segunda, a los 10)
  });
  it('la raya del aro: donde ibas en tu mejor ronda, delante de ti si te saca puntos', () => {
    const B = round({}, spec(), line(1)).book, id = markId(spec());
    for (const [k, sg] of [[0.9, 1], [1.1, -1]]) {
      const race = new MarkRace();
      race.begin(id, markOf(B, id), 3);
      expect(race.notch(1, 0)).toBe(-1);
      for (let i = 0; i <= 20; i++) race.step(1, i / 40, line(k)(i / 40));
      const n = race.notch(1, 0.5);
      expect(Math.sign(n - 0.5)).toBe(sg);
      expect(Math.abs(n - 0.5)).toBeCloseTo(0.05, 2); // (un 10 % de lo que se lleva a mitad de oleada)
    }
  });
});

describe('lo que se guarda', () => {
  it('terminada a medias no cuenta, salvo que ya la hayas superado', () => {
    const B = round({}, spec(), (x) => 3000 * x).book;
    const half = round(B, spec(), (x) => 3000 * x, { upTo: 1, whole: false });
    expect(half.end).toBeNull();
    expect(half.book).toEqual(B);
    const wow = round(B, spec(), (x) => 9500 * x, { upTo: 1, whole: false });
    expect(wow.end).toMatchObject({ beat: true });
    expect(round({}, spec(), (x) => 3000 * x, { upTo: 1, whole: false }).end).toBeNull(); // (ni estrenarla)
  });
  it('quedarse cerca se dice; quedarse lejos, no', () => {
    const B = round({}, spec(), (x) => 3000 * x).book;
    expect(endTxt(round(B, spec(), (x) => 2950 * x).end)).toBe('A 150 puntos de tu marca');
    expect(endTxt(round(B, spec(), (x) => 3000 * NEAR * x - 10).end)).toBe('');
    expect(endTxt(round(B, spec(), (x) => 3000 * x).end)).toBe('¡Igualas tu marca!');
  });
  it('las últimas doce rondas y como mucho noventa marcas (se van las que hace más que no juegas)', () => {
    let B: MarkBook = {};
    for (let i = 0; i < 20; i++) B = round(B, spec(), (x) => (1000 + i) * x, { now: NOW + i }).book;
    expect(markOf(B, markId(spec()))!.h).toHaveLength(12);
    for (let i = 0; i < 95; i++) B = round(B, spec({ ex: `e${i}` }), (x) => 1000 * x, { now: NOW + 100 + i }).book;
    expect(Object.keys(B)).toHaveLength(90);
    expect(B[markId(spec())]).toBeUndefined();
    expect(B[markId(spec({ ex: 'e94' }))]).toBeDefined();
  });
  it('la ruta del día solo vale hoy', () => {
    const d = spec({ mode: 'trek', ex: 'squat', how: 'dia' }), B = round({}, d, (x) => 3000 * x, { now: NOW }).book, id = markId(d);
    expect(markOf(B, id, NOW + 3600e3)?.s).toBe(9000);
    expect(markOf(B, id, NOW + DAY)).toBeNull();
    const next = round(B, d, (x) => 1000 * x, { now: NOW + DAY });
    expect(next.end).toMatchObject({ first: true });
    expect(markOf(next.book, id, NOW + DAY)?.s).toBe(3000);
    expect(markOf(marksMerge(B, next.book), id, NOW + DAY)?.s).toBe(3000); // (y al juntar dos aparatos, la de hoy)
  });
  it('un cuaderno estropeado no rompe nada', () => {
    for (const bad of [null, 7, 'x', [], { a: null }, { a: { s: 'x' } }, { a: { s: -1 } }]) expect(markOf(bad, 'a')).toBeNull();
    expect(markOf({ a: { s: 5, t: [1, 'x', null, 2], h: 3 } }, 'a')).toMatchObject({ s: 5, t: [1, 2], h: [], n: 1 });
  });
});

describe('la primera vez, del historial', () => {
  const row = (o: object) => ({ ex: 'pushup', mode: 'combat', reps: 39, score: 5000, win: true, date: NOW, ...o });
  it('la mejor de las rondas parecidas', () => {
    const H = [row({ score: 4000 }), row({ score: 7000 }), row({ score: 6000 }), row({ score: 99999, reps: 120 }), row({ score: 88888, win: false }), row({ score: 77777, mode: 'touch' }), row({ score: 66666, fail: 9 })];
    expect(markSeed(spec(), H)).toMatchObject({ s: 7000, n: 3, h: [4000, 7000, 6000], t: [] });
    expect(markSeed(spec({ fail: true, waves: 0 }), H)).toMatchObject({ s: 66666, n: 1 });
  });
  it('sin ninguna parecida, o con otra forma de jugar, de cero', () => {
    expect(markSeed(spec(), [])).toBeNull();
    expect(markSeed(spec({ how: 'vuelo' }), [row({})])).toBeNull();
  });
  it('colgado, por los segundos', () => {
    expect(markSeed(spec({ mode: 'bars', ex: 'hang', need: () => 25, secs: true }), [{ ex: 'hang', mode: 'bars', reps: 75, score: 750, win: true, date: 1 }])).toMatchObject({ s: 75 });
  });
});

describe('dos aparatos', () => {
  it('de cada marca, la mejor; y las últimas rondas, las del que jugó después', () => {
    const a = { x: mark(100, { h: [90, 100], ld: 1, n: 5 }), y: mark(50) }, b = { x: mark(80, { h: [100, 80], ld: 9, n: 7, up: 2 }), z: mark(30) };
    const M = marksMerge(a, b);
    expect(Object.keys(M).sort()).toEqual(['x', 'y', 'z']);
    expect(M.x).toMatchObject({ s: 100, h: [100, 80], ld: 9, n: 7, up: 2 });
    expect(marksMerge(b, a)).toEqual(M);
    expect(marksMerge(null, undefined)).toEqual({});
  });
});

describe('todas juntas, para la página', () => {
  it('las veces que te has superado, en qué hoy y la última que jugaste', () => {
    const B = {
      'combat|pushup||2|5x90': mark(1000, { up: 3, d: NOW - DAY, h: [1000, 860], ld: NOW - 3600e3 }), 'combat|pushup||3|5x90': mark(900, { up: 1, d: NOW - 7200e3, ld: NOW - 7200e3 }),
      'combat|pushup||4|5x90': mark(700, { up: 2, d: NOW - 9000e3, ld: NOW - 9000e3 }), 'bars|hang||2|5x150': mark(75, { up: 0, d: NOW - 1e3 * 9000, ld: NOW - 9000e3 }), roto: 7,
    };
    const S = marksSum(B, NOW);
    expect(S).toMatchObject({ up: 6, today: ['pushup'], ex: 'pushup', secs: false }); // (estrenar una marca no es superarse; cada ejercicio, una vez)
    expect(S.last).toMatchObject({ s: 1000 });
    expect(marksSum({ 'bars|hang||2|5x150': mark(75) }, NOW)).toMatchObject({ up: 0, today: [], ex: 'hang', secs: true });
    expect(marksSum(null, NOW)).toMatchObject({ up: 0, today: [], last: null });
  });
  it('la ruta de otro día ya no se puede batir: no se recuerda', () => {
    expect(marksSum({ 'trek|squat|dia|2|7x126': mark(900, { d: NOW - DAY, ld: NOW - DAY }) }, NOW).last).toBeNull();
    expect(marksSum({ 'trek|squat|dia|2|7x126': mark(900, { d: NOW - 1e3, ld: NOW - 1e3 }) }, NOW).last).not.toBeNull();
  });
});

describe('en palabras', () => {
  it('los números, con sus miles; colgado, en segundos', () => {
    expect([0, 999, 1000, 33170, 1234567].map(thou)).toEqual(['0', '999', '1.000', '33.170', '1.234.567']);
    expect(markNum(75, true)).toBe('75 s');
    expect(endTxt({ first: false, beat: false, near: true, got: 74, old: 75, secs: true, full: false })).toBe('A 1 segundo de tu marca');
  });
  it('en el menú, antes de jugar: tu marca y, si la última vez te quedaste cerca, cuánto faltó', () => {
    expect(menuTxt(null, false)).toBe('Aún sin marca: estrénala');
    expect(menuTxt(mark(33170), false)).toBe('Tu marca: 33.170 puntos');
    expect(menuTxt(mark(33170, { h: [33170, 33030], n: 2 }), false)).toBe('Tu marca: 33.170 · te faltaron 140');
    expect(menuTxt(mark(33170, { h: [33170, 20000], n: 2 }), false)).toBe('Tu marca: 33.170 puntos');
    expect(menuTxt(mark(33170, { h: [33170, 33170], n: 2 }), false)).toBe('Tu marca: 33.170 puntos');
    expect(menuTxt(mark(80, { h: [80, 74], n: 2 }), true)).toBe('Tu marca: 80 s · te faltaron 6 s');
    // (colgado, aguantada entera: más no se puede; al fallo, sí)
    expect(menuTxt(mark(75), true, true)).toBe('Tu marca: 75 s, entera. Prueba «Al fallo»');
  });
  it('la última ronda frente a tu marca, en Progreso: cerca, cuánto faltó; lejos, sin echarlo en cara', () => {
    expect(lastTxt(mark(1000, { h: [1000], n: 1 }), false)).toBe('Tu primera marca: a por ella');
    expect(lastTxt(mark(1000, { h: [900, 1000], n: 2, up: 1 }), false)).toBe('La última vez te superaste');
    expect(lastTxt(mark(1000, { h: [1000, 860], n: 2 }), false)).toBe('La última vez te quedaste a 140');
    expect(lastTxt(mark(1000, { h: [1000, 400], n: 2 }), false)).toBe('La última vez, 400');
  });
});
