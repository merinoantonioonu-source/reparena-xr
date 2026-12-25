// Los voladores enemigos del vuelo sobre el recorrido (src/modes/trek/plat/fly-foes.ts) y tu rayo al levantar un brazo:
// salen delante y por debajo, atacan de uno en uno con aviso y se esquivan cambiando de sitio; el rayo los derriba; el jefe,
// el dragón oriental, escupe ráfagas y te corta el paso en la Travesía hasta que lo derribas.
import { describe, expect, it } from 'vitest';
import { ArmShot, ARM, FF, FlyFoes, type FfIn } from '../../src/modes/trek/plat/fly-foes.js';
import { MAP_FF } from '../../src/modes/trek/plat/runner.js';
import { FLY, flyIn, Glider } from '../../src/modes/trek/plat/fly.js';
import { course, DT, piece as mk, rng, Sim } from './plat-sim.js';

const you = (o: Partial<FfIn> = {}): FfIn => ({ u: 0, a: 6, vu: 0, va: 0, fight: true, ...o });
const run = (F: FlyFoes, secs: number, I: FfIn | (() => FfIn), seen: string[] = []): string[] => {
  for (let t = 0; t < secs; t += DT) {
    F.step(DT, typeof I === 'function' ? I() : I);
    for (const e of F.ev) seen.push(e.k);
  }
  return seen;
};

describe('los voladores del vuelo', () => {
  it('salen lejos, se te ponen delante y por debajo, y te siguen a tu lado', () => {
    const F = new FlyFoes(rng(3));
    expect(F.spawn('bee')).toBe(true);
    const f = F.foes.find((q) => q.st !== 'off')!;
    expect(f.z).toBeGreaterThan(40);
    run(F, 5, you({ fight: false }));
    expect(f.st).toBe('hold');
    expect(f.z).toBeGreaterThan(FF.keepZ[0] - 1);
    expect(f.z).toBeLessThan(FF.keepZ[1] + 1);
    expect(f.a).toBeLessThan(6);
    // (te apartas 2 m: te sigue)
    const u0 = f.u;
    run(F, 3, you({ u: 2, fight: false }));
    expect(f.u - u0).toBeGreaterThan(1.2);
    // sin pelea, no atacan
    expect(f.st).toBe('hold');
  });
  it('avisa (se echa atrás y ruge) y se lanza adonde vas: quieto, te da; apartándote al verlo lanzarse, lo esquivas', () => {
    const quiet = new FlyFoes(rng(3));
    quiet.spawn('bat');
    const a = run(quiet, 12, you());
    expect(a).toContain('wind');
    expect(a.indexOf('go')).toBeGreaterThan(a.indexOf('wind'));
    expect(a).toContain('hurt');
    const dodge = new FlyFoes(rng(3));
    dodge.spawn('bat');
    let I = you();
    const b: string[] = [];
    for (let t = 0; t < 12 && !b.includes('dodge') && !b.includes('hurt'); t += DT) {
      dodge.step(DT, I);
      for (const e of dodge.ev) b.push(e.k);
      // (al verlo lanzarse, te apartas 2 m a un lado: al echarse atrás todavía te apunta)
      if (b.includes('go')) I = you({ u: 2 });
    }
    expect(b).toContain('dodge');
    expect(b).not.toContain('hurt');
  });
  it('volando, escorarse del todo al verlos lanzarse o escupir (medio segundo de reacción) basta; dejarlo para el final, no', () => {
    const fly = (kind: 'bee' | 'cthulhu', react: number): string[] => {
      const S = new FlyFoes(rng(5)), G = new Glider(), I = flyIn(), out: string[] = [];
      I.range = 0.15;
      S.spawn(kind);
      let wait = -1, till = -1, side = 1, head = 0;
      for (let t = 0; t < 40; t += DT) {
        I.side = head;
        G.step(DT, I);
        G.alt = 6;
        S.step(DT, you({ u: G.u, a: 6, vu: G.vU }));
        for (const e of S.ev) {
          if ((e.k === 'go' || e.k === 'fire') && wait < 0 && t > till) wait = react;
          if (e.k === 'hurt' || e.k === 'dodge') out.push(e.k);
        }
        if (wait > 0 && (wait -= DT) <= 0) {
          side = G.u > 0 ? -1 : 1;
          till = t + 1.1;
          wait = -1;
        }
        head += ((t < till ? side * 0.15 : 0) - head) * (1 - Math.exp(-DT / 0.13));
      }
      return out;
    };
    for (const kind of ['bee', 'cthulhu'] as const) {
      const ok = fly(kind, 0.5);
      expect(ok.length).toBeGreaterThan(3);
      expect(ok).not.toContain('hurt');
    }
    expect(fly('bee', 1.2)).toContain('hurt');
  });
  it('nunca atacan dos a la vez', () => {
    const F = new FlyFoes(rng(7));
    F.spawn('bee');
    F.spawn('bat');
    for (let t = 0; t < 30; t += DT) {
      F.step(DT, you());
      expect(F.foes.filter((f) => f.st === 'wind' || f.st === 'go').length).toBeLessThanOrEqual(1);
    }
  });
  it('el rayo va al que va a atacar (si no, al más cercano): la abeja cae de uno; el pulpo, de dos; sin nadie, no da', () => {
    const F = new FlyFoes(rng(5));
    expect(F.shoot()).toBeNull();
    F.spawn('cthulhu');
    F.spawn('bee');
    run(F, 5, you({ fight: false }));
    const ct = F.foes.find((f) => f.kind === 'cthulhu')!, bee = F.foes.find((f) => f.kind === 'bee')!;
    // (el pulpo se echa atrás para escupir: el rayo va a él)
    ct.st = 'wind';
    ct.t = 0;
    expect(F.shoot()).toBe(ct);
    expect(ct.st).toBe('wind');
    expect(F.shoot()).toBe(ct);
    expect(ct.st).toBe('fall');
    expect(F.shoot()).toBe(bee);
    expect(bee.st).toBe('fall');
    expect(F.kills).toBe(2);
    expect(F.alive).toBe(0);
  });
  it('el jefe escupe ráfagas de tres bolas', () => {
    const F = new FlyFoes(rng(2));
    F.spawn('boss');
    const seen = run(F, 12, you());
    expect(seen.filter((k) => k === 'fire').length).toBeGreaterThanOrEqual(3);
    expect(F.boss).not.toBeNull();
  });
  it('al cruzar el portal se van todos menos el jefe', () => {
    const F = new FlyFoes(rng(2));
    F.spawn('bee');
    F.spawn('boss');
    F.leaveAll();
    expect(F.alive).toBe(1);
    expect(F.boss).not.toBeNull();
  });
});

describe('el rayo al levantar un brazo (como en la plancha a un brazo)', () => {
  const W = (ok: boolean, y: number) => ({ ok, y });
  it('levantar una mano más de 18 cm y aguantarla un instante dispara una vez; al bajarla y volver a subirla, otra', () => {
    const A = new ArmShot(), floor = 0.08;
    const step = (l: number, r: number, secs: number): number[] => {
      const out: number[] = [];
      for (let t = 0; t < secs; t += DT) {
        const s = A.step(DT, W(true, l), W(true, r));
        if (s >= 0) out.push(s);
      }
      return out;
    };
    expect(step(floor, floor, 1)).toEqual([]);
    expect(step(floor + ARM.lift + 0.1, floor, 1)).toEqual([0]); // (una sola vez mientras sigue arriba)
    expect(step(floor, floor, 0.5)).toEqual([]);
    expect(step(floor, floor + ARM.lift + 0.1, 1)).toEqual([1]);
    // (un vaivén pequeño de la flexión no dispara)
    expect(step(floor + ARM.lift * 0.6, floor, 1)).toEqual([]);
  });
  it('con las dos manos arriba, no; y una mano que las gafas no ven no dispara', () => {
    const A = new ArmShot();
    for (let t = 0; t < 1; t += DT) A.step(DT, W(true, 0.08), W(true, 0.08));
    let n = 0;
    for (let t = 0; t < 1; t += DT) if (A.step(DT, W(true, 0.4), W(true, 0.4)) >= 0) n++;
    for (let t = 0; t < 1; t += DT) if (A.step(DT, W(false, 0.4), W(true, 0.08)) >= 0) n++;
    expect(n).toBe(0);
  });
});

describe('los voladores en la Travesía volando', () => {
  const setup = (over: Record<string, number>): Sim => {
    const TOP = 0.45, s = new Sim({ trekAuto: 1, pushDepth: 13, trekFly: 1, flyDown: 13, ...over });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true } });
    s.env.calibRef = TOP;
    s.head.y = TOP - 0.065; // (a media flexión: recto)
    return s;
  };
  it('con «Volando: enemigos por tramo» en 2, salen dos en el tramo; levantar un brazo les lanza el rayo', () => {
    const s = setup({ flyFoes: 2, waves: 3 });
    const G = mk(1, 'gate', 400, 0), C = mk(2, 'chest', 440, 0);
    G.h = FLY.alt0;
    s.load(course([G, C]));
    s.r.calibrate(0.45, 0, 0);
    expect(s.until(() => s.of('ff').filter((e) => e.k === 'spawn').length >= 1, 72 * 120)).toBe(true);
    // las manos apoyadas y, luego, la derecha arriba: el rayo
    s.env.hands.l = { ok: true, x: -0.25, y: 0.08, z: -0.3 };
    s.env.hands.r = { ok: true, x: 0.25, y: 0.08, z: -0.3 };
    s.until(() => false, 72);
    s.env.hands.r.y = 0.4;
    expect(s.until(() => s.of('ff').some((e) => e.k === 'shot' && e.hand === 1), 72 * 2)).toBe(true);
    s.env.hands.r.y = 0.08;
    expect(s.until(() => s.r.atChest(0), 72 * 240)).toBe(true);
    expect(s.of('ff').filter((e) => e.k === 'spawn').length).toBe(2);
  });
  it('sin enemigos (0), no sale ninguno', () => {
    const s = setup({ flyFoes: 0, waves: 3 });
    const G = mk(1, 'gate', 300, 0), C = mk(2, 'chest', 340, 0);
    G.h = FLY.alt0;
    s.load(course([G, C]));
    s.r.calibrate(0.45, 0, 0);
    expect(s.until(() => s.r.atChest(0), 72 * 240)).toBe(true);
    expect(s.of('ff').length).toBe(0);
  });
  it('en el último tramo, el dragón te corta el paso hasta que lo derribas', () => {
    const s = setup({ flyFoes: 0, waves: 1 });
    const G = mk(1, 'gate', 300, 0), C = mk(2, 'chest', 340, 0);
    G.h = FLY.alt0;
    s.load(course([G, C]));
    s.r.calibrate(0.45, 0, 0);
    expect(s.until(() => s.of('ff').some((e) => e.k === 'spawn' && e.big), 72 * 120)).toBe(true);
    const d0 = s.r.dist;
    s.until(() => false, 72 * 6);
    expect(s.r.dist - d0).toBeLessThan(0.5); // (parado mientras vuela)
    // a rayos (la mano derecha arriba y abajo) hasta derribarlo
    s.env.hands.l = { ok: true, x: -0.25, y: 0.08, z: -0.3 };
    s.env.hands.r = { ok: true, x: 0.25, y: 0.08, z: -0.3 };
    for (let i = 0; i < 12 && !s.of('ff').some((e) => e.k === 'kill' && e.big); i++) {
      s.env.hands.r.y = 0.4;
      s.until(() => false, 36);
      s.env.hands.r.y = 0.08;
      s.until(() => false, 36);
    }
    expect(s.of('ff').some((e) => e.k === 'kill' && e.big)).toBe(true);
    expect(s.until(() => s.r.atChest(0), 72 * 240)).toBe(true);
  });
});

describe('los voladores sobre el mapa (vuelo libre)', () => {
  const setup = (n: number): Sim => {
    const s = new Sim({ trekAuto: 1, trekFly: 1, flyFoes: n });
    s.env.ex = 'pushup';
    s.env.mem.set('reparenaxr-movecal', { seen: { plank: true, stand: true } });
    return s;
  };
  it('salen solos (con 2, el primero a los 20 s), te dan si sigues igual y virar al rugir te aparta', () => {
    const s = setup(2), R = s.r, f = { speed: 30, heading: 0, alt: 300 };
    const go = (secs: number, turn = 0, until?: () => boolean): void => {
      for (let t = 0; t < secs && !until?.(); t += DT) {
        f.heading -= turn * DT;
        R.ffMap(DT, f, true);
      }
    };
    go(MAP_FF.first - 1);
    expect(R.ffoes.alive).toBe(0);
    go(2);
    expect(R.ffoes.alive).toBe(1);
    // quieto, te da
    go(20, 0, () => R.ffHurt > 0);
    expect(R.ffHurt).toBe(1);
    // al lanzarse otra vez, viras a la derecha: te apartas (de lado, en su marco) y lo esquivas
    const F = R.ffoes, hurt = R.ffHurt;
    go(20, 0, () => F.foes.some((q) => q.st === 'go'));
    go(1.5, 0.6);
    expect(R.ffU).toBeGreaterThan(0.8);
    expect(R.ffHurt).toBe(hurt);
  });
  it('el dragón, cada pocos minutos; con 0, ninguno', () => {
    const s = setup(2), f = { speed: 30, heading: 0, alt: 300 };
    let big = false;
    for (let t = 0; t < MAP_FF.boss + 2 && !big; t += DT) {
      s.r.ffMap(DT, f, true);
      big = !!s.r.ffoes.boss;
    }
    expect(big).toBe(true);
    const z = setup(0);
    for (let t = 0; t < MAP_FF.boss + 2; t += DT) z.r.ffMap(DT, f, true);
    expect(z.r.ffoes.alive).toBe(0);
  });
});

describe('los voladores sobre el mapa no se meten en los edificios', () => {
  it('con un tejado más alto debajo, suben por encima de él y no bajan de ahí', () => {
    const F = new FlyFoes(rng(3));
    F.spawn('bee');
    const f = F.foes.find((q) => q.st !== 'off')!;
    run(F, 5, you({ fight: false }));
    const a0 = f.a;
    F.floor(f.id, a0 + 4);
    run(F, 1.5, you({ fight: false }));
    expect(f.a).toBeGreaterThan(a0 + 3.8);
    // (sin tejado debajo, vuelve a su sitio)
    F.floor(f.id, -Infinity);
    run(F, 3, you({ fight: false }));
    expect(f.a).toBeLessThan(a0 + 1);
  });
});
