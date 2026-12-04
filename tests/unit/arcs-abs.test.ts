// Arcos con abdominales (src/modes/arcs/abs.ts): cada reto, con la cabeza donde hay que llevarla y donde no.
import { describe, expect, it } from 'vitest';
import { ABS, AbsBody, AbsCore, absGap, buildAbsWave, type AbsHands, type AbsKind, type AbsOutcome } from '../../src/modes/arcs/abs';
import type { ArcsEnv } from '../../src/modes/arcs/env';

const DT = 1 / 72;
const env = (): ArcsEnv => ({ s: () => 0, dv: () => 0, rnd: Math.random, head: { x: 0, y: 0.15, z: 0 }, calibRef: 0.15, arenaDepth: 11, jumpFastT: 9, beatP: 0, time: 0 });
const noHands = (): AbsHands => ({ l: { ok: false, x: 0, y: 0, z: 0 }, r: { ok: false, x: 0, y: 0, z: 0 } });
const body = (): AbsBody => {
  const B = new AbsBody();
  B.reset(0.15, 0.6); // (tumbado, los ojos a 15 cm; sentado, a 75)
  return B;
};

/** Lleva un reto hasta que se juzga, con la cabeza (y las manos) que diga `at` en cada momento. */
function run(kind: AbsKind, at: (t: number, E: ArcsEnv, H: AbsHands) => void, side: 1 | -1 = 1, B = body(), prize = false): AbsOutcome | null {
  const E = env(), Hn = noHands(), a = new AbsCore(kind, side, B, E, 4);
  a.prize = prize;
  for (let t = 0; t < 30; t += DT) {
    at(t, E, Hn);
    const o = a.update(DT, E, B, Hn);
    if (o) return o;
  }
  return null;
}
const head = (x: number, y: number, z = 0) => (_t: number, E: ArcsEnv): void => {
  E.head.x = x;
  E.head.y = y;
  E.head.z = z;
};

describe('arcos con abdominales', () => {
  it('la viga: tumbado pasa por debajo; a medias, te da («¡Túmbate!»)', () => {
    expect(run('beam', head(0, 0.15))).toMatchObject({ kind: 'pass', rep: true });
    expect(run('beam', head(0, 0.45))).toMatchObject({ kind: 'hurt', hurt: true, say: ['¡Túmbate y aguanta debajo!', '#ff3b5c', 1.3, true] });
  });
  it('la ola a ras de suelo: incorporado pasa por debajo de ti; tumbado, te da («¡Incorpórate!»)', () => {
    expect(run('wave', head(0, 0.6))).toMatchObject({ kind: 'pass', rep: true });
    expect(run('wave', head(0, 0.15))?.say?.[0]).toBe('¡Incorpórate!');
  });
  it('el puente del río es largo: hay que aguantar tumbado todo su largo (subir a medio puente, te da)', () => {
    expect(run('beam', head(0, 0.15))).toMatchObject({ kind: 'pass', rep: true });
    // (subir cuando el puente ya va por la mitad sobre ti)
    const E = env(), B = body(), a = new AbsCore('beam', 1, B, E, 4);
    let o: AbsOutcome | null = null;
    for (let t = 0; t < 30 && !o; t += DT) {
      E.head.y = a.z > E.head.z - 0.15 + ABS.bridgeLen / 2 ? 0.5 : 0.15;
      o = a.update(DT, E, B, noHands());
    }
    expect(o).toMatchObject({ kind: 'hurt' });
  });
  it('la fruta del río: incorporado, se come con la cabeza; si no, solo se rompe la racha (sin quitar vida)', () => {
    expect(run('wave', head(0, 0.6), 1, body(), true)).toMatchObject({ kind: 'pass', rep: true, hurt: false });
    const missed = run('wave', head(0, 0.15), 1, body(), true);
    expect(missed).toMatchObject({ kind: 'lane', miss: true, hurt: false });
    expect(missed?.say?.[0]).toBe('¡Incorpórate y cómela!');
    expect(run('wave', head(0.45, 0.6), 1, body(), true)?.say?.[0]).toBe('¡La cabeza, a la fruta!');
  });
  it('la liana con hormigas: hay que subir más que sentado sin apoyarse (casi todo lo que subes); si no, muerden', () => {
    const B = body();
    expect(run('liana', head(0, B.y(ABS.lianaF) + ABS.lianaOver + 0.02))).toMatchObject({ kind: 'pass', rep: true });
    const bit = run('liana', head(0, B.y(0.7)));
    expect(bit).toMatchObject({ kind: 'hurt', hurt: true });
    expect(bit?.say?.[0]).toContain('mordido');
    expect(B.y(ABS.lianaF)).toBeGreaterThan(B.y(ABS.waveF) + 0.2);
  });
  it('el oblicuo (la reja con su hueco a un lado): inclinado por el hueco pasa; en el centro o tumbado, no', () => {
    expect(run('tilt', head(0.2, 0.62), 1)).toMatchObject({ kind: 'pass' });
    expect(run('tilt', head(-0.2, 0.62), -1)).toMatchObject({ kind: 'pass' });
    expect(run('tilt', head(0, 0.7), 1)?.say?.[0]).toBe('¡Por el hueco: inclínate a la derecha!');
    expect(run('tilt', head(0.2, 0.15), 1)?.say?.[0]).toBe('¡Arriba, sin tumbarte!');
  });
  it('tras la reja, el orbe a ese lado: se toca estirando el brazo', () => {
    const B = body();
    const got = run('grab', (_t, E, Hn) => {
      E.head.x = 0.2;
      E.head.y = 0.7;
      Object.assign(Hn.r, { ok: true, x: ABS.grabX, y: B.sit - ABS.grabY, z: B.sitZ - ABS.grabZ });
    }, 1, B);
    expect(got).toMatchObject({ kind: 'pass', rep: true });
    expect(run('grab', head(0, 0.15))?.say?.[0]).toBe('¡Estira el brazo y tócalo!');
    // (en la oleada, la reja siempre con su orbe detrás, del mismo lado)
    let seed = 3;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const q = buildAbsWave(200, 0.5, rnd);
    q.forEach((s, i) => {
      if (s.kind === 'tilt' && q[i + 1]) expect(q[i + 1]).toMatchObject({ kind: 'grab', side: s.side });
    });
  });
  it('el túnel: a media altura todo su largo pasa; subir o bajar a mitad, te da', () => {
    expect(run('tunnel', head(0, 0.45))).toMatchObject({ kind: 'pass', rep: true });
    expect(run('tunnel', head(0, 0.38))?.say?.[0]).toBe('¡Aguantado!'); // (sin margen: sin perfecta)
    // (a media altura y, a mitad del túnel, te sientas)
    const E = env(), B = body(), a = new AbsCore('tunnel', 1, B, E, 4);
    let o: AbsOutcome | null = null, inT = 0;
    for (let t = 0; t < 30 && !o; t += DT) {
      E.head.y = inT > 0.2 ? 0.75 : 0.45;
      if (a.z > -0.1 && a.z - a.len < 0) inT += DT;
      o = a.update(DT, E, B, noHands());
    }
    expect(o?.say?.[0]).toBe('¡Más abajo, a media altura!');
  });
  it('el orbe sobre las rodillas: se para a tu alcance y se toca con cualquier mano; sin tocarlo, se rompe la racha sin quitar vida', () => {
    const B = body();
    const touch = run('reach', (_t, E, Hn) => {
      E.head.y = 0.75;
      E.head.z = -0.4;
      Object.assign(Hn.r, { ok: true, x: 0.05, y: 0.75 - ABS.reachY, z: B.sitZ - ABS.reachZ });
    }, 1, B);
    expect(touch).toMatchObject({ kind: 'pass', rep: true, miss: false });
    const miss = run('reach', head(0, 0.15));
    expect(miss).toMatchObject({ kind: 'lane', miss: true, hurt: false, rep: false });
    expect(miss?.say?.[0]).toBe('¡Incorpórate y tócalo!');
  });
  it('la diana del giro, con la mano contraria (cruzando); con la del mismo lado, no', () => {
    const B = body(), at = (hand: 'l' | 'r') => (_t: number, E: ArcsEnv, Hn: AbsHands): void => {
      E.head.y = 0.6;
      Object.assign(Hn[hand], { ok: true, x: ABS.twistX, y: B.lie - 0.1 + ABS.twistY, z: B.sitZ + 0.1 });
    };
    expect(run('twist', at('l'), 1, B)).toMatchObject({ kind: 'pass', rep: true });
    expect(run('twist', at('r'), 1, B)).toMatchObject({ kind: 'lane', miss: true });
    expect(run('twist', at('r'), 1, B)?.say?.[0]).toBe('¡Con la mano izquierda, girando!');
  });
  it('lo que subes sentado se afina solo al sentarte (y nunca baja de lo medido)', () => {
    const B = new AbsBody();
    B.reset(0.15, 0.5);
    for (let t = 0; t < 2; t += DT) B.step(DT, 0, 0.82, -0.45);
    expect(B.sit).toBeGreaterThan(0.8);
    expect(B.sitZ).toBeLessThan(-0.42);
    for (let t = 0; t < 2; t += DT) B.step(DT, 0, 0.5, -0.2);
    expect(B.sit).toBeGreaterThan(0.8);
  });
  it('la oleada: empieza por la ola, salen todos los retos y con la dificultad más abdominales completos', () => {
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const easy = buildAbsWave(400, 0, rnd), hard = buildAbsWave(400, 1, rnd);
    expect(easy.length).toBe(400);
    expect(easy[0].kind).toBe('wave');
    for (const k of ['beam', 'wave', 'tilt', 'tunnel', 'reach', 'twist'] as AbsKind[]) expect(easy.some((s) => s.kind === k)).toBe(true);
    const pairs = (q: typeof easy): number => q.filter((s, i) => s.gap !== undefined && s.gap < 0.5 && q[i + 1] && (s.kind === 'beam' || s.kind === 'wave')).length;
    expect(pairs(hard)).toBeGreaterThan(pairs(easy));
    expect(absGap({ kind: 'tunnel', side: 1 })).toBeGreaterThan(absGap({ kind: 'wave', side: 1 }));
    expect(absGap({ kind: 'beam', side: 1 })).toBeGreaterThan(absGap({ kind: 'wave', side: 1 })); // (el puente es largo)
    expect(easy.some((s) => s.kind === 'liana')).toBe(true);
  });
});
