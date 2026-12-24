// Los monstruitos (Cute Animated Monsters, de Quaternius), esculpidos: eran un barril de 216 triángulos con ojos de peluche y la boca
// recortada en un cuadro. Sobre ese mismo cuerpo y con sus mismos huesos:
//  - la carne, con bultos, pliegues, joroba y hombros; las cuencas, con párpados de arriba que caen hacia dentro (el ceño) y las cejas,
//    hechas arcos de hueso; la boca, un morro ancho con labios y dos filas de colmillos; los cuernos, con anillos y punta;
//  - lo que les faltaba para ser criaturas: brazos con garras, patas, cola, púas en el lomo;
//  - y huesos nuevos para todo ello (y para los párpados, las orejas, las antenas, las patas y los tentáculos que ya tenían), que mueve
//    src/combat/flesh.ts: sus animaciones no los conocen.
import { cells, clamp, fbm, Mesh, mix, noise, norm, ridge, rng, smooth, TYPE } from './malla.mjs';
import { ball, batWing, claw, flyWing, limb } from './miembros.mjs';

const { skin, hard, wet, eye, hair, glow } = TYPE;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const len = (a) => Math.hypot(...a);

/**
 * Lo que cambia de uno a otro (en unidades del modelo: el barril mide 1,5 de alto y 1,4 de ancho). `lift`, lo que sube la barriga para que
 * quepan las patas; `crown`, lo que se estrecha arriba; `wide`, lo ancho y lo hondo; `high`, lo alto; `hunch`, lo que se echa adelante; `hump`, la joroba; `snout` y `jaw`, el morro y la
 * quijada. `eyeK`, lo que queda de cada ojo; `tilt`, lo que cae el párpado hacia dentro; `open`, lo que deja ver. `mouth`, lo que se
 * ensancha la boca y se levantan sus comisuras (`gape`, lo que se abre); `teeth`, los de arriba, los de abajo y su tamaño.
 */
export const KIND = {
  demon: {
    lift: 0.2, crown: 0.88, hunch: 0.1, hump: 0.09, snout: 0.1, jaw: 0.08, eyeK: 0.8, tilt: 0.42, open: 0.5, mouth: [0.8, 0.06], teeth: [9, 8, 1.3], relief: 'horned', rings: 7, horn: 1.25, ear: 1.25,
    arms: [{ s: [0.52, 0.88, -0.04], e: [0.86, 0.74, -0.2], w: [0.86, 0.5, 0.16], h: [0.8, 0.41, 0.36], r: [0.2, 0.165, 0.11, 0.15, 0.09], palm: 0.115, n: 3, fl: 0.18, claw: 0.17 }],
    legs: { x: 0.31, r: 0.2, foot: 0.27, n: 3, claw: 0.13 }, spines: { n: 6, a: [18, 128], len: 0.26, r: 0.075 }, tail: { p: [[0, 0.42, -0.55], [0.02, 0.3, -0.84], [0.14, 0.26, -1.08], [0.3, 0.42, -1.24], [0.34, 0.68, -1.26]], r: [0.15, 0.1, 0.066, 0.045, 0.03], spade: 0.12 },
  },
  greendemon: {
    lift: 0.22, crown: 0.76, wide: [0.92, 0.92], high: 1.07, hunch: 0.16, hump: 0.14, snout: 0.06, jaw: 0.17, eyeK: 0.82, tilt: 0.36, open: 0.5, mouth: [0.95, 0.03], teeth: [8, 7, 1.35], relief: 'warty', rings: 5, horn: 1.3,
    arms: [{ s: [0.54, 0.84, 0], e: [0.95, 0.62, -0.18], w: [0.96, 0.3, 0.14], h: [0.9, 0.2, 0.34], r: [0.17, 0.13, 0.09, 0.15, 0.085], palm: 0.14, n: 3, fl: 0.24, claw: 0.14 }],
    legs: { x: 0.31, r: 0.2, foot: 0.3, n: 3, claw: 0.1 }, spines: { n: 5, a: [35, 125], len: 0.15, r: 0.06 },
  },
  cyclops: {
    lift: 0.22, crown: 0.84, wide: [1.1, 1.02], high: 0.97, hunch: 0.14, hump: 0.2, snout: 0.03, jaw: 0.16, eyeK: 0.84, tilt: 0, open: 0.46, mouth: [0.95, -0.04], teeth: [7, 8, 1.25], relief: 'hide', rings: 4, horn: 1.35,
    arms: [{ s: [0.56, 0.86, 0], e: [0.98, 0.64, -0.12], w: [0.98, 0.32, 0.16], h: [0.93, 0.2, 0.34], r: [0.23, 0.2, 0.14, 0.23, 0.14], palm: 0.19, n: 3, fl: 0.17, claw: 0.09 }],
    legs: { x: 0.33, r: 0.25, foot: 0.25, n: 3, claw: 0.08 }, spines: { n: 4, a: [60, 120], len: 0.1, r: 0.075 },
  },
  yeti: {
    lift: 0.2, crown: 0.8, wide: [1.04, 1], high: 1.05, hunch: 0.16, hump: 0.2, snout: 0.12, jaw: 0.1, eyeK: 0.72, tilt: 0.38, open: 0.5, mouth: [0.8, 0.05], teeth: [8, 7, 1.45], relief: 'fur', rings: 5, horn: 1.3, ear: 1.1,
    arms: [{ s: [0.54, 0.9, -0.04], e: [1.0, 0.66, -0.16], w: [1.0, 0.3, 0.14], h: [0.95, 0.17, 0.32], r: [0.24, 0.23, 0.17, 0.24, 0.17], palm: 0.17, n: 3, fl: 0.2, claw: 0.15 }],
    legs: { x: 0.32, r: 0.24, foot: 0.29, n: 3, claw: 0.12 },
  },
  skull: { mouth: null, relief: 'bone', skull: true },
  alien: {
    lift: 0.24, crown: 1.02, wide: [0.86, 0.86], high: 1.05, hunch: 0.14, hump: 0.04, snout: 0.12, jaw: 0.02, eyeK: 0.95, tilt: 0.5, open: 0.6, mouth: [0.55, 0.04], teeth: [11, 10, 1.15], relief: 'slick', antennae: true, drop: 104,
    arms: [{ s: [0.52, 0.94, -0.02], e: [0.94, 0.94, -0.2], w: [1.0, 0.72, 0.16], h: [0.94, 0.62, 0.34], r: [0.115, 0.085, 0.07, 0.085, 0.05], palm: 0.075, n: 3, fl: 0.2, claw: 0.14 }, { s: [0.54, 0.64, 0], e: [0.84, 0.48, -0.12], w: [0.82, 0.32, 0.2], h: [0.74, 0.28, 0.36], r: [0.1, 0.075, 0.06, 0.075, 0.045], palm: 0.065, n: 3, fl: 0.16, claw: 0.11 }],
    legs: { x: 0.27, r: 0.14, foot: 0.26, n: 2, claw: 0.12 }, spines: { n: 7, a: [30, 130], len: 0.12, r: 0.035 },
  },
  alien_tall: {
    tall: 1.2, lift: 0.26, crown: 0.98, wide: [0.84, 0.84], hunch: 0.18, hump: 0.08, snout: 0.1, jaw: 0.04, eyeK: 0.95, tilt: 0.3, open: 0.62, mouth: [0.6, 0.02], teeth: [11, 10, 1.15], relief: 'slick', drop: 104,
    arms: [{ s: [0.52, 1.02, 0.0], e: [0.98, 1.12, -0.22], w: [1.02, 0.78, 0.22], h: [0.96, 0.62, 0.44], r: [0.15, 0.11, 0.085, 0.12, 0.065], palm: 0.09, n: 3, fl: 0.26, claw: 0.2 }],
    legs: { x: 0.3, r: 0.17, foot: 0.28, n: 2, claw: 0.14 }, tail: { p: [[0, 0.42, -0.55], [0, 0.26, -0.9], [-0.12, 0.16, -1.22], [-0.32, 0.22, -1.46], [-0.42, 0.42, -1.56]], r: [0.17, 0.12, 0.08, 0.05, 0.025], spade: 0 },
  },
  bat: {
    crown: 0.94, hunch: 0.06, snout: 0.16, jaw: 0.02, eyeK: 0.72, tilt: 0.42, open: 0.55, mouth: [0.75, 0.07], teeth: [8, 6, 1.4], relief: 'fur', furry: true, ear: 1.35, wings: 1.12,
    talons: { x: 0.26, y: 0.12, z: 0.1, len: 0.3, r: 0.055, claw: 0.14 },
  },
  bee: {
    crown: 0.96, hunch: 0.05, snout: 0.06, jaw: 0.04, eyeK: 1.04, tilt: 0.5, open: 0.68, mouth: [0.55, 0.02], teeth: [7, 6, 1.25], relief: 'fuzz', furry: true, antennae: true, sting: true, bugs: true,
  },
  crab: { hunch: 0.05, snout: 0.05, jaw: 0.1, eyeK: 0.74, tilt: 0.42, open: 0.55, mouth: [0.95, 0.02], teeth: [9, 8, 1.15], relief: 'shell', autobone: true, spines: { n: 5, a: [10, 115], len: 0.16, r: 0.08, rows: 3 } },
  cthulhu: { crown: 1.12, wide: [0.92, 0.92], high: 1.05, hunch: 0.08, hump: 0.05, eyeK: 0.8, tilt: 0.42, open: 0.62, mouth: null, relief: 'slick', drop: 104, tentacles: 8, wings: 1, talons: { x: 0.3, y: 0.14, z: 0.1, len: 0.34, r: 0.06, claw: 0.16 }, spines: { n: 5, a: [35, 125], len: 0.16, r: 0.05 } },
  mushroom: { lift: 0.24, wide: [0.92, 0.92], snout: 0.06, jaw: 0.08, gape: 1.1, eyeK: 0.8, tilt: 0.45, open: 0.5, mouth: [0.75, 0.05], teeth: [8, 7, 0.85], relief: 'fungus', legs: { x: 0.25, r: 0.17, foot: 0.24, n: 0, claw: 0 } },
  yellowdragon: {
    lift: 0.1, crown: 0.86, wide: [0.92, 1.04], hunch: 0.12, hump: 0.06, snout: 0.26, jaw: 0.05, wings: 1.18, eyeK: 0.98, tilt: 0.42, open: 0.55, mouth: [0.7, 0.07], teeth: [10, 9, 1.25], relief: 'scaly', rings: 6, horn: 1.5,
    talons: { x: 0.3, y: 0.2, z: 0.12, len: 0.32, r: 0.09, claw: 0.17 }, spines: { n: 7, a: [12, 135], len: 0.22, r: 0.07 }, tail: { p: [[0, 0.4, -0.5], [0, 0.22, -0.88], [0.12, 0.14, -1.22], [0.34, 0.24, -1.48], [0.44, 0.46, -1.58]], r: [0.22, 0.15, 0.1, 0.06, 0.035], spade: 0.13, spines: 5 },
  },
};

/** Qué es cada pieza suelta, por su tamaño, su color, sus huesos y dónde está. */
function label(m, ps, tex, joints) {
  for (const p of ps) {
    let r = 0, g = 0, b = 0, n = 0;
    for (const f of m.F) if (f.piece === p.id) for (const u of f.uv) {
      const c = tex(u);
      r += c[0], g += c[1], b += c[2], n++;
    }
    p.rgb = [r / n, g / n, b / n];
    p.lum = (p.rgb[0] + p.rgb[1] + p.rgb[2]) / 3;
    const w = new Map();
    for (const s of p.sites) for (const [k, v] of m.B[s]) w.set(joints[k], (w.get(joints[k]) || 0) + v / p.sites.length);
    p.bone = [...w].sort((a, z) => z[1] - a[1])[0];
    p.w = [0, 1, 2].map((c) => p.hi[c] - p.lo[c]);
  }
  // (el cuerpo: la pieza más ancha y alta del centro; las antenas de la abeja tienen más triángulos)
  const body = ps.filter((p) => Math.abs(p.c[0]) < 0.1).reduce((a, z) => (z.w[0] * z.w[1] > a.w[0] * a.w[1] ? z : a));
  for (const p of ps) {
    const near = p.c[1] > 0.25 && p.c[1] < 0.95 && p.c[2] > 0.4 && Math.abs(p.c[0]) < 0.3, round = Math.max(...p.w) - Math.min(...p.w) < 0.05;
    p.kind = p === body ? 'body' : p.n === 168 && round ? 'eye' : p.n === 60 ? 'lid' : p.n === 112 || (/^Eyebrow/.test(p.bone[0]) && p.bone[1] > 0.95) ? 'brow' : near && p.n <= 20 && p.bone[0] === 'Mouth' ? 'tongue' : near && (p.n === 40 || p.lum > 78) && p.w[0] < 0.42 && p.w[1] < 0.32 ? 'tooth' : /^Wing/.test(p.bone[0]) ? 'wing' : 'misc';
  }
  return { body, of: (k) => ps.filter((p) => p.kind === k) };
}

export function sculpt(name, { P, UV, J, W, I }, tex, joints) {
  const K = KIND[name], m = Mesh.from(P, UV, J, W, I), ps = m.pieces(), L = label(m, ps, tex, joints), kindOf = new Map(ps.map((p) => [p.id, p.kind])), R = rng(name.length * 977 + name.charCodeAt(0)), bones = [], along = new Map(), H = K.tall ?? 1;
  const jn = (n) => joints.indexOf(n), one = (n) => new Map([[jn(n) >= 0 ? jn(n) : n, 1]]), isBody = (f) => f.piece === L.body.id;
  let nid = 5000;
  // el agujero de la boca: en todos, las mismas caras del cuerpo, las que se meten hacia dentro
  for (const f of m.F) {
    const k = kindOf.get(f.piece), c = f.s.map((s) => m.P[s]), x = (c[0][0] + c[1][0] + c[2][0]) / 3, y = (c[0][1] + c[1][1] + c[2][1]) / 3, z = (c[0][2] + c[1][2] + c[2][2]) / 3;
    const t = tex([(f.uv[0][0] + f.uv[1][0] + f.uv[2][0]) / 3, (f.uv[0][1] + f.uv[1][1] + f.uv[2][1]) / 3]);
    if (k === 'body') f.type = K.mouth && Math.abs(x) < 0.3 && y > 0.3 && y < 0.9 && z > 0.2 && z < 0.6 ? wet : skin;
    else if (k === 'eye') f.type = eye;
    else if (k === 'tooth') f.type = hard;
    else if (k === 'tongue') f.type = wet;
    else if (k === 'misc' && t[0] > 78 && t[0] - t[2] > 14 && t[0] - t[2] < 90 && Math.abs(t[0] - t[1]) < 26) f.type = hard; // (cuernos y garras: color hueso)
    if (k === 'body' && f.type === skin && (K.furry || (name === 'yeti' && t[0] > 100))) f.type = hair;
  }
  const mean = (p) => {
    const f = m.F.filter((q) => q.piece === p.id), u = f[Math.floor(f.length / 2)].uv;
    return [(u[0][0] + u[1][0] + u[2][0]) / 3, (u[0][1] + u[1][1] + u[2][1]) / 3];
  };
  // el dibujo de donde saca cada cosa su color: la piel (el que más hay en el cuerpo, por delante de la frente), la lengua y el hueso
  const skinF = m.F.filter((f) => isBody(f) && f.type !== wet && f.type !== eye).map((f) => ({ f, y: (m.P[f.s[0]][1] + m.P[f.s[1]][1] + m.P[f.s[2]][1]) / 3, z: (m.P[f.s[0]][2] + m.P[f.s[1]][2] + m.P[f.s[2]][2]) / 3 })).filter((q) => (name === 'mushroom' ? q.y < 0.9 : q.y > 0.95 * H && q.z > 0.1)), tally = new Map();
  for (const q of skinF) {
    const u = [0, 1].map((c) => (q.f.uv[0][c] + q.f.uv[1][c] + q.f.uv[2][c]) / 3), k = tex(u).join();
    const e = tally.get(k) ?? { n: 0, u };
    e.n++;
    tally.set(k, e);
  }
  const uvSkin = [...tally.values()].sort((a, z) => z.n - a.n)[0].u, tongue = L.of('tongue')[0], uvWet = tongue ? mean(tongue) : uvSkin, uvBone = tex.near([118, 108, 80]), uvBlack = tex.near([14, 14, 14]);
  for (const f of m.F) if (isBody(f) && f.type === wet) f.uv = f.uv.map(() => [...uvWet]);
  for (const p of L.of('brow')) for (const f of m.F) if (f.piece === p.id) f.uv = f.uv.map(() => [...uvSkin]);
  // ---------------------------------------------------------------- la forma: la barriga arriba, la coronilla estrecha, echado adelante
  const shape = ([x, y, z]) => {
    const t = y / (1.53 * H), w = mix(1, K.crown ?? 1, smooth(0.5, 1.05, t)), g = Math.abs(x) < 0.75 ? 1 : 0.75 / Math.abs(x), b = K.wide ?? [1, 1];
    return [x * (1 + (w * b[0] - 1) * g), (y + (K.lift ?? 0) * (1 - smooth(0, 0.5, y))) * (K.high ?? 1), z * w * b[1] + (K.hunch ?? 0) * smooth(0.3, 1.1, t)];
  };
  if (K.drop) m.F = m.F.filter((f) => !(kindOf.get(f.piece) === 'misc' && ps[f.piece].n === K.drop));
  if (K.wings || name === 'bee') m.F = m.F.filter((f) => kindOf.get(f.piece) !== 'wing' && !(ps[f.piece].n === 48 && Math.abs(ps[f.piece].c[0]) > 0.3)); // (alas nuevas)
  if (K.skull) m.F = m.F.filter((f) => ps[f.piece].n !== 40);
  m.P = m.P.map(shape);
  for (const p of ps) p.c = shape(p.c);
  const live = new Set(m.F.map((f) => f.piece)), of = (k) => L.of(k).filter((p) => live.has(p.id));
  const mouth = m.F.filter((f) => isBody(f) && f.type === wet), hole = mouth.length > 0;
  let mc = [0, 0.5, 0.65], mw = 0.25, mh = 0.2;
  if (hole) {
    const a = new Set(mouth.flatMap((f) => f.s)), rim = new Set();
    for (const f of m.F) if (isBody(f) && f.type !== wet) for (const s of f.s) if (a.has(s)) rim.add(s);
    const q = [...rim].map((s) => m.P[s]), lo = [0, 1, 2].map((c) => Math.min(...q.map((p) => p[c]))), hi = [0, 1, 2].map((c) => Math.max(...q.map((p) => p[c])));
    mc = [0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    mw = Math.max(-lo[0], hi[0]);
    mh = (hi[1] - lo[1]) / 2;
  }
  // ---------------------------------------------------------------- más malla
  m.loop(isBody);
  m.loop(isBody);
  m.loop((f) => ['brow', 'wing', 'misc', 'lid'].includes(kindOf.get(f.piece)));

  if (K.skull) skullShape(m, L, kindOf, uvBlack, uvSkin, tex);
  // ---------------------------------------------------------------- los ojos: más chicos, hundidos, y su iris (dibujo = ángulo desde donde mira)
  const eyes = of('eye').map((p) => {
    const r = Math.max(...p.w) / 2, sd = Math.abs(p.c[0]) < 0.05 ? 0 : Math.sign(p.c[0]), k = K.eyeK ?? 1, c = add(p.c, L.of('eye').length > 2 ? [p.c[0] * 0.12, 0, 0.05] : [p.c[0] * 0.04, 0, -(1 - k) * r * 0.7 - 0.02]);
    const f = norm([sd * 0.16, -0.04, 1]), rt = norm([f[2], 0, -f[0]]), up = [f[1] * rt[2] - f[2] * rt[1], f[2] * rt[0] - f[0] * rt[2], f[0] * rt[1] - f[1] * rt[0]];
    const uvOf = (q) => {
      const d = add(q, p.c, -1).map((x) => x / r), z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], x = d[0] * rt[0] + d[2] * rt[2], y = d[0] * up[0] + d[1] * up[1] + d[2] * up[2], a = Math.acos(clamp(z / (len(d) || 1), -1, 1)) / (Math.PI / 2), h = Math.hypot(x, y) || 1;
      return [0.5 + (0.5 * Math.min(a, 1.6) * x) / h / 1.6, 0.5 + (0.5 * Math.min(a, 1.6) * y) / h / 1.6];
    };
    m.F = m.F.filter((q) => q.piece !== p.id || q.s.some((s) => m.P[s][2] - p.c[2] > -0.35 * r)); // (lo de atrás no se ve)
    for (const q of m.F) if (q.piece === p.id) q.uv = q.s.map((s) => uvOf(m.P[s]));
    for (const s of m.sitesOf(p.id)) m.P[s] = add(c, add(m.P[s], p.c, -1), k);
    // (lo de abajo del globo, de piel: con la boca muy abierta la mejilla baja y asomaba bajo el párpado)
    const ids = nid++, low = (q) => q.s.reduce((t, s) => t + m.P[s][1] - c[1], 0) / q.s.length < -0.62 * r * k;
    m.clone(p.id, (q) => q, { piece: ids, type: skin });
    m.F = m.F.filter((q) => (q.piece === p.id ? !low(q) : q.piece !== ids || low(q)));
    for (const q of m.F) if (q.piece === ids) q.uv = q.uv.map(() => [...uvSkin]);
    kindOf.set(ids, 'lidtop');
    return { id: p.id, c0: p.c, c, r: r * k, r0: r, sd, k };
  });
  const nearEye = (q, w = [1, 1, 1]) => eyes.reduce((a, z) => (len(add(z.c0, q, -1).map((x, i) => x * w[i])) < len(add(a.c0, q, -1).map((x, i) => x * w[i])) ? z : a));
  // los párpados de abajo van con su ojo; los de arriba, copiados de ellos del revés, caen hacia dentro; cada uno, con su hueso
  for (const p of of('lid')) {
    const e = nearEye(p.c), n = 1.07, ids = nid++, tilt = (K.tilt ?? 0.4) * (e.sd || 0), ca = Math.cos(tilt), sa = Math.sin(tilt), a = mix(0.62, -0.1, K.open ?? 0.55) * 0.9, cy = Math.cos(a), sy = Math.sin(a);
    const top = m.clone(p.id, (q) => {
      let d = add(q, e.c0, -1).map((x) => x / e.r0);
      d = [d[0], -d[1], d[2]];
      d = [d[0], d[1] * cy - d[2] * sy, d[1] * sy + d[2] * cy];
      return add(e.c, [d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca, d[2]], e.r * n * 1.03);
    }, { flip: true, piece: ids, type: skin });
    for (const s of m.sitesOf(p.id)) m.P[s] = add(e.c, add(m.P[s], e.c0, -1), (e.r / e.r0) * n);
    kindOf.set(ids, 'lidtop');
    for (const f of m.F) if (f.piece === ids || f.piece === p.id) f.uv = f.uv.map(() => [...uvSkin]);
    const bn = 'Lid' + (e.sd > 0 ? 'L' : e.sd < 0 ? 'R' : '') + (eyes.length > 2 ? (Math.abs(e.c0[0]) > 0.3 ? '2' : '1') : '');
    bones.push({ name: bn, parent: 'Head', at: e.c });
    top.forEach((s) => (m.B[s] = one(bn)));
  }
  // las cejas negras de dibujo animado, arcos de hueso con la piel de la frente
  for (const p of of('brow')) {
    const e = nearEye(p.c, [1, 0.2, 0]), sd = e.sd, tilt = (K.tilt ?? 0.4) * 1.1 * sd, ca = Math.cos(tilt), sa = Math.sin(tilt), k = [1.4, 1.35, 1.5], at = [e.c[0] * (sd ? 0.97 : 1), e.c[1] + e.r * 0.98, e.c[2] + e.r * 0.42];
    for (const s of m.sitesOf(p.id)) {
      const d = add(m.P[s], p.c, -1).map((x, i) => x * k[i]), u = d[0] / (p.w[0] * 0.5 * k[0]);
      d[1] = d[1] * (1 - 0.4 * u * u) + 0.035 * noise(m.P[s][0] * 9, m.P[s][1] * 9, 3.1);
      m.P[s] = add(at, [d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca, d[2] - Math.abs(u) * 0.09], 1);
    }
  }

  // ---------------------------------------------------------------- la boca: el morro hacia fuera, más ancha, con las comisuras arriba
  const ha = Math.atan2(mw, mc[2]), warp = (p) => {
    if (!K.mouth || p[2] < 0.05) return p;
    const h = Math.atan2(p[0], p[2]), r = Math.hypot(p[0], p[2]), a = h / ha, b = (p[1] - mc[1]) / mh, w = 1 - smooth(0.9, 2.5, Math.hypot(a * 0.75, b * 0.85));
    const nose = (K.snout ?? 0) * Math.exp(-(a * a * 0.32 + (b > 0 ? b * b * 0.2 : b * b * 0.3))), chin = (K.jaw ?? 0) * Math.exp(-(a * a * 0.22)) * smooth(0.5, -1, b) * smooth(-3.4, -1.4, b), g = h * (1 + K.mouth[0] * w), y = p[1] + w * K.mouth[1] * Math.min(2.2, a * a) + w * 0.035 * noise(g * 5, p[1] * 7, 1.7);
    return [r * Math.sin(g), y, r * Math.cos(g) + nose + chin];
  };
  const bodyS = m.sitesOf(L.body.id), wetS = new Set(m.F.filter((f) => isBody(f) && f.type === wet).flatMap((f) => f.s)), skinS = new Set(m.F.filter((f) => isBody(f) && f.type !== wet).flatMap((f) => f.s)), lip = [...wetS].filter((s) => skinS.has(s)), lipSet = new Set(lip);
  for (const s of bodyS) {
    const inn = wetS.has(s) && !lipSet.has(s);
    if (K.gape) {
      const p = m.P[s], a = Math.atan2(p[0], p[2]) / ha, b = (p[1] - mc[1]) / mh;
      if (p[2] > 0.05) p[1] += (p[1] - mc[1]) * K.gape * Math.exp(-(a * a * 0.5 + b * b * 0.16)) * (1 - smooth(0.9, 1.6, Math.abs(a)));
    }
    if (inn) m.P[s] = [m.P[s][0] * 1.1, m.P[s][1] + (m.P[s][1] - mc[1]) * 0.25, m.P[s][2] - 0.1]; // (la garganta, más honda)
    m.P[s] = warp(m.P[s]);
  }
  for (const p of of('tongue')) for (const s of m.sitesOf(p.id)) {
    const q = warp(m.P[s]);
    m.P[s] = [q[0] * 1.15, q[1] + 0.03 * Math.cos(q[0] * 9) - 0.02, q[2] - 0.03];
  }
  for (const p of of('misc')) if (p.c[2] > 0.45 && Math.abs(p.c[0]) < 0.25) for (const s of m.sitesOf(p.id)) m.P[s] = warp(m.P[s]); // (la nariz y la perilla van con el morro)
  // las dos filas de dientes, a lo largo de cada labio
  const rimP = lip.map((s) => [s, m.P[s]]).map(([s, p]) => ({ s, a: Math.atan2(p[0], p[2]), y: p[1], r: Math.hypot(p[0], p[2]) })), amax = rimP.length ? Math.max(...rimP.map((q) => Math.abs(q.a))) : 0, my = rimP.length ? rimP.reduce((t, q) => t + q.y, 0) / rimP.length : 0;
  if (hole) {
    m.F = m.F.filter((f) => kindOf.get(f.piece) !== 'tooth');
    // (el borde de cada labio, por ángulos: su altura, lo lejos que está y cuánto baja con la mandíbula)
    const MJ = jn('Mouth'), HJ = jn('Head');
    const edge = (a, up) => {
      let y = 0, r = 0, j = 0, w = 0;
      for (const q of rimP) if (up ? q.y > my + 0.005 : q.y < my - 0.005) {
        const k = Math.exp(-(((q.a - a) / 0.08) ** 2)) + 1e-6;
        y += q.y * k, r += q.r * k, j += (m.B[q.s].get(MJ) ?? 0) * k, w += k;
      }
      return { y: y / w, r: r / w, j: j / w };
    }, [nu, nd, tk] = K.teeth;
    const jaw = (s, w) => {
      const b = m.B[s], w0 = b.get(MJ) ?? 0, k = w0 < 0.999 ? (1 - w) / (1 - w0) : 0, n = new Map([...b].filter(([q]) => q !== MJ).map(([q, x]) => [q, x * k]));
      if (!k && w < 1) n.set(HJ, 1 - w);
      n.set(MJ, w);
      m.B[s] = n;
    };
    // la barbilla y el suelo de la boca bajan con su trozo de labio: si no, al abrirla asomaban por debajo la encía y las raíces de los
    // dientes. Justo bajo el labio, tanto como él; de ahí a la panza, cada vez menos (sin hacer pliegues)
    const low = Math.min(...bodyS.map((s) => m.P[s][1])), rims = lip.map((s) => [s, m.P[s]]).filter(([, p]) => p[1] < my - 0.005).map(([s, p]) => [s, edge(Math.atan2(p[0], p[2]), false).j]), todo = [];
    for (const s of bodyS) {
      const p = m.P[s], a = Math.atan2(p[0], p[2]), u = Math.abs(a) / amax;
      if (p[2] < 0.05 || u > 1.7 || lipSet.has(s)) continue;
      const e = edge(clamp(a, -amax, amax), false), d = e.y - p[1], w0 = m.B[s].get(MJ) ?? 0;
      if (wetS.has(s)) p[1] < my && todo.push([s, e.j * smooth(0.05, 0.3, p[2])]);
      else if (d > 0) todo.push([s, Math.max(w0, e.j * (1 - smooth(1, 1.7, u)) * (1 - clamp((d - 0.08) / Math.max(0.1, e.y - 0.08 - low))))]);
    }
    for (const [s, w] of rims) jaw(s, w);
    for (const [s, w] of todo) jaw(s, w);
    // (el techo de la boca, por delante de las cuencas: si no, al abrirla se veía dentro la parte de atrás de los ojos)
    for (const s of bodyS) if (wetS.has(s) && !lipSet.has(s)) for (const e of eyes) {
      const v = add(m.P[s], e.c, -1), l = len(v) || 1, r = 1.3 * e.r;
      if (l < r) m.P[s] = add(e.c, [v[0] / l, v[1] / l, v[2] / l], r);
    }
    // (la lengua, recogida entre los dientes)
    for (const p of of('tongue')) {
      const S = m.sitesOf(p.id), ty = S.reduce((t, s) => t + m.P[s][1], 0) / S.length, y0 = edge(0, false).y;
      for (const s of S) {
        const q = m.P[s], a = clamp(Math.atan2(q[0], q[2]), -0.7 * amax, 0.7 * amax), e = edge(a, false), r = Math.min(Math.hypot(q[0], q[2]), e.r - 0.1), u = a / (0.7 * amax);
        m.P[s] = [r * Math.sin(a), Math.max(y0 + clamp(q[1] - ty, -0.03, 0.03) + 0.045 * (1 - u * u) - 0.01, e.y - 0.025), r * Math.cos(a)]; // (un lomo, apoyado en el suelo de la boca)
        jaw(s, e.j * smooth(0.05, 0.3, q[2]));
      }
    }
    for (const [n, up] of [[nu, true], [nd, false]]) for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1, a = u * amax * (up ? 0.9 : 0.84) + (R() - 0.5) * 0.04, e = edge(a, up), sg = up ? -1 : 1, fang = up ? Math.abs(Math.abs(u) - 0.5) < 0.9 / n : Math.abs(Math.abs(u) - 0.72) < 0.9 / n;
      const h = mh * tk * (fang ? 1.05 : 0.6) * (0.78 + 0.44 * R()) * (1 - 0.3 * u * u), r = ((amax * e.r * 0.9) / n) * (fang ? 0.72 : 0.6) * (0.85 + 0.3 * R()), Q = e.r - (up ? 0.03 : 0.042) - 0.85 * r, id = nid++; // (la raíz, en la encía, por detrás del labio)
      claw(m, { at: [Q * Math.sin(a), e.y - sg * (up ? 0.012 : 0), Q * Math.cos(a)], dir: [Math.sin(a) * 0.12 + (R() - 0.5) * 0.3, sg, Math.cos(a) * 0.16], len: h + 0.02, r, bend: [0, 0, -1], curl: 0.16, bone: new Map([[HJ, 1 - e.j], [MJ, e.j]]), piece: id, type: hard, uv: uvBone, along, seg: 5 });
      kindOf.set(id, 'tooth');
    }
  }

  // ---------------------------------------------------------------- la carne
  const N = m.normals(), inMouth = new Set([...wetS].filter((s) => !lipSet.has(s))), roots = (K.arms ?? []).flatMap((a) => [1, -1].map((sd) => [a.s[0] * sd, a.s[1], a.s[2]])), hips = K.legs ? [1, -1].map((sd) => [K.legs.x * sd, 0.36, 0]) : [];
  for (const s of bodyS) {
    const p = m.P[s], n = N[s], y = p[1] / H;
    if (inMouth.has(s)) continue;
    // (nada es simétrico; la joroba, los hombros y las caderas)
    let d = 0.035 * fbm(p, 1.7, 2, 3) + (K.hump ?? 0) * Math.exp(-(((y - 1.12) / 0.3) ** 2)) * smooth(0.05, -0.5, p[2]);
    for (const q of roots) d += 0.085 * Math.exp(-((len(add(p, q, -1)) / 0.27) ** 2));
    for (const q of hips) d += 0.05 * Math.exp(-((len(add(p, q, -1)) / 0.24) ** 2));
    // las cuencas: hundidas alrededor del ojo, con el reborde de hueso por encima y la ojera debajo
    for (const e of eyes) {
      const v = add(p, e.c, -1), r = Math.hypot(v[0], v[1], v[2] * 0.55) / e.r;
      if (r > 2.3 || v[2] < -0.4) continue;
      const hi = v[1] / e.r, inn = e.sd ? -(v[0] * e.sd) / e.r : 0, q = (e.r / 0.2) * (eyes.length > 2 ? 0.45 : 1);
      d += 0.075 * q * Math.exp(-(((r - 1.42) / 0.3) ** 2)) * (0.55 + 0.75 * smooth(-0.2, 1, hi) + 0.35 * smooth(0.2, 1.2, inn) * smooth(0, 0.8, hi));
      d -= 0.06 * q * Math.exp(-(((r - 0.95) / 0.28) ** 2)) + 0.02 * Math.exp(-(((r - 1.75) / 0.18) ** 2)) * smooth(0.2, -0.8, hi);
    }
    // los labios y las arrugas que salen de la boca
    if (hole) {
      const a = Math.atan2(p[0], p[2]) / amax, b = (p[1] - my) / mh, r = Math.hypot(a, b);
      if (p[2] > 0 && r < 2.6) d += 0.045 * Math.exp(-(((r - 1.14) / 0.2) ** 2)) - 0.035 * Math.exp(-(((r - 1.52) / 0.15) ** 2)) * (b < 0 ? 0.3 : 1) + 0.024 * Math.exp(-(((r - 1.85) / 0.2) ** 2)) * (0.6 + 0.4 * Math.sin(Math.atan2(b, a) * 9));
    }
    if (lipSet.has(s)) d = 0.03;
    d += RELIEF[K.relief]?.(p, n, y, m, s) ?? 0;
    const q = add(p, n, d);
    if (q[1] < 0.015) q[1] = Math.max(q[1], -0.02); // (el pie, llano: nada se hunde ni flota)
    m.P[s] = q;
  }

  // lo que ya llevaba pegado (cuernos, orejas, antenas, patas…): anillos, puntas y, si se mueve, sus huesos
  const chain = (p, S, base, n, parent) => {
    for (let i = 0; i < n; i++) bones.push({ name: base + (n > 1 ? i + 1 : ''), parent: i ? base + i : parent, at: add(p.root, p.dir, (p.al * i) / n) });
    for (const s of S) {
      const v = add(m.P[s], p.root, -1), t = clamp((v[0] * p.dir[0] + v[1] * p.dir[1] + v[2] * p.dir[2]) / p.al) * n, i = Math.min(n - 1, Math.floor(t)), f = n > 1 ? smooth(0, 1, t - i) : 1, w = new Map();
      if (i > 0 || n > 1) w.set(base + (n > 1 ? i + 1 : ''), i ? 0.5 + 0.5 * f : 1), i && w.set(base + i, 0.5 - 0.5 * f);
      else w.set(base, 1);
      m.B[s] = w;
    }
  };
  let count = {};
  for (const p of of('misc')) {
    const S = m.sitesOf(p.id), hd = m.F.find((f) => f.piece === p.id)?.type === hard, sd = Math.abs(p.c[0]) > 0.12 ? Math.sign(p.c[0]) : 0, T = K.tentacles && p.n === 104, d0 = (q) => (T ? -q[1] : Math.hypot(q[0], (q[1] - 0.75) * 0.8, q[2]));
    // (de la raíz, lo más cerca del cuerpo, a la punta)
    const root = S.reduce((a, s) => (d0(m.P[s]) < d0(m.P[a]) ? s : a), S[0]), o = [...m.P[root]], tip = S.reduce((a, s) => (len(add(m.P[s], o, -1)) > len(add(m.P[a], o, -1)) ? s : a), S[0]), ax = add(m.P[tip], o, -1), al = len(ax) || 1, dir = ax.map((x) => x / al), n2 = m.normals((f) => f.piece === p.id);
    Object.assign(p, { root: o, dir, al, side: sd });
    for (const s of S) {
      const v = add(m.P[s], o, -1), t = clamp((v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / al);
      along.set(s, t);
      if (hd) {
        const axis = add(o, dir, t * al), off = add(m.P[s], axis, -1);
        m.P[s] = add(add(add(axis, off, mix(1.12, 0.6, t * t)), n2[s], (K.rings ? 0.014 * (1 - t) * Math.sin(t * Math.PI * 2 * K.rings) : 0) + 0.006 * noise(v[0] * 22, v[1] * 22, v[2] * 22)), dir, al * ((K.horn ?? 1.1) - 1) * t * t);
      } else {
        const k = sd && K.ear && p.bone[0] === 'Head' ? K.ear : T ? 1.35 : 1;
        m.P[s] = add(add(m.P[s], n2[s], 0.014 * fbm(m.P[s], 7, 2, 5) + 0.01 * (ridge(m.P[s], 9, 1, 2) - 0.4) + (T ? 0.02 * Math.sin(t * 34) * (1 - t) : 0)), dir, al * (k - 1) * t * t);
      }
    }
    const hang = sd > 0 ? 'L' : 'R', next = (k) => (count[k] = (count[k] ?? 0) + 1);
    if (T) chain(p, S, `Ten${next('T')}_`, 3, 'Head');
    else if (K.antennae && p.c[1] > 1.2 && sd) {
      chain(p, S, `Ant${hang}`, 2, 'Head3');
      if (name === 'alien') for (const f of m.F) if (f.piece === p.id && f.s.every((q) => m.P[q][1] > p.root[1] + 0.62 * p.al)) f.type = glow, f.uv = f.uv.map(() => [...uvBone]);
    }
    else if (K.autobone && sd && !hd) chain(p, S, p.bone[0] === 'Body' ? `Paw${hang}${next(hang)}` : `Pinch${hang}`, 1, p.bone[0]);
    else if (K.ear && sd && !hd && p.bone[0] === 'Head' && p.w[0] > 0.2) chain(p, S, `Ear${hang}`, 1, 'Head');
  }
  for (const p of of('wing')) {
    const S = m.sitesOf(p.id), n2 = m.normals((f) => f.piece === p.id), r0 = Math.min(...S.map((s) => Math.abs(m.P[s][0]))), r1 = Math.max(...S.map((s) => Math.abs(m.P[s][0])));
    for (const s of S) {
      along.set(s, clamp((Math.abs(m.P[s][0]) - r0) / (r1 - r0)));
      m.P[s] = add(m.P[s], n2[s], 0.012 * noise(m.P[s][0] * 9, m.P[s][1] * 9, 2));
    }
  }

  // ---------------------------------------------------------------- lo que les faltaba
  /** El sitio del cuerpo que queda en esa dirección (desde su centro) y hacia dónde mira. */
  const N3 = m.normals(isBody), ctr = [0, 0.8 * H, 0.04], surf = (d) => {
    const u = norm(d);
    let b = -2, at = 0;
    for (const s of bodyS) if (!wetS.has(s)) {
      const v = norm(add(m.P[s], ctr, -1)), k = v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
      if (k > b) b = k, at = s;
    }
    return { p: m.P[at], n: N3[at], s: at };
  };
  const bumpy = (S, k = 0.5) => {
    const n = m.normals();
    for (const s of S) m.P[s] = add(m.P[s], n[s], k * (RELIEF[K.relief]?.(m.P[s], n[s], 0.8, m, s) ?? 0) + 0.02 * k * fbm(m.P[s], 6, 2, 17));
  };
  (K.arms ?? []).forEach((A, i) => {
    for (const sd of [1, -1]) {
      const q = (v) => [v[0] * sd, v[1], v[2]], S = q(A.s), E = q(A.e), Wr = q(A.w), Hd = q(A.h), nm = (b) => `${b}${i ? i + 1 : ''}${sd > 0 ? 'L' : 'R'}`, big = name === 'cyclops' && sd < 0 ? 1.2 : 1, r = A.r.map((x) => x * big), hd = norm(add(Hd, Wr, -1)), id = nid++;
      bones.push({ name: nm('Arm'), parent: 'Head', at: S }, { name: nm('Fore'), parent: nm('Arm'), at: E }, { name: nm('Hand'), parent: nm('Fore'), at: Wr });
      const b = (a, z, t) => new Map([[a, 1 - t], [z, t]]), arm = nm('Arm'), fore = nm('Fore'), hand = nm('Hand'), head = jn('Head'), pl = A.palm * big, mid = (a, z, t) => a.map((x, c) => mix(x, z[c], t));
      const body = limb(m, { seg: 9, sub: 2, piece: id, type: name === 'yeti' ? hair : skin, uv: name === 'yeti' ? (uvFur(m, L, tex) ?? uvSkin) : uvSkin, along, up: [0, 1, 0], cap: 0.45, bulge: (u, g) => 1 + 0.12 * Math.cos(g) * Math.sin(u * 9), path: [
        { p: mid([0.3 * sd, S[1], S[2]], S, 0.2), r: r[0], b: b(head, arm, 0.35) }, { p: S, r: r[0], b: b(head, arm, 0.75) }, { p: mid(S, E, 0.55), r: r[1], b: b(arm, fore, 0.02) }, { p: E, r: r[2], b: b(arm, fore, 0.5) }, { p: mid(E, Wr, 0.38), r: r[3], b: b(fore, hand, 0.02) }, { p: Wr, r: r[4], b: b(fore, hand, 0.45) }, { p: mid(Wr, Hd, 0.55), r: pl, f: 0.62, b: one(hand) }, { p: Hd, r: pl * 0.95, f: 0.55, b: one(hand) },
      ] });
      kindOf.set(id, 'limb');
      bumpy(body, 0.55);
      // la mano: dedos que se cierran hacia abajo, con su garra; y el pulgar, por dentro
      const side = norm([hd[2], 0, -hd[0]]), fl = A.fl * big;
      for (let f = 0; f <= A.n; f++) {
        const th = f === A.n, k = th ? 0 : f - (A.n - 1) / 2, fid = nid++, w = one(hand), o = th ? add(add(mid(Wr, Hd, 0.5), side, -pl * 0.85 * sd), [0, -pl * 0.2, 0]) : add(add(Hd, side, k * pl * 0.78), hd, pl * 0.2), d1 = norm(add(add(hd, side, th ? -0.9 * sd : k * 0.22), [0, th ? -0.35 : -0.1, 0])), d2 = norm(add(d1, [0, -1.1, 0])), rr = pl * (th ? 0.36 : 0.34), l = fl * (th ? 0.7 : 1 - 0.08 * Math.abs(k)), p1 = add(o, d1, l * 0.5), p2 = add(p1, d2, l * 0.5);
        limb(m, { seg: 5, sub: 1, piece: fid, type: skin, uv: uvSkin, along, cap: 0.3, path: [{ p: add(o, d1, -pl * 0.3), r: rr, b: w }, { p: o, r: rr * 1.05, b: w }, { p: p1, r: rr * 0.95, b: w }, { p: p2, r: rr * 0.72, b: w }] });
        kindOf.set(fid, 'limb');
        const cid = nid++;
        claw(m, { at: p2, dir: add(d2, d1, 0.35), len: A.claw * (th ? 0.8 : 1) * big, r: rr * 0.62, bend: norm(add([0, -1, 0], hd, -0.8)), curl: 0.32, bone: w, piece: cid, type: hard, uv: uvBone, along, seg: 5 });
        kindOf.set(cid, 'claw');
      }
    }
  });
  if (K.legs) for (const sd of [1, -1]) {
    const G = K.legs, x = G.x * sd, r = G.r, leg = sd > 0 ? 'LegL' : 'LegR', foot = sd > 0 ? 'FootL' : 'FootR', id = nid++, b = (a, z, t) => new Map([[a, 1 - t], [z, t]]), body = jn('Body'), y0 = 0.36, ft = r * 0.62;
    bones.push({ name: leg, parent: 'Body', at: [x, y0, 0] }, { name: foot, parent: leg, at: [x * 1.12, 0.1, -0.02] });
    const S = limb(m, { seg: 9, sub: 2, piece: id, type: name === 'yeti' ? hair : skin, uv: name === 'yeti' ? (uvFur(m, L, tex) ?? uvSkin) : uvSkin, along, up: [0, 0, 1], cap: 0.4, path: [{ p: [x * 0.92, y0 + 0.08, -0.02], r, b: b(body, leg, 0.3) }, { p: [x, y0 - 0.08, 0.02], r: r * 0.98, b: b(body, leg, 0.8) }, { p: [x * 1.12, 0.17, 0.03], r: r * 0.72, b: b(leg, foot, 0.35) }, { p: [x * 1.14, ft * 0.95, 0.03], r: r * 0.8, f: 0.85, b: one(foot) }, { p: [x * 1.18, ft * 0.8, G.foot * 0.6], r: r * 0.88, f: 0.62, b: one(foot) }, { p: [x * 1.22, ft * 0.62, G.foot], r: r * 0.8, f: 0.5, b: one(foot) }] });
    bumpy(S, 0.4);
    for (const s of S) if (m.P[s][1] < 0.012) m.P[s][1] = 0;
    kindOf.set(id, 'limb');
    for (let f = 0; f < G.n; f++) {
      const k = f - (G.n - 1) / 2, cid = nid++;
      claw(m, { at: [x * 1.22 + k * r * 0.66, ft * 0.66, G.foot + r * (0.3 - 0.12 * Math.abs(k))], dir: [k * 0.28 + 0.08 * sd, -0.12, 1], len: G.claw, r: r * 0.24, bend: [0, -1, 0], curl: 0.26, bone: one(foot), piece: cid, type: hard, uv: uvBone, along, seg: 5 });
      kindOf.set(cid, 'claw');
    }
  }
  if (K.talons) for (const sd of [1, -1]) {
    // las patas de los que vuelan: colgando, con sus garras abiertas
    const T = K.talons, id = nid++, nm = sd > 0 ? 'TalonL' : 'TalonR', a = [T.x * sd, T.y + 0.1, T.z], k = add(a, [0.05 * sd, -T.len * 0.55, -0.1]), f = add(k, [0.0, -T.len * 0.45, 0.12]), body = jn('Body'), w = one(nm);
    bones.push({ name: nm, parent: 'Body', at: a });
    bumpy(limb(m, { seg: 6, sub: 2, piece: id, type: skin, uv: uvSkin, along, up: [0, 0, 1], cap: 0.6, path: [{ p: add(a, [0, 0.08, 0]), r: T.r * 1.9, b: new Map([[body, 0.6], [nm, 0.4]]) }, { p: a, r: T.r * 1.6, b: w }, { p: k, r: T.r, b: w }, { p: f, r: T.r * 0.95, b: w }] }), 0.3);
    kindOf.set(id, 'limb');
    for (const [dx, dz] of [[-0.5, 0.8], [0, 1], [0.5, 0.8], [0, -0.9]]) {
      const cid = nid++;
      claw(m, { at: add(f, [dx * T.r * 0.7, -T.r * 0.3, dz * T.r * 0.6]), dir: [dx, -0.7, dz], len: T.claw, r: T.r * 0.5, bend: [-dx * 0.5, -1, -dz * 0.9], curl: 0.4, bone: w, piece: cid, type: hard, uv: uvBone, along, seg: 5 });
      kindOf.set(cid, 'claw');
    }
  }
  const wingAt = (sd) => (x) => {
    // (de qué hueso del ala es cada punto: están a 0,45, 0,54, 0,82, 1,07 y 1,33 del centro)
    if (jn('Wing3.L') < 0) {
      const t = clamp((x - 0.5) / 0.4), nm = (q) => jn(`Wing${q}.${sd > 0 ? 'L' : 'R'}`); // (la abeja: dos huesos)
      return new Map([[nm(1), 1 - t], [nm(2), t]]);
    }
    const X = [0.45, 0.6, 0.95, 1.35, 1.75], i = clamp(X.findIndex((v) => x < v), 0, 5), k = x >= X[4] ? 4 : Math.max(0, i - 1), t = k < 4 ? clamp((x - X[k]) / (X[k + 1] - X[k])) : 1, nm = (q) => jn(`Wing${q + 1}.${sd > 0 ? 'L' : 'R'}`);
    return x <= X[0] ? new Map([[jn('Head'), 0.5], [nm(0), 0.5]]) : k >= 4 ? new Map([[nm(4), 1]]) : new Map([[nm(k), 1 - t], [nm(k + 1), t]]);
  };
  if (K.wings) for (const sd of [1, -1]) batWing(m, { sd, k: K.wings, bones: wingAt(sd), uv: uvBone, uvArm: uvSkin, uvBone, nid: () => nid++, kindOf, along, skin, hard, rnd: (i) => 0.5 + 0.5 * noise(i * 3.7, sd, 5) });
  if (name === 'bee') for (const sd of [1, -1]) for (const [y, z, l, w, up] of [[1.0, -0.12, 1.25, 0.24, 0.42], [0.86, -0.3, 0.85, 0.17, 0.12]]) {
    const id = nid++, r = [0.5 * sd, y, z];
    flyWing(m, { root: r, tip: [(0.5 + l) * sd, y + up, z - 0.32], wide: w, up: [0, 0.3, 1], bones: wingAt(sd), uv: tex.near([185, 185, 185]), id, along, type: skin });
    kindOf.set(id, 'web');
  }
  if (K.tentacles) for (let i = 0; i < K.tentacles; i++) {
    // los tentáculos de la cara: los de delante, largos; los de los lados, por detrás, más cortos y abiertos
    const u = (i / (K.tentacles - 1)) * 2 - 1, back = i % 2, x = u * 0.4, l = (0.78 - 0.28 * u * u) * (back ? 0.8 : 1) * (0.9 + 0.2 * R()), z = 0.62 - 0.14 * u * u - back * 0.05, y = 0.78 + 0.03 * Math.cos(u * 3), id = nid++, nm = `Ten${i + 1}_`, w = (a, b, t) => new Map([[a, 1 - t], [b, t]]), cu = (R() - 0.5) * 0.24 + u * 0.12;
    const p = [[x * 0.9, y + 0.06, z - 0.1], [x, y - 0.04, z + 0.05], [x * 1.12, y - l * 0.36, z + 0.1], [x * 1.22 + cu * 0.4, y - l * 0.7, z + 0.03], [x * 1.25 + cu, y - l, z + 0.1], [x * 1.2 + cu * 1.5, y - l * 0.98, z + 0.2]];
    for (let q = 0; q < 3; q++) bones.push({ name: nm + (q + 1), parent: q ? nm + q : 'Head', at: p[q + 1] });
    const S = limb(m, { seg: 7, sub: 3, piece: id, type: skin, uv: uvSkin, along, up: [0, 0, 1], cap: 0.6, bulge: (t, g) => 1 + 0.13 * smooth(0.2, -0.8, Math.cos(g)) * Math.sin(t * 60), path: p.map((c, q) => ({ p: c, r: [0.11, 0.115, 0.088, 0.062, 0.04, 0.02][q], b: q < 2 ? w(jn('Head'), nm + 1, q ? 0.7 : 0.1) : q === 2 ? w(nm + 1, nm + 2, 0.5) : q === 3 ? w(nm + 2, nm + 3, 0.5) : one(nm + 3) })) });
    bumpy(S, 0.25);
    kindOf.set(id, 'limb');
  }
  if (K.skull) skullParts({ m, kindOf, nid: () => nid++, one, jn, along, uvSkin, uvBlack, bones, eyes, R });
  if (K.spines) {
    const G = K.spines, rows = G.rows ?? 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < G.n - (r ? 1 : 0); i++) {
      const t = (i + (r ? 0.5 : 0)) / (G.n - 1), a = (mix(G.a[0], G.a[1], t) * Math.PI) / 180, sx = (rows > 1 ? (r === 0 ? 0 : r === 1 ? 0.62 : -0.62) : 0) + (R() - 0.5) * 0.1, q = surf([sx, Math.cos(a) * H, -Math.sin(a)]), id = nid++, k = (0.65 + 0.55 * Math.sin(Math.PI * clamp(t * 0.9 + 0.15))) * (0.85 + 0.3 * R());
      claw(m, { at: q.p, dir: add(q.n, [0, 0.5, -0.25]), len: G.len * k, r: G.r * k, bend: [0, -0.4, -1], curl: 0.3, flat: 0.75, bone: m.B[q.s], piece: id, type: hard, uv: uvBone, along, seg: 5 });
      kindOf.set(id, 'spine');
    }
  }
  const tail = (G, nm, uv, type = skin) => {
    const id = nid++, n = G.p.length, at = (i) => (i === 0 ? jn('Body') : `${nm}${Math.min(i, 3)}`);
    for (let i = 1; i <= 3; i++) bones.push({ name: nm + i, parent: i > 1 ? nm + (i - 1) : 'Body', at: G.p[i - 1] });
    const S = limb(m, { seg: 7, sub: 3, piece: id, type, uv, along, cap: 0.5, path: G.p.map((p, i) => ({ p, r: G.r[i], b: i === 0 ? new Map([[jn('Body'), 0.6], [nm + 1, 0.4]]) : i >= 3 ? one(nm + 3) : new Map([[at(i), 0.5], [at(i + 1), 0.5]]) })) });
    bumpy(S, 0.45);
    kindOf.set(id, 'limb');
    const e = G.p[n - 1], d = norm(add(e, G.p[n - 2], -1));
    if (G.spade) {
      const sid = nid++, w = one(nm + 3), q = G.spade;
      limb(m, { seg: 6, sub: 1, piece: sid, type: hard, uv: uvBone, along, up: [0, 0, 1], cap: 0.8, path: [{ p: add(e, d, -q * 0.4), r: q * 0.3, b: w }, { p: add(e, d, q * 0.2), r: q, f: 0.3, b: w }, { p: add(e, d, q * 0.9), r: q * 0.62, f: 0.3, b: w }, { p: add(e, d, q * 1.9), r: q * 0.06, f: 0.6, b: w }] });
      kindOf.set(sid, 'claw');
    }
    for (let i = 0; i < (G.spines ?? 0); i++) {
      const t = (i + 0.6) / G.spines, f = t * (n - 1.4), k = Math.floor(f), p = G.p[k].map((x, c) => mix(x, G.p[k + 1][c], f - k)), r = mix(G.r[k], G.r[k + 1], f - k), cid = nid++;
      claw(m, { at: add(p, [0, r * 0.7, 0]), dir: [0, 1, -0.5], len: 0.17 * (1 - 0.6 * t), r: 0.05 * (1 - 0.5 * t), bend: [0, -0.3, -1], curl: 0.3, flat: 0.7, bone: one(nm + Math.min(3, k + 1)), piece: cid, type: hard, uv: uvBone, along, seg: 5 });
      kindOf.set(cid, 'spine');
    }
  };
  if (K.tail) tail(K.tail, 'Tail', uvSkin);
  if (K.sting) {
    const id = nid++, q = surf([0, -0.95, -0.7]);
    claw(m, { at: q.p, dir: [0, -0.75, -0.8], len: 0.42, r: 0.1, bend: [0, -1, 0.7], curl: 0.35, bone: one('Body'), piece: id, type: hard, uv: uvBone, along, seg: 7, sub: 2 });
    kindOf.set(id, 'claw');
  }
  if (K.bugs) for (const sd of [1, -1]) for (let i = 0; i < 3; i++) {
    // las seis patas de la abeja, recogidas
    const id = nid++, z = 0.32 - i * 0.26, nm = `Paw${sd > 0 ? 'L' : 'R'}${i + 1}`, a = [0.4 * sd, 0.2, z], k = [0.68 * sd, 0.04, z + 0.06], f = [0.6 * sd, -0.24, z + 0.02 - i * 0.05], w = one(nm);
    bones.push({ name: nm, parent: 'Body', at: a });
    limb(m, { seg: 5, sub: 2, piece: id, type: hard, uv: uvDark(m, L, tex) ?? uvSkin, along, up: [0, 0, 1], cap: 1, path: [{ p: [0.3 * sd, 0.24, z], r: 0.05, b: w }, { p: a, r: 0.055, b: w }, { p: k, r: 0.045, b: w }, { p: [0.7 * sd, -0.08, z + 0.03], r: 0.04, b: w }, { p: f, r: 0.014, b: w }] });
    kindOf.set(id, 'bug');
  }
  return { m, kindOf, L, eyes, bones, K, my, mh, amax, lip, wetS, inMouth, H, along };
}
/** La calavera: el cráneo con sienes hundidas, pómulos y arcos fruncidos sobre unas cuencas hondas; la nariz, un hueco; el maxilar. */
function skullShape(m, L, kindOf, uvBlack, uvSkin, tex) {
  const S = m.sitesOf(L.body.id), jaw = m.F.find((f) => f.piece !== L.body.id && kindOf.get(f.piece) !== 'gone').piece;
  for (const s of S) {
    let [x, y, z] = m.P[s];
    const sd = Math.sign(x) || 1, front = smooth(-0.1, 0.45, z);
    x *= 1 - 0.13 * Math.exp(-(((y - 0.98) / 0.2) ** 2)) * front - 0.3 * smooth(0.62, 0.24, y) * smooth(-0.2, 0.3, z); // (sienes y maxilar)
    z *= y > 0.6 ? 1 : 1 + 0.02 * front;
    // las cuencas: dos óvalos caídos hacia fuera, con el arco de la ceja fruncido
    const cx = 0.3, cy = 0.83, dx = Math.abs(x) - cx, tilt = 0.42, u = (dx * Math.cos(tilt) + (y - cy) * Math.sin(-tilt)) / 0.235, v = (dx * Math.sin(tilt) + (y - cy) * Math.cos(tilt)) / 0.19, r = Math.hypot(u, v);
    if (z > 0) {
      const deep = smooth(1.0, 0.72, r);
      z -= 0.34 * deep;
      x += sd * -0.03 * deep;
      z += 0.075 * Math.exp(-(((r - 1.22) / 0.2) ** 2)) * (0.35 + 0.9 * smooth(0, 0.9, v)); // (el arco)
      z += 0.045 * Math.exp(-(((Math.abs(x) - 0.4) / 0.17) ** 2) - ((y - 0.6) / 0.12) ** 2); // (el pómulo)
      x += sd * 0.025 * Math.exp(-(((Math.abs(x) - 0.46) / 0.16) ** 2) - ((y - 0.62) / 0.1) ** 2);
      // la nariz: un corazón del revés
      const nr = Math.hypot((Math.abs(x) - 0.045) / 0.062, (y - 0.555 + Math.abs(x) * 0.5) / 0.095);
      z -= 0.2 * smooth(1.05, 0.6, nr);
      z += 0.03 * Math.exp(-(((nr - 1.3) / 0.25) ** 2));
    }
    m.P[s] = [x, y, z];
  }
  for (const f of m.F) if (f.piece === L.body.id) f.uv = f.uv.map(() => [...uvSkin]), (f.type = skin);
  for (const s of m.sitesOf(jaw)) {
    // la mandíbula: más ancha, con el mentón cuadrado
    const p = m.P[s], up = smooth(0.1, 0.3, p[1]);
    m.P[s] = [p[0] * mix(1.08, 0.98, up), p[1] * 0.94, p[2] + 0.03];
  }
  for (const f of m.F) if (f.piece === jaw) f.uv = f.uv.map(() => [...uvSkin]), (f.type = skin);
  m.loop((f) => f.piece === jaw);
}
/** Lo que le faltaba: dientes, las ramas de la mandíbula, unas ascuas en las cuencas y las vértebras que arrastra. */
function skullParts({ m, kindOf, nid, one, along, uvSkin, uvBlack, bones, eyes, R }) {
  const tooth = (a, y, h, r, up, w, R0, z0) => {
    const id = nid(), c = [R0 * Math.sin(a), y, z0 + R0 * Math.cos(a)], out = [Math.sin(a), 0, Math.cos(a)], sg = up ? -1 : 1;
    limb(m, { seg: 6, sub: 1, piece: id, type: hard, uv: uvSkin, along, up: out, cap: 0.35, path: [[-0.35, 0.8], [0, 1], [0.55, 1.02], [0.95, h > 0.15 ? 0.3 : 0.8]].map(([t, k]) => ({ p: [c[0] + out[0] * 0.02 * t, y + sg * t * h, c[2] + out[2] * 0.02 * t], r: r * k, f: 0.72, b: w })) });
    kindOf.set(id, 'tooth');
  };
  for (let i = 0; i < 10; i++) {
    const u = ((i + 0.5) / 10) * 2 - 1, can = Math.abs(Math.abs(u) - 0.5) < 0.09;
    tooth(u * 1.12, 0.31 + 0.03 * u * u, can ? 0.2 : 0.115 * (0.85 + 0.3 * R()), 0.036, true, one('Head'), 0.3, 0.33);
  }
  for (let i = 0; i < 9; i++) {
    const u = ((i + 0.5) / 9) * 2 - 1, can = Math.abs(Math.abs(u) - 0.66) < 0.1;
    tooth(u * 1.08, 0.2 + 0.03 * u * u, can ? 0.17 : 0.1 * (0.85 + 0.3 * R()), 0.035, false, one('Mouth'), 0.28, 0.4);
  }
  for (const sd of [1, -1]) {
    const id = nid();
    limb(m, { seg: 7, sub: 2, piece: id, type: skin, uv: uvSkin, along, up: [0, 0, 1], cap: 0.6, path: [{ p: [0.24 * sd, 0.05, 0.42], r: 0.08, b: one('Mouth') }, { p: [0.33 * sd, 0.1, 0.22], r: 0.09, f: 1.3, b: one('Mouth') }, { p: [0.38 * sd, 0.3, 0.1], r: 0.055, f: 1.7, b: one('Mouth') }, { p: [0.4 * sd, 0.5, 0.08], r: 0.05, f: 1.3, b: one('Mouth') }] });
    kindOf.set(id, 'limb');
    const e = nid(), c = [0.285 * sd, 0.82, 0.38];
    ball(m, { at: c, r: 0.092, dir: [0.1 * sd, 0, 1], bone: one('Head'), piece: e, type: eye });
    kindOf.set(e, 'eye');
    eyes.push({ id: e, c, c0: c, r: 0.092, r0: 0.092, sd, k: 1 });
  }
  const p = [[0, 0.34, -0.42], [0, 0.17, -0.66], [0.05, 0.085, -0.92], [0.17, 0.07, -1.16], [0.34, 0.06, -1.36]], id = nid();
  for (let i = 1; i <= 3; i++) bones.push({ name: 'Tail' + i, parent: i > 1 ? 'Tail' + (i - 1) : 'Body', at: p[i - 1] });
  limb(m, { seg: 7, sub: 6, piece: id, type: skin, uv: uvSkin, along, cap: 0.5, bulge: (t, g) => 0.72 + 0.5 * smooth(-0.2, 0.5, Math.sin(t * 57)) * (1 + 0.5 * smooth(0.6, 1, Math.cos(g))), path: p.map((c, i) => ({ p: c, r: [0.1, 0.09, 0.07, 0.052, 0.03][i], b: i === 0 ? one('Body') : i === 4 ? one('Tail3') : new Map([[i === 1 ? 'Tail1' : 'Tail' + (i - 1), 0.5], ['Tail' + Math.min(3, i), 0.5]]) })) });
  kindOf.set(id, 'limb');
}

/** El dibujo del pelo blanco del yeti y el de lo más negro de cada uno. */
function uvFur(m, L, tex) {
  const f = m.F.find((q) => q.piece === L.body.id && q.type === hair && tex(q.uv[0])[0] > 100);
  return f ? [...f.uv[0]] : null;
}
function uvDark(m, L, tex) {
  const f = m.F.find((q) => q.piece === L.body.id && q.type === skin && Math.max(...tex(q.uv[0])) < 40);
  return f ? [...f.uv[0]] : null;
}

/** El bulto de cada piel (m, hacia fuera). */
const RELIEF = {
  // el demonio: placas de callo en la frente y la espalda, pliegues en la papada
  horned: (p, n, y) => {
    const c = cells([p[0], p[1] * 1.25, p[2]], 6.5, 2), top = smooth(0.95, 1.4, y) + 0.7 * smooth(0.1, -0.5, p[2]);
    return 0.028 * top * (smooth(0.03, 0.24, c.edge) - 0.6) + 0.024 * (ridge(p, 2.6, 2, 1) - 0.45) + 0.016 * fbm(p, 5, 2, 4) - 0.012 * smooth(0.5, 0.05, y) * (0.5 + 0.5 * Math.sin(p[1] * 46 + 4 * noise(p[0] * 3, 0, p[2] * 3)));
  },
  // el demonio verde: verrugas de varios tamaños y pellejo flojo
  warty: (p, n, y) => {
    const a = cells(p, 5, 4), b = cells(p, 11, 7);
    return 0.05 * smooth(0.34, 0.05, a.d) * (a.id > 0.62 ? 1 : 0) + 0.02 * smooth(0.36, 0.08, b.d) * (b.id > 0.5 ? 1 : 0) + 0.022 * (ridge(p, 2.2, 2, 6) - 0.45) + 0.014 * fbm(p, 4.4, 2, 1) - 0.014 * smooth(0.55, 0.05, y) * (0.5 + 0.5 * Math.sin(p[1] * 40 + 5 * noise(p[0] * 2.5, 1, p[2] * 2.5)));
  },
  // el cíclope: cuero de elefante, surcos hondos que se cruzan
  hide: (p, n, y) => 0.034 * (ridge([p[0], p[1] * 1.7, p[2]], 2.7, 2, 9) - 0.45) + 0.016 * (ridge([p[0] * 1.6, p[1], p[2] * 1.6], 5.6, 1, 3) - 0.4) + 0.02 * fbm(p, 2.6, 2, 8) - 0.016 * smooth(0.5, 0.05, y) * (0.5 + 0.5 * Math.sin(p[1] * 38 + 5 * noise(p[0] * 3, 2, p[2] * 3))),
  // el yeti y el murciélago: mechones que caen
  fur: (p) => {
    const a = Math.atan2(p[0], p[2]) * 5.2, t = cells([a, p[1] * 4.2 - 0.6 * noise(a, p[1] * 2, 0), 0.5], 1.15, 5);
    return 0.045 * (0.5 - t.d) * smooth(-0.6, 0.4, noise(p[0] * 2, p[1] * 2, p[2] * 2) + 0.4) + 0.024 * noise(a * 3.1, p[1] * 3.2, 4) + 0.012 * noise(a * 7, p[1] * 7, 9);
  },
  fuzz: (p) => 0.018 * noise(Math.atan2(p[0], p[2]) * 9, p[1] * 11, 2) + 0.016 * Math.sin(p[1] * 17) + 0.014 * fbm(p, 4, 2, 2),
  // la calavera: suturas, pómulos y picaduras
  bone: (p) => 0.016 * fbm(p, 4.2, 3, 6) - 0.022 * smooth(0.86, 0.98, ridge(p, 1.9, 1, 4)) - 0.018 * smooth(0.22, 0.02, cells(p, 6.5, 3).d),
  // los alien y el Cthulhu: piel tensa, con venas gruesas y ampollas
  slick: (p, n, y) => {
    const b = cells(p, 4.4, 8);
    return 0.022 * smooth(0.72, 0.95, ridge([p[0], p[1] * 0.75, p[2]], 2.4, 1, 5)) + 0.032 * smooth(0.3, 0.04, b.d) * (b.id > 0.72 ? 1 : 0) + 0.018 * fbm(p, 2.4, 2, 7) - 0.014 * smooth(0.6, 0.1, y) * (0.5 + 0.5 * Math.sin(p[1] * 30));
  },
  // el cangrejo: caparazón de placas con púas
  shell: (p) => {
    const c = cells([p[0], p[1] * 0.9, p[2]], 3.9, 6), d = cells(p, 9.5, 2);
    return 0.036 * (smooth(0.02, 0.2, c.edge) - 0.55) + 0.034 * smooth(0.24, 0.0, d.d) * (d.id > 0.6 ? 1 : 0) + 0.01 * fbm(p, 6, 2, 3);
  },
  // la seta: el pie, con fibras; el sombrero, con verrugas y el borde comido
  fungus: (p, n, y) => {
    const cap = smooth(1.12, 1.3, y), a = Math.atan2(p[0], p[2]), w = cells(p, 5.2, 9);
    return (1 - cap) * (0.022 * noise(a * 8, p[1] * 1.6, 3) + 0.016 * fbm(p, 4, 2, 5)) + cap * (0.05 * smooth(0.36, 0.08, w.d) * (w.id > 0.45 ? 1 : 0) + 0.03 * noise(a * 4, 2, 6) * smooth(0.6, 0.95, Math.hypot(p[0], p[2])) + 0.012 * fbm(p, 5, 2, 6));
  },
  // el dragón: escamas grandes a filas, más en el lomo y la frente
  scaly: (p) => {
    const a = Math.atan2(p[0], p[2]), row = Math.floor(p[1] * 9), c = cells([a * 5.5 + (row % 2) * 0.5, p[1] * 9, 0.5], 1, 3);
    return 0.026 * (0.55 - c.d) + 0.03 * Math.exp(-((a > 0 ? Math.PI - a : Math.PI + a) ** 2) * 14) * (0.6 + 0.4 * Math.sin(p[1] * 26)) + 0.016 * fbm(p, 3, 2, 4);
  },
};
