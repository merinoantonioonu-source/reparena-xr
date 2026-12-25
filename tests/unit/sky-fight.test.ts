/** El combate en el parapente: el vuelo, los voladores que te siguen y atacan, disparar con la mirada, la onda, esquivar
 * cambiando de rumbo, el jefe y las islas (siempre por debajo de lo que se vuela, con sus árboles apoyados). */
import { describe, expect, it } from 'vitest';
import { ISLE_SLAB, ISLE_SLAB_Y, ISLES, SKY, SKY_KIND, SkyFight, SkyIsles, type SkyEv, type SkyIn } from '../../src/modes/bars/sky-fight.js';
import { placedTop } from '../../src/env/rock-top.js';

const DT = 1 / 72;
// (azar con semilla: siempre igual)
const seeded = (s = 7) => () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const mkIn = (o: Partial<SkyIn> = {}): SkyIn => ({ steer: 0, climb: 0, gear: 1, fight: true, ...o });
/** Hace volar `secs` s; devuelve los sucesos. */
const run = (S: SkyFight, secs: number, I: SkyIn | ((t: number, S: SkyFight) => SkyIn)): SkyEv[] => {
  const out: SkyEv[] = [];
  for (let t = 0; t < secs; t += DT) {
    S.step(DT, typeof I === 'function' ? I(t, S) : I);
    for (const E of S.ev) out.push({ ...E });
  }
  return out;
};
const alive = (S: SkyFight) => S.foes.filter((F) => F.st !== 'off' && F.st !== 'fall');
/** El ángulo (rad) entre hacia donde vuelas y un volador. */
const offAxis = (S: SkyFight, F: { x: number; z: number }): number => {
  const dx = F.x - S.x, dz = F.z - S.z, d = Math.hypot(dx, dz);
  return Math.acos((dx * S.fwdX() + dz * S.fwdZ()) / d);
};

describe('el combate en el parapente: el vuelo', () => {
  it('vuela hacia delante a la marcha de crucero; la marcha corre más; vira hacia donde te ladeas', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    run(S, 5, mkIn({ fight: false }));
    expect(S.z).toBeLessThan(-30);
    expect(Math.abs(S.x)).toBeLessThan(0.01);
    expect(S.speed).toBeCloseTo(SKY.speed, 1);
    run(S, 5, mkIn({ gear: 4, fight: false }));
    expect(S.speed).toBeGreaterThan(SKY.speed * 1.9);
    const h = S.heading;
    run(S, 2, mkIn({ steer: 1, fight: false }));
    expect(S.heading).toBeLessThan(h - 0.3); // (a la derecha)
  });

  it('el remo sube y los brazos estirados bajan, sin pasar del techo ni del suelo de nubes', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    run(S, 3, mkIn({ climb: 0.3, fight: false }));
    expect(S.y).toBeGreaterThan(SKY.alt0 + 3);
    run(S, 60, mkIn({ climb: 1, fight: false }));
    expect(S.y).toBeLessThanOrEqual(SKY.ceil + 0.5);
    run(S, 60, mkIn({ climb: -0.37, fight: false }));
    expect(S.y).toBeGreaterThanOrEqual(SKY.floor - 0.5);
    expect(S.y).toBeLessThan(SKY.floor + 2);
  });
});

describe('el combate en el parapente: el picado y la subida brusca', () => {
  it('el picado baja unos 12 m de golpe (sin pasar del suelo de nubes) y la subida brusca sube; hay que esperar entre uno y otro', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    S.y = 60;
    expect(S.jolt(-1)).toBe(true);
    expect(S.jolt(1)).toBe(false); // (en pleno picado)
    run(S, SKY.joltT + 0.05, mkIn({ fight: false, climb: 0.04 }));
    expect(S.y).toBeLessThan(60 - SKY.jolt + 1.5);
    expect(S.jolting).toBe(false);
    run(S, SKY.joltCool, mkIn({ fight: false, climb: 0.04 }));
    const y = S.y;
    expect(S.jolt(1)).toBe(true);
    run(S, SKY.joltT + 0.05, mkIn({ fight: false, climb: 0.04 }));
    expect(S.y).toBeGreaterThan(y + SKY.jolt - 1.5);
    // (pegado al suelo de nubes, no hay picado)
    S.y = SKY.floor + 0.5;
    run(S, SKY.joltCool + 0.1, mkIn({ fight: false }));
    expect(S.jolt(-1)).toBe(false);
  });

  it('picando o subiendo de golpe al verlos lanzarse (o escupir), se esquivan casi siempre', () => {
    const S = new SkyFight(seeded(3));
    S.reset(0);
    S.startWave(1, 20, false);
    let dir = 1, wait = -1;
    const evs = run(S, 60, (t, Q) => {
      for (const E of Q.ev) if (E.k === 'lunge' || E.k === 'fire') wait = 0.3;
      if (wait > 0 && (wait -= DT) <= 0) {
        Q.jolt(dir);
        dir = -dir;
      }
      return mkIn();
    });
    const hurt = evs.filter((e) => e.k === 'hurt').length, dodge = evs.filter((e) => e.k === 'dodge').length;
    expect(dodge).toBeGreaterThan(3);
    expect(hurt).toBeLessThan(dodge / 3);
  });
});

describe('el combate en el parapente: los corazones', () => {
  it('sin vidas que recuperar no sale ninguno; con ellas, sale por delante y se coge pasando a través', () => {
    const S = new SkyFight(seeded(9));
    S.reset(0);
    run(S, 60, mkIn({ fight: true }));
    expect(S.heart.on).toBe(false);
    expect(S.ev.some((e) => e.k === 'heart')).toBe(false);
    S.hearts = true;
    let seen = false;
    // (vuela hacia él: vira y sube o baja hacia donde está)
    const evs = run(S, 90, (t, Q) => {
      const H = Q.heart;
      if (!H.on) return mkIn({ fight: true });
      seen = true;
      const dx = H.x - Q.x, dz = H.z - Q.z, side = dx * -Q.fwdZ() + dz * Q.fwdX();
      return mkIn({ fight: true, steer: Math.max(-1, Math.min(1, side / 15)), climb: Math.max(-0.5, Math.min(1, (H.y - Q.y) / 6)) });
    });
    expect(seen).toBe(true);
    expect(evs.filter((e) => e.k === 'heart').length).toBeGreaterThan(0);
  });
});

describe('el combate en el parapente: los voladores', () => {
  it('cada oleada trae tanta vida como remos pide; salen de uno en uno, como mucho dos en la primera', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    S.startWave(0, 10, false);
    expect(S.left).toBe(10);
    let most = 0;
    run(S, 20, (t, Q) => {
      most = Math.max(most, alive(Q).length);
      return mkIn({ fight: false });
    });
    expect(most).toBe(2);
    for (const F of alive(S)) expect(['bee', 'bat']).toContain(F.kind);
  });

  it('se te ponen delante, a la vista, y te siguen al virar', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    S.startWave(2, 12, false);
    run(S, 12, mkIn({ fight: false }));
    expect(alive(S).length).toBe(3);
    for (const F of alive(S)) {
      expect(offAxis(S, F)).toBeLessThan(0.6);
      expect(Math.hypot(F.x - S.x, F.z - S.z)).toBeLessThan(SKY.keep[1] + 8);
    }
    // un giro de 90° y siguen delante
    run(S, 6, mkIn({ steer: 1, fight: false }));
    run(S, 4, mkIn({ fight: false }));
    for (const F of alive(S)) expect(offAxis(S, F)).toBeLessThan(0.7);
  });

  it('atacan de uno en uno; si no cambias de rumbo, te dan', () => {
    const S = new SkyFight(seeded(3));
    S.reset(0);
    S.startWave(1, 20, false);
    let both = false;
    const evs = run(S, 40, (t, Q) => {
      if (Q.foes.filter((F) => F.st === 'wind' || F.st === 'lunge').length > 1) both = true;
      return mkIn();
    });
    expect(both).toBe(false);
    expect(evs.filter((e) => e.k === 'hurt').length).toBeGreaterThan(2);
    expect(evs.filter((e) => e.k === 'dodge').length).toBeLessThan(evs.filter((e) => e.k === 'hurt').length);
  });

  it('virando en cuanto se echan atrás (el aviso), se esquivan casi siempre', () => {
    const S = new SkyFight(seeded(3));
    S.reset(0);
    S.startWave(1, 20, false);
    // (al verlo echarse atrás, viras a un lado hasta que pasa, cada vez al otro)
    let turn = 0, side = 1;
    const evs = run(S, 60, (t, Q) => {
      for (const E of Q.ev) {
        if (E.k === 'wind') {
          side = -side;
          turn = 1.5;
        }
      }
      turn -= DT;
      return mkIn({ steer: turn > 0 ? side : 0 });
    });
    const hurt = evs.filter((e) => e.k === 'hurt').length, dodge = evs.filter((e) => e.k === 'dodge').length;
    expect(dodge).toBeGreaterThan(3);
    expect(hurt).toBeLessThan(dodge / 3);
  });
});

describe('el combate en el parapente: apartarse al verlos venir', () => {
  /** Vuela 60 s y, cada vez que uno se lanza o escupe, tira del brazo contrario `react` s después (la cabeza tarda en irse 14 cm). */
  const fly = (seed: number, wave: number, react: number): { hurt: number; dodge: number } => {
    const S = new SkyFight(seeded(seed));
    S.reset(0);
    S.startWave(wave, 40, false);
    let wait = -1, till = -1, side = 1, head = 0, steer = 0, now = 0;
    const evs = run(S, 60, (t, Q) => {
      now = t;
      for (const E of Q.ev) if ((E.k === 'lunge' || E.k === 'fire') && wait < 0 && t > till) wait = react;
      if (wait > 0 && (wait -= DT) <= 0) {
        side = -side;
        till = now + 2;
        wait = -1;
      }
      head += ((t < till ? side * 0.14 : 0) - head) * (1 - Math.exp(-DT / 0.15));
      const s = Math.sign(head) * Math.max(0, Math.min(1, (Math.abs(head) - 0.03) / 0.11));
      steer += (s - steer) * (1 - Math.exp(-DT / 0.15));
      return mkIn({ steer });
    });
    return { hurt: evs.filter((e) => e.k === 'hurt').length, dodge: evs.filter((e) => e.k === 'dodge').length };
  };
  it('reaccionando en cuanto se lanzan (0,35 s), tirar de un brazo basta casi siempre; tarde, te dan', () => {
    for (const wave of [0, 1, 2]) {
      const quick = { hurt: 0, dodge: 0 }, late = { hurt: 0, dodge: 0 };
      for (let sd = 1; sd <= 6; sd++) {
        const a = fly(sd * 13, wave, 0.35), b = fly(sd * 13, wave, 1.2);
        quick.hurt += a.hurt;
        quick.dodge += a.dodge;
        late.hurt += b.hurt;
        late.dodge += b.dodge;
      }
      expect(quick.hurt / (quick.hurt + quick.dodge)).toBeLessThan(0.15);
      expect(late.hurt / (late.hurt + late.dodge)).toBeGreaterThan(quick.hurt / (quick.hurt + quick.dodge) + 0.15);
    }
  });
});

describe('el combate en el parapente: tus disparos', () => {
  // (un dragón quieto delante, para apuntar)
  const withFoes = (): SkyFight => {
    const S = new SkyFight(seeded());
    S.reset(0);
    S.startWave(2, 30, false);
    run(S, 12, mkIn({ fight: false }));
    return S;
  };

  it('el remo dispara al más cercano a tu mirada (sin apuntar exacto); mirando a otro lado, no da', () => {
    const S = withFoes(), F = alive(S)[0];
    // (mirando hacia él, algo desviado: da al más cercano a la mirada, que es él o uno aún más cerca de ella)
    const dx = F.x - S.x, dy = F.y - S.y + 1.5, dz = F.z - S.z, m = Math.hypot(dx, dy, dz);
    const angle = (Q: typeof F): number => Math.acos(((Q.x - S.x) * dx + (Q.y - S.y) * dy + (Q.z - S.z) * dz) / (m * Math.hypot(Q.x - S.x, Q.y - S.y, Q.z - S.z)));
    const want = alive(S).reduce((a, b) => (angle(b) < angle(a) ? b : a)), hp = want.hp;
    const E = S.shoot(dx, dy, dz, 1);
    expect(E.id).toBe(want.id);
    expect(want.hp).toBe(hp - 1);
    // (mirando atrás)
    const M = S.shoot(-S.fwdX(), 0, -S.fwdZ(), 1);
    expect(M.n).toBe(-1);
  });

  it('el explosivo quita el doble; derribado, cae entre las nubes, cuenta y, sin ninguno, la oleada se acaba', () => {
    const S = new SkyFight(seeded());
    S.reset(0);
    S.startWave(0, 2, false);
    run(S, 12, mkIn({ fight: false }));
    let kills = 0, guard = 0;
    while (!S.cleared && guard++ < 20) {
      const F = alive(S)[0];
      if (!F) {
        run(S, 2, mkIn({ fight: false }));
        continue;
      }
      S.shoot(F.x - S.x, F.y - S.y, F.z - S.z, 2);
      kills += S.ev.filter((e) => e.k === 'kill').length;
    }
    expect(S.cleared).toBe(true);
    expect(S.kills).toBeGreaterThan(0);
    const y0 = S.foes.find((F) => F.st === 'fall')?.y ?? 0;
    run(S, 1, mkIn({ fight: false }));
    const fall = S.foes.find((F) => F.st === 'fall');
    if (fall) expect(fall.y).toBeLessThan(y0);
  });

  it('la onda de la carga da a todos los que tengas cerca, con la fuerza de la carga', () => {
    const S = withFoes(), A = alive(S), hp = A.map((F) => F.hp);
    const n = S.blast(2);
    expect(n).toBe(A.length);
    A.forEach((F, i) => expect(F.hp === 0 || F.hp === hp[i] - 2).toBe(true));
  });
});

describe('el combate en el parapente: el dragón oriental', () => {
  it('sale desde la segunda oleada y serpentea: grandes eses de lado a lado, mucho más que los demás', () => {
    const S = new SkyFight(seeded(4));
    S.reset(0);
    S.startWave(2, 40, false);
    // (lo que se aparta de lado respecto a ti, de cada clase)
    const lo: Record<string, number> = {}, hi: Record<string, number> = {};
    run(S, 40, (t, Q) => {
      for (const F of Q.foes) {
        if (F.st !== 'hold') continue;
        const side = (F.x - Q.x) * -Q.fwdZ() + (F.z - Q.z) * Q.fwdX(), k = `${F.kind}${F.id}`;
        lo[k] = Math.min(lo[k] ?? side, side);
        hi[k] = Math.max(hi[k] ?? side, side);
      }
      // (los que no son dragones orientales, derribados: así salen ellos)
      for (const F of Q.foes) if (F.st === 'hold' && F.kind !== 'serpent' && F.t > 3) Q.hit(F.id, 9);
      return mkIn({ fight: false });
    });
    const swing = (kind: string): number => Math.max(0, ...Object.keys(lo).filter((k) => k.startsWith(kind)).map((k) => hi[k] - lo[k]));
    expect(swing('serpent')).toBeGreaterThan(9);
    expect(swing('serpent')).toBeGreaterThan(swing('bee') * 2);
    expect(SKY_KIND.serpent.len).toBeGreaterThan(10);
  });
});

describe('el combate en el parapente: el jefe', () => {
  it('en su oleada sale el dragón grande, con más vida, y escupe ráfagas de tres', () => {
    const S = new SkyFight(seeded(5));
    S.reset(0);
    S.startWave(4, 20, true);
    const evs = run(S, 25, mkIn({ steer: 0.3 }));
    expect(evs.some((e) => e.k === 'boss')).toBe(true);
    const B = S.bossFoe!;
    expect(B.hpMax).toBeGreaterThanOrEqual(SKY.bossHp);
    expect(B.hpMax).toBe(12);
    // (bolas grandes, de tres en tres: la primera ráfaga, en poco más de un segundo)
    const big = evs.filter((e) => e.k === 'fire' && e.big);
    expect(big.length).toBeGreaterThanOrEqual(3);
    // (el jefe, el dragón oriental grande: largo de verdad)
    expect(SKY_KIND.boss.len!).toBeGreaterThan(SKY_KIND.serpent.len! * 2);
  });
});

describe('las islas del cielo', () => {
  it('siempre por debajo de lo más bajo que se vuela (árboles incluidos), con cada árbol apoyado en su roca', () => {
    const I = new SkyIsles(seeded(11));
    I.reset(0, 0);
    let x = 0, z = 0;
    for (let k = 0; k < 40; k++) {
      z -= 60;
      x += 20;
      I.step(x, z, -0.3);
      for (const S of I.list) {
        expect(S.y + 2.482 * S.s * ISLE_SLAB_Y).toBeLessThanOrEqual(ISLES.top);
        for (const T of S.deco) {
          // (de pie en la losa: su pie, a ras o un poco hundido, nunca en el aire)
          const t = placedTop(ISLE_SLAB, S.x, S.y, S.z, S.ry, S.s, S.s * ISLE_SLAB_Y, S.s, T.x, T.z)!;
          expect(t).not.toBeNull();
          expect(T.y).toBeLessThanOrEqual(t);
          expect(T.y).toBeGreaterThan(t - 0.6);
          expect(T.y + T.sc * ISLES.treeH).toBeLessThan(SKY.floor);
        }
      }
    }
    // (y nunca se quedan atrás: siempre alrededor de donde vas)
    for (const S of I.list) expect(Math.hypot(S.x - x, S.z - z)).toBeLessThan((S.far ? ISLES.big.gone : ISLES.gone) + 1);
    expect(I.list.some((S) => S.deco.length > 6)).toBe(true);
    expect(I.list.filter((S) => S.far).length).toBe(ISLES.big.n);
  });

  it('las cascadas salen del borde de la losa (fuera de la roca, a la altura de su borde) y las grandes siempre llevan una', () => {
    const I = new SkyIsles(seeded(5));
    I.reset(0, 0);
    let n = 0;
    for (let k = 0; k < 30; k++) {
      I.step(k * 40, -k * 60, -0.4);
      for (const S of I.list) {
        if (S.far) expect(S.fall).not.toBeNull();
        const f = S.fall;
        if (!f) continue;
        n++;
        // (fuera de la losa: el agua no la atraviesa)
        expect(placedTop(ISLE_SLAB, S.x, S.y, S.z, S.ry, S.s, S.s * ISLE_SLAB_Y, S.s, f.x, f.z)).toBeNull();
        // (pero pegada a ella: un paso hacia dentro ya es roca)
        const cx = S.x + 0.28 * S.s, cz = S.z + 0.28 * S.s, d = Math.hypot(f.x - cx, f.z - cz), back = (ISLES.fallOut + 0.1) * S.s;
        expect(placedTop(ISLE_SLAB, S.x, S.y, S.z, S.ry, S.s, S.s * ISLE_SLAB_Y, S.s, cx + ((f.x - cx) * (d - back)) / d, cz + ((f.z - cz) * (d - back)) / d)).not.toBeNull();
        expect(f.y).toBeLessThanOrEqual(ISLES.top);
        expect(f.w).toBeGreaterThan(1);
        // (de cara hacia fuera)
        expect(Math.sin(f.ry) * (f.x - cx) + Math.cos(f.ry) * (f.z - cz)).toBeGreaterThan(0);
      }
    }
    expect(n).toBeGreaterThan(30);
  });
});
