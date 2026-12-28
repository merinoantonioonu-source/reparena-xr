// Flow con bastones (src/modes/flow/bat.ts): la coreografía al compás, el golpe con el bastón de cada mano, la diana fuerte
// y el triángulo.
import { describe, expect, it } from 'vitest';
import { BAT, BAT_FOCUS, batChart, batPlan, BatRun, batStep, type BatFocus, type BatNote, type BatPose } from '../../src/modes/flow/bat';

const DT = 1 / 72, B = { ref: 1.6, depth: 0.26 };
const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const off = (): BatPose => ({ ok: false, bx: 0, by: 0, bz: 0, tx: 0, ty: 0, tz: 0 });
const note = (t: number, k: BatNote['k'], hand: 0 | 1, u = 0.4, y = 1.3, dx = 1, dy = 0): BatNote => ({ t, k, hand, u, y, tri: 'squat', dx, dy });
/** El bastón que barre de lado a la altura `y` y a `z` del plano del golpe, pasando por `u0` a `u1` en `secs`. */
const swing = (R: BatRun, hand: 0 | 1, t0: number, u0: number, u1: number, y: number, secs: number, head = { u: 0, y: B.ref }) => {
  const evs: string[] = [];
  const n = Math.max(2, Math.round(secs / DT));
  for (let i = 0; i <= n; i++) {
    // (el bastón, quieto en profundidad donde estará la diana —que pasa por el plano del golpe en t = 3— al cruzar u = 0,4)
    const tc = t0 + (secs * (0.4 - u0)) / (u1 - u0), t = t0 + i * DT, u = u0 + ((u1 - u0) * i) / n, z = BAT.hitZ + (3 - tc) * BAT.speed;
    const p: BatPose = { ok: true, bx: u, by: y - 0.35, bz: z, tx: u, ty: y + 0.3, tz: z };
    const E = R.step(t, DT, hand ? off() : p, hand ? p : off(), head.u, head.y, B);
    for (const e of E) evs.push(e.k);
  }
  return evs;
};

describe('Flow con bastones', () => {
  it('la coreografía: al compás, con las dos manos, alguna fuerte y algún triángulo; más densa con el rango', () => {
    const beat = 0.5, C = batChart(10, beat, 24, 2, B, rng(4));
    expect(C.length).toBeGreaterThan(24 * 1.5);
    // (sin agobiar: en los rangos bajos, como mucho dos golpes por compás y nunca dos de la misma mano a menos de un pulso)
    expect(C.filter((n) => n.k !== 'tri').length).toBeLessThanOrEqual(24 * 2 + 24);
    for (const n of C) if (n.k !== 'tri') expect(Math.hypot(n.dx, n.dy)).toBeCloseTo(1, 6);
    // (cada golpe, en un pulso o en medio)
    for (const n of C) expect(((n.t - 10) / (beat / 2)) % 1).toBeCloseTo(0, 6);
    expect(C.some((n) => n.hand === 0)).toBe(true);
    expect(C.some((n) => n.hand === 1)).toBe(true);
    expect(C.some((n) => n.k === 'power')).toBe(true);
    expect(C.some((n) => n.k === 'tri')).toBe(true);
    // (al alcance: ni pegadas al suelo ni por encima de la cabeza más de 30 cm)
    for (const n of C) {
      expect(n.y).toBeGreaterThan(0.5);
      expect(n.y).toBeLessThan(B.ref + 0.31);
      expect(Math.abs(n.u)).toBeLessThanOrEqual(1.2);
    }
    // (abiertas, pedido del usuario: alguna pasa del metro a un lado, para estirarse; y alguna baja, para agacharse)
    expect(C.some((n) => Math.abs(n.u) > 0.95)).toBe(true);
    expect(C.some((n) => n.k !== 'tri' && n.y < B.ref - 0.6)).toBe(true);
    expect(batChart(10, beat, 24, 6, B, rng(4)).length).toBeGreaterThan(C.length);
  });
  it('salen antes y pasan por el plano del golpe justo en su pulso', () => {
    const R = new BatRun();
    R.load([note(5, 'orb', 1)]);
    R.step(5 - BAT.lead - 0.1, DT, off(), off(), 0, B.ref, B);
    expect(R.live.length).toBe(0);
    R.step(5 - BAT.lead + 0.01, DT, off(), off(), 0, B.ref, B);
    expect(R.live.length).toBe(1);
    R.step(5, DT, off(), off(), 0, B.ref, B);
    expect(R.live[0].z).toBeCloseTo(BAT.hitZ, 6);
  });
  it('un golpe con su bastón la rompe (más deprisa, más puntos); con el otro, no; apoyarlo, tampoco', () => {
    const fast = new BatRun(), slow = new BatRun(), wrong = new BatRun(), rest = new BatRun();
    for (const R of [fast, slow, wrong, rest]) R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(swing(fast, 1, 2.9, 0.1, 0.8, 1.3, 0.15)).toContain('hit');
    expect(swing(slow, 1, 2.75, 0.1, 0.8, 1.3, 0.45)).toContain('hit');
    expect(fast.score).toBeGreaterThan(slow.score);
    expect(swing(wrong, 0, 2.9, 0.1, 0.8, 1.3, 0.15)).not.toContain('hit');
    expect(swing(rest, 1, 2.9, 0.4, 0.42, 1.3, 0.2)).not.toContain('hit');
  });
  it('la diana fuerte: flojo, se agrieta y sigue; fuerte, se rompe', () => {
    const R = new BatRun();
    R.load([note(3, 'power', 1, 0.4, 1.3, -1, 0)]);
    const a = swing(R, 1, 2.8, 0.48, 0.32, 1.3, 0.1);
    expect(a).toContain('crack');
    expect(a).not.toContain('hit');
    const b = swing(R, 1, 2.95, 0.9, 0.1, 1.3, 0.1);
    expect(b).toContain('hit');
  });
  it('la que pasa sin golpear se pierde y rompe la racha', () => {
    const R = new BatRun();
    R.load([note(2, 'orb', 0), note(2.5, 'orb', 1)]);
    const evs: string[] = [];
    for (let t = 0; t < 4; t += DT) for (const e of R.step(t, DT, off(), off(), 0, B.ref, B)) evs.push(e.k);
    expect(evs.filter((k) => k === 'miss').length).toBe(2);
    expect(R.combo).toBe(0);
    expect(R.done).toBe(true);
  });
  it('el triángulo: agachado (o a su lado en el de zancada), pasa; de pie, no', () => {
    const run = (shape: BatNote['tri'], hu: number, hy: number): string[] => {
      const R = new BatRun(), evs: string[] = [];
      R.load([{ t: 2, k: 'tri', hand: 0, u: 0, y: 1.3, tri: shape, dx: 0, dy: 0 }]);
      for (let t = 0; t < 3; t += DT) for (const e of R.step(t, DT, off(), off(), hu, hy, B)) evs.push(e.k);
      return evs;
    };
    expect(run('squat', 0, B.ref - 0.2)).toContain('tri');
    expect(run('squat', 0, B.ref)).toContain('triMiss');
    expect(run('lungeR', 0.3, B.ref - 0.2)).toContain('tri');
    expect(run('lungeR', -0.3, B.ref - 0.2)).toContain('triMiss');
  });
  it('hacia la punta del capirote: hacia otro lado no la rompe (y lo dice una vez)', () => {
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3, -1, 0)]);
    const a = swing(R, 1, 2.9, 0.1, 0.8, 1.3, 0.15);
    expect(a).toContain('wrong');
    expect(a).not.toContain('hit');
    expect(a.filter((k) => k === 'wrong').length).toBe(1);
    const Q = new BatRun();
    Q.load([note(3, 'orb', 1, 0.4, 1.3, -1, 0)]);
    expect(swing(Q, 1, 2.9, 0.8, 0.1, 1.3, 0.15)).toContain('hit');
  });
});

describe('Flow con bastones: acertar sin tener que ser exacto', () => {
  // (el bastón barre de lado y sube `rise` m mientras barre; con `over`, su extremo de abajo pasa a esos m por encima del
  // centro de la diana: solo la roza)
  const sweep = (R: BatRun, over: number | null, rise: number): string[] => {
    const evs: string[] = [], secs = 0.15, n = Math.round(secs / DT), t0 = 2.9, u0 = 0.1, u1 = 0.8;
    for (let i = 0; i <= n; i++) {
      const t = t0 + i * DT, u = u0 + ((u1 - u0) * i) / n, y = 1.3 - rise / 2 + (rise * i) / n;
      const tc = t0 + (secs * (0.4 - u0)) / (u1 - u0), z = BAT.hitZ + (3 - tc) * BAT.speed;
      const lo = over === null ? y - 0.35 : 1.3 + over;
      const p: BatPose = { ok: true, bx: u, by: lo, bz: z, tx: u, ty: lo + 0.65, tz: z };
      for (const e of R.step(t, DT, off(), p, 0, B.ref, B)) evs.push(e.k);
    }
    return evs;
  };
  it('vale darle con cualquier parte de la pelota (rozando su borde también)', () => {
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(sweep(R, BAT.r + 0.04, 0)).toContain('hit');
    const far = new BatRun();
    far.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(sweep(far, BAT.r + 0.2, 0)).not.toContain('hit'); // (lejos de ella, no)
  });
  it('la dirección, más o menos la del capirote: torcido unos 60°, vale', () => {
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(sweep(R, null, 0.7 * Math.tan(Math.PI / 3))).toContain('hit');
  });
  it('las pelotas, de 38 cm; la dorada, del mismo tamaño (la diferencia es el color y el golpe fuerte que pide)', () => {
    expect(BAT.r).toBeCloseTo(0.19, 6);
    expect(BAT.rPower).toBe(BAT.r);
  });
  it('el capirote también cuenta: un golpe que solo le da a él la rompe', () => {
    // (el capirote apunta a la derecha, +u: el bastón pasa por encima de la punta del capirote, lejos de la bola)
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3, 1, 0)]);
    const capU = 0.4 + BAT.r * BAT.capC;
    const evs: string[] = [];
    const n = Math.round(0.15 / DT);
    for (let i = 0; i <= n; i++) {
      const t = 2.9 + i * DT, u = capU - 0.2 + (0.4 * i) / n, z = BAT.hitZ + (3 - 2.975) * BAT.speed;
      // (el bastón, de canto, cruza a la altura de la bola pero solo por la zona del capirote: barriendo hacia +u)
      const p: BatPose = { ok: true, bx: u, by: 1.3 - 0.05, bz: z, tx: u, ty: 1.3 + 0.05, tz: z };
      if (u < capU - 0.08) Object.assign(p, { bx: capU - 0.08, tx: capU - 0.08 });
      for (const e of R.step(t, DT, off(), p, 0, B.ref, B)) evs.push(e.k);
    }
    expect(evs).toContain('hit');
  });
  it('con el bastón del otro color no se rompe, pero se avisa (para que no parezca que el golpe no ha contado)', () => {
    const R = new BatRun();
    R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    expect(swing(R, 0, 2.9, 0.1, 0.8, 1.3, 0.15)).toContain('other');
  });
  it('cuanto más fuerte el golpe, más puntos (hasta el triple)', () => {
    const fast = new BatRun(), slow = new BatRun();
    for (const R of [fast, slow]) R.load([note(3, 'orb', 1, 0.4, 1.3)]);
    swing(fast, 1, 2.95, 0.1, 0.8, 1.3, 0.05);
    swing(slow, 1, 2.75, 0.1, 0.8, 1.3, 0.45);
    expect(fast.score).toBeGreaterThan(slow.score * 1.8);
  });
  it('el triángulo: basta con estar dentro un momento mientras pasa (no justo en un instante)', () => {
    const R = new BatRun(), evs: string[] = [];
    R.load([{ t: 2, k: 'tri', hand: 0, u: 0, y: 1.3, tri: 'squat', dx: 0, dy: 0 }]);
    // (agachado solo un poco antes de que llegue a tus ojos; luego, de pie)
    for (let t = 0; t < 3; t += DT) {
      const z = BAT.hitZ + (2 - t) * BAT.speed, hy = z < 0.6 && z > 0.2 ? B.ref - 0.15 : B.ref;
      for (const e of R.step(t, DT, off(), off(), 0, hy, B)) evs.push(e.k);
    }
    expect(evs).toContain('tri');
  });
  it('a tu medida: con los brazos más largos, las pelotas más abiertas', () => {
    const big = batChart(0, 0.6, 12, 3, { ...B, arm: 1 }, rng(3)), small = batChart(0, 0.6, 12, 3, { ...B, arm: 0.7 }, rng(3));
    const w = (C: BatNote[]) => Math.max(...C.filter((n) => n.k !== 'tri').map((n) => Math.abs(n.u)));
    expect(w(big)).toBeGreaterThan(w(small));
  });
});

describe('Flow con bastones: la coreografía, con la música y con orden', () => {
  const plan: BatFocus[] = ['abre', 'cruza', 'pierna', 'baja', 'hacha', 'zancada', 'fuerza'];
  const chart = (rank = 2, phase = 0, bars = 28): BatNote[] => batChart(10, 0.5, bars, rank, B, rng(9), { phase, plan, phrase: 0 });
  it('por frases de cuatro compases que empiezan con las de la canción', () => {
    for (const phase of [0, 1, 2, 3]) {
      const C = chart(2, phase), entry = (4 - phase) % 4;
      for (const n of C) if (n.f! >= 0) expect(Math.floor((n.b! / 4 - entry) / 4)).toBe(n.f);
      const last = Math.max(...C.map((n) => Math.floor(n.b! / 4)));
      expect((last + 1 - entry) % 4).toBe(0); // (acaba con una frase entera)
      for (const n of C) expect(n.t).toBeCloseTo(10 + n.b! * 0.5, 9);
    }
  });
  it('lo que más pesa (el triángulo, la fuerte y las dos a la vez) cae en el primer pulso del compás', () => {
    for (const rank of [0, 2, 4, 6]) for (const n of chart(rank)) if (n.k !== 'orb') expect(n.b! % 4).toBe(0);
    const C = chart(2), pairs = C.filter((n) => n.k === 'orb' && n.hand === 0 && C.some((m) => m.hand === 1 && m.k === 'orb' && m.t === n.t));
    expect(pairs.length).toBeGreaterThan(3);
    for (const n of pairs) expect(n.b! % 4).toBe(0);
  });
  it('igual a un lado que al otro, en cada frase y en toda la ronda', () => {
    for (const rank of [0, 2, 3, 4, 6]) {
      const C = chart(rank), of = (f: number, h: number) => C.filter((n) => n.f === f && n.k !== 'tri' && n.hand === h).length;
      for (let f = 0; f < 7; f++) expect(Math.abs(of(f, 0) - of(f, 1)), `rango ${rank}, frase ${f}`).toBeLessThanOrEqual(2);
      const T = C.filter((n) => n.k === 'tri');
      expect(T.filter((n) => n.tri === 'lungeL').length).toBe(T.filter((n) => n.tri === 'lungeR').length);
      // (y las del centro de una mano, en espejo de las de la otra)
      const mid = (h: number) => { const L = C.filter((n) => n.k === 'orb' && n.hand === h); return L.reduce((a, n) => a + n.u, 0) / L.length; };
      expect(Math.abs(mid(0) + mid(1))).toBeLessThan(0.15);
    }
  });
  it('el orden: brazos, tronco y piernas, y la fuerza al final; siempre se empieza abriendo los brazos', () => {
    const group: Record<BatFocus, string> = { abre: 'brazos', baja: 'brazos', cruza: 'tronco', hacha: 'tronco', pierna: 'piernas', zancada: 'piernas', fuerza: 'fuerza' };
    for (let s = 1; s < 30; s++) {
      const P = batPlan(rng(s * 7919));
      expect(P[0]).toBe('abre');
      expect(P.map((f) => group[f])).toEqual(['brazos', 'tronco', 'piernas', 'brazos', 'tronco', 'piernas', 'fuerza']);
      expect(new Set(P).size).toBe(7);
    }
  });
  it('los golpes seguidos de una mano se encadenan: donde acaba uno empieza el otro (nunca hacia el mismo lado dos veces)', () => {
    for (const F of ['abre', 'baja', 'cruza', 'hacha'] as const) {
      const { a, b } = BAT_FOCUS[F];
      expect(a.dx * b.dx + a.dy * b.dy, F).toBeLessThan(0);
      const C = batChart(0, 0.5, 4, 2, B, rng(3), { phase: 0, plan: [F], phrase: 0 }).filter((n) => n.hand === 1 && n.k === 'orb' && n.b! < 12);
      for (let i = 1; i < C.length; i++) expect(C[i].dx * C[i - 1].dx + C[i].dy * C[i - 1].dy, F).toBeLessThan(0);
    }
  });
  it('sin agobiar: ninguna mano repite antes de dos pasos en los rangos bajos ni antes de uno en los altos; y tras el remate se respira', () => {
    for (const rank of [0, 2, 4, 6]) {
      const C = chart(rank);
      for (const h of [0, 1]) {
        const L = C.filter((n) => n.hand === h && n.k !== 'tri');
        for (let i = 1; i < L.length; i++) expect(L[i].b! - L[i - 1].b!, `rango ${rank}`).toBeGreaterThanOrEqual(rank < 3 ? 2 : 1);
      }
      if (rank < 5) for (const n of C) if (Math.floor(n.b! / 4) % 4 === 3) expect(n.b! % 4).toBe(0);
    }
  });
  it('el paso: un pulso; con canciones muy rápidas, dos (el mismo esfuerzo, a compás)', () => {
    expect(batStep(60 / 120)).toBeCloseTo(0.5);
    expect(batStep(60 / 174)).toBeCloseTo(120 / 174);
    expect(batStep(60 / 50)).toBeCloseTo(0.6);
    for (let b = 45; b <= 200; b++) expect(batStep(60 / b)).toBeGreaterThanOrEqual(0.4);
  });
  it('si cambia la música, las que aún no han salido vuelven a caer en el compás; las que ya vienen, no se mueven', () => {
    const R = new BatRun(), C = batChart(3, 0.5, 8, 2, B, rng(5), { phase: 0, plan, phrase: 0 });
    R.load(C);
    for (let t = 0; t < 4; t += DT) R.step(t, DT, off(), off(), 0, B.ref, B);
    const live = R.live.map((n) => n.t), nb = R.nextB, bar = Math.floor(nb / 4);
    R.retime(bar * 4, 7, 0.6);
    expect(R.live.map((n) => n.t)).toEqual(live);
    for (const n of C) if (n.b! >= nb) expect(n.t).toBeCloseTo(7 + (n.b! - bar * 4) * 0.6, 9);
  });
});
