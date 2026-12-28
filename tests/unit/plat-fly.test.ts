// El vuelo de la Travesía (src/modes/trek/plat/fly.ts y su juicio en el corredor): el planeador responde al cuerpo
// (escorarse, picar, aletear, frenar en pica, la tabla) y los retos del aire se pasan como se espera.
import { describe, expect, it } from 'vitest';
import { boardSide, boardTilt, fastK, FLY, FlyBody, flyIn, flyModel, Glider, HandLine, sideTarget, type FlyIn } from '../../src/modes/trek/plat/fly.js';
import { FLY_KINDS, FLY_V, type PieceKind } from '../../src/modes/trek/plat/types.js';
import { course, DT, piece as mk, Sim } from './plat-sim.js';

const IN = (o: Partial<FlyIn> = {}): FlyIn => ({ ...flyIn(), ...o });
const run = (g: Glider, secs: number, I: FlyIn | ((t: number) => FlyIn)): void => {
  for (let t = 0; t < secs; t += DT) g.step(DT, typeof I === 'function' ? I(t) : I);
};
/** Una flexión de `d` m en `dur` s (la cabeza baja y vuelve; al acabar, la repetición). */
const pushups = (g: Glider, n: number, base: Partial<FlyIn>, d = 0.11, dur = 1.3): number[] => {
  const alts: number[] = [];
  for (let i = 0; i < n; i++) {
    let t = 0;
    for (; t < dur; t += DT) g.step(DT, IN({ ...base, down: d * Math.sin((Math.PI * t) / dur), sinceRep: t + 0.3 }));
    g.step(DT, IN({ ...base, rep: 1, sinceRep: 0 }));
    alts.push(g.alt);
  }
  return alts;
};

describe('el lado, como sobre el mapa: lo que te escoras es lo deprisa que vas de lado', () => {
  it('la zona muerta no mueve; cerca del centro, suave (no hipersensible); el recorrido entero, el tope; y el ajuste lo cambia', () => {
    expect(sideTarget(0.02, FLY.sideRange)).toBe(0);
    // (a medio recorrido, menos de medio lado: suave cerca del centro)
    expect(sideTarget(FLY.sideRange / 2, FLY.sideRange)).toBeLessThan(FLY.uMax / 2);
    expect(sideTarget(FLY.sideRange / 2, FLY.sideRange)).toBeGreaterThan(0.3);
    expect(sideTarget(-0.4, FLY.sideRange)).toBeCloseTo(-FLY.uMax, 6);
    // (más recorrido en el ajuste, menos sensible)
    expect(sideTarget(0.06, 0.25)).toBeLessThan(sideTarget(0.06, 0.12));
    // (la velocidad de lado: la que pide la escora, en proporción a lo que pedía antes de posición)
    const g = new Glider();
    run(g, 1, IN({ side: 0.08 }));
    expect(g.vU).toBeCloseTo((sideTarget(0.08, FLY.sideRange) / FLY.uMax) * FLY.slideV, 1);
  });
  it('una escora pequeña, un desliz lento; al volver al centro te quedas donde estás (no vuelves ni te vas al otro lado)', () => {
    const g = new Glider();
    run(g, 1, IN({ side: 0.05 }));
    // (5 cm de escora: medio metro en un segundo como mucho; antes, de golpe a su sitio)
    expect(g.u).toBeGreaterThan(0.02);
    expect(g.u).toBeLessThan(0.5);
    run(g, 1.5, IN({ side: 0.12 }));
    const u1 = g.u;
    let min = Infinity;
    run(g, 3, () => ((min = Math.min(min, g.u)), IN({ side: 0 })));
    // (sigue un pelo, con la inercia, y se queda)
    expect(g.u).toBeGreaterThanOrEqual(u1);
    expect(g.u - u1).toBeLessThan(0.5);
    expect(min).toBeGreaterThan(u1 - 0.01);
    expect(Math.abs(g.vU)).toBeLessThan(0.01);
    // (escorado del todo, hasta el borde y no más)
    run(g, 6, IN({ side: 0.3 }));
    expect(g.u).toBeCloseTo(FLY.uMax, 6);
  });
  it('al calibrar recolocado, el centro es el de después (0, 0, mirando a −Z), no donde estaba la cabeza (caja negra del usuario)', () => {
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    // (antes de recolocar: la cabeza a 2,2 m y el cuerpo girado; el mundo aún no se ha deslizado)
    Object.assign(s.env.head, { x: 2.2, z: -0.7, yaw: 0.8 });
    s.r.calibrate(0.45, 0, 0, 0);
    const B = s.r.flyBody;
    expect([B.x0, B.z0, B.fx]).toEqual([0, 0, 0]);
    expect(B.fz).toBeCloseTo(-1, 6);
    // ya recolocado: escorarse 8 cm a la derecha es 8 cm de lado, y nada atrás
    B.read(0.08, 0);
    expect(B.side).toBeCloseTo(0.08, 6);
    expect(Math.abs(B.fwd)).toBeLessThan(1e-6);
  });
  it('sin sacudidas: el vaivén pequeño de cada flexión apenas te mueve; pero escorarte deprisa responde deprisa', () => {
    // (±1,5 cm de lado dos veces por segundo, lo que se mueve la cabeza en las flexiones)
    const g = new Glider();
    let top = 0;
    run(g, 4, (t) => ((top = Math.max(top, Math.abs(g.u))), IN({ side: 0.015 * Math.sin(t * 4 * Math.PI) })));
    expect(top).toBeLessThan(0.05);
    // deprisa: 12 cm en una décima de segundo; despacio: lo mismo en un segundo y medio
    const quick = new Glider(), slow = new Glider();
    let tq = -1, ts = -1;
    run(quick, 3, (t) => ((tq < 0 && quick.u > 1 ? (tq = t) : 0), IN({ side: Math.min(0.12, (0.12 * t) / 0.1) })));
    run(slow, 4, (t) => ((ts < 0 && slow.u > 1 ? (ts = t) : 0), IN({ side: Math.min(0.12, (0.12 * t) / 1.5) })));
    expect(tq).toBeGreaterThan(0);
    expect(tq).toBeLessThan(1.5); // (deprisa: en un segundo y poco ya vas un metro a un lado; con inercia, no de un latigazo)
    expect(ts - 1.5).toBeLessThan(tq); // (despacio, el vuelo te sigue al paso de la cabeza)
    expect(fastK(0)).toBe(1);
    expect(fastK(FLY.fastV)).toBeCloseTo(Math.min(2, FLY.fastMax), 6);
    expect(fastK(5)).toBe(FLY.fastMax);
  });
  it('con inercia, pero la mitad que antes: arranca suave, sin latigazo; al volver al centro, frena enseguida', () => {
    const g = new Glider();
    // de golpe a un lado: la velocidad de lado crece poco a poco (no salta) y su aceleración no pasa de lo que da un ala
    let vPrev = 0, aMax = 0;
    run(g, 2.5, () => {
      aMax = Math.max(aMax, Math.abs(g.vU - vPrev) * 72);
      vPrev = g.vU;
      return IN({ side: 0.1 });
    });
    expect(aMax).toBeLessThan(9); // (m/s²)
    expect(g.u).toBeGreaterThan(0.6);
    // al centro: en medio segundo, casi parado de lado
    run(g, 0.5, IN());
    expect(Math.abs(g.vU)).toBeLessThan(0.1);
  });
  it('el centro del vuelo no sigue a la cabeza: escorado y quieto, la lectura no se va a cero', () => {
    const B = new FlyBody();
    B.set(0, 0);
    B.read(0.08, 0);
    expect(B.side).toBeCloseTo(0.08, 6);
    // girado 30° en la habitación: escorarse a su derecha es su lado, no adelante
    B.set(0, 0, Math.PI / 6);
    B.read(0.08 * Math.cos(Math.PI / 6), 0.08 * Math.sin(Math.PI / 6));
    expect(B.side).toBeCloseTo(0.08, 6);
    expect(Math.abs(B.fwd)).toBeLessThan(1e-6);
  });
});

describe('la altura, posición (P)', () => {
  const P = { model: 'pos' as const };
  it('bajar el pecho baja en proporción: media flexión aguantada, media bajada', () => {
    const half = new Glider(), full = new Glider();
    run(half, 4, IN({ ...P, down: 0.02 + (0.13 - 0.02) / 2 }));
    run(full, 4, IN({ ...P, down: 0.13 }));
    expect(half.alt).toBeCloseTo(FLY.alt0 - FLY.downAlt / 2, 1);
    expect(full.alt).toBeCloseTo(FLY.alt0 - FLY.downAlt, 1);
    run(half, 4, IN(P));
    expect(half.alt).toBeCloseTo(FLY.alt0, 1);
  });
  it('la pica manda sobre el picado: con la cabeza 8 cm más baja, remonta y frena', () => {
    const g = new Glider();
    run(g, 3, IN({ ...P, back: 0.14, down: 0.08 }));
    expect(g.pike).toBe(true);
    expect(g.diving).toBe(false);
    expect(g.braking).toBe(true);
    expect(g.alt).toBeGreaterThan(FLY.alt0 + 1);
  });
  it('con tope de velocidad (por comodidad)', () => {
    const g = new Glider();
    let vmax = 0;
    run(g, 3, () => (vmax = Math.max(vmax, Math.abs(g.vAlt)), IN({ ...P, down: 0.13 })));
    expect(vmax).toBeLessThanOrEqual(FLY.altV + 1e-6);
  });
  it('en la dura, diez flexiones normales mantienen la altura entre 4 y 9 m; sin flexiones, baja despacio hasta el suelo del crucero', () => {
    const g = new Glider();
    const a = pushups(g, 10, { ...P, auto: false });
    for (const x of a.slice(2)) {
      expect(x).toBeGreaterThan(4);
      expect(x).toBeLessThan(9.01);
    }
    run(g, 30, IN({ ...P, auto: false, sinceRep: 9 }));
    expect(g.alt).toBeCloseTo(FLY.cruiseMin, 1);
  });
});

describe('la sensibilidad, en los ajustes del desarrollador', () => {
  it('más recorrido para bajar o para subir, menos sensible; más fuerza del aletazo, sube más', () => {
    const P = { model: 'pos' as const };
    const corto = new Glider(), largo = new Glider();
    run(corto, 4, IN({ ...P, down: 0.08, depth: 0.1 }));
    run(largo, 4, IN({ ...P, down: 0.08, depth: 0.3 }));
    expect(largo.alt).toBeGreaterThan(corto.alt + 1);
    const a = new Glider(), b = new Glider();
    run(a, 3, IN({ ...P, back: 0.12, backTo: 0.14 }));
    run(b, 3, IN({ ...P, back: 0.12, backTo: 0.4 }));
    expect(a.alt).toBeGreaterThan(b.alt + 1);
    const up = (k: number): number => {
      const g = new Glider();
      g.step(DT, IN({ model: 'flap', auto: false, rep: 1, flapK: k }));
      run(g, 1.5, IN({ model: 'flap', auto: false }));
      return g.alt;
    };
    expect(up(2)).toBeGreaterThan(up(1) + 0.5);
  });
});

describe('la altura, media flexión (de serie, elegido por el usuario)', () => {
  const M = { model: 'mid' as const, depth: 0.13 };
  it('aguantando a media flexión, recto; con los brazos estirados, subes; más abajo, bajas (más deprisa cuanto más lejos)', () => {
    const mid = new Glider(), top = new Glider(), low = new Glider(), deep = new Glider();
    run(mid, 3, IN({ ...M, down: 0.065 }));
    run(top, 1.5, IN({ ...M, down: 0 }));
    run(low, 1, IN({ ...M, down: 0.1 }));
    run(deep, 1, IN({ ...M, down: 0.13 }));
    expect(mid.alt).toBeCloseTo(FLY.alt0, 6);
    expect(top.alt).toBeGreaterThan(FLY.alt0 + 1.5);
    expect(low.alt).toBeLessThan(FLY.alt0 - 0.5);
    expect(deep.alt).toBeLessThan(low.alt - 0.5);
    expect(deep.diving).toBe(true);
  });
  it('cerca de la mitad, nada (su zona muerta); la reglilla dice adónde vas', () => {
    const g = new Glider();
    run(g, 2, IN({ ...M, down: 0.065 + 0.005 }));
    expect(g.alt).toBeCloseTo(FLY.alt0, 6);
    const t = new Glider();
    run(t, 0.5, IN({ ...M, down: 0 }));
    expect(t.tgtAlt).toBeGreaterThan(t.alt);
  });
  it('la pica frena y no sube ni baja; «Vuelo: velocidad al subir y bajar» la cambia', () => {
    const p = new Glider();
    // (la pica manda tras aguantarla un instante, FLY.pikeHold: retrasarse un momento no frena)
    run(p, FLY.pikeHold * 0.6, IN({ ...M, down: 0.13, back: 0.14 }));
    expect(p.braking).toBe(false);
    run(p, 0.5, IN({ ...M, down: 0.13, back: 0.14 }));
    expect(p.braking).toBe(true);
    run(p, 1, IN({ ...M, down: 0.13, back: 0.14 })); // (lo que bajaba antes se apaga suave)
    const alt = p.alt;
    run(p, 1, IN({ ...M, down: 0.13, back: 0.14 }));
    expect(Math.abs(p.alt - alt)).toBeLessThan(0.02);
    const a = new Glider(), b = new Glider();
    run(a, 1, IN({ ...M, down: 0, rateK: 1 }));
    run(b, 1, IN({ ...M, down: 0, rateK: 2 }));
    expect(b.alt - FLY.alt0).toBeGreaterThan(1.5 * (a.alt - FLY.alt0));
  });
});

describe('la Travesía volando con media flexión', () => {
  it('despega solo; a media flexión, recto; y el aro se pasa bajando un poco más hasta su altura', () => {
    const TOP = 0.45, HALF = 0.065, s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = TOP;
    s.head.y = TOP - HALF;
    s.r.calibrate(TOP, 0, 0);
    const R = mk(1, 'ring', 60, 0, { u: 0, h: 4.5 });
    s.load(course([R, mk(2, 'chest', 300, 0)]));
    expect(s.until(() => s.r.flyAlt >= FLY.alt0 - 0.01, 72 * 8)).toBe(true);
    s.until(() => false, 72 * 2);
    expect(s.r.flyAlt).toBeCloseTo(FLY.alt0, 1); // (a media flexión, recto)
    // como un jugador: cerca del aro, más abajo hasta su altura; luego, otra vez a la mitad
    const each = (): void => {
      const want = R.at - s.r.dist < 25 ? R.h : FLY.alt0, err = s.r.flyAlt - want;
      s.head.y = TOP - HALF - Math.max(-0.06, Math.min(0.06, err * 0.04));
    };
    expect(s.until(() => (each(), R.judged), 72 * 60)).toBe(true);
    expect(R.ok).toBe(true);
  });
});

describe('la altura, aleteo (A)', () => {
  const A = { model: 'flap' as const };
  it('una flexión normal no pica: sube un aletazo', () => {
    const g = new Glider();
    let dove = false;
    let t = 0;
    for (; t < 1.3; t += DT) {
      g.step(DT, IN({ ...A, down: 0.11 * Math.sin((Math.PI * t) / 1.3) }));
      dove ||= g.diving;
    }
    expect(dove).toBe(false);
    const before = g.alt;
    g.step(DT, IN({ ...A, auto: false, rep: 1 }));
    run(g, 1.5, IN({ ...A, auto: false }));
    expect(g.alt - before).toBeGreaterThan(1);
  });
  it('aguantar abajo sí pica, en proporción a lo hondo', () => {
    const lo = new Glider(), hi = new Glider();
    run(lo, 1.2, IN({ ...A, down: 0.08 }));
    run(hi, 1.2, IN({ ...A, down: 0.13 }));
    expect(lo.diving).toBe(true);
    expect(hi.alt).toBeLessThan(lo.alt - 0.5);
  });
  it('la perfecta sube más que la normal; la explosiva, más; dos seguidas, más aún', () => {
    const up = (o: Partial<FlyIn>): number => {
      const g = new Glider();
      g.step(DT, IN({ ...A, ...o }));
      run(g, 2, IN(A));
      return g.alt;
    };
    const n = up({ rep: 1 }), p = up({ rep: 2 }), x = up({ flap: true }), xx = up({ flap: true, pair: true });
    expect(p).toBeGreaterThan(n);
    expect(x).toBeGreaterThan(p);
    expect(xx).toBeGreaterThan(x);
  });
  it('en la dura, diez flexiones normales mantienen la altura entre 4 y 9 m; sin aletear, se pierde', () => {
    const g = new Glider();
    const a = pushups(g, 10, { ...A, auto: false });
    for (const x of a) {
      expect(x).toBeGreaterThan(4);
      expect(x).toBeLessThan(9.01);
    }
    const hard = new Glider(), soft = new Glider();
    run(hard, 3, IN({ ...A, auto: false, sinceRep: 5 }));
    run(soft, 3, IN({ ...A, auto: true }));
    expect(hard.alt).toBeLessThan(FLY.alt0 - 0.5);
    expect(soft.alt).toBeCloseTo(FLY.alt0, 6);
  });
  it('la pica remonta y frena; la corriente de aire sube sin aletear', () => {
    const g = new Glider();
    run(g, 1, IN({ ...A, back: 0.15 }));
    expect(g.braking).toBe(true);
    expect(g.alt).toBeGreaterThan(FLY.alt0);
    const u = new Glider();
    run(u, 1, IN({ ...A, updraft: true }));
    expect(u.alt).toBeGreaterThan(FLY.alt0 + 1);
  });
});

describe('el planeador', () => {
  it('el mando de serie: media flexión (elegido por el usuario), en la suave y en la dura; o el que se elija', () => {
    expect(flyModel(3, true)).toBe('mid');
    expect(flyModel(0, false)).toBe('wing');
    expect(flyModel(1, false)).toBe('pos');
    expect(flyModel(2, true)).toBe('flap');
  });
  it('posarse ante el cofre baja hasta el suelo; luego despega solo hasta la altura de salida (con los dos mandos)', () => {
    for (const model of ['pos', 'flap'] as const) {
      const g = new Glider();
      run(g, 2, IN({ model, land: 1 }));
      expect(g.alt).toBe(0);
      run(g, 6, IN({ model }));
      expect(g.alt, model).toBeGreaterThanOrEqual(FLY.alt0 - 0.2);
    }
  });
  it('la tabla: la muñeca derecha más baja inclina a la derecha; sin ver las dos o casi plana, nada', () => {
    expect(boardTilt({ ok: true, x: -0.2, y: 0.1 }, { ok: true, x: 0.2, y: 0.04 })).toBeGreaterThan(0.1);
    expect(boardTilt({ ok: true, x: -0.2, y: 0.04 }, { ok: true, x: 0.2, y: 0.1 })).toBeLessThan(-0.1);
    expect(boardTilt({ ok: false, x: 0, y: 0 }, { ok: true, x: 0.2, y: 0.1 })).toBe(0);
    expect(boardSide(0.02)).toBe(0);
    expect(boardSide(0.2)).toBeGreaterThan(0.05);
    const g = new Glider();
    run(g, 1.5, IN({ side: boardSide(0.2) }));
    expect(g.u).toBeGreaterThan(0.18);
  });
});

describe('la Travesía volando', () => {
  const TOP = 0.45;
  const fly = (): Sim => {
    // (con el mando de posición: los retos se juzgan igual con cualquiera)
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 1 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} }); // (la práctica de vuelo, ya hecha)
    s.env.calibRef = TOP;
    s.head.y = TOP;
    s.r.calibrate(TOP, 0, 0);
    return s;
  };
  /** Hasta que la pieza llegue a `z` m (con lo que haga `each` en cada fotograma). */
  const until = (s: Sim, cond: () => boolean, each: () => void = () => {}): boolean => s.until(() => (each(), cond()), 72 * 60);

  it('el recorrido volando solo trae lo del aire, su portal y el cofre (sin verse); sin volar, nada del aire', () => {
    const s = fly();
    s.r.addTramo(0, 300);
    const ks = new Set(s.r.pieces.map((p) => p.k));
    for (const k of ks) expect([...FLY_KINDS, 'gate', 'chest'] as PieceKind[]).toContain(k);
    expect(ks.size).toBeGreaterThan(3);
    // (el portal, justo antes del cofre: uno por tramo, con sitio para colocarse delante)
    const P = s.r.pieces, n = P.length;
    expect(P[n - 2].k).toBe('gate');
    expect(P.filter((p) => p.k === 'gate').length).toBe(1);
    expect(P[n - 2].at - (P[n - 3].at + P[n - 3].len)).toBeGreaterThan(2.5 * s.r.vmax * FLY_V);
    const g = new Sim();
    g.r.addTramo(0, 300);
    expect(g.r.pieces.some((p) => FLY_KINDS.includes(p.k))).toBe(false);
  });

  it('de vuelo, no de flotar: el tramo y la separación entre retos, FLY_V × los de a pie (el mismo tiempo para cada gesto)', () => {
    const s = fly();
    s.r.addTramo(0, 100);
    const ps = s.r.pieces.filter((p) => FLY_KINDS.includes(p.k)).sort((a, b) => a.at - b.at);
    const chest = s.r.pieces.find((p) => p.k === 'chest')!;
    expect(chest.at - 0).toBeGreaterThan(100 * FLY_V * 0.95);
    for (let i = 1; i < ps.length; i++) expect(ps[i].at - ps[i - 1].at).toBeGreaterThan(2.4 * 2 * FLY_V); // (más de 2,4 s a 2 m/s, triplicado)
    expect(s.r.flyV).toBe(FLY_V);
    expect(new Sim().r.flyV).toBe(1);
  });

  it('al empezar despega solo y el mundo baja bajo ti (la altura de vuelo)', () => {
    const s = fly();
    s.load(course([mk(1, 'chest', 300, 0)]));
    s.until(() => false, 72 * 6);
    expect(s.r.flyAlt).toBeGreaterThan(FLY.alt0 - 0.3);
  });

  it('el aro: por dentro, premio; fuera, ni frenas ni chocas', () => {
    for (const bien of [true, false]) {
      const s = fly();
      const R = mk(1, 'ring', 40, 0, { u: bien ? 0 : 2, h: FLY.alt0 });
      s.load(course([R, mk(2, 'chest', 300, 0)]));
      expect(until(s, () => R.judged)).toBe(true);
      expect(R.ok).toBe(bien);
      expect(s.of('hit')).toHaveLength(0);
    }
  });

  it('la columna: escorándote al otro lado la esquivas; de frente, chocas', () => {
    for (const lean of [true, false]) {
      const s = fly();
      const P = mk(1, 'pillar', 40, 0, { u: 0.4, side: 1, h: 14, len: 1.2 });
      s.load(course([P, mk(2, 'chest', 300, 0)]));
      expect(until(s, () => P.judged, () => (s.head.x = lean && s.room(P) < 14 ? -0.15 : 0))).toBe(true);
      expect(P.ok, lean ? 'escorado' : 'de frente').toBe(lean);
      expect(s.of('hit')).toHaveLength(lean ? 0 : 1);
    }
  });

  it('el puente: picando pasas por debajo; arriba, chocas', () => {
    for (const dive of [true, false]) {
      const s = fly();
      const A = mk(1, 'arch', 40, 0, { h: 4.5, len: 2 });
      s.load(course([A, mk(2, 'chest', 300, 0)]));
      expect(until(s, () => A.judged, () => (s.head.y = dive && s.room(A) < 15 ? TOP - 0.1 : TOP))).toBe(true); // (15 m: la misma antelación que 10 m con el vuelo de antes)
      expect(A.ok, dive ? 'picando' : 'arriba').toBe(dive);
    }
  });

  it('la grieta: de canto y por ella pasas; sin girarte, chocas', () => {
    for (const roll of [1.2, 0]) {
      const s = fly();
      const C = mk(1, 'crack', 40, 0, { u: 0, len: 1.5 });
      s.load(course([C, mk(2, 'chest', 300, 0)]));
      s.head.roll = roll;
      expect(until(s, () => C.judged)).toBe(true);
      expect(C.ok).toBe(roll > 0);
    }
  });

  it('las frutas en fila: pasando por ellas se cogen', () => {
    const s = fly();
    const B = mk(1, 'berries', 40, 0, { u: 0, h: FLY.alt0, n: 4, len: 3 });
    s.load(course([B, mk(2, 'chest', 300, 0)]));
    expect(until(s, () => B.judged)).toBe(true);
    expect(B.got).toBe(4);
  });

  it('sin cofres: el cofre (que no se ve) no para el vuelo; sin cruzar el portal, el tramo no se acaba', () => {
    const s = fly();
    const c = mk(1, 'chest', 60, 0);
    s.load(course([c, mk(2, 'ring', 200, 0, { h: 6 })]));
    s.until(() => s.r.dist > 90, 72 * 60);
    expect(s.r.dist).toBeGreaterThan(90); // (sigues volando más allá de donde está el cofre)
    expect(s.r.atChest(0)).toBe(false);
    expect(s.of('chest').length).toBe(0); // (ni se abre ni salen premios)
    expect(s.r.flyAlt).toBeGreaterThan(2);
  });

  it('en la dura, con flexiones normales, vuelas a la altura de los retos (no te quedas pegado abajo)', () => {
    const s = fly();
    s.env.S.trekAuto = 0;
    s.load(course([mk(1, 'chest', 2000, 0)]));
    s.until(() => false, 72 * 5);
    const alts: number[] = [];
    for (let i = 0; i < 12; i++) {
      s.pushup(0.11, 1.4);
      s.r.rep(false);
      s.until(() => false, 20);
      alts.push(s.r.flyAlt);
    }
    for (const a of alts.slice(2)) expect(a).toBeGreaterThan(4);
  });

  it('escorado, te deslizas a ese lado; al volver al centro, te quedas donde estás (como sobre el mapa)', () => {
    const s = fly();
    s.load(course([mk(1, 'chest', 2000, 0)]));
    s.until(() => false, 72 * 3);
    s.head.x = 0.08;
    s.until(() => false, 72 * 2);
    const u1 = s.r.glider.u;
    expect(u1).toBeGreaterThan(0.3);
    s.head.x = 0;
    s.until(() => false, 72 * 3);
    const u2 = s.r.glider.u;
    expect(u2).toBeGreaterThan(u1 - 0.05);
    s.until(() => false, 72 * 3);
    expect(Math.abs(s.r.glider.u - u2)).toBeLessThan(0.02);
  });
});


describe('el portal de cada tramo, volando (sin cofres ni aterrizar: pedido del usuario)', () => {
  const setup = (u: number, h: number): { s: Sim; G: ReturnType<typeof mk>; C: ReturnType<typeof mk> } => {
    const TOP = 0.45, s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyDown: 13 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = TOP;
    s.head.y = TOP; // (con los brazos estirados: recto)
    const G = mk(1, 'gate', 150, 0), C = mk(2, 'chest', 190, 0);
    G.u = u;
    G.h = h;
    s.load(course([G, C]));
    s.r.calibrate(TOP, 0, 0);
    return { s, G, C };
  };
  it('a su altura y en su sitio, lo cruzas y el tramo se acaba ahí mismo (el logro), sin parar el vuelo', () => {
    const { s, G, C } = setup(0, FLY.alt0);
    expect(s.until(() => s.r.atChest(0), 72 * 120)).toBe(true);
    expect(G.ok).toBe(true);
    expect(s.r.dist).toBeLessThan(C.at); // (antes de llegar al cofre: no hay que pararse en él)
    expect(C.judged).toBe(true);
    expect(s.of('chest').length).toBe(0);
    expect(s.of('gate').some((e) => e.ok)).toBe(true);
    expect(s.r.hits).toBe(0);
    expect(s.r.flyAlt).toBeGreaterThan(2);
  });
  it('si no atinas, chocas con su muro: atrás, sin racha, y otra vez; a la tercera, el portal viene a ti', () => {
    const { s, G } = setup(2.6, FLY.alt0);
    expect(s.until(() => s.of('gate').some((e) => !e.ok), 72 * 120)).toBe(true);
    expect(G.judged).toBe(false);
    expect(s.r.hits).toBe(1);
    expect(G.at - s.r.dist).toBeGreaterThan(10); // (el choque te echa atrás)
    expect(s.until(() => s.r.atChest(0), 72 * 240)).toBe(true);
    expect(G.ok).toBe(true);
    expect(G.got).toBe(2); // (dos choques y, a la tercera, viene a ti)
  });
});


describe('el asistente de calibración del vuelo en plancha', () => {
  const setup = (over: Record<string, number> = {}): Sim => {
    const s = new Sim({ pushDepth: 13, trekFly: 1, flySide: 15, flyDown: 13, flyUp: 18, ...over });
    s.env.ex = 'pushup';
    s.load(course([mk(1, 'ring', 30, 0, { u: 0, h: 6 }), mk(2, 'chest', 300, 0)]));
    s.env.calibRef = s.head.y = 0.45;
    s.env.state = 'ready';
    s.r.calibrate(0.45, 0, 0);
    return s;
  };
  it('la primera vez, ya calibrado y antes del primer tramo: el mundo espera y pide el primer movimiento', () => {
    const s = setup();
    s.until(() => false, 72 * 1.5);
    expect(s.r.coaching).toBe(true);
    expect(s.of('say').some((e) => e.text.startsWith('Paso 1 de 6 · Escórate'))).toBe(true);
    s.until(() => false, 72 * 6);
    expect(s.r.flyAlt).toBeGreaterThan(3); // (vuelas en el sitio)
    expect(s.r.dist).toBeLessThan(0.01); // (el mundo espera)
  });
  it('escorarte mide «Vuelo: recorrido de lado»; sin hacer nada pregunta igual (Repetir o Saltar); al final, el vuelo de prueba y se guarda', () => {
    const s = setup();
    s.until(() => false, 72 * 1.5);
    // de lado: 10 cm a la derecha y a la izquierda, volviendo al centro
    for (const x of [0.1, 0, -0.1, 0]) {
      s.head.x = x;
      s.until(() => false, 36);
    }
    expect(s.until(() => s.of('coachAsk').length > 0, 72 * 3)).toBe(true);
    expect(s.of('coachAsk')[0]).toMatchObject({ title: '¿Está bien?', keys: ['ok', 'again'], at: 'low' });
    expect(s.of('coachAsk')[0].text).toContain('con 9 cm');
    s.r.coachAnswer('ok');
    // los demás, sin hacerlos: a los 40 s pregunta igual, «No lo he notado bien»; se saltan
    for (let n = 1; n < 6; n++) {
      expect(s.until(() => s.of('coachAsk').length > n, 72 * 45)).toBe(true);
      expect(s.of('coachAsk')[n].keys).toEqual(['again', 'skip']);
      s.r.coachAnswer('skip');
    }
    // el vuelo de prueba: con lo medido puesto («Vuelo: recorrido de lado», 9)
    expect(s.until(() => s.of('coachAsk').some((e) => e.title.startsWith('Vuelo de prueba')), 72 * 3)).toBe(true);
    expect(s.r.calTesting).toBe(true);
    expect(s.of('set').some((e) => e.key === 'flySide' && e.val === 9)).toBe(true);
    s.r.coachAnswer('done');
    expect(s.until(() => s.of('coachAsk').some((e) => e.title === '¿Todo responde bien?'), 72)).toBe(true);
    s.r.coachAnswer('save');
    expect(s.until(() => !s.r.coaching, 72)).toBe(true);
    const st = s.of('store').filter((e) => e.key === 'reparenaxr-movecal').pop()!;
    expect((st.val as { seen: { plank: boolean } }).seen.plank).toBe(true);
    expect(s.of('say').some((e) => e.text.startsWith('✓ Mandos calibrados'))).toBe(true);
    // al acabar, sigues en el aire hasta que empiece el tramo (sin posarte y despegar otra vez)
    const alt = s.r.flyAlt;
    s.until(() => false, 72 * 2);
    expect(s.r.flyAlt).toBeGreaterThan(alt - 0.3);
  });
  it('una vez pasado, no vuelve a salir; con «Vuelo: asistente en cada partida» o «Ajustar el vuelo», sí', () => {
    for (const again of [0, 1]) {
      const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyPractice: again });
      s.env.ex = 'pushup';
      s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
      s.load(course([mk(1, 'chest', 300, 0)]));
      s.env.state = 'ready';
      s.r.calibrate(0.45, 0, 0);
      s.until(() => false, 72 * 1.5);
      expect(s.r.coaching).toBe(!!again);
      // (al empezar ya cuenta como visto, y el ajuste de la próxima partida se apaga solo)
      if (again) expect(s.of('set').some((e) => e.key === 'flyPractice' && e.val === 0)).toBe(true);
    }
    // desde la pausa: tras el próximo portal (la partida le da entonces un descanso); y, si la ronda se acaba antes, en la siguiente
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.load(course([mk(1, 'chest', 300, 0)]));
    s.r.calibrate(0.45, 0, 0);
    s.until(() => false, 72 * 1.5);
    expect(s.r.coaching).toBe(false);
    s.r.coachAgain();
    expect(s.r.coachWant).toBe(true);
    s.until(() => false, 72 * 1.5);
    expect(s.r.coaching).toBe(false); // (jugando, no: espera al portal)
    expect(s.of('set').some((e) => e.key === 'flyPractice' && e.val === 1)).toBe(true);
    s.env.state = 'rest';
    s.until(() => false, 72 * 1.5);
    expect(s.r.coaching).toBe(true);
  });
    it('espera a que el mundo acabe de recolocarte y toma el centro donde estás entonces (caja negra del usuario: se quedaba a 60 cm)', () => {
    const s = setup();
    // (el mundo se desliza 0,8 s: la cabeza va de −2,25 m a 0, como en las gafas)
    s.head.x = -2.25;
    for (let i = 0; i < 58; i++) s.until(() => ((s.head.x = -2.25 * (1 - Math.min(1, (i + 1) / 58))), true), 1);
    s.head.x = 0;
    expect(s.r.coaching).toBe(false);
    s.until(() => s.r.coaching, 72 * 2);
    expect(s.r.coaching).toBe(true);
    s.until(() => false, 72);
    expect(Math.abs(s.r.flyBody.side)).toBeLessThan(0.01);
    s.head.x = 0.08;
    s.until(() => false, 72 * 2);
    expect(s.r.flyBody.side).toBeCloseTo(0.08, 2);
    expect(s.r.glider.u).toBeGreaterThan(0.5); // (escorarte ya te lleva a un lado)
  });
  it('si la cabeza está imposiblemente lejos del centro un rato, el centro se vuelve a poner donde estás', () => {
    const s = setup();
    s.until(() => s.r.coaching, 72 * 3);
    s.r.flyBody.set(-0.6, 0);
    s.until(() => false, 72 * 2);
    expect(Math.abs(s.r.flyBody.side)).toBeLessThan(0.01);
    expect(s.of('note').filter((e) => e.text.startsWith('vuelo: centro vuelto a poner')).length).toBe(1);
  });
it('antes de empezar (ya pasado el asistente), en el suelo; al empezar, despega hasta la altura de vuelo', () => {
    const s = new Sim({ pushDepth: 13, trekFly: 1 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = s.head.y = 0.45;
    s.load(course([mk(1, 'chest', 400, 0)]));
    s.r.calibrate(0.45, 0, 0);
    s.env.state = 'ready';
    s.until(() => false, 72 * 20);
    expect(s.r.flyAlt).toBeLessThan(0.05);
    s.env.state = 'play';
    let top = 0;
    s.until(() => ((top = Math.max(top, s.r.flyAlt)), false), 72 * 6);
    expect(top).toBeGreaterThan(FLY.alt0 - 0.3);
  });
});

describe('el risco, volando', () => {
  it('la pared de la izquierda, más lejos que lo que te puedes apartar (no se roza)', async () => {
    const { cliffDecoPuts, CLIFF_FLY_OFF } = await import('../../src/modes/trek/plat/pieces.js');
    for (let c = 0; c < 30; c++) {
      // (la pared y la montaña de detrás, a la izquierda; los riscos lejanos de la derecha no se mueven)
      const left = (L: { n: string; u: number }[]) => L.filter((P) => P.n.startsWith('Cliff') && P.u < 0);
      const walk = left(cliffDecoPuts(c, [])), flying = left(cliffDecoPuts(c, [], true));
      expect(flying.length).toBe(walk.length);
      for (let i = 0; i < walk.length; i++) expect(flying[i].u).toBeCloseTo(walk[i].u - CLIFF_FLY_OFF, 6);
    }
    expect(CLIFF_FLY_OFF - 0.5).toBeGreaterThan(FLY.uMax);
  });
});

describe('las marchas: el impulso, un empujón brusco adelante en el plano de la flexión (propuesto por el usuario)', () => {
  const NO = { ok: false, x: 0, y: 0, z: 0 };
  /** La cabeza: adelante `f(t)` (m) y su altura `y(t)` (m), durante `secs`; cuántos impulsos. */
  const go = (L: HandLine, secs: number, f: (t: number) => number, y: (t: number) => number = () => 0.45): number => {
    let n = 0;
    for (let t = 0; t < secs; t += DT) {
      L.step(DT, 0, 0, NO, NO, 0, -1, f(t), y(t));
      if (L.kick) n++;
    }
    return n;
  };
  it('un empujón brusco adelante, sin subir ni bajar: una marcha; para otra, otro empujón', () => {
    const L = new HandLine();
    go(L, 1, () => 0);
    expect(go(L, 0.3, (t) => Math.min(0.12, t * 0.8))).toBe(1);
    expect(go(L, 0.6, () => 0.12)).toBe(0); // (quieto adelante: no suma)
    expect(go(L, 0.6, (t) => 0.12 - Math.min(0.12, t * 0.3))).toBe(0); // (volver atrás despacio: tampoco)
    expect(go(L, 0.3, (t) => Math.min(0.12, t * 0.8))).toBe(1);
  });
  it('vale aunque antes te hayas retrasado para coger impulso (y retrasarte no es un impulso)', () => {
    const L = new HandLine();
    go(L, 1, () => 0);
    expect(go(L, 0.5, (t) => -Math.min(0.08, t * 0.3))).toBe(0);
    expect(go(L, 0.3, (t) => -0.08 + Math.min(0.14, t * 0.9))).toBe(1);
  });
  it('una flexión (sobre todo arriba y abajo) o adelantarse despacio no son impulsos', () => {
    const L = new HandLine();
    go(L, 1, () => 0);
    expect(go(L, 0.4, (t) => Math.min(0.08, t * 0.4), (t) => 0.45 - Math.min(0.15, t * 0.75))).toBe(0);
    const M = new HandLine();
    go(M, 1, () => 0);
    expect(go(M, 2, (t) => t * 0.06)).toBe(0);
  });
});

describe('las marchas en la Travesía volando', () => {
  it('cada empujón, una marcha más (con su aviso) y más velocidad; se van perdiendo despacio', () => {
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = s.head.y = 0.45;
    s.r.calibrate(0.45, 0, 0);
    s.load(course([mk(1, 'chest', 2000, 0)]));
    s.until(() => false, 72 * 6);
    const v0 = s.r.v;
    for (let k = 0; k < 3; k++) {
      const z0 = s.head.z;
      for (let i = 0; i < 12; i++) {
        s.head.z = z0 - Math.min(0.12, (i + 1) * 0.012);
        s.frame();
      }
      s.until(() => false, 36);
      s.head.z = z0;
      s.until(() => false, 72);
    }
    expect(s.r.flyGear).toBeGreaterThan(2);
    expect(s.of('cheer').some((e) => e.text === '¡Impulso! Marcha 3')).toBe(true);
    s.until(() => false, 72 * 3);
    expect(s.r.v).toBeGreaterThan(v0 * 1.2);
    const g = s.r.flyGear;
    s.until(() => false, 72 * 10);
    expect(s.r.flyGear).toBeLessThan(g);
  });
});

describe('de canto por la grieta, sin desviarte (corregido por el usuario)', () => {
  it('ladeando la cabeza, aunque se desplace a un lado, el vuelo sigue recto; enderezado, vuelves a deslizarte', () => {
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = s.head.y = 0.45;
    s.r.calibrate(0.45, 0, 0);
    s.load(course([mk(1, 'chest', 3000, 0)]));
    s.until(() => false, 72 * 6);
    const u0 = s.r.glider.u;
    s.head.roll = 0.9;
    s.head.x = 0.12; // (al ponerse de canto, la cabeza se va a un lado)
    s.until(() => false, 72 * 2);
    expect(Math.abs(s.r.glider.u - u0)).toBeLessThan(0.05);
    s.head.roll = 0;
    s.until(() => false, 72 * 2);
    expect(s.r.glider.u - u0).toBeGreaterThan(0.3);
  });
});

describe('sin acelerones ni parones que no pidas (caja negra del usuario)', () => {
  it('posado o despegando, lo que te muevas no cuenta: al echar a volar, nada echado adelante ni atrás', () => {
    const L = new HandLine(), NO = { ok: false, x: 0, y: 0, z: 0 };
    for (let t = 0; t < 1; t += DT) L.step(DT, 0, 0, NO, NO, 0, -1, 0, 0.45);
    for (let t = 0; t < 2; t += DT) L.step(DT, 0, 0, NO, NO, 0, -1, Math.min(0.3, t * 0.3), 0.45, true); // (posado: te recolocas 30 cm)
    L.step(DT, 0, 0, NO, NO, 0, -1, 0.3, 0.45);
    expect(Math.abs(L.lean)).toBeLessThan(0.01);
  });
  it('con media flexión, bajar el pecho no da un acelerón (el picado solo acelera con el aleteo)', () => {
    const s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyWing: 3 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = s.head.y = 0.45;
    s.r.calibrate(0.45, 0, 0);
    s.load(course([mk(1, 'chest', 3000, 0)]));
    s.until(() => false, 72 * 6);
    const v0 = s.r.v;
    s.head.y = 0.45 - 0.12; // (abajo: bajas)
    let vmax = 0;
    s.until(() => ((vmax = Math.max(vmax, s.r.v)), false), 72 * 3);
    expect(vmax).toBeLessThan(v0 * 1.1);
  });
});

describe('responsivo como sobre el mapa (pedido del usuario: «ni a los lados ni al subir y bajar»)', () => {
  it('escorado del todo, en medio segundo ya vas de lado a más de 3 m/s y en un segundo has cruzado más de 2 m', () => {
    const g = new Glider();
    run(g, 0.5, IN({ side: 0.3 }));
    expect(g.vU).toBeGreaterThan(3);
    run(g, 0.5, IN({ side: 0.3 }));
    expect(g.u).toBeGreaterThan(2);
    // (y al volver al centro se para pronto: en medio segundo, casi quieto)
    run(g, 0.5, IN({ side: 0 }));
    expect(Math.abs(g.vU)).toBeLessThan(0.5);
  });
  it('con media flexión: los brazos estirados suben más de 2,5 m en un segundo y el pecho abajo baja más de 3', () => {
    const M = { model: 'mid' as const, depth: 0.13 };
    const up = new Glider(), dn = new Glider();
    run(up, 1, IN({ ...M, down: 0 }));
    run(dn, 1, IN({ ...M, down: 0.13 }));
    expect(up.alt - FLY.alt0).toBeGreaterThan(2.5);
    expect(FLY.alt0 - dn.alt).toBeGreaterThan(3);
  });
});
