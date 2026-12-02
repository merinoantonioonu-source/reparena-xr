// El asistente de calibración de los mandos del vuelo (src/core/move-cal.ts) y sus movimientos: en plancha (plank-cal.ts),
// de pie (stand-cal.ts) y en el parapente (para-cal.ts). Y lo que cambia en el vuelo: la explosiva que se aprende (burst.ts),
// el freno aguantado y la subida brusca de verdad (fly.ts, map-route.ts).
import { describe, expect, it } from 'vitest';
import { CAL_DO_MAX, MoveCal, type CalEv, type CalMove, type StandCal } from '../../src/core/move-cal';
import { plankDraft, plankMoves, type PlankSig } from '../../src/modes/trek/plat/plank-cal';
import { standMoves, tuneStand, type StandSig } from '../../src/modes/trek/map/stand-cal';
import { paraMoves, type ParaSig } from '../../src/modes/bars/para-cal';
import { STAND, StandPilot } from '../../src/modes/trek/map/stand-pilot';
import { UpBurst } from '../../src/modes/trek/plat/burst';
import { BodyMoves, FLY_POP, moveCfg } from '../../src/modes/trek/plat/moves';
import { FLY, flyIn, Glider } from '../../src/modes/trek/plat/fly';
import { cityOf, MAP, MapFlight } from '../../src/modes/trek/map/map-route';

const DT = 1 / 72;

/** Lleva un movimiento con una lectura que cambia con el tiempo; devuelve los textos de lo contado. */
function drive<S>(m: CalMove<S>, secs: number, at: (t: number) => S): string[] {
  const out: string[] = [];
  for (let t = 0; t < secs; t += DT) {
    const c = m.feed(DT, at(t));
    if (c) out.push(c);
  }
  return out;
}

describe('el motor del asistente', () => {
  // (un movimiento de juguete: hecho cuando la lectura pasa de 1)
  const toy = (): CalMove<number> & { fits: number } => {
    let done = false;
    return {
      text: 'Pasa de 1',
      fits: 0,
      begin() {
        done = false;
      },
      feed(_dt, s) {
        if (s > 1 && !done) {
          done = true;
          return '✓';
        }
        return null;
      },
      ready: () => done,
      fit() {
        this.fits++;
        return { text: 'hecho', ok: done };
      },
    };
  };
  const run = (C: MoveCal<number>, secs: number, s: number): CalEv[] => {
    const out: CalEv[] = [];
    for (let t = 0; t < secs; t += DT) {
      const e = C.update(DT, s);
      if (e) out.push(e);
    }
    return out;
  };
  it('dice el paso, lo cuenta, pregunta Bien o Repetir; Repetir mide otra vez; al acabar, el vuelo de prueba y la pregunta final', () => {
    const C = new MoveCal<number>(), a = toy(), b = toy();
    C.begin([a, b]);
    expect(run(C, 0.1, 0)[0]).toMatchObject({ t: 'say', text: 'Pasa de 1', n: 1, of: 2 });
    const e = run(C, 0.1, 2);
    expect(e.some((x) => x?.t === 'ask' && x.keys.join() === 'ok,again')).toBe(true);
    expect(C.measuring).toBe(true);
    // Repetir: otra vez el mismo paso, desde cero
    C.press('again');
    expect(run(C, 0.1, 0).map((x) => x?.t)).toEqual(['close', 'say']);
    run(C, 0.1, 2);
    C.press('ok');
    run(C, 1.5, 0);
    expect(C.i).toBe(1);
    run(C, 0.1, 2);
    C.press('ok');
    // el vuelo de prueba: hasta «Ya está»
    const t = run(C, 1.5, 0);
    expect(t.some((x) => x?.t === 'test')).toBe(true);
    expect(C.testing && !C.measuring).toBe(true);
    C.press('ok'); // (no es una tecla de la prueba: no cuenta)
    expect(run(C, 0.2, 0).length).toBe(0);
    C.press('done');
    expect(run(C, 0.1, 0)[0]).toMatchObject({ t: 'ask', keys: ['save', 'restart'] });
    // otra vez desde el principio, y luego guardado
    C.press('restart');
    run(C, 0.1, 0);
    expect(C.i).toBe(0);
    C.stop();
    C.begin([a]);
    run(C, 0.1, 2);
    C.press('ok');
    run(C, 1.5, 0);
    C.press('done');
    run(C, 0.1, 0);
    C.press('save');
    expect(run(C, 0.1, 0)).toEqual([{ t: 'end', saved: true }]);
    expect(C.active).toBe(false);
  });
  it('si no lo haces, pregunta igual pasado un rato (Repetir o Saltar); Saltar, al siguiente', () => {
    const C = new MoveCal<number>();
    C.begin([toy(), toy()]);
    const e = run(C, CAL_DO_MAX + 0.5, 0).filter((x) => x?.t === 'ask');
    expect(e[0]).toMatchObject({ title: 'No lo he notado bien', keys: ['again', 'skip'] });
    C.press('skip');
    run(C, 1.5, 0);
    expect(C.i).toBe(1);
  });
});

describe('en plancha', () => {
  const sig = (o: Partial<PlankSig> = {}): PlankSig => ({ side: 0, down: 0, vy: 0, back: 0, fwdV: 0, ...o });
  // (una subida de la cabeza a `peak` m/s, en forma de campana, de `dur` s; y luego quieta)
  const rise = (peak: number, dur: number) => (t: number): PlankSig => sig({ vy: t < dur ? peak * Math.sin((Math.PI * t) / dur) : t < dur + 0.3 ? -0.1 : 0 });
  it('escorarte pone «Vuelo: recorrido de lado» con lo que te escoras; bajar el pecho, «para bajar»', () => {
    const D = plankDraft(undefined), [side, down] = plankMoves(D, false);
    side.begin();
    drive(side, 3, (t) => sig({ side: t < 0.7 ? 0.12 : t < 1.4 ? 0 : t < 2.1 ? -0.1 : 0 }));
    expect(side.ready()).toBe(true);
    expect(side.fit().ok).toBe(true);
    expect(D.set.flySide).toBe(10); // (11 cm de media, al 90 %)
    down.begin();
    drive(down, 4, (t) => sig({ down: Math.max(0, 0.16 * Math.sin((Math.PI * t) / 1)) }));
    expect(down.ready()).toBe(true);
    down.fit();
    expect(D.set.flyDown).toBe(14);
    // (sobre el mapa no hay «para bajar»)
    expect(plankMoves(plankDraft(undefined), true).length).toBe(5);
  });
  it('las explosivas se comparan con tus normales: la subida brusca, entre medias; si van igual, hay que repetir', () => {
    const D = plankDraft(undefined), [, , normal, pop] = plankMoves(D, false);
    normal.begin();
    for (let i = 0; i < 3; i++) drive(normal, 1.3, rise(0.25 + i * 0.02, 0.8));
    expect(normal.ready()).toBe(true);
    normal.fit();
    expect(D.cal.upTyp).toBeCloseTo(0.27, 1);
    pop.begin();
    drive(pop, 0.6, rise(0.7, 0.2));
    drive(pop, 0.6, rise(0.8, 0.2));
    expect(pop.ready()).toBe(true);
    const r = pop.fit();
    expect(r.ok).toBe(true);
    expect(D.cal.popNeed!).toBeGreaterThan(0.29);
    expect(D.cal.popNeed!).toBeLessThan(0.7);
    // (unas «explosivas» como las normales: no valen)
    pop.begin();
    drive(pop, 1.3, rise(0.3, 0.8));
    drive(pop, 1.3, rise(0.3, 0.8));
    expect(pop.fit().ok).toBe(false);
  });
  it('el impulso: lo que echas la cabeza adelante; el retroceso para cogerlo hace que el freno pida aguantar más', () => {
    const D = plankDraft(undefined), m = plankMoves(D, false), kick = m[4], brake = m[5];
    kick.begin();
    // (0,6 s atrás para coger impulso y un empujón de 10 cm)
    for (let i = 0; i < 2; i++) drive(kick, 1.2, (t) => sig({ back: t < 0.6 ? 0.04 : 0, fwdV: t > 0.6 && t < 0.8 ? 0.5 : 0 }));
    expect(kick.ready()).toBe(true);
    expect(kick.fit().ok).toBe(true);
    expect(D.cal.kickV).toBeCloseTo(0.3, 1);
    expect(D.cal.kickD!).toBeGreaterThan(0.04);
    brake.begin();
    for (let i = 0; i < 2; i++) drive(brake, 2.6, (t) => sig({ back: t < 2 ? 0.06 : 0 }));
    expect(brake.ready()).toBe(true);
    brake.fit();
    expect(D.cal.brakeOn).toBeCloseTo(0.036, 2);
    expect(D.cal.brakeHold!).toBeGreaterThanOrEqual(0.6 * 1.4);
  });
});

describe('de pie', () => {
  const sig = (o: Partial<StandSig> = {}): StandSig => ({ dx: 0, dz: 0, r: 1, up: 0, vy: 0, ...o });
  it('de esquiador y agachado ponen las posturas a medio camino; las zancadas, el viraje, la marcha y el freno', () => {
    const c: StandCal = {}, m = standMoves(c, false);
    expect(m.length).toBe(7);
    const [ski, low, right, left, fwd, back, jump] = m;
    ski.begin();
    drive(ski, 2, () => sig({ r: 0.74 }));
    ski.fit();
    low.begin();
    drive(low, 2, () => sig({ r: 0.55 }));
    low.fit();
    expect(c).toMatchObject({ ski: 0.74, low: 0.55 });
    right.begin();
    drive(right, 2, (t) => sig({ dx: t > 0.5 && t < 1.3 ? 0.4 : 0 }));
    right.fit();
    left.begin();
    drive(left, 2, (t) => sig({ dx: t > 0.5 && t < 1.3 ? -0.3 : 0 }));
    left.fit();
    expect(c.side).toBeCloseTo(0.35, 2);
    fwd.begin();
    for (let i = 0; i < 2; i++) drive(fwd, 1.6, (t) => sig({ dz: t > 0.5 && t < 1.1 ? 0.35 : 0 }));
    fwd.fit();
    back.begin();
    for (let i = 0; i < 2; i++) drive(back, 1.6, (t) => sig({ dz: t > 0.5 && t < 1.1 ? -0.3 : 0 }));
    back.fit();
    jump.begin();
    for (let i = 0; i < 2; i++) drive(jump, 1, (t) => sig({ up: t > 0.2 && t < 0.5 ? 0.1 : 0 }));
    jump.fit();
    const K = { ...STAND };
    tuneStand(K, c, STAND);
    expect(K.upIn).toBeCloseTo(0.74 + 0.55 * 0.26, 3);
    expect(K.downIn).toBeCloseTo(0.645, 3);
    expect(K.downOut).toBeLessThan(0.74);
    expect(K.upOut).toBeGreaterThan(0.74);
    expect(K.sideFull).toBeCloseTo(0.315, 3);
    expect(K.fwdNeed).toBeCloseTo(0.245, 3);
    expect(K.backNeed).toBeCloseTo(0.21, 3);
    expect(K.jumpH).toBeCloseTo(0.05, 3);
    // (empezar de esquiador y ponerse de pie no es un salto: solo cuenta subir por encima de tu altura de pie y volver)
    const c2: StandCal = {}, j2 = standMoves(c2, false)[6];
    j2.begin();
    drive(j2, 1.5, (t) => sig({ up: t < 0.5 ? -0.45 : 0 }));
    expect(j2.ready()).toBe(false);
    drive(j2, 1, (t) => sig({ up: t > 0.2 && t < 0.5 ? 0.1 : 0, vy: t > 0.2 && t < 0.3 ? 0.8 : 0 }));
    expect(j2.ready()).toBe(false); // (uno de dos)
    // (en zancada: el tronco, sin la zancada atrás)
    expect(standMoves({}, true).length).toBe(6);
  });
  it('lo medido manda en el vuelo: de esquiador en tu postura vuelas recto', () => {
    const P = new StandPilot();
    P.reset(0, 0, 0, -1, 1.7);
    tuneStand(P.k, { ski: 0.8, low: 0.6 }, STAND);
    // (al 80 % de tu altura: con los números de serie, de pie y subiendo; con los tuyos, de esquiador)
    for (let i = 0; i < 72; i++) P.step(DT, 0, 1.7 * 0.8, 0, true, false, 0.2);
    expect(P.pose).toBe('ski');
  });
});

describe('en el parapente', () => {
  const sig = (o: Partial<ParaSig> = {}): ParaSig => ({ rep: false, dur: 0, up: 0, rise: 0, side: 0, ...o });
  it('remos normales y explosivos: explosivo, entre medias; el viraje, el freno y el picado, con lo tuyo', () => {
    const c = {}, m = paraMoves(c, true);
    expect(m.length).toBe(6);
    const [rows, fast, right, left, hold, drop] = m;
    rows.begin();
    for (const d of [0.55, 0.6, 0.5]) rows.feed(DT, sig({ rep: true, dur: d }));
    rows.fit();
    fast.begin();
    for (const d of [0.24, 0.28]) fast.feed(DT, sig({ rep: true, dur: d }));
    expect(fast.fit().ok).toBe(true);
    expect((c as { rowTyp: number }).rowTyp).toBeCloseTo(0.55, 5);
    expect((c as { fastNeed: number }).fastNeed).toBeCloseTo(0.28 + 0.4 * (0.5 - 0.28), 3);
    right.begin();
    drive(right, 2, (t) => sig({ side: t < 1 ? 0.1 : 0 }));
    right.fit();
    left.begin();
    drive(left, 2, (t) => sig({ side: t < 1 ? -0.08 : 0 }));
    left.fit();
    expect((c as { sideFull: number }).sideFull).toBeCloseTo(0.081, 3);
    hold.begin();
    drive(hold, 2, () => sig({ up: 1 }));
    hold.fit();
    expect((c as { brakeUp: number }).brakeUp).toBeCloseTo(0.9, 3);
    drop.begin();
    for (let i = 0; i < 2; i++) drive(drop, 1, (t) => sig({ rise: t < 0.5 ? 0.9 : t < 0.75 ? 0.9 - (t - 0.5) * 4 : 0 }));
    expect(drop.fit().ok).toBe(true);
    // (sin combate, sin picado)
    expect(paraMoves({}, false).length).toBe(5);
  });
  it('unos explosivos como los normales no valen: hay que repetir', () => {
    const c = {}, [rows, fast] = paraMoves(c, false);
    rows.begin();
    for (const d of [0.5, 0.5, 0.5]) rows.feed(DT, sig({ rep: true, dur: d }));
    rows.fit();
    fast.begin();
    for (const d of [0.45, 0.45]) fast.feed(DT, sig({ rep: true, dur: d }));
    expect(fast.fit().ok).toBe(false);
  });
});

describe('la explosiva se aprende de tus flexiones (o la mide el asistente)', () => {
  it('pide bastante más que tus subidas normales, desde donde empiece', () => {
    const B = new UpBurst(0.34, 1.6, 0.25, 0.08);
    const up = (peak: number): boolean => {
      let hit = false;
      for (let t = 0; t < 0.9; t += DT) hit = B.step(t < 0.6 ? peak * Math.sin((Math.PI * t) / 0.6) : -0.1) || hit;
      return hit;
    };
    for (let i = 0; i < 6; i++) expect(up(0.22)).toBe(false);
    expect(B.need).toBeCloseTo(0.364, 2); // (lo aprendido, ×1,6)
    expect(up(0.5)).toBe(true);
    // (medida por el asistente: lo que diga)
    B.tune(0.3, 0.6);
    expect(up(0.5)).toBe(false);
    expect(up(0.65)).toBe(true);
  });
  it('volando, una flexión de golpe desde la mitad es la explosiva aunque no estires del todo', () => {
    const M = new BodyMoves(), cfg = moveCfg(() => 0);
    M.prone = M.fly = true;
    M.reset(0.45, 0);
    let y = 0.45 - 0.065, hit = false;
    for (let i = 0; i < 72; i++) M.update(DT, { x: 0, y, z: 0 }, cfg);
    // (de la mitad a 6 cm de arriba en 0,12 s)
    for (let t = 0; t < 0.12; t += DT) {
      y += (0.059 / 0.12) * DT;
      M.update(DT, { x: 0, y, z: 0 }, cfg);
      hit = hit || M.takeoff;
    }
    expect(0.45 - y).toBeLessThan(FLY_POP.top);
    expect(hit).toBe(true);
  });
});

describe('el freno y la subida brusca en plancha', () => {
  it('frenar pide aguantar atrás casi un segundo; tras un impulso, el retroceso no frena', () => {
    const G = new Glider(), I = flyIn();
    I.model = 'mid';
    G.reset(FLY.alt0);
    const go = (secs: number, back: number): void => {
      for (let t = 0; t < secs; t += DT) {
        I.back = back;
        I.down = I.depth / 2;
        G.step(DT, I);
      }
    };
    go(0.5, 0.1);
    expect(G.braking).toBe(false); // (medio segundo atrás para coger impulso: no frena)
    go(0.4, 0.1);
    expect(G.braking).toBe(true);
    go(0.5, 0);
    G.kicked();
    go(0.5, 0.1);
    expect(G.braking).toBe(false);
  });
  it('la explosiva con media flexión sube unos metros de verdad', () => {
    const G = new Glider(), I = flyIn();
    I.model = 'mid';
    G.reset(FLY.alt0);
    I.down = I.depth / 2;
    for (let t = 0; t < 1; t += DT) G.step(DT, I);
    const a0 = G.alt;
    I.flap = true;
    G.step(DT, I);
    I.flap = false;
    for (let t = 0; t < 1; t += DT) G.step(DT, I);
    expect(G.alt - a0).toBeGreaterThan(FLY.jolt * 0.9);
  });
  it('sobre el mapa, frenar también pide aguantar atrás (el retroceso para coger impulso no frena)', () => {
    const F = new MapFlight(cityOf('nyc')!);
    const IN = (lean: number) => ({ live: true, steer: 0, head: 0.38, ref: 0.45, lean, kick: false });
    F.gear = 3;
    for (let t = 0; t < 0.5; t += DT) F.step(DT, IN(-0.15));
    expect(F.gear).toBe(3);
    for (let t = 0; t < 1; t += DT) F.step(DT, IN(-0.15));
    expect(F.gear).toBeLessThan(3);
    expect(MAP.brakeHold).toBeGreaterThan(0.5);
  });
});

describe('el asistente en la Travesía de pie sobre el mapa', () => {
  it('sale solo la primera vez, al alcance de la mano; de esquiador, mide tu postura', async () => {
    const { Sim, course, piece: mk } = await import('./plat-sim');
    const s = new Sim({ standFly: 1 });
    s.env.ex = 'squat';
    s.r.mapMode = true;
    s.load(course([mk(1, 'chest', 300, 0)]));
    s.env.calibRef = s.head.y = 1.7;
    s.env.state = 'ready';
    s.r.calibrate(1.7, 0, 0);
    s.until(() => false, 72 * 1.5);
    expect(s.r.coaching).toBe(true);
    expect(s.r.calHold).toBe(true); // (midiendo: el vuelo, quieto)
    expect(s.of('say').some((e) => e.text.startsWith('Paso 1 de 7 · Ponte de esquiador'))).toBe(true);
    s.head.y = 1.7 * 0.72;
    expect(s.until(() => s.of('coachAsk').length > 0, 72 * 3)).toBe(true);
    expect(s.of('coachAsk')[0]).toMatchObject({ title: '¿Está bien?', at: 'near' });
    expect(s.of('coachAsk')[0].text).toContain('72 %');
    // (a medias no cuenta como hecho: no se guarda nada hasta acabarlo; si se corta, vuelve a salir)
    expect(s.of('store').some((e) => e.key === 'reparenaxr-movecal')).toBe(false);
  });
});

describe('el asistente, hecho solo al guardarlo', () => {
  it('a medias (o solo marcado como visto) vuelve a salir; acabado y guardado, no', async () => {
    const { calDone } = await import('../../src/core/move-cal');
    expect(calDone({}, 'para')).toBe(false);
    expect(calDone({ seen: { para: true } }, 'para')).toBe(false);
    expect(calDone({ seen: { para: true }, para: { rowTyp: 0.5 } as never }, 'para')).toBe(true);
    expect(calDone({ seen: { para: true }, para: {} as never }, 'stand')).toBe(false);
  });
});
