// Las cortinillas (src/ui/cortinilla*.ts): cada ejercicio de cada modo —y cada variante que cambia cómo se hace— tiene la suya y su ficha del
// menú; dice lo que de verdad pide con los ajustes puestos (la puntería, los movimientos elegidos, el vuelo, la cuerda…) y los números de
// la ronda, como los cuenta el marcador.
import { SWORD_HANDS } from '../../src/combat/sword-logic.js';
import { existsSync, readdirSync } from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EX_DRAWN, EX_NAMES, exOk, MODE_EX } from '../../src/core/catalog.js';
import { SOON } from '../../src/core/rules.js';
import { markNow } from '../../src/core/mark-now.js';
import { MARK_KEY } from '../../src/core/marks.js';
import { initSettings, setSetting } from '../../src/core/settings.js';
import { settings } from '../../src/core/values.js';
import { CORT_H, CORT_W, cortCards, cortDraw, cortFacts, cortImage, cortSlot, cortTall, cortUrl, fichaUrl } from '../../src/ui/cortinilla.js';
import { cortArt, cortIn, cortNow, cortRound } from '../../src/ui/cortinilla-ahora.js';
import { CORT_KIND, cortOf, kindOf, TOUCH_MOVES, type Cort, type CortIn } from '../../src/ui/cortinilla-textos.js';
import { Mem } from './mem.js';

const BASE: CortIn = { mode: 'combat', exercise: 'squat', fire: 'hands', splHold: 3, supHold: 2, hangPit: 'pool', barRope: false, barPara: '', trekAuto: false, trekFly: false, flap: false, standFly: false, comboBase: 'stand', comboMoves: ['squat', 'jump'], comboSeq: true, absMoves: ['crunch', 'twist', 'knee'], flowLegs: true, perfRing: true };
const of = (o: Partial<CortIn>): Cort => cortOf({ ...BASE, ...o })!;
/** Los que tienen la suya: los que se juegan y los cuatro de la Travesía que la tienen hecha y no se ofrecen (`EX_DRAWN`). */
const DRAWN: Record<string, string[]> = Object.fromEntries(Object.entries(MODE_EX).map(([m, exs]) => [m, [...exs, ...(EX_DRAWN[m] ?? [])]]));
/** Todas: las de serie de cada ejercicio y las variantes. */
const ALL: Cort[] = [
  ...Object.entries(DRAWN).flatMap(([mode, exs]) => exs.map((exercise) => of({ mode, exercise }))),
  of({ mode: 'bars', exercise: 'row', barRope: true }), of({ mode: 'bars', exercise: 'row', barPara: 'sky' }), of({ mode: 'bars', exercise: 'hang', hangPit: 'vortex' }),
  of({ mode: 'trek', exercise: 'pushup', trekFly: true }), of({ mode: 'trek', exercise: 'pushup', trekFly: true, flap: true }), of({ mode: 'trek', exercise: 'pushup', trekAuto: true }), of({ mode: 'trek', exercise: 'lunge', trekAuto: true }),
  of({ mode: 'trek', exercise: 'squat', standFly: true }), of({ mode: 'trek', exercise: 'lunge', standFly: true }),
  of({ mode: 'touch', exercise: 'combo', comboBase: 'floor', comboMoves: ['push', 'plank', 'tap'] }), of({ mode: 'touch', exercise: 'combo', comboBase: 'abs', comboMoves: ['side'] }), of({ mode: 'flow', exercise: 'flowtai', flowLegs: false }),
];

describe('cada ejercicio tiene la suya', () => {
  it('su dibujo y su ficha del menú, en public/cortinillas', () => {
    let n = 0;
    for (const [mode, exs] of Object.entries(DRAWN))
      for (const exercise of exs) {
        const who = `${mode} · ${exercise}`, f = fichaUrl(mode, exercise, 'public/')!;
        expect(of({ mode, exercise }).art, who).toBe(`${mode}-${exercise}`); // (ninguno enseña la de otro)
        expect(existsSync(f), f).toBe(true);
        n++;
      }
    expect(n).toBe(39); // (35 que se juegan y los 4 guardados)
    for (const [mode, exs] of Object.entries(EX_DRAWN)) for (const x of exs) expect(exOk(mode, x), `${mode} · ${x}`).toBe(false); // (si se juega ya, sobra ahí)
    for (const c of ALL) expect(existsSync(cortUrl(c.art, 'public/')), c.art).toBe(true);
    expect(cortOf({ ...BASE, mode: 'arcs', exercise: 'curl' })).toBeNull(); // (un ejercicio que no está en ese modo)
    expect(fichaUrl('arcs', 'curl')).toBeNull();
  });
  it('en la carpeta no sobra ningún dibujo', () => {
    const arts = new Set(ALL.map((c) => c.art + '.webp'));
    expect(readdirSync('public/cortinillas').filter((f) => !['fichas', 'LEEME.md'].includes(f) && !arts.has(f))).toEqual([]);
    for (const k of Object.keys(CORT_KIND)) expect(arts.has(k + '.webp'), k).toBe(true);
  });
  it('cada una, con tantos momentos como viñetas, y todos con su gesto y lo que consigues, en corto', () => {
    for (const c of ALL) {
      const n = c.cards ? c.cards.length : c.kind === 'trio' ? 3 : 2;
      expect(c.steps.length, c.art).toBe(n);
      expect(cortCards(c.kind, n)).toHaveLength(n);
      expect(c.kind, c.art).toBe(kindOf(c.art));
      if (c.links) expect(c.links, c.art).toHaveLength(n - 1);
      for (const [a, b] of c.steps) {
        expect(a.length, `${c.art}: «${a}»`).toBeGreaterThan(2);
        expect(a.length, `${c.art}: «${a}»`).toBeLessThanOrEqual(18);
        expect(b.length, `${c.art}: «${b}»`).toBeGreaterThan(3);
        expect(b.length, `${c.art}: «${b}»`).toBeLessThanOrEqual(38);
      }
      expect((c.tip ?? '').length, c.art).toBeLessThanOrEqual(64);
      expect(JSON.stringify(c)).not.toMatch(/undefined|NaN/);
    }
  });
});

describe('dice lo que hay puesto', () => {
  it('en las flexiones, el aro del suelo si está puesto; si no, cómo se esquiva', () => {
    expect(of({ exercise: 'pushup' }).tip).toContain('aro');
    expect(of({ exercise: 'pushup', perfRing: false }).tip).not.toContain('aro');
  });
  it('cómo sale el rayo: sacudiendo la mano, con la mirada, solo, con el gatillo, a puñetazos o con la espada', () => {
    const two = (fire: CortIn['fire'], exercise = 'squat'): string => of({ exercise, fire }).steps[1][1];
    expect(two('hands')).toBe('Sacude la mano: sale el rayo');
    expect(two('gaze')).toBe('El rayo va a donde miras');
    expect(two('auto')).toBe('El rayo sale solo');
    expect(two('pistol')).toBe('Dispara con el gatillo');
    expect(two('fists')).toBe('Golpea con el puño cargado');
    expect(two('sword')).toBe('Corta con un tajo');
    expect(two('hands', 'curl')).toBe('El rayo va a donde miras'); // (con las manos ocupadas no se lanza)
    expect(of({ fire: 'fists' }).steps[0][1]).toBe('Cargas los puños');
  });
  it('los segundos de la plancha lateral y del superman son los tuyos', () => {
    expect(of({ exercise: 'splank', splHold: 4.5 }).steps[1][1]).toBe('Cada 4,5 s, un disparo');
    expect(of({ exercise: 'superman', supHold: 3 }).steps[0][1]).toBe('3 s: la bola se llena');
  });
  it('en Barras: el charco o el remolino, y el remo de las pompas, la cuerda o el parapente', () => {
    expect(of({ mode: 'bars', exercise: 'hang' }).steps[1][1]).toBe('Lejos de los tentáculos');
    expect(of({ mode: 'bars', exercise: 'hang', hangPit: 'vortex' }).art).toBe('bars-hang-remolino');
    expect(of({ mode: 'bars', exercise: 'row', barRope: true }).art).toBe('bars-row-cuerda');
    expect(of({ mode: 'bars', exercise: 'row', barRope: true, barPara: 'madrid' }).art).toBe('bars-row-parapente'); // (el parapente manda)
  });
  it('en la Travesía: a pie, con el avance solo o volando', () => {
    expect(of({ mode: 'trek' }).steps.map((s) => s[0])).toEqual(['Baja', 'Sube', 'Salta']);
    expect(of({ mode: 'trek', exercise: 'pushup', trekAuto: true }).steps[1][1]).toBe('El camino viene solo');
    expect(of({ mode: 'trek', trekAuto: true }).steps[1][1]).toBe('Cada una te empuja'); // (de pie, en sentadilla, no lo hay)
    expect(of({ mode: 'trek', exercise: 'pushup', trekFly: true, flap: true }).steps[1]).toEqual(['Haz una flexión', 'Un aletazo: subes']);
    expect(of({ mode: 'trek', exercise: 'lunge', standFly: true }).steps[2][0]).toBe('Tronco a un lado');
  });
  it('pasos seguidos, con su flecha; lo que puede venir, con «o»', () => {
    expect(of({}).links).toBeUndefined();
    expect(of({ mode: 'arcs' }).links).toEqual(['o', 'o']);
    expect(of({ mode: 'touch', exercise: 'slam' }).links).toEqual(['o', 'o']);
    expect(of({ mode: 'trek' }).links).toEqual(['>', '+']);
  });
  it('en Toques, solo los movimientos elegidos y en su orden', () => {
    const c = of({ mode: 'touch', exercise: 'combo' });
    expect(c.steps.map((s) => s[0])).toEqual(['Baja', 'Salta']);
    expect(c.cards).toEqual([0, 2]);
    expect(c.links).toEqual(['>']);
    expect(of({ mode: 'touch', exercise: 'combo', comboSeq: false }).links).toEqual(['o']); // (al azar)
    const many = of({ mode: 'touch', exercise: 'combo', comboMoves: ['squat', 'lunge', 'jump', 'punch', 'reach'] });
    expect(many.steps).toHaveLength(3);
    expect(many.tip).toBe('Y también: golpea · estírate');
    expect(of({ mode: 'touch', exercise: 'combo', comboMoves: [] }).steps).toHaveLength(1); // (sin ninguno, no se rompe)
    expect(of({ mode: 'touch', exercise: 'abs', absMoves: ['side'] }).steps).toEqual([['Inclínate', 'Al diamante del lado']]);
    expect(of({ mode: 'touch', exercise: 'combo', comboMoves: ['punch'], fire: 'sword' }).steps[0]).toEqual(['Corta', 'Con la espada']);
  });
});

describe('las hojas de movimientos', () => {
  it('cada movimiento, en su viñeta, sin pisarse ni salirse', () => {
    for (const { moves } of Object.values(TOUCH_MOVES)) {
      const at = moves.map((_, i) => cortSlot(i));
      for (const b of at) {
        expect(b.y).toBeGreaterThanOrEqual(CORT_H);
        expect(b.x + b.w).toBeLessThanOrEqual(CORT_W);
        expect(b.y + b.h).toBeLessThanOrEqual(cortTall(moves.length));
      }
      expect(new Set(at.map((b) => `${b.x}|${b.y}`)).size).toBe(moves.length);
    }
  });
  it('con menos de tres, centradas', () => {
    for (const n of [1, 2, 3]) {
      const B = cortCards('trio', n), a = B[0], z = B[n - 1];
      expect(a.x).toBeCloseTo(CORT_W - (z.x + z.w), 5);
    }
  });
});

describe('la imagen', () => {
  it('mientras llega, undefined; cargada, ella; si falla, null, y pasado un rato se vuelve a pedir', () => {
    const made: { complete: boolean; naturalWidth: number; src: string }[] = [];
    vi.stubGlobal('Image', class { complete = false; naturalWidth = 0; src = ''; constructor() { made.push(this); } });
    expect(cortImage('a', 0)).toBeUndefined();
    expect(cortImage('a', 10)).toBeUndefined();
    expect(made).toHaveLength(1); // (se pide una sola vez)
    made[0].complete = true; // (sin tamaño: no ha llegado)
    expect(cortImage('a', 5000)).toBeNull();
    expect(cortImage('a', 20000)).toBeUndefined();
    expect(made).toHaveLength(2);
    Object.assign(made[1], { complete: true, naturalWidth: 1600 });
    expect(cortImage('a', 90000)).toBe(made[1]);
    for (const u of ['b', 'c', 'd']) cortImage(u, 90000); // (solo se guardan tres)
    cortImage('a', 90001);
    expect(made).toHaveLength(6);
    vi.unstubAllGlobals();
  });
});

describe('los números de la ronda', () => {
  const R = { parts: 'Oleadas', waves: 5, toFail: false, unit: 'Repeticiones', need: (i: number): number => 10 + 2 * i, lives: 3 };
  it('oleadas, lo que pide cada una y vidas', () => {
    expect(cortFacts(R)).toEqual([['Oleadas', '5'], ['Repeticiones', '10 a 18'], ['Vidas', '3']]);
    expect(cortFacts({ ...R, waves: 1 })[1]).toEqual(['Repeticiones', '10']);
    expect(cortFacts({ ...R, waves: 0, lives: 0 })).toEqual([['Oleadas', 'SIN FIN'], ['Repeticiones', '10, 12…'], ['Vidas', '∞']]);
    expect(cortFacts({ ...R, waves: 0, toFail: true })[0]).toEqual(['Oleadas', 'AL FALLO']);
    expect(cortFacts({ ...R, unit: '', lives: null })).toEqual([['Oleadas', '5']]);
    expect(cortFacts({ ...R, free: 'Sin oleadas' })).toEqual([['Sin oleadas', 'A TU RITMO']]);
  });
});

describe('con los ajustes de verdad', () => {
  const put = (o: Record<string, string | number>): void => {
    for (const [k, v] of Object.entries(o)) setSetting(k, v);
  };
  beforeEach(() => {
    vi.stubGlobal('localStorage', new Mem());
    initSettings();
  });
  afterAll(() => vi.unstubAllGlobals());
  it('en todos los modos y ejercicios sale algo que se puede pintar, con el nombre del ejercicio y su color', () => {
    const texts: string[] = [];
    // (un lienzo de mentira: cada letra ocupa media altura)
    const c = new Proxy({ font: '' } as Record<string, unknown>, {
      get: (o, k) => (k === 'measureText' ? (t: string) => ({ width: t.length * 0.5 * parseFloat(/([\d.]+)px/.exec(String(o.font))?.[1] ?? '10') }) : k === 'fillText' ? (t: string) => texts.push(t) : k in o ? o[k as string] : () => {}),
      set: (o, k, v) => ((o[k as string] = v), true),
    }) as unknown as CanvasRenderingContext2D;
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => c }) });
    for (const [mode, exs] of Object.entries(MODE_EX))
      for (const exercise of exs) {
        put({ mode, exercise });
        expect(settings.exercise).toBe(exercise);
        const T = cortNow()!;
        expect(T.cort.art).toBe(cortArt());
        texts.length = 0;
        cortDraw(c, CORT_W, CORT_H, {} as CanvasImageSource, T);
        expect(texts).toContain(EX_NAMES[exercise].toUpperCase());
        for (const [a, b] of T.cort.steps) expect(texts).toEqual(expect.arrayContaining([a.toUpperCase(), b]));
        for (const f of T.facts) expect(texts).toEqual(expect.arrayContaining(f));
        expect(texts.join(' ')).not.toMatch(/undefined|NaN/);
      }
  });
  it('tu marca en esa ronda, la que hay que batir; sin ella, o con la carrera apagada, nada', () => {
    put({ mode: 'combat', exercise: 'pushup' });
    expect(cortNow()!.mark).toBe('');
    const mark = (s: number): void => localStorage.setItem(MARK_KEY, JSON.stringify({ [markNow()!.id]: { s, d: 1, t: [], n: 1, up: 0, h: [s], ld: 1 } }));
    mark(33170);
    expect(cortNow()!.mark).toBe('33.170');
    put({ ghost: 0 });
    expect(cortNow()!.mark).toBe('');
    put({ ghost: 1, mode: 'flow', exercise: 'flowtai' });
    expect(cortNow()!.mark).toBe('');
    // (colgado, los segundos; aguantada entera, ya no hay nada que batir)
    put({ mode: 'bars', exercise: 'hang', waves: 3, hangTime: 20, hangInc: 5, toFail: 0 });
    mark(60);
    expect(cortNow()!.mark).toBe('60 s');
    mark(75);
    expect(cortNow()!.mark).toBe('');
  });
  it('la puntería y las armas', () => {
    put({ mode: 'combat', exercise: 'squat', aim: 'hands' });
    expect(cortIn().fire).toBe('hands');
    put({ aim: 'gaze' });
    expect(cortIn().fire).toBe('gaze');
    put({ aim: 'auto' });
    expect(cortIn().fire).toBe('auto');
    // (las pistolas están aplazadas, `SOON`: guardadas de antes no cuentan, y la cortinilla dice cómo sale el rayo de verdad)
    put({ aim: 'hands', pistol: 1 });
    expect(cortIn().fire).toBe(SOON.pistol ? 'hands' : 'pistol');
    // (espadas elegidas, pero con las manos desnudas: se juega con el rayo, y la cortinilla lo dice)
    put({ pistol: 0, sword: 'two', foesFly: '' });
    expect(cortIn().fire).toBe('hands');
    SWORD_HANDS.see('left', true, false);
    SWORD_HANDS.see('right', true, false);
    expect(cortIn().fire).toBe('sword');
  });
  it('colgado, los segundos; en la Travesía, los metros hasta el cofre; en la cuerda, los suyos', () => {
    put({ mode: 'bars', exercise: 'hang', toFail: 0, waves: 3, hangTime: 20, hangInc: 5 });
    expect(cortFacts(cortRound()).slice(0, 2)).toEqual([['Oleadas', '3'], ['Segundos', '20 a 30']]);
    put({ exercise: 'row', waves: 3, repsWave: 10, repsInc: 5, barPara: '', barRope: 1, toFail: 0 });
    expect(cortFacts(cortRound())[1]).toEqual(['Metros', '17 a 34']);
    put({ barPara: 'sky' });
    expect(cortFacts(cortRound())[1]).toEqual(['Remos', '10 a 20']);
    put({ mode: 'trek', exercise: 'squat', toFail: 0, waves: 5, repsWave: 10, repsInc: 2, standFly: 0 });
    expect(cortFacts(cortRound())).toEqual([['Tramos', '5'], ['Metros', '47 a 85']]);
    put({ standFly: 1 });
    expect(cortArt()).toBe('trek-squat'); // (sin mapa puesto no se vuela de pie)
  });
});
