// Los retos nuevos de Arcos de pie (src/modes/arcs/stand-plus.ts y el hueco que se mueve de obstacles.ts): el techo se pasa
// bajando y aguantando todo su largo; el orbe alto se coge saltando con el brazo estirado y, si se escapa, no hace daño; los
// biombos tapan un tercio y se esquivan en otro (en fila, cada uno en otro tercio); el hueco que se mueve hay que seguirlo; y
// el eslalon son inclinados alternos. Se mezclan en la cola sin tocar lo que no es un arco suelto y recto.
import { describe, expect, it } from 'vitest';
import { HEAD_TOP, type ArcsEnv } from '../../src/modes/arcs/env.js';
import { ArcObsCore } from '../../src/modes/arcs/obstacles.js';
import type { ArcSpec } from '../../src/modes/arcs/patterns.js';
import { LEAP, SCREEN, screenRun, slalomRun, standMix, StandXCore, thirdX } from '../../src/modes/arcs/stand-plus.js';

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const DT = 1 / 72;
const mkEnv = (over: Record<string, number> = {}, seed = 3): ArcsEnv => {
  const set: Record<string, number> = { arcMin: 20, arcMax: 45, arcTiltMax: 25, ...over };
  return { s: (k) => set[k] ?? 0, dv: (k) => set[k] ?? 0, rnd: rng(seed), head: { x: 0, y: 1.6, z: 0 }, calibRef: 1.6, arenaDepth: 10, jumpFastT: 9, beatP: 0, time: 0 };
};

function pass(c: StandXCore, env: ArcsEnv, pose: (c: StandXCore, env: ArcsEnv) => void, hands?: Parameters<StandXCore['update']>[3]) {
  for (let i = 0; i < 72 * 30; i++) {
    pose(c, env);
    const f = c.update(DT, env, true, hands);
    if (f.outcome) return f.outcome;
    if (!c.alive) break;
  }
  throw new Error('no se juzgó');
}

describe('el techo que baja', () => {
  it('es largo: con la dificultad se aguanta más', () => {
    const e = mkEnv(), easy = new StandXCore('roof', e, 2.5, 0), hard = new StandXCore('roof', e, 2.5, 1);
    expect(easy.len).toBeGreaterThanOrEqual(2.5 * 1.8 - 1e-9);
    expect(hard.len).toBeGreaterThan(easy.len);
    expect(easy.ceilY).toBeLessThan(1.6 + HEAD_TOP - 0.2);
  });
  it('de pie, choca', () => {
    const env = mkEnv(), c = new StandXCore('roof', env, 2.5, 0.5);
    expect(pass(c, env, () => {}).kind).toBe('hit');
  });
  it('abajo todo el rato, aguantado', () => {
    const env = mkEnv(), c = new StandXCore('roof', env, 2.5, 0.5);
    const o = pass(c, env, (c, env) => {
      env.head.y = c.ceilY - HEAD_TOP - 0.06;
    });
    expect(o.kind).toBe('pass');
    expect(o.say[0]).toBe('¡Aguantado!');
  });
  it('levantarse a medias, choque, con su aviso', () => {
    const env = mkEnv(), c = new StandXCore('roof', env, 2.5, 0.5);
    const o = pass(c, env, (c, env) => {
      env.head.y = c.z - env.head.z > c.len / 2 ? 1.6 : c.ceilY - HEAD_TOP - 0.06;
    });
    expect(o.kind).toBe('hit');
    expect(o.say[0]).toContain('hasta el final');
  });
});

describe('salta y coge', () => {
  it('está por encima del alcance de pie y sube con la dificultad', () => {
    const e = mkEnv(), a = new StandXCore('leap', e, 3, 0), b = new StandXCore('leap', e, 3, 1);
    expect(a.y).toBeCloseTo(1.6 + LEAP.up[0]);
    expect(b.y).toBeGreaterThan(a.y);
  });
  it('se coge con la mano estirada arriba (saltando); da puntos y cuenta', () => {
    const env = mkEnv(), c = new StandXCore('leap', env, 3, 0.5), hand = { x: 0, y: 0, z: 0 };
    const o = pass(c, env, (c) => {
      hand.x = c.x;
      hand.y = c.y - 0.1;
      hand.z = 0;
    }, { right: hand });
    expect(o.kind).toBe('pass');
    expect(o.rep).toBe(true);
    expect(o.pts).toBe(LEAP.pts);
  });
  it('si se escapa, no hace daño (es un premio)', () => {
    const env = mkEnv(), c = new StandXCore('leap', env, 3, 0.5);
    const o = pass(c, env, () => {}, { right: { x: 0, y: 1.3, z: 0 } });
    expect(o.kind).toBe('lane');
    expect(o.hurt).toBe(false);
  });
});

describe('los biombos', () => {
  it('cada uno tapa su tercio: dentro, choque; en otro tercio, esquivado', () => {
    for (const k of [-1, 0, 1]) {
      const env = mkEnv(), c = new StandXCore('screen', env, 3, 0.5, { third: k, look: 2 });
      expect(c.x).toBeCloseTo(thirdX(k));
      expect(pass(c, env, (c, env) => {
        env.head.x = c.x * 0.8;
      }).kind, `en su tercio ${k}`).toBe('hit');
      for (const j of [-1, 0, 1]) if (j !== k) {
        const env2 = mkEnv(), c2 = new StandXCore('screen', env2, 3, 0.5, { third: k });
        expect(pass(c2, env2, (_, env) => {
          env.head.x = thirdX(j);
        }).kind, `tapa ${k}, en ${j}`).toBe('pass');
      }
    }
  });
  it('quieto en el centro: los de los lados no dan, el del centro sí', () => {
    expect(new StandXCore('screen', mkEnv(), 3, 0, { third: 0 }).screenHits(0)).toBe(true);
    expect(new StandXCore('screen', mkEnv(), 3, 0, { third: 1 }).screenHits(0)).toBe(false);
    expect(SCREEN.w).toBeLessThan(SCREEN.lane / 3);
  });
  it('en fila, cada uno en otro tercio y con hueco para cambiar de lado', () => {
    let series = 0;
    for (let s = 1; s < 40; s++) {
      const r = screenRun(mkEnv({}, s), 0.8);
      if (r.length > 1) series++;
      expect(r.length).toBeLessThanOrEqual(4);
      for (let i = 1; i < r.length; i++) {
        expect(r[i].third).not.toBe(r[i - 1].third);
        expect(r[i - 1].gap ?? 0).toBeGreaterThanOrEqual(0.32);
      }
      for (const q of r) expect(q.look).toBeGreaterThanOrEqual(0), expect(q.look).toBeLessThan(4);
    }
    expect(series).toBeGreaterThan(10);
  });
});

describe('el hueco que se mueve', () => {
  const run = (follow: boolean, seed: number) => {
    const env = mkEnv({}, seed), o = new ArcObsCore('walls', env, 3);
    o.setSlide(env, 0.6);
    for (let i = 0; i < 72 * 20; i++) {
      if (follow) env.head.x = o.gapX(env.head.y);
      const f = o.update(DT, env, true);
      if (f.outcome) return { o, out: f.outcome };
    }
    throw new Error('no llegó');
  };
  it('se desliza mientras llega', () => {
    const env = mkEnv(), o = new ArcObsCore('walls', env, 3);
    o.setSlide(env, 0.5);
    const xs: number[] = [];
    for (let i = 0; i < 200; i++) {
      o.update(DT, env, false);
      xs.push(o.gx);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.4);
  });
  it('siguiéndolo se pasa; quieto, casi siempre choca', () => {
    let hits = 0;
    for (let s = 1; s < 12; s++) {
      expect(run(true, s).out.kind, `semilla ${s}`).toBe('pass');
      if (run(false, s).out.kind === 'hit') hits++;
    }
    expect(hits).toBeGreaterThan(4);
    expect(run(false, 1).out.say[0]).toMatch(/Sigue el hueco|Esquivado|Por el hueco/);
  });
});

describe('el eslalon y la mezcla', () => {
  it('el eslalon: de 4 a 6 inclinados alternos, muy seguidos', () => {
    for (let s = 1; s < 20; s++) {
      const r = slalomRun(mkEnv({}, s), 0.5);
      expect(r.length).toBeGreaterThanOrEqual(4);
      expect(r.length).toBeLessThanOrEqual(6);
      for (let i = 1; i < r.length; i++) expect(Math.sign(r[i].tilt)).toBe(-Math.sign(r[i - 1].tilt));
      for (let i = 0; i < r.length - 1; i++) expect(r[i].gap ?? 1).toBeLessThan(0.6);
    }
  });
  it('solo toca los arcos sueltos y rectos, y salen los cinco', () => {
    const q: ArcSpec[] = [];
    for (let i = 0; i < 400; i++) q.push(i % 4 === 3 ? { kind: 'jump', drop: 0, tilt: 0, hp: 1 } : { kind: 'single', drop: 0.3, tilt: 0, hp: 1, gap: 1 });
    const out = standMix(q, mkEnv(), 0.5, { roof: 0.1, leap: 0.1, screens: 0.1, slide: 0.1, slalom: 0.1 });
    const kinds = new Set(out.map((o) => o.kind));
    for (const k of ['roof', 'leap', 'screen', 'slide', 'jump']) expect(kinds.has(k), k).toBe(true);
    expect(out.some((o) => o.kind === 'single' && o.tilt)).toBe(true);
    expect(out.filter((o) => o.kind === 'jump').length).toBe(100);
  });
  it('a cero, la cola de siempre', () => {
    const q: ArcSpec[] = [{ kind: 'single', drop: 0.3, tilt: 0, hp: 1 }];
    expect(standMix(q, mkEnv(), 0.5, { roof: 0, leap: 0, screens: 0, slide: 0, slalom: 0 })).toBe(q);
  });
});
