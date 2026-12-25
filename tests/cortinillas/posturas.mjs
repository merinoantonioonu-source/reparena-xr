// Las posturas de cada ejercicio, en los dos o tres momentos que se enseñan (medidas en metros: ver pose.mjs). Cada una dice dónde van
// la cadera, los pies y las manos como en la vida real: el pie entero en el suelo, el peso encima de los pies y la espalda recta.
import { cross, qbase, unit } from './pose.mjs';

const AX = ['foot', 'arm', 'grip', 'hand', 'ankle', 'dir', 'palm', 'thumb', 'elbow', 'knee', 'toe', 'sole'];
/** Los dos lados iguales (se dice el izquierdo; el derecho, en espejo). */
export const both = (l) => ({ L: l, R: { ...l, ...Object.fromEntries(AX.filter((k) => l[k]).map((k) => [k, [-l[k][0], l[k][1], l[k][2]]])), ...(l.yaw !== undefined ? { yaw: -l.yaw } : {}) } });
/** Junta trozos de postura (los pies de uno, los brazos de otro…). */
export const join = (...p) => p.reduce((o, q) => ({ ...o, ...q, L: { ...o.L, ...q.L }, R: { ...o.R, ...q.R } }), {});
/** El cuerpo tumbado o en plancha: hacia dónde va la cabeza (`up`) y hacia dónde mira el pecho (`front`). */
const body = (hip, up, front, more = {}) => ({ hip, pelQ: qbase([0, 1, 0], [0, 0, 1], up, front), ...more });
/** Hacia la cabeza, subiendo `a` grados, con el cuerpo a lo largo de z. */
const rise = (a, s = 1) => [0, Math.sin((a * Math.PI) / 180), s * Math.cos((a * Math.PI) / 180)];

// ---------------------------------------------------------------- piezas sueltas
const feet = (x = 0.13, z = 0.1, yaw = 10) => both({ foot: [x, 0, z], yaw });
const DE_PIE = { hip: [0, 0.945, 0], pel: [2], spine: [2], look: [0, -0.03, 1] };
const BAJO = { hip: [0, 0.5, -0.235], pel: [30], spine: [12], look: [0, 0.02, 1] };
// los brazos (medidos desde el hombro)
const COLGANDO = both({ arm: [0.07, -0.55, 0.05], dir: [0, -1, 0.12], palm: [-1, 0, -0.15], fist: 'relax' });
// con la carga en las manos: los brazos al frente y las palmas hacia arriba, sosteniendo la bola
const BOLA = { f: [16, 22, 14], th: [-4, 0, 0], fan: 1.5 };
const CARGANDO = both({ arm: [-0.03, -0.13, 0.42], dir: [0.12, 0.35, 0.93], palm: [-0.15, 0.93, -0.33], fist: BOLA });
// lanzar: la palma derecha hacia el enemigo, con el hombro adelantado; la otra, en la cadera
const TIRA = { arm: [0.03, 0.03, 0.545], dir: [0.1, 0.8, 0.55], palm: [0.12, -0.55, 0.85], fist: 'open', elbow: [-0.6, -0.8, -0.1] };
const LANZA = { R: TIRA, L: { arm: [0.12, -0.3, 0.0], dir: [-0.35, 0.05, 0.95], palm: [-0.9, 0.1, -0.3], fist: 'fist' } };
const LANZO = join(DE_PIE, { pel: [4, 14], spine: [4, 22], hip: [0, 0.93, 0.02], look: [0, -0.02, 1] }, LANZA);

/** Las piernas de una zancada: el pie de delante (`s`) y el de atrás, de puntillas. */
const zancada = (s, front, back, x = 0.1) => ({ [s]: { foot: [s === 'L' ? x : -x, 0, front], yaw: s === 'L' ? 4 : -4 }, [s === 'L' ? 'R' : 'L']: { foot: [s === 'L' ? -x : x, 0, back], yaw: s === 'L' ? -3 : 3, heel: 62 } });
// las mancuernas en los hombros, colgando, al frente y por encima de la cabeza
const EN_HOMBROS = both({ arm: [0.0, 0.0, 0.16], dir: [0, 1, 0.12], palm: [-1, 0, 0], elbow: [0.25, -1, 0.35], fist: 'grip' });
const PRESS_ALTO = both({ arm: [0.015, 0.59, 0.02], dir: [0, 1, 0], palm: [-0.35, 0, 1], elbow: [1, 0, -0.2], fist: 'grip' });
const FRENTE = (x = 0, y = 0) => both({ arm: [x, y, 0.59], dir: [0, 0, 1], palm: [0, -1, 0], elbow: [1, -0.6, 0], fist: 'grip' });
// una pesa con las dos manos juntas (la kettlebell por el asa): `at`, el centro; `d`, hacia dónde van los puños; `p`, hacia dónde miran las palmas
const JUNTAS = (at, d, p, elbow = [0.7, -0.8, -0.1], x = 0.047) => ({ L: { grip: [at[0] + x, at[1], at[2]], dir: d, palm: p, elbow, fist: 'grip' }, R: { grip: [at[0] - x, at[1], at[2]], dir: [-d[0], d[1], d[2]], palm: [-p[0], p[1], p[2]], elbow: [-elbow[0], elbow[1], elbow[2]], fist: 'grip' } });
const BARRA = (x, y, z, d, p, elbow = [0.5, -0.6, -0.6]) => both({ grip: [x, y, z], dir: d, palm: p, elbow, fist: 'grip' });
/** La plancha: a qué altura van los hombros; las manos en el suelo y los pies de puntillas. */
const plancha = (hipY, ang, hz, o = {}) => join(body([0, hipY, o.z ?? 0], rise(ang), [0, -1, 0.05], { spine: [o.sag ?? -3], look: o.look ?? [0, -0.8, 0.6], headUp: [0, 0.6, 0.8] }), both({ foot: [0.09, 0, o.feet ?? -0.85], yaw: 0, heel: 74, knee: [0, -1, 0.02] }), both({ grip: [o.x ?? 0.23, o.hy ?? 0.052, hz], gripAt: [0.075, 0.02], dir: [0.06, 0, 1], palm: [0, -1, 0], elbow: o.elbow ?? [0.55, 0.3, -0.8], fist: 'flat' }));
// boca arriba, la cabeza hacia −z y las rodillas dobladas
const BOCA_ARRIBA = (a = 0, o = {}) => join(body(o.hip ?? [0, 0.115, 0], rise(a, -1), [0, 1, Math.tan((a * Math.PI) / 180) || 0], { spine: o.spine ?? [0], look: o.look ?? [0, 1, 0.12], headUp: o.headUp ?? [0, 0.1, -1] }), both({ foot: [0.13, 0, o.fz ?? 0.5], yaw: 4, knee: [0.05, 1, 0.1] }));

// en guardia: los puños delante del pecho
const GUARDIA = both({ arm: [-0.06, 0.0, 0.25], dir: [-0.35, 0.85, 0.3], palm: [-0.6, -0.5, -0.6], elbow: [0.45, -1, 0.1], fist: 'fist' });
// colgado boca arriba de las paralelas, con los talones en el suelo y el cuerpo recto a `a` grados
const remo = (a, hy, hz) => join(body([0, hy, hz], rise(a, -1), [0, 1, Math.tan((a * Math.PI) / 180)], { spine: [0], look: [0, 0.55, 1], headUp: [0, 1, -0.55] }), both({ ankle: [0.09, 0.09, 0.85], toe: [0.08, 1, 0.12], sole: [0, -0.12, 1], knee: [0, 1, 0.2], grip: [0.27, 0.95, -0.2], dir: [0, 1, 0], palm: [-1, 0, 0], elbow: [0.35, -1, 0.1], fist: 'grip' }));
const BARRA_ALTA = both({ grip: [0.27, 2.25, 0.03], dir: [0, 1, 0], palm: [0, 0, 1], elbow: [1, 0, 0.1], fist: 'grip' });

export const POSTURAS = {
  pie: join(DE_PIE, feet(), COLGANDO),
  // ------------------------------------------------ Combate, de pie
  squat1: join(BAJO, feet(0.2, 0.12, 20), CARGANDO),
  squat2: join(LANZO, feet(0.19, 0.1, 16)),
  lunge1: join({ hip: [0, 0.52, -0.1], pel: [6], spine: [2], look: [0, 0, 1] }, zancada('L', 0.42, -0.62), CARGANDO),
  lunge2: join(LANZO, { L: { foot: [0.1, 0, 0.16], yaw: 6 }, R: { foot: [-0.1, 0, 0.02], yaw: -8 } }),
  jsquat1: join(BAJO, feet(0.2, 0.12, 20), both({ arm: [0.12, -0.3, -0.36], dir: [0.1, -0.62, -0.75], palm: [-0.8, 0.2, 0.3], fist: BOLA })),
  jsquat2: join({ hip: [0, 1.22, 0], pel: [-2, 12], spine: [-6, 16], look: [0, 0.05, 1] }, both({ ankle: [0.13, 0.4, -0.1], toe: [0.05, -0.82, 0.55], sole: [0, -0.55, -0.82] }), { R: TIRA, L: { arm: [0.1, 0.5, 0.2], dir: [0.1, 1, 0.2], palm: [-0.4, 0, 1], fist: 'open' } }),
  slunge1: join({ hip: [0.24, 0.53, -0.24], pel: [36, 0, 0], spine: [6], look: [0, 0, 1] }, { L: { foot: [0.5, 0, 0.12], yaw: 16 }, R: { foot: [-0.62, 0, 0.1], yaw: -8 } }, CARGANDO),
  slunge2: join(LANZO, feet(0.16, 0.1, 12)),
  skater1: join({ hip: [0, 1.0, -0.05], pel: [18, 0, 10], spine: [10, 0, 6], look: [0.15, -0.05, 1], headUp: [0, 1, 0] }, { L: { ankle: [0.5, 0.42, 0.02], toe: [0.35, -0.5, 0.8], sole: [0.1, -0.85, -0.5] }, R: { ankle: [-0.62, 0.36, -0.12], toe: [-0.3, -0.75, 0.6], sole: [-0.3, -0.6, -0.75] } }, { L: { arm: [0.34, -0.14, -0.2], fist: 'open' }, R: { arm: [0.18, -0.12, 0.46], fist: 'open' } }),
  skater2: join({ hip: [0.02, 0.66, -0.2], pel: [38, 14, 4], spine: [12, 6], look: [-0.05, 0, 1], headUp: [0, 1, 0] }, { L: { foot: [0.09, 0, 0.1], yaw: 6 }, R: { ankle: [0.42, 0.17, -0.62], toe: [0.35, -0.75, -0.2], sole: [0.2, -0.3, -0.9], knee: [0, -0.5, 0.5] } }, { R: TIRA, L: { arm: [0.3, -0.16, -0.34], fist: 'relax' } }),
  // ------------------------------------------------ Combate, con pesas
  thruster1: join(BAJO, { pel: [22], spine: [8] }, feet(0.21, 0.12, 22), EN_HOMBROS),
  thruster2: join(DE_PIE, feet(0.19, 0.1, 16), PRESS_ALTO, { look: [0, 0.05, 1] }),
  frontsq1: join(BAJO, { pel: [27] }, feet(0.24, 0.12, 26), both({ arm: [-0.08, -0.55, 0.16], dir: [0, -1, 0.15], palm: [-1, 0, 0], fist: 'grip' })),
  frontsq2: join(DE_PIE, feet(0.19, 0.1, 16), FRENTE(-0.02, 0.0)),
  swing1: join({ hip: [0, 0.79, -0.27], pel: [62], spine: [6], look: [0, -0.3, 1] }, feet(0.24, 0.1, 18), JUNTAS([0, 0.5, -0.2], [0, -0.76, -0.65], [0, 0.65, -0.76], [1, 0, 0.3])),
  swing2: join(DE_PIE, { pel: [-3], spine: [-2] }, feet(0.24, 0.1, 18), JUNTAS([0, 1.37, 0.6], [0, 0.02, 1], [0, -1, 0.02], [1, -0.5, 0])),
  dlrow1: join({ hip: [0, 0.72, -0.31], pel: [60], spine: [2], look: [0, -0.35, 1] }, feet(0.12, 0.1, 10), BARRA(0.26, 0.31, 0.15, [0.05, -1, 0], [0, 0, -1])),
  dlrow2: join(DE_PIE, { pel: [0], spine: [-2] }, feet(0.12, 0.1, 10), BARRA(0.26, 0.84, 0.13, [0.05, -1, 0], [0, 0, -1])),
  curl1: join(DE_PIE, { pel: [2, 0], spine: [0] }, feet(0.13, 0.1, 10), { R: { arm: [-0.02, -0.03, 0.21], dir: [0, 0.98, -0.12], palm: [0, -0.12, -1], elbow: [-0.1, -1, -0.15], fist: 'grip' }, L: { arm: [0.06, -0.58, 0.06], dir: [0, -1, 0.05], palm: [-1, 0, 0], fist: 'grip' } }),
  curl2b: join(DE_PIE, { pel: [2, 6], spine: [0, 6] }, feet(0.13, 0.1, 10), { R: { arm: [-0.02, -0.27, 0.37], dir: [0, 0.1, 1], palm: [0, 1, -0.1], elbow: [-0.1, -1, -0.25], fist: 'grip' }, L: { arm: [0.06, -0.58, 0.06], dir: [0, -1, 0.05], palm: [-1, 0, 0], fist: 'grip' } }),
  kb1: join(DE_PIE, { pel: [0], spine: [-1] }, feet(0.14, 0.1, 12), JUNTAS([0, 1.36, 0.3], [0, 0.96, -0.2], [0, -0.2, -0.96], [0.45, -1, -0.1])),
  kb2: join(DE_PIE, { pel: [2] }, feet(0.14, 0.1, 12), JUNTAS([0, 0.87, 0.24], [0, -0.96, 0.25], [0, 0.25, 0.96], [0.8, -0.4, -0.6])),
  fraise1: join(DE_PIE, { pel: [-1], spine: [-1] }, feet(0.14, 0.1, 12), JUNTAS([0, 1.42, 0.58], [0, 0.03, 1], [0, -1, 0.03], [1, -0.6, 0])),
  fraise2: join(DE_PIE, { pel: [2] }, feet(0.14, 0.1, 12), JUNTAS([0, 0.9, 0.3], [0, -0.9, 0.42], [0, -0.42, -0.9], [0.9, -0.3, -0.4])),
  twist1: join(DE_PIE, feet(0.14, 0.1, 12), { R: { grip: [-0.105, 1.2, 0.37], dir: [0.2, 0.42, 0.88], palm: [0, -0.9, 0.42], elbow: [-0.7, -1, -0.2], fist: 'fist' }, L: { grip: [0.105, 1.2, 0.37], dir: [-0.2, -0.34, 0.92], palm: [0, -0.94, -0.34], elbow: [0.7, -1, -0.2], fist: 'fist' } }),
  twist2: join(DE_PIE, feet(0.14, 0.1, 12), { R: { grip: [-0.105, 1.2, 0.37], dir: [0.2, -0.34, 0.92], palm: [0, -0.94, -0.34], elbow: [-0.7, -1, -0.2], fist: 'fist' }, L: { grip: [0.105, 1.2, 0.37], dir: [-0.2, 0.42, 0.88], palm: [0, -0.9, 0.42], elbow: [0.7, -1, -0.2], fist: 'fist' } }),
  // ------------------------------------------------ Combate, sentado y en el suelo
  dips1: join({ hip: [0, 0.29, 0.14], pel: [-4], spine: [6], look: [0, 0, 1] }, both({ foot: [0.12, 0, 0.8], yaw: 6 }), both({ grip: [0.25, 0.47, -0.1], gripAt: [0.07, 0.02], dir: [0.1, -0.25, 0.97], palm: [0, -0.97, -0.25], elbow: [0.25, 0.2, -1], fist: 'hook' })),
  dips2: join({ hip: [0, 0.495, 0.08], pel: [-2], spine: [2], look: [0, 0, 1] }, both({ foot: [0.12, 0, 0.8], yaw: 6 }), both({ grip: [0.25, 0.47, -0.1], gripAt: [0.07, 0.02], dir: [0.1, -0.25, 0.97], palm: [0, -0.97, -0.25], elbow: [0.25, 0.2, -1], fist: 'hook' })),
  pushup1: plancha(0.235, 4, 0.42, { x: 0.29, z: 0.0, feet: -0.88 }),
  pushup2: plancha(0.44, 18, 0.44, { x: 0.22 }),
  plank11: join(plancha(0.44, 18, 0.44, { x: 0.18 }), { R: { grip: undefined, arm: [0.0, 0.16, 0.56], dir: [0, 0.25, 1], palm: [0, -1, 0.25], gripAt: undefined, elbow: [-1, 0, 0], fist: 'open' } }),
  splank1: join(body([0, 0.345, 0], unit([0, 0.3, 0.955]), [-1, 0, 0], { spine: [0, 0, 0], look: [-1, 0.05, 0.12], headUp: unit([0, 0.3, 0.955]) }), { L: { ankle: [0.02, 0.075, -0.82], toe: [-1, 0, -0.1], sole: [0, -0.35, -0.94], grip: [-0.24, 0.05, 0.47], dir: [-1, 0, 0], palm: [0, -1, 0], elbow: [0.2, -1, 0], fist: 'fist' }, R: { ankle: [0.0, 0.19, -0.8], toe: [-1, 0, -0.1], sole: [0, -0.35, -0.94], arm: [-0.12, 0.5, 0.26], dir: [-0.25, 0.86, 0.45], palm: [-0.2, -0.5, 0.86], fist: 'open' } }),
  super1: join(body([0, 0.13, 0], [0, 0, 1], [0, -1, 0], { spine: [-46], look: [0, 0.05, 1], headUp: [0, 1, 0] }), both({ ankle: [0.12, 0.34, -0.8], toe: [0, -0.1, -1], sole: [0, 1, -0.1], knee: [0, -1, 0] }), both({ arm: [0.02, 0.18, 0.56], dir: [0, 0.3, 1], palm: [0, -1, 0.3], fist: 'reach' })),
  super2: join(body([0, 0.115, 0], [0, 0, 1], [0, -1, 0], { spine: [-8], look: [0, -0.1, 1], headUp: [0, 1, 0.1] }), both({ ankle: [0.12, 0.1, -0.84], toe: [0, -0.15, -1], sole: [0, 1, -0.15], knee: [0, -1, 0] }), both({ arm: [0.03, -0.05, 0.58], dir: [0, 0, 1], palm: [0, -1, 0], fist: 'reach' })),
  fpress1: join(BOCA_ARRIBA(), both({ grip: [0.31, 0.36, -0.36], dir: [0, 1, 0], palm: [0.15, 0, 1], elbow: [1, -1.2, 0.35], fist: 'grip' })),
  fpress2: join(BOCA_ARRIBA(), both({ grip: [0.17, 0.73, -0.44], dir: [0, 1, 0], palm: [0.15, 0, 1], elbow: [1, 0, 0.2], fist: 'grip' })),
  inch1: join({ hip: [0, 0.76, -0.16], pel: [118], spine: [16], look: [0, -0.9, 0.45], headUp: [0, 0.45, 0.9] }, both({ foot: [0.1, 0, -0.58], yaw: 2, heel: 16, knee: [0, 0, 1] }), { L: { grip: [0.18, 0.052, 0.5], gripAt: [0.075, 0.02], dir: [0.05, 0, 1], palm: [0, -1, 0], elbow: [1, 0, -0.4], fist: 'flat' }, R: { grip: [-0.18, 0.13, 0.72], gripAt: [0.075, 0.02], dir: [0, -0.35, 1], palm: [0, -1, -0.35], elbow: [-1, 0, -0.4], fist: 'flat' } }),
  inch2: plancha(0.25, 5, 0.42, { x: 0.29, feet: -0.88 }),
  inch3: join(LANZO, feet(0.13, 0.1, 10)),
  // ------------------------------------------------ Arcos
  agacha: join(BAJO, { hip: [0, 0.48, -0.24], pel: [40], spine: [16], look: [0, -0.02, 1] }, feet(0.2, 0.12, 20), GUARDIA),
  valla: join({ hip: [0, 1.17, -0.02], pel: [14], spine: [12], look: [0, -0.12, 1] }, both({ ankle: [0.13, 0.62, -0.06], toe: [0.04, -0.35, 0.94], sole: [0, -0.94, -0.35], knee: [0.1, 0.35, 1] }), both({ arm: [0.13, -0.02, 0.44], dir: [0.1, 0.25, 1], palm: [0, -1, 0.25], elbow: [0.9, -0.6, 0], fist: 'open' })),
  lado: join({ hip: [0.3, 0.56, -0.2], pel: [30, 0, -8], spine: [10, 0, -12], look: [0, 0, 1], headUp: [0, 1, 0] }, { L: { foot: [0.52, 0, 0.12], yaw: 16 }, R: { foot: [-0.52, 0, 0.1], yaw: -8 } }, GUARDIA),
  abs1: join(BOCA_ARRIBA(0), both({ arm: [0.12, -0.07, 0.56], dir: [0.05, 0, 1], palm: [0, -1, 0], fist: 'flat' })),
  abs2: join(BOCA_ARRIBA(66, { hip: [0, 0.115, 0], spine: [18], look: [0, 0.08, 1], headUp: [0, 1, 0] }), both({ arm: [-0.05, -0.2, 0.5], dir: [0, -0.1, 1], palm: [0, -1, -0.1], elbow: [1, -0.4, 0], fist: 'relax' })),
  abs3: join(body([0, 0.115, 0], unit([0.62, 0.72, -0.3]), [0.05, 0.4, 0.95], { spine: [10, 0, -10], look: [0.05, 0.03, 1], headUp: [0.5, 1, 0] }), both({ foot: [0.13, 0, 0.5], yaw: 4, knee: [0.05, 1, 0.1] }), { L: { arm: [0.4, -0.16, 0.3], dir: [0.6, -0.1, 0.8], palm: [0, -1, 0], elbow: [0.3, -1, 0], fist: 'open' }, R: { arm: [0.16, -0.2, 0.42], dir: [0.4, -0.1, 0.9], palm: [0, -1, 0], elbow: [-1, -0.6, 0], fist: 'relax' } }),
  // ------------------------------------------------ Barras (las paralelas a 0,95 m; la barra, a 2,25 m)
  row1: remo(14, 0.311, 0.004),
  row2: remo(34, 0.577, 0.127),
  pull1: join({ hip: [0, 1.14, -0.02], pel: [-2], spine: [-4], look: [0, 0.12, 1] }, both({ ankle: [0.1, 0.33, -0.2], toe: [0.1, -0.75, 0.65], sole: [0, -0.65, -0.75] }), BARRA_ALTA),
  pull2: join({ hip: [0, 1.655, -0.07], pel: [-8], spine: [-10], look: [0, 0.1, 1] }, both({ ankle: [0.1, 0.94, -0.36], toe: [0.1, -0.8, 0.3], sole: [0, -0.3, -0.8] }), BARRA_ALTA, both({ elbow: [0.5, -1, -0.1] })),
  hang1: join({ hip: [0, 1.13, 0.02], pel: [10], spine: [-4], look: [0, -0.1, 1] }, both({ ankle: [0.12, 0.53, -0.1], toe: [0.1, -0.5, 0.8], sole: [0, -0.8, -0.5], knee: [0.15, 0.2, 1] }), BARRA_ALTA),
  // ------------------------------------------------ Toques
  slam1: join(BAJO, { hip: [0, 0.44, -0.24], pel: [52], spine: [20, 12], look: [0.05, -0.35, 1], headUp: [0, 1, 0.2] }, feet(0.21, 0.12, 22), { R: { grip: [-0.13, 0.075, 0.47], gripAt: [0.075, 0.02], dir: [0.1, -0.25, 1], palm: [0, -1, -0.25], elbow: [-1, 0.4, -0.2], fist: 'flat' }, L: { arm: [0.3, -0.2, -0.32], fist: 'open' } }),
  slam2: join({ hip: [0.27, 0.6, -0.2], pel: [24, 0, -6], spine: [6, 0, -10], look: [0, 0, 1], headUp: [0, 1, 0] }, { L: { foot: [0.52, 0, 0.12], yaw: 16 }, R: { foot: [-0.52, 0, 0.1], yaw: -8 } }, GUARDIA),
  slam3: join({ hip: [0, 1.14, -0.02], pel: [-2], spine: [-4], look: [0, 0.06, 1] }, both({ ankle: [0.12, 0.32, -0.14], toe: [0.05, -0.82, 0.55], sole: [0, -0.55, -0.82] }), both({ arm: [0.2, -0.46, -0.16], dir: [0.3, -0.9, -0.2], palm: [-0.9, -0.3, 0], fist: 'open' })),
  tjump1: join({ hip: [0, 0.68, -0.2], pel: [34], spine: [10], look: [0, 0.16, 1] }, feet(0.17, 0.12, 14), both({ arm: [0.1, -0.36, -0.36], dir: [0.1, -0.7, -0.7], palm: [-0.8, 0.2, 0.3], fist: 'open' })),
  tjump2: join({ hip: [0, 1.24, -0.02], pel: [-4, 8], spine: [-6, 14], look: [0, 0.3, 1] }, both({ ankle: [0.12, 0.42, -0.14], toe: [0.05, -0.82, 0.55], sole: [0, -0.55, -0.82] }), { R: { arm: [0.03, 0.59, 0.16], dir: [0, 0.98, 0.2], palm: [0, -0.2, 0.98], elbow: [-1, 0, 0.2], fist: 'open' }, L: { arm: [0.2, -0.42, -0.1], fist: 'open' } }),
  tabs1: join(BOCA_ARRIBA(40, { spine: [30], look: [0, 0.12, 1], headUp: [0, 1, 0] }), both({ arm: [-0.1, 0.0, 0.2], dir: [-0.6, 0.65, 0.3], palm: [-0.4, -0.65, -0.6], elbow: [1, -0.7, 0], fist: 'fist' })),
  tabs2: join(BOCA_ARRIBA(46, { spine: [30], look: [0, 0.0, 1], headUp: [0, 1, 0] }), both({ grip: [0.09, 0.66, 0.13], gripAt: [0.12, 0.02], dir: [-0.05, 0.25, 1], palm: [0, -1, 0.25], elbow: [1, -0.4, 0], fist: 'reach' })),
  tabs3: join(BOCA_ARRIBA(44, { spine: [28, 34], look: [0.5, -0.02, 1], headUp: [0, 1, 0] }), { R: { grip: [0.31, 0.5, 0.17], gripAt: [0.12, 0.02], dir: [0.75, 0.05, 0.65], palm: [0, -1, 0.05], elbow: [-0.2, -1, 0], fist: 'reach' }, L: { arm: [0.12, -0.16, -0.16], dir: [0.3, 0.9, 0.3], palm: [-0.9, 0, 0.3], elbow: [0.6, -0.6, -0.6], fist: 'fist' } }),
  tabs4: join(BOCA_ARRIBA(16, { spine: [14, 0, -24], look: [0.35, 0.35, 1], headUp: [0.25, 1, -0.4] }), { L: { grip: [0.41, 0.2, 0.16], gripAt: [0.12, 0.02], dir: [0.1, 0, 1], palm: [-0.2, -1, 0], elbow: [1, 0.2, 0], fist: 'reach' }, R: { arm: [0.1, -0.14, -0.14], dir: [0.3, 0.9, 0.3], palm: [-0.9, 0, 0.3], elbow: [-0.6, -0.6, -0.6], fist: 'fist' } }),
  estira: join({ hip: [0, 0.99, 0.02], pel: [-3, 8], spine: [-6, 12], look: [-0.05, 0.42, 1] }, { L: { foot: [0.13, 0, 0.14], yaw: 8, heel: 40 }, R: { foot: [-0.13, 0, 0.0], yaw: -8, heel: 44 } }, { R: { arm: [0.03, 0.56, 0.22], dir: [0, 0.95, 0.35], palm: [0, -0.35, 0.95], elbow: [-1, 0, 0.2], fist: 'open' }, L: { arm: [0.16, -0.48, -0.1], dir: [0.2, -0.95, -0.1], palm: [-0.95, -0.2, 0], fist: 'open' } }),
  golpe: join({ hip: [0, 0.9, 0], pel: [4, 14], spine: [6, 24], look: [0, 0, 1] }, { L: { foot: [0.12, 0, 0.2], yaw: 4 }, R: { foot: [-0.16, 0, -0.1], yaw: -20, heel: 14 } }, { R: { arm: [0.08, 0.0, 0.58], dir: [0.1, 0, 1], palm: [0, -1, 0], elbow: [-1, -0.5, 0], fist: 'fist' }, L: { arm: [-0.1, -0.04, 0.2], dir: [-0.5, 0.75, 0.3], palm: [-0.7, -0.5, -0.4], elbow: [0.4, -1, 0], fist: 'fist' } }),
  // ------------------------------------------------ Travesía
  zanca: join({ hip: [0, 0.52, -0.1], pel: [6], spine: [4], look: [0, 0, 1] }, zancada('L', 0.42, -0.62), GUARDIA),
  anda: join({ hip: [0, 0.915, 0.02], pel: [7, -6], spine: [3, 14], look: [0, -0.02, 1] }, { L: { foot: [0.09, 0, 0.36], yaw: 4, heel: -14 }, R: { foot: [-0.09, 0, -0.24], yaw: -4, heel: 38 } }, { L: { arm: [0.1, -0.42, -0.24], dir: [0.1, -0.75, -0.2], palm: [-1, 0, 0], elbow: [0.3, -0.2, -1], fist: 'fist' }, R: { arm: [-0.02, -0.18, 0.36], dir: [0.1, 0.5, 0.85], palm: [1, 0.2, -0.1], elbow: [-0.3, -1, -0.2], fist: 'fist' } }),
  ladea: join(plancha(0.4, 14, 0.44, { x: 0.24, feet: -0.83, look: [0.2, -0.35, 1] }), { hip: [0.1, 0.42, 0], spine: [-2, 0, -6] }),
  vuela: join({ hip: [0, 1.12, 0], pel: [10], spine: [4], look: [0, -0.04, 1] }, { L: { ankle: [0.1, 0.52, 0.5], toe: [0, 0.25, 1], sole: [0, -1, 0.25] }, R: { ankle: [-0.1, 0.42, -0.5], toe: [0, -0.9, 0.35], sole: [0, -0.35, -0.9], knee: [0, -0.4, 1] } }, { L: { arm: [0.2, -0.12, -0.42], dir: [0.3, -0.1, -1], palm: [0, -1, 0.1], fist: 'open' }, R: { arm: [-0.02, 0.1, 0.46], dir: [0, 0.3, 1], palm: [0, -1, 0.3], elbow: [-0.8, -0.7, 0], fist: 'open' } }),
  empuja: plancha(0.5, 19, 0.44, { x: 0.22, z: -0.03, hy: 0.22, look: [0, -0.6, 0.8] }),
  // ------------------------------------------------ Flow
  bat1: join({ hip: [0.03, 0.88, 0], pel: [6, 18], spine: [6, 24], look: [0, -0.04, 1] }, { L: { foot: [0.18, 0, 0.18], yaw: 8 }, R: { foot: [-0.2, 0, -0.1], yaw: -24, heel: 18 } }, { R: { grip: [0.02, 1.22, 0.5], thumb: [0.35, 0.3, 0.88], palm: [0.6, -0.8, 0], elbow: [-0.8, -0.8, 0], fist: 'grip' }, L: { grip: [0.42, 1.3, 0.02], thumb: [0.45, 0.85, -0.3], palm: [-0.8, 0.3, -0.4], elbow: [0.7, -1, -0.2], fist: 'grip' } }),
  bat2: join(BAJO, { hip: [0, 0.5, -0.22], pel: [30] }, feet(0.24, 0.12, 24), { R: { grip: [-0.36, 0.86, 0.32], thumb: [-0.3, 0.75, 0.6], palm: [1, 0.3, 0.1], elbow: [-0.6, -1, 0], fist: 'grip' }, L: { grip: [0.36, 0.86, 0.32], thumb: [0.3, 0.75, 0.6], palm: [-1, 0.3, 0.1], elbow: [0.6, -1, 0], fist: 'grip' } }),
  tai1: join({ hip: [0, 0.9, -0.04], pel: [2], spine: [0], look: [-0.25, 0, 1] }, feet(0.2, 0.08, 14), { L: { arm: [0.3, -0.12, 0.4], dir: [0.45, 0.15, 0.88], palm: [0.1, -1, 0.1], elbow: [0.7, -1, 0], fist: 'relax' }, R: { arm: [-0.38, 0.2, 0.3], dir: [-0.6, 0.4, 0.7], palm: [0.1, -0.85, 0.5], elbow: [-0.4, -1, 0], fist: 'relax' } }),
  tai2: join({ hip: [0.2, 0.6, -0.16], pel: [16, 0, 0], spine: [2], look: [0.2, -0.06, 1] }, { L: { foot: [0.46, 0, 0.1], yaw: 28 }, R: { foot: [-0.5, 0, 0.08], yaw: -14 } }, { L: { arm: [0.34, -0.22, 0.36], dir: [0.55, 0.1, 0.83], palm: [0, -1, 0.1], elbow: [0.6, -1, 0], fist: 'relax' }, R: { arm: [-0.12, -0.06, 0.48], dir: [-0.1, 0.2, 1], palm: [0, -1, 0.2], elbow: [-0.7, -1, 0], fist: 'relax' } }),
};
export { cross };
