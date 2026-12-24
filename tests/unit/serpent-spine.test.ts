import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LINK, NAPE, Spine, TURN, VERTS, type SpineIn } from '../../src/modes/bars/serpent-spine.js';

/** Un vuelo de prueba: la cabeza, donde diga `path`; el cuerpo, `secs` segundos detrás. */
function fly(hs: number, secs: number, fps: number, path: (t: number, head: Vector3) => void, each: (S: Spine, t: number, I: SpineIn) => void, extra: (t: number) => Partial<SpineIn> = () => ({})): void {
  const S = new Spine(hs), I: SpineIn = { head: new Vector3(), face: new Quaternion(), nape: new Vector3(), you: new Vector3(), fx: 0, fz: -1, coil: 0, taut: 0, limp: 0 };
  path(0, I.head);
  S.reset(I.head, I.you);
  const n = Math.round(secs * fps), z = new Vector3(0, 0, 1), to = new Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / fps;
    path(t, I.head);
    // (la cabeza te mira)
    I.face.setFromUnitVectors(z, to.copy(I.you).sub(I.head).normalize());
    I.nape.set(0, 0, -NAPE * hs).applyQuaternion(I.face).add(I.head);
    Object.assign(I, extra(t));
    S.step(1 / fps, I);
    each(S, t, I);
  }
}
/** Las eses de lado a lado con las que espera (las de sky-fight.ts, el jefe). */
const sway = (t: number, h: Vector3): void => void h.set(Math.sin(t * 0.75) * 9, 6 + Math.sin(t * 0.9 + 1.3) * 3.5, -36);

describe('El espinazo del dragón oriental', () => {
  it('ni se estira ni se parte: de un hueso al siguiente, siempre lo mismo, y nunca dobla de más', () => {
    const a = new Vector3(), b = new Vector3();
    fly(3.6, 12, 72, sway, (S) => {
      for (let i = 1; i < VERTS; i++) {
        expect(a.copy(S.at[i]).sub(S.at[i - 1]).length()).toBeCloseTo(LINK * 3.6, 3);
        if (i > 1) expect(a.angleTo(b)).toBeLessThan(TURN + 1e-3);
        b.copy(a);
      }
      for (const p of S.at) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }, (t) => ({ coil: t % 4 < 1 ? 1 : 0, taut: t % 4 > 2 ? 1 : 0 }));
  });

  it('se mueve sin saltos: ningún hueso da un tirón de un fotograma a otro', () => {
    const was = Array.from({ length: VERTS }, () => new Vector3());
    let first = true, worst = 0;
    fly(1.6, 14, 72, (t, h) => void h.set(Math.sin(t * 0.75) * 7, 2 + Math.sin(t * 0.9 + 1.3) * 3.5, -17), (S, t) => {
      S.at.forEach((p, i) => {
        if (!first && t > 0.5) worst = Math.max(worst, p.distanceTo(was[i]) * 72);
        was[i].copy(p);
      });
      first = false;
    });
    // (m/s: la cabeza, serpenteando, va a unos 6; la cola, con la onda, algo más)
    expect(worst).toBeLessThan(30);
  });

  it('el cuerpo se extiende lejos de ti y serpentea, con el lomo hacia arriba', () => {
    const y = new Vector3(), y0 = new Vector3();
    let up = 0, n = 0, wide = 0;
    fly(3.6, 12, 72, sway, (S, t) => {
      if (t < 6) return;
      expect(S.at[VERTS - 1].length()).toBeGreaterThan(S.at[0].length());
      const xs = S.at.map((p) => p.x);
      wide = Math.max(wide, Math.max(...xs) - Math.min(...xs));
      for (const q of S.turn) (up += y.set(0, 1, 0).applyQuaternion(q).y), n++;
      y0.copy(y);
    });
    expect(up / n).toBeGreaterThan(0.7);
    expect(wide).toBeGreaterThan(5);
  });

  it('hace lo mismo a 72 que a 120 fotogramas por segundo', () => {
    const end: Vector3[][] = [];
    for (const fps of [72, 120]) fly(1.6, 8, fps, sway, (S, t) => void (Math.abs(t - 8) < 1e-6 && end.push(S.at.map((p) => p.clone()))));
    expect(end.length).toBe(2);
    end[0].forEach((p, i) => expect(p.distanceTo(end[1][i])).toBeLessThan(0.35));
  });
});
