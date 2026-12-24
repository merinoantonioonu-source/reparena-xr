// El color grueso de cada enemigo (el tinte de cada sitio, que multiplica a su textura): el lomo oscuro y la barriga clara, los bajos
// sucios de tierra, el cerco de los ojos y los labios amoratados y manchas grandes. Lo fino (poros, escamas, grietas) lo dibuja el
// sombreador.
import { cells, clamp, fbm, mix, noise, ridge, smooth, TYPE } from './malla.mjs';

const mul = (a, b, k = 1) => a.map((x, i) => x * mix(1, b[i], k));

/** La textura con otro tono: más o menos viva y con cada canal a su medida. */
export function dye(img, [sat, r, g, b]) {
  const d = Buffer.from(img.d), g3 = [r, g, b];
  for (let i = 0; i < d.length; i += 3) {
    const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
    for (let q = 0; q < 3; q++) d[i + q] = Math.max(0, Math.min(255, (l + (img.d[i + q] - l) * sat) * g3[q]));
  }
  return { ...img, d };
}

/** Tintes por especie: `dye`, lo vivo y el tono de su pintura (se aplica a la textura); lomo, barriga, cerco de los ojos y labios, y las
 * puntas (manos y pies, casi negros); `web`, la membrana de las alas; `blot`, cuánto varían las manchas grandes, y `spots`, pintas con borde: su color, cuántas y cuánto. */
export const PAINT = {
  demon: { dye: [0.9, 1.1, 0.95, 0.95], back: [0.26, 0.14, 0.17], belly: [1.6, 1.5, 1.3], sore: [0.34, 0.2, 0.26], gain: 1.6, blot: 0.42, tips: [0.13, 0.09, 0.11] },
  greendemon: { dye: [0.62, 1.05, 1.0, 0.8], back: [0.3, 0.36, 0.26], belly: [2.0, 1.55, 1.1], sore: [0.85, 0.5, 0.42], gain: 1.55, blot: 0.5, tips: [0.3, 0.34, 0.24], spots: [[0.3, 0.42, 0.24], 3.4, 0.4] },
  cyclops: { dye: [0.7, 1, 1, 1.05], back: [0.42, 0.38, 0.4], belly: [1.35, 1.18, 1.08], sore: [0.85, 0.42, 0.42], gain: 1.35, blot: 0.4, tips: [0.36, 0.3, 0.3] },
  yeti: { dye: [0.7, 1, 1, 1], back: [0.62, 0.72, 0.9], belly: [1.2, 1.2, 1.16], sore: [0.34, 0.36, 0.55], gain: 1.3, blot: 0.28, tips: [0.55, 0.62, 0.78] },
  skull: { dye: [0.55, 1.62, 1.55, 1.75], back: [0.5, 0.44, 0.36], belly: [1.15, 1.12, 1.05], sore: [0.05, 0.035, 0.04], gain: 1.1, blot: 0.36, tips: [0.6, 0.52, 0.44] },
  alien: { dye: [0.66, 1.05, 1.1, 1], back: [0.28, 0.3, 0.42], belly: [2.1, 1.5, 1.5], sore: [1.1, 0.36, 0.6], gain: 1.75, blot: 0.42, tips: [0.3, 0.34, 0.5], spots: [[0.42, 0.95, 1.0], 5.5, 0.55] },
  alien_tall: { dye: [0.7, 1, 1, 1], back: [0.32, 0.36, 0.5], belly: [1.6, 1.4, 1.15], sore: [0.95, 0.42, 0.62], gain: 1.45, blot: 0.4, tips: [0.26, 0.28, 0.42], spots: [[0.36, 0.3, 0.45], 3.2, 0.36] },
  bat: { dye: [0.9, 1.15, 0.98, 0.95], back: [0.5, 0.44, 0.46], belly: [2.2, 1.6, 1.25], sore: [1.0, 0.5, 0.45], gain: 1.7, blot: 0.3, tips: [0.8, 0.5, 0.5], web: [0.6, 0.17, 0.17] },
  bee: { dye: [0.9, 1.1, 0.98, 0.9], back: [0.75, 0.6, 0.42], belly: [1.4, 1.25, 1.0], sore: [0.6, 0.4, 0.35], gain: 1.6, blot: 0.26, tips: [0.7, 0.6, 0.5], web: [0.62, 0.8, 0.9] },
  crab: { dye: [0.95, 1.1, 1, 1], back: [0.34, 0.26, 0.34], belly: [2.1, 1.8, 1.5], sore: [0.5, 0.3, 0.32], gain: 1.8, blot: 0.4, tips: [0.4, 0.28, 0.32] },
  cthulhu: { dye: [0.75, 1, 1.02, 1.1], back: [0.26, 0.36, 0.42], belly: [1.8, 1.6, 1.15], sore: [0.7, 0.5, 0.55], gain: 1.55, blot: 0.5, tips: [0.42, 0.34, 0.46], spots: [[0.34, 0.5, 0.55], 3.6, 0.42], web: [0.42, 0.62, 0.42] },
  mushroom: { dye: [0.85, 1.02, 1, 0.98], back: [0.7, 0.62, 0.58], belly: [1.18, 1.12, 1.0], sore: [0.6, 0.38, 0.42], gain: 1.3, blot: 0.34, tips: [0.5, 0.42, 0.4] },
  yellowdragon: { dye: [0.82, 1.05, 0.98, 0.9], back: [0.34, 0.24, 0.2], belly: [2.1, 1.85, 1.5], sore: [0.62, 0.34, 0.28], gain: 1.55, blot: 0.42, tips: [0.34, 0.24, 0.2], spots: [[0.42, 0.3, 0.22], 2.6, 0.36], web: [1.15, 0.5, 0.3] },
};
const DIRT = [0.45, 0.36, 0.29];

export function paint(name, S, N) {
  const { m, eyes, lip, H, kindOf, along, inMouth, my, mh } = S, T = PAINT[name], type = new Map(), pc = new Map(), lips = lip.map((s) => m.P[s]), zLip = lips.length ? lips.reduce((t, p) => t + p[2], 0) / lips.length : 0;
  for (const f of m.F) for (const s of f.s) {
    type.set(s, f.type);
    pc.set(s, kindOf.get(f.piece));
  }
  m.P.forEach((p, s) => {
    const n = N[s], y = p[1] / H, t = type.get(s), k = pc.get(s), u = along.get(s) ?? 0.5;
    if (t === TYPE.glow) return void (m.C[s] = T.lamp ?? [0.5, 2.2, 1.9]);
    let c = [T.gain, T.gain, T.gain];
    if (t === TYPE.eye) return void (m.C[s] = [1, 1, 1]);
    if (t === TYPE.hard) {
      // (colmillos y garras: sarro en la raíz y claros en la punta; cuernos y púas: oscuros en la raíz, claros a media asta y negros en la punta)
      if (k === 'tooth') m.C[s] = mul([1.75, 1.6, 1.28], [0.5, 0.34, 0.24], smooth(0.55, 0.05, u));
      else if (k === 'claw') m.C[s] = mul([0.85, 0.74, 0.6], [0.3, 0.24, 0.22], smooth(0.75, 0.2, u));
      else m.C[s] = mul(mul([1.35, 1.2, 0.98], [0.36, 0.28, 0.26], smooth(0.45, 0.0, u)), [0.16, 0.13, 0.15], smooth(0.5, 1, u));
      return;
    }
    if (t === TYPE.wet) {
      // (la garganta, cada vez más negra; la lengua, carnosa)
      const deep = smooth(0.0, 0.3, zLip - p[2]);
      m.C[s] = k === 'tongue' ? mul([2.3, 1.7, 1.5], [0.35, 0.25, 0.3], smooth(0.02, 0.22, zLip - p[2])) : mul([1.7, 1.0, 0.9], [0.05, 0.03, 0.05], deep);
      return;
    }
    // (el lomo y la coronilla, oscuros; la barriga y el morro, claros; las manos y los pies, más oscuros)
    const b = fbm(p, 2.3, 3, 11), b2 = fbm(p, 5.5, 2, 33), out = k === 'limb' || k === 'web' || k === 'wing', back = clamp((out ? 0.3 : 0.62) * smooth(0.15, -0.7, n[2]) + (out ? 0 : 0.7) * smooth(1.0, 1.5, y) * smooth(-0.2, 0.7, n[1]) + 0.3 * fbm(p, 1.6, 2, 21)), belly = out ? 0 : clamp(smooth(0.35, 0.95, n[2]) * smooth(0.85, 0.25, y));
    c = mul(c, T.back, back);
    c = mul(c, T.belly, 0.6 * belly);
    if (T.spots) c = mul(c, T.spots[0], smooth(T.spots[2] + 0.08, T.spots[2] - 0.04, cells(p, T.spots[1], 12).d) * smooth(0.75, 0.2, belly) * (cells(p, T.spots[1], 12).id > 0.3 ? 0.85 : 0));
    if (k === 'limb') c = mul(c, T.tips, 0.92 * smooth(0.42, 0.95, u + 0.12 * fbm(p, 4, 2, 9)));
    if (k === 'web') {
      // (la membrana: su color, más oscura junto al brazo, con venas)
      const v = smooth(0.8, 0.95, ridge(p, 3.2, 1, 8));
      m.C[s] = T.web.map((x, i) => x * mix(0.45, 1.15, smooth(0.25, 0.85, u)) * (1 - 0.5 * v) * (1 + 0.5 * b) * m.C[s][i]);
      return;
    }
    c = c.map((x, i) => x * (1 + T.blot * (b * 1.25 + b2 * 0.55) * [1, 0.92, 0.84][i]));
    let sore = 0;
    if (!out) {
      for (const e of eyes) sore = Math.max(sore, name === 'skull' ? (p[2] < 0.05 ? 0 : 1.2 * smooth(0.0, 0.16, 0.6 - p[2]) * smooth(3.1, 2.1, Math.hypot(p[0] - e.c[0], p[1] - e.c[1]) / e.r)) : smooth(1.95, 1.05, Math.hypot(p[0] - e.c[0], (p[1] - e.c[1]) * 0.9, (p[2] - e.c[2]) * 0.6) / e.r));
      if (p[2] > 0 && Math.abs(p[1] - my) < 3 * mh) for (const q of lips) sore = Math.max(sore, 0.95 * smooth(0.16, 0.03, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
      if (k === 'lidtop' || k === 'lid') sore = Math.max(sore, 0.7);
    }
    c = mul(c, T.sore, sore * 0.82);
    m.C[s] = mul(c, DIRT, 0.75 * smooth(0.34, 0.02, y + 0.14 * b));
  });
}
