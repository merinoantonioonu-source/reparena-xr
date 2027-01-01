// Los bichos de las trampillas: llegan a su hora con el paso de cada uno, atacan de uno en uno y el golpe de tu flexión los tumba.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOORB, HATCH_POS, HatchFoe, HELM, RIM, TINY, Turns, type Beast, type HatchEnv } from '../../src/combat/hatch.js';

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const HL = new Vector3(0, 0.6, 0);
const env = (o: Partial<HatchEnv> = {}): HatchEnv => ({ HL, play: true, active: true, board: true, others: [], hatches: HATCH_POS, drop: 0, pow: 0, ...o });
const make = (beast: Beast, o: { hatch?: number; hp?: number; walkT?: number; boss?: boolean; hard?: number } = {}, seed = 7) => {
  const [x, z] = HATCH_POS[o.hatch ?? 0];
  return new HatchFoe({ beast, s: o.boss ? 2.4 : 1, boss: !!o.boss, hatch: { x, z }, oneArm: false, walkT: o.walkT ?? 11, hp: o.hp ?? 1, hard: o.hard }, rng(seed));
};
const DT = 1 / 72, BEASTS: Beast[] = ['crab', 'mushroom', 'skull'];
const run = (f: HatchFoe, E: HatchEnv, secs: number, each?: (t: number) => boolean | void): number => {
  for (let t = 0; t < secs; t += DT) {
    f.step(DT, E);
    if (each?.(t)) return t;
  }
  return secs;
};

describe('los bichos de las trampillas', () => {
  it('asoman los ojos, salen de un salto por encima del brocal y no lo pisan nunca', () => {
    for (const b of BEASTS) for (let h = 0; h < 4; h++) for (let seed = 1; seed < 6; seed++) {
      const f = make(b, { hatch: h }, seed * 31 + h), E = env();
      let popped = -1, over = 1;
      run(f, E, 9, (t) => {
        if (f.evPop) popped = t;
        const d = Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z);
        if (popped >= 0 && d > RIM - 0.07 && d < RIM + 0.05) over = Math.min(over, f.pos.y);
        if (f.mode !== 'peek' && f.mode !== 'emerge') for (const [x, z] of HATCH_POS) expect(Math.hypot(f.pos.x - x, f.pos.z - z)).toBeGreaterThan(RIM);
      });
      expect(popped).toBeGreaterThan(0.4);
      expect(popped).toBeLessThan(0.95);
      expect(over).toBeGreaterThan(0.05); // (las piedras levantan 4 cm y pico)
    }
  });

  it('el jefe aporrea su reja tres veces, cada una más fuerte, antes de reventarla', () => {
    const f = make('crab', { boss: true }), E = env(), hits: number[] = [];
    let at = -1;
    run(f, E, 3, (t) => {
      if (f.evKnock) hits.push(f.evKnock);
      if (f.evPop) at = t;
      // (mientras tanto, encerrado: nada suyo asoma por encima del suelo)
      if (f.mode === 'peek') expect(f.pos.y + 0.2 * f.s).toBeLessThan(0);
      return at >= 0;
    });
    expect(hits.length).toBe(3);
    expect(hits[2]).toBeGreaterThan(hits[0]);
    expect(at).toBeGreaterThan(1.2);
    expect(at).toBeLessThan(1.8);
  });

  it('llegan a su puesto a la hora que toca, sea cual sea su paso, y sin cruzar el marcador', () => {
    for (const b of BEASTS) for (const walkT of [22, 11, 5]) for (let h = 0; h < 4; h++) {
      const f = make(b, { hatch: h, walkT }, 11 + h * 7), E = env();
      const t = run(f, E, walkT * 1.6 + 3, () => {
        const { x, z } = f.pos;
        if (f.mode === 'go' || f.mode === 'hold') expect(Math.abs(x) < FLOORB.hw && z > FLOORB.z0 && z < FLOORB.z1).toBe(false);
        return f.mode === 'hold';
      });
      expect(t, `${b} ${walkT} ${h}`).toBeGreaterThan(walkT * 0.6);
      expect(t, `${b} ${walkT} ${h}`).toBeLessThan(walkT * 1.12 + 0.8);
    }
    // (también el jefe, tan ancho: su puesto no puede caer dentro del marcador; con su entrada y alguna bravata por el camino, 12,5 s)
    for (const b of BEASTS) for (let h = 0; h < 4; h++) for (const board of [true, false]) {
      const f = make(b, { hatch: h, boss: true, walkT: 8 }, 3 + h);
      expect(run(f, env({ board }), 16, () => f.mode === 'hold'), `jefe ${b} ${h}`).toBeLessThan(12.5);
    }
  });

  it('cada uno con su paso: el cangrejo de lado, la seta a saltos, la calavera en curvas y sin pararse', () => {
    const side = { crab: 0, mushroom: 0, skull: 0 }, still = { crab: 0, mushroom: 0, skull: 0 }, hops = { crab: 0, mushroom: 0, skull: 0 };
    for (const b of BEASTS) {
      const f = make(b, {}, 5), E = env();
      let n = 0, lat = 0, sum = 0, high = 0;
      run(f, E, 8, () => {
        if (f.mode !== 'go') return;
        const v = Math.hypot(f.gait.vx, f.gait.vz), c = Math.cos(f.yaw), s = Math.sin(f.yaw);
        n++;
        if (v < 0.02) still[b]++;
        lat += Math.abs(f.gait.vx * c - f.gait.vz * s);
        sum += v;
        if (f.gait.landed) hops[b]++;
        high = Math.max(high, f.pos.y);
      });
      side[b] = lat / sum;
      still[b] /= n;
      if (b === 'mushroom') expect(high).toBeGreaterThan(0.05);
    }
    expect(side.crab).toBeGreaterThan(0.6);
    expect(side.mushroom).toBeLessThan(0.45);
    expect(hops.mushroom).toBeGreaterThan(3);
    expect(hops.crab + hops.skull).toBe(0);
    expect(still.crab).toBeGreaterThan(0.2); // (a arranques)
    expect(still.skull).toBeLessThan(0.05);
  });

  it('atacan de uno en uno, con su aviso, y nunca antes de su hora', () => {
    for (const hard of [0, 1]) {
      const foes = [0, 1, 2, 3].map((h) => make(BEASTS[h % 3], { hatch: h, walkT: 6, hard, hp: 9 }, 50 + h)), T = new Turns(hard, rng(3)), E = env({ others: foes });
      let bites = 0, first = -1, warn = 0;
      for (let t = 0; t < 40; t += DT) {
        T.step(DT, foes);
        for (const f of foes) f.step(DT, E);
        expect(foes.filter((f) => f.busy).length).toBeLessThanOrEqual(1);
        const r = foes.find((f) => f.mode === 'rear');
        if (r) warn = r.dur;
        for (const f of foes) if (f.evBite) {
          bites++;
          if (first < 0) first = t;
          expect(f.pos.distanceTo(HL)).toBeGreaterThan(0.16); // (nunca dentro de la cara)
          expect(f.pos.distanceTo(HL)).toBeLessThan(0.5);
        }
      }
      expect(first).toBeGreaterThan(6);
      expect(bites).toBeGreaterThan(hard ? 9 : 5);
      expect(warn).toBeGreaterThanOrEqual(hard ? 0.74 : 1.19);
    }
  });

  it('el golpe de tu flexión tumba a los de cerca, hace saltar a los demás y quita el ataque al que iba a dártelo', () => {
    const E = env();
    for (const b of BEASTS) {
      const near = make(b), far = make(b), out = make(b), boss = make(b, { boss: true, hp: 6 });
      for (const [f, z] of [[near, -0.48], [far, -0.68], [out, -1.3], [boss, -0.6]] as [HatchFoe, number][]) {
        f.mode = 'hold';
        f.pos.set(0.2, 0, z);
        f.target.set(0.2, 0, z);
      }
      near.strike();
      near.mode = 'rear';
      near.dur = 1;
      expect(near.tremor(0, -0.05, TINY.reach)).toBe('stop');
      expect(near.busy).toBe(false);
      expect(far.tremor(0, -0.05, TINY.reach)).toBe('hop');
      expect(out.tremor(0, -0.05, TINY.reach)).toBe('');
      expect(boss.tremor(0, -0.05, TINY.reach)).toBe('hop'); // (al jefe no lo tumba)
      let up = 0;
      const t = run(near, E, 3, () => {
        up = Math.max(up, near.pos.y);
        return near.mode !== 'stun';
      });
      expect(up).toBeGreaterThan(0.05);
      expect(t).toBeGreaterThan(0.9);
      expect(t).toBeLessThan(1.7);
      expect(near.pos.y).toBeLessThan(0.05);
    }
    // (en el aire no lo nota)
    const f = make('crab');
    f.mode = 'lunge';
    f.pos.set(0, 0.1, -0.3);
    expect(f.tremor(0, 0, 1)).toBe('');
  });

  it('se encoge al verte bajar, pero no siempre, y no deja un ataque a medias', () => {
    let n = 0;
    for (let seed = 1; seed < 40; seed++) {
      const f = make('mushroom', {}, seed * 13);
      f.mode = 'hold';
      f.pos.set(0.2, 0, -0.48);
      f.target.copy(f.pos);
      f.step(DT, env({ drop: 0.5 }));
      if (f.mode === 'flinch') n++;
    }
    expect(n).toBeGreaterThan(15);
    expect(n).toBeLessThan(39);
  });

  it('muerto, sale volando, da vueltas enteras y se para en el suelo; asomado a la trampilla, se cae al pozo', () => {
    for (const b of BEASTS) {
      const f = make(b), E = env();
      f.mode = 'hold';
      f.pos.set(0.2, 0, -0.5);
      expect(f.hit(1, false, 1, HL, new Vector3(0, -0.2, -1), 1)).toBe(false);
      let up = 0;
      run(f, E, 1.6, () => void (up = Math.max(up, f.pos.y)));
      expect(up).toBeGreaterThan(0.06);
      expect(f.pos.y).toBe(0);
      expect(f.pos.z).toBeLessThan(-0.55);
      expect(Math.abs(f.spin / (Math.PI * 2)) % 1).toBeCloseTo(0, 5);
      const g = make(b);
      run(g, E, 0.3);
      g.hit(1, false, 1, HL, null, 1);
      run(g, E, 0.6);
      expect(g.pos.y).toBeLessThan(-0.3);
    }
  });

  it('la onda del inchworm lo devuelve, dando vueltas, junto a su trampilla, y vuelve a empezar', () => {
    const f = make('crab', { walkT: 9, hp: 3 }), E = env();
    f.mode = 'hold';
    f.pos.set(0.2, 0, -0.5);
    f.sendHome();
    run(f, E, 1);
    expect(Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z)).toBeLessThan(0.45);
    const t = run(f, E, 20, () => f.mode === 'hold');
    expect(t).toBeGreaterThan(5);
    expect(t).toBeLessThan(11);
  });
});

describe('los retos de la batalla diminuta', () => {
  const spec = (beast: Beast, h: number, o: object = {}) => ({ beast, s: 1, boss: false, hatch: { x: HATCH_POS[h][0], z: HATCH_POS[h][1] }, oneArm: false, walkT: 8, hp: 1, ...o });
  const dir = new Vector3(0, 0, -1);

  it('el del casco: los disparos sueltos rebotan, tres se lo quitan y uno cargado se lo arranca y le da', () => {
    const mk = () => {
      const f = new HatchFoe(spec('crab', 0, { helm: HELM.hits }), rng(3));
      run(f, env(), 12, () => f.mode === 'hold');
      return f;
    };
    const a = mk();
    for (let i = 0; i < HELM.hits; i++) {
      expect(a.helm).toBe(HELM.hits - i);
      expect(a.hit(1, false, 1, HL, dir, 1)).toBe(true);
      expect(a.evHelm).toBe(i < HELM.hits - 1 ? 'dent' : 'off');
      run(a, env(), 0.6);
    }
    expect(a.hp).toBe(1); // (todavía no le ha dolido)
    expect(a.hit(1, false, 1, HL, dir, 1)).toBe(false);
    const b = mk();
    expect(b.hit(2, false, HELM.pow, HL, dir, 1)).toBe(false); // (aguantando abajo, uno basta)
    expect(b.evHelm).toBe('off');
    const c = mk();
    c.hit(2, true, 1, HL, dir, 1);
    expect(c.helm).toBe(HELM.hits - 2); // (la perfecta le abolla el doble)
  });

  it('el terremoto los tumba a todos, también al jefe, y les hace saltar el casco', () => {
    for (const boss of [false, true]) {
      const f = new HatchFoe({ ...spec('skull', 1, { helm: boss ? 0 : 3, hp: 9 }), boss, s: boss ? 2.4 : 1 }, rng(5));
      run(f, env(), 14, () => f.mode === 'hold');
      expect(f.tremor(HL.x, HL.z - 0.06, 1.25, 1.7, true)).toBe('stun');
      expect(f.mode).toBe('stun');
      expect(f.helm).toBe(0);
      const t = run(f, env(), 4, () => f.mode !== 'stun');
      expect(t).toBeGreaterThan(1.7);
      expect(t).toBeLessThan(2.6);
    }
  });

  it('el ladrón dorado cruza bajo tu cara, se burla a medio camino, nunca ataca y se tira a la otra trampilla', () => {
    for (const b of BEASTS) for (const [h, to] of [[2, 3], [3, 2], [0, 3], [1, 2]]) for (const hard of [0, 1]) for (let seed = 1; seed < 5; seed++) {
      const f = new HatchFoe(spec(b, h, { exit: { x: HATCH_POS[to][0], z: HATCH_POS[to][1] }, hard }), rng(seed * 71 + h)), E = env(), why = `${b} ${h}→${to} ${hard}`;
      let near = 9, mocks = 0, was = '', dive = 0, close = 0;
      const t = run(f, E, 30, () => {
        expect(f.ready || f.busy, why).toBe(false);
        const d = Math.hypot(f.pos.x - HL.x, f.pos.z - HL.z);
        near = Math.min(near, d);
        if (f.pos.y < 0.1 && d < TINY.reach * 0.85) close += DT;
        if (f.mode === 'taunt' && was !== 'taunt') mocks++;
        was = f.mode;
        if (f.evDive) dive++;
        if (f.mode === 'run') expect(Math.abs(f.pos.x) < FLOORB.hw && f.pos.z > FLOORB.z0 && f.pos.z < FLOORB.z1, `${why}: cruza el marcador`).toBe(false);
        return f.gone;
      });
      expect(t, why).toBeGreaterThan(5); // (da tiempo a un par de flexiones)
      expect(t, why).toBeLessThan(15);
      expect(near, why).toBeLessThan(0.6);
      expect(near, why).toBeGreaterThan(0.3);
      expect(close, `${why}: a tiro de tu golpe`).toBeGreaterThan(1.2);
      expect(mocks, why).toBe(1);
      expect(dive, why).toBe(1);
      expect(f.pos.y, why).toBeLessThan(-0.2);
    }
  });
  it('el golpe de tu flexión lo tumba y luego sigue huyendo', () => {
    const f = new HatchFoe(spec('crab', 2, { exit: { x: HATCH_POS[3][0], z: HATCH_POS[3][1] } }), rng(9)), E = env();
    run(f, E, 20, () => f.mode === 'taunt');
    expect(f.tremor(HL.x, HL.z - 0.06, 0.7)).toBe('stun');
    run(f, E, 3, () => f.mode !== 'stun');
    expect(f.mode).toBe('run');
    expect(run(f, E, 20, () => f.gone)).toBeLessThan(12);
  });

  it('el jefe se presenta con una bomba, recién salido, antes de echar a andar', () => {
    for (const beast of ['crab', 'mushroom', 'skull'] as const) for (let seed = 1; seed < 5; seed++) {
      const f = new HatchFoe({ ...spec(beast, 1, { hp: 8, tricks: true, walkT: 6 }), boss: true, s: 2.4 }, rng(seed)), x = f.home.x, z = f.home.z;
      const t = run(f, env(), 8, () => f.evThrow);
      expect(t, beast).toBeLessThan(5);
      expect(Math.hypot(f.pos.x - x, f.pos.z - z), beast).toBeLessThan(0.65); // (donde cae al saltar fuera)
    }
  });
  it('el jefe: una bomba, un pisotón y un salto a la cara, por turnos y con aviso; y a media vida pide ayuda', () => {
    const mk = (seed: number) => {
      const f = new HatchFoe({ ...spec('mushroom', 0, { hp: 10, tricks: true, walkT: 6 }), boss: true, s: 2.4 }, rng(seed));
      run(f, env(), 4, () => f.mode === 'taunt');
      return f;
    };
    for (let seed = 1; seed < 6; seed++) {
      const f = mk(seed), T = new Turns(0.35, rng(seed)), got: string[] = [];
      let from = 0, high = 0;
      run(f, env(), 40, (t) => {
        const was = f.busy;
        T.step(DT, [f]);
        if (!was && f.busy) from = t;
        high = Math.max(high, f.pos.y);
        for (const [ev, name] of [[f.evThrow, 'bomba'], [f.evBite, 'mordisco'], [f.evSlam, 'pisotón']] as const) if (ev) {
          got.push(name);
          expect(t - from, name).toBeGreaterThan(0.75); // (con tiempo para verlo venir)
        }
        return got.length >= 6;
      });
      expect(got).toEqual(['bomba', 'pisotón', 'mordisco', 'bomba', 'pisotón', 'mordisco']);
      expect(high).toBeGreaterThan(0.3);
    }
    // (mientras se prepara, el golpe de tu flexión se lo quita)
    for (const trick of ['throw', 'crouch']) {
      const f = mk(7);
      for (let i = 0; i < 9 && f.mode !== trick; i++) {
        run(f, env(), 6, () => f.ready && f.mode === 'hold');
        f.strike();
        if (f.mode !== trick) run(f, env(), 6, () => !f.busy);
      }
      expect(f.mode).toBe(trick);
      run(f, env(), 0.3);
      expect(f.tremor(HL.x, HL.z - 0.06, 1)).toBe('stop');
      let thrown = false;
      run(f, env(), 1.2, () => void (thrown ||= f.evThrow || f.evSlam));
      expect(thrown).toBe(false);
    }
    // (y un disparo, no: lo retrasa un poco, pero la bomba sale)
    for (let seed = 1; seed < 5; seed++) {
      const g = mk(seed);
      let bombs = 0;
      run(g, env(), 6, (t) => {
        if (Math.floor(t / 0.9) !== Math.floor((t - DT) / 0.9)) g.hit(0, false, 1, HL, dir, 1);
        if (g.evThrow) bombs++;
        return !g.busy && bombs > 0;
      });
      expect(bombs).toBe(1);
    }
    const f = mk(11);
    let calls = 0;
    for (let i = 0; i < 8; i++) {
      f.hit(1, false, 1, HL, dir, 1);
      if (f.evCall) calls++;
      f.evCall = false;
      run(f, env(), 1);
    }
    expect(calls).toBe(1);
  });
});
