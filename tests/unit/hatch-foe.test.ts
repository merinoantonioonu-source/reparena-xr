// Los bichos de las trampillas: llegan a su hora con el paso de cada uno, atacan de uno en uno y el golpe de tu flexión los tumba.
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLOORB, HATCH_POS, HatchFoe, RIM, TINY, Turns, type Beast, type HatchEnv } from '../../src/combat/hatch.js';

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
