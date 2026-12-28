// El aletazo (src/modes/trek/plat/wing.ts): con los brazos estirados se planea, cada flexión sube y aguantar abajo es el
// picado; en el planeador del recorrido y sobre el mapa, con flexiones como las de verdad.
import { describe, expect, it } from 'vitest';
import { cityOf, MapFlight } from '../../src/modes/trek/map/map-route';
import { BIRD, FLY, flyIn, Glider } from '../../src/modes/trek/plat/fly';
import { Wing } from '../../src/modes/trek/plat/wing';
import { course, DT, piece as mk, Sim } from './plat-sim';

/** Lo bajo que va el pecho (0-1) haciendo flexiones de `T` s con `rest` s arriba y `hold` s abajo. */
const push = (t: number, T: number, rest: number, hold = 0): number => {
  const c = t % (T + rest + hold), h = T / 2;
  return c < h ? 0.5 - 0.5 * Math.cos((Math.PI * c) / h) : c < h + hold ? 1 : c < T + hold ? 0.5 + 0.5 * Math.cos((Math.PI * (c - h - hold)) / h) : 0;
};
const glide = (secs: number, d: (t: number) => number, g = new Glider(), on?: (g: Glider) => void): Glider => {
  const I = flyIn();
  I.model = 'wing';
  I.depth = 0.13;
  for (let t = 0; t < secs; t += DT) {
    I.down = 0.13 * d(t);
    g.step(DT, I);
    on?.(g);
  }
  return g;
};
const map = (secs: number, d: (t: number) => number, F = new MapFlight(cityOf('nyc')!)): MapFlight => {
  for (let t = 0; t < secs; t += DT) F.step(DT, { live: true, steer: 0, head: 0.75 - 0.5 * d(t), ref: 0.75, lean: 0, kick: false, wing: true });
  return F;
};

describe('el aletazo', () => {
  it('cada flexión entera, uno; el temblor de la cabeza y quedarse quieto, ninguno', () => {
    const W = new Wing();
    let n = 0, up = 0;
    for (let t = 0; t < 10; t += DT) {
      W.step(DT, push(t, 2, 0.5));
      if (W.beat) n++;
      up += W.lift;
    }
    expect(n).toBe(4);
    expect(up).toBeGreaterThan(3.6);
    expect(up).toBeLessThan(4.1);
    const Q = new Wing();
    let q = 0;
    for (let t = 0; t < 10; t += DT) {
      Q.step(DT, 0.04 + 0.04 * Math.sin(t * 30));
      q += Q.lift + Q.sink;
    }
    expect(q).toBe(0);
  });
  it('media flexión empuja la mitad, y una flexión más honda de la cuenta no más que la entera', () => {
    const sum = (k: number): number => {
      const W = new Wing();
      let s = 0;
      for (let t = 0; t < 2.4; t += DT) {
        W.step(DT, k * push(t, 2, 1));
        s += W.lift;
      }
      return s;
    };
    expect(sum(0.5)).toBeCloseTo(0.5, 1);
    expect(sum(1.7)).toBeLessThan(1.02);
    expect(sum(1.7)).toBeGreaterThan(0.9);
  });
  it('a buen ritmo se coge velocidad; sin flexiones se gasta', () => {
    const W = new Wing();
    for (let t = 0; t < 14; t += DT) W.step(DT, push(t, 2, 0.3));
    expect(W.power).toBeGreaterThan(0.65);
    for (let t = 0; t < 10; t += DT) W.step(DT, 0);
    expect(W.power).toBe(0);
  });
});

describe('como un ave, sobre el recorrido', () => {
  it('con los brazos estirados, recto (antes subías sin parar)', () => {
    expect(glide(20, () => 0).alt).toBeCloseTo(FLY.alt0, 6);
  });
  it('una flexión, rápida o lenta, acaba más arriba de donde empezó', () => {
    // (muy lenta, casi igual: lo que cuesta altura es quedarse abajo)
    expect(glide(5.5, (t) => (t < 4 ? push(t, 4, 9) : 0)).alt).toBeGreaterThan(FLY.alt0 - 0.4);
    for (const T of [1.2, 2, 3]) expect(glide(T + 1.5, (t) => (t < T ? push(t, T, 9) : 0)).alt, `flexión de ${T} s`).toBeGreaterThan(FLY.alt0 + 0.7);
  });
  it('a buen ritmo te mantienes arriba, sin irte al techo ni dar grandes vaivenes', () => {
    let lo = 99, hi = 0;
    const g = glide(20, (t) => push(t, 2, 0.3));
    glide(23, (t) => push(t, 2, 0.3), g, (x) => {
      lo = Math.min(lo, x.alt);
      hi = Math.max(hi, x.alt);
    });
    expect(hi).toBeLessThan(BIRD.ceil + 0.3);
    expect(lo).toBeGreaterThan(7.4);
    expect(hi - lo).toBeLessThan(1.3);
  });
  it('aguantar abajo es bajar, cada vez más deprisa; al empujar, remontas buena parte', () => {
    const g = glide(0.8, (t) => Math.min(1, t / 0.6));
    const y1 = g.alt;
    expect(y1).toBeLessThan(FLY.alt0); // (baja enseguida)
    glide(1.2, () => 1, g);
    const y2 = g.alt;
    expect(y1 - y2).toBeGreaterThan(2);
    expect(g.diving).toBe(true);
    glide(1.6, (t) => Math.max(0, 1 - t), g);
    expect(g.alt).toBeGreaterThan(y2 + 3);
    expect(g.diving).toBe(false);
  });
  it('tras bajar, estirar los brazos despacio te deja abajo; deprisa, remontas', () => {
    const at = (secs: number): number => {
      const g = glide(1.9, (t) => Math.min(1, t / 0.6));
      const y = g.alt;
      glide(secs + 1, (t) => Math.max(0, 1 - t / secs), g);
      return g.alt - y;
    };
    expect(at(2.2)).toBeLessThan(0.3);
    expect(at(0.8)).toBeGreaterThan(3);
  });
  it('en el recorrido: con flexiones se sube hasta el aro alto y aguantando abajo se baja al bajo', () => {
    const TOP = 0.45, s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1 });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true }, plank: {}, stand: {} });
    s.env.calibRef = TOP;
    s.head.y = TOP;
    s.r.calibrate(TOP, 0, 0);
    const A = mk(1, 'ring', 110, 0, { u: 0, h: 7.5 }), B = mk(2, 'ring', 200, 0, { u: 0, h: 4.2 });
    s.load(course([A, B, mk(3, 'chest', 500, 0)]));
    expect(s.until(() => s.r.flyAlt >= FLY.alt0 - 0.01, 72 * 8)).toBe(true);
    let t = 0;
    // (como un jugador: por debajo del aro que viene, flexiones; por encima, el pecho abajo hasta su altura y los brazos, despacio)
    const each = (): void => {
      const h = A.judged ? B.h : A.h;
      t = s.r.flyAlt < h - 0.6 || (t % 2.2 > 0.02 && t % 2.2 < 2 && s.r.flyAlt < h + 0.8) ? t + DT : 0;
      const want = s.r.flyAlt > h + 0.8 ? 1 : push(t, 2, 0.2);
      s.head.y += Math.max(-0.4 * DT, Math.min((A.judged ? 0.05 : 0.4) * DT, TOP - 0.13 * want - s.head.y));
    };
    expect(s.until(() => (each(), B.judged), 72 * 60)).toBe(true);
    expect(A.ok).toBe(true);
    expect(B.ok, `altura ${s.r.flyAlt}`).toBe(true);
  });
});

describe('como un ave, sobre el mapa', () => {
  it('planeando se baja muy despacio; con flexiones, lentas o seguidas, se sube y se corre más', () => {
    const rest = map(20, () => 0), slow = map(20, (t) => push(t, 3, 1)), quick = map(20, (t) => push(t, 2, 0.3));
    expect(rest.agl).toBeGreaterThan(200);
    expect(rest.agl).toBeLessThan(260);
    expect(slow.agl).toBeGreaterThan(330);
    expect(quick.agl).toBeGreaterThan(slow.agl);
    expect(quick.speed).toBeGreaterThan(rest.speed * 1.3);
  });
  it('aguantar abajo, el picado: cae deprisa y coge velocidad; al empujar, remonta', () => {
    const F = map(4, () => 0), v0 = F.speed, y0 = F.agl;
    map(2.6, (t) => Math.min(1, t / 0.6), F);
    expect(F.dive).toBeGreaterThan(0.9);
    expect(F.speed).toBeGreaterThan(v0 * 1.25);
    const y1 = F.agl;
    expect(y1).toBeLessThan(y0 - 70);
    map(2, (t) => Math.max(0, 1 - t), F);
    expect(F.agl).toBeGreaterThan(y1 + 60);
    expect(F.speed).toBeGreaterThan(v0 * 1.05); // (la velocidad del picado se gasta poco a poco)
  });
  it('una flexión rápida no es un picado, y en el suelo se sigue pudiendo despegar', () => {
    const F = new MapFlight(cityOf('nyc')!);
    let bad = 0;
    for (let t = 0; t < 12; t += DT) {
      F.step(DT, { live: true, steer: 0, head: 0.75 - 0.5 * push(t, 1, 0.4), ref: 0.75, lean: 0, kick: false, wing: true });
      if (F.jolted < 0) bad++;
    }
    expect(bad).toBe(0);
    // (dejarte caer de golpe y quedarte abajo sí: el picado brusco)
    let falls = 0;
    for (let t = 0; t < 2; t += DT) {
      F.step(DT, { live: true, steer: 0, head: 0.75 - 0.5 * Math.min(1, t / 0.18), ref: 0.75, lean: 0, kick: false, wing: true });
      if (F.jolted < 0) falls++;
    }
    expect(falls).toBe(1);
    map(20, () => 1, F);
    expect(F.agl).toBeLessThan(12);
    map(12, (t) => push(t, 2, 0.3), F);
    expect(F.agl).toBeGreaterThan(80);
  });
});
