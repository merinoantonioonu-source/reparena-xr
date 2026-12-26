// Los tres robots (pedido del usuario: «dieras más realismo a los enemigos, tanto en aspecto como en movimiento»): el Segador, el
// Destructor y su jefe, el Coloso. Son los de siempre —las mismas piezas en el mismo sitio y con los mismos huesos—, pero de máquina de
// verdad: chapa recortada con los cantos matados, bulones, cilindros hidráulicos que se estiran y se encogen, cables, dientes y garras
// con sus nudillos. Sus gestos, tests/enemigos/robots-gestos.mjs; el gasto de la pintura, el óxido y la grasa, el sombreador.
import { glow, K, metal, Shop } from './chapa.mjs';
import { mix, noise, smooth, TYPE } from './malla.mjs';

const TAU = Math.PI * 2, SIDES = [['L', 1], ['R', -1]];
/** Los metales de los tres. */
const steel = metal(K.steel, [0.4, 0.41, 0.44]), iron = metal(K.iron, [0.13, 0.13, 0.145]), black = metal(K.iron, [0.04, 0.04, 0.046]), chrome = metal(K.chrome, [0.72, 0.73, 0.78]), gun = metal(K.steel, [0.2, 0.21, 0.24]);
const hose = { t: TYPE.metal, k: K.iron, c: [0.028, 0.027, 0.03] }, horn = { t: TYPE.hard, k: 1, c: [0.62, 0.52, 0.38] };
const eye = glow([2.4, 0.2, 0.06]), hot = glow([1.7, 0.36, 0.05]);

// ---------------------------------------------------------------- el Destructor (y el Coloso)

export function destroyer(boss, far = false) {
  const S = new Shop([
    ['hips', null, 0, 1.06, 0], ['spine', 'hips', 0, 0.08, 0], ['chest', 'spine', 0, 0.2, 0], ['head', 'chest', 0, 0.4, 0.2], ['jaw', 'head', 0, -0.06, 0.08],
    ['shL', 'chest', 0.4, 0.32, 0], ['elL', 'shL', 0, -0.36, 0], ['clawL', 'elL', 0, -0.38, 0], ['shR', 'chest', -0.4, 0.32, 0], ['elR', 'shR', 0, -0.36, 0], ['gunR', 'elR', 0, -0.2, 0],
    ...SIDES.flatMap(([d, x]) => [['th' + d, 'hips', x * 0.17, -0.04, 0], ['kn' + d, 'th' + d, 0, -0.47, 0], ['an' + d, 'kn' + d, 0, -0.45, 0]]),
    ['hoL', 'chest', 0.4, 0.32, 0], ['hoR', 'chest', -0.4, 0.32, 0], // (las hombreras: siguen al brazo a medias, `pads`)
    ['dL1', 'clawL', 0.062, -0.08, 0.035], ['dL2', 'clawL', 0, -0.085, 0.045], ['dL3', 'clawL', -0.062, -0.08, 0.035], ['dL4', 'clawL', 0, -0.07, -0.06],
  ], far);
  const paint = metal(K.paint, boss ? [0.32, 0.022, 0.028] : [0.45, 0.1, 0.024]), warn = metal(K.hazard, [0.72, 0.42, 0.03]), trim = boss ? metal(K.steel, [0.62, 0.4, 0.13]) : steel;
  const hx = Math.PI / 2;
  // la cadera: el bloque, el eje de las piernas y los faldones
  S.box('hips', iron, [0.36, 0.17, 0.26], { b: 0.016 }).cyl('hips', black, 0.068, 0.068, 0.46, { at: [0, -0.045, 0], rot: [0, 0, hx], seg: 10 });
  for (const x of [-1, 1]) S.cyl('hips', steel, 0.078, 0.078, 0.03, { at: [x * 0.235, -0.045, 0], rot: [0, 0, hx], seg: 10 });
  S.box('hips', steel, [0.44, 0.055, 0.32], { at: [0, 0.075, 0], b: 0.012 });
  S.plate('hips', warn, [[-0.085, 0.1], [-0.06, -0.13], [0.06, -0.13], [0.085, 0.1]], 0.03, { at: [0, -0.03, 0.175], rot: [0.14, 0, 0] });
  for (const x of [-1, 1]) {
    S.plate('hips', paint, x > 0 ? [[-0.07, 0.1], [-0.055, -0.15], [0.02, -0.17], [0.09, -0.08], [0.09, 0.1]] : [[-0.09, 0.1], [-0.09, -0.08], [-0.02, -0.17], [0.055, -0.15], [0.07, 0.1]], 0.03, { at: [x * 0.17, -0.02, 0.16], rot: [0.16, x * 0.25, 0] });
    S.plate('hips', paint, [[-0.13, 0.09], [-0.11, -0.12], [0.06, -0.16], [0.13, -0.02], [0.13, 0.09]], 0.028, { at: [x * 0.262, -0.01, 0.01], rot: [0, x * hx, 0], dome: 0.012 });
  }
  S.plate('hips', steel, [[-0.15, 0.08], [-0.11, -0.13], [0.11, -0.13], [0.15, 0.08]], 0.035, { at: [0, -0.02, -0.165], rot: [-0.14, Math.PI, 0] });
  // la cintura: un fuelle y dos cilindros a los lados
  S.cyl('spine', black, 0.13, 0.14, 0.24, { at: [0, 0.1, 0], seg: 14, prof: [[0, 0.115], [0.06, 0.14], [0.16, 0.14], [0.22, 0.112], [0.3, 0.138], [0.42, 0.138], [0.48, 0.11], [0.56, 0.136], [0.68, 0.136], [0.74, 0.108], [0.84, 0.13], [1, 0.12]] });
  for (const x of [-1, 1]) S.link('cin' + (x > 0 ? 'L' : 'R'), 'hips', [x * 0.17, 0.09, 0.05], 'chest', [x * 0.2, 0.03, 0.08], 0.026, gun, chrome);
  // el pecho: el bastidor, la panza con el radiador al rojo, dos corazas delante y los costados
  S.box('chest', iron, [0.5, 0.44, 0.36], { at: [0, 0.21, -0.01], b: 0.02, top: [1.12, 1] });
  S.box('chest', hot, [0.3, 0.17, 0.02], { at: [0, 0.075, 0.2], rot: [0.1, 0, 0], b: 0.004 });
  S.box('chest', steel, [0.4, 0.045, 0.07], { at: [0, -0.022, 0.2], rot: [0.1, 0, 0], b: 0.01 }).box('chest', steel, [0.4, 0.04, 0.07], { at: [0, 0.175, 0.22], rot: [0.1, 0, 0], b: 0.01 });
  for (const x of [-1, 1]) S.box('chest', steel, [0.045, 0.22, 0.07], { at: [x * 0.178, 0.076, 0.21], rot: [0.1, 0, 0], b: 0.01 });
  for (let i = 0; i < 5; i++) S.box('chest', iron, [0.31, 0.011, 0.05], { at: [0, 0.012 + i * 0.033, 0.219 + i * 0.003], rot: [0.3, 0, 0], b: 0, cell: 0.4 });
  for (const x of [-1, 1]) {
    // (la coraza: cinco lados, combada, con otra más pequeña encima)
    const side = (p) => (x > 0 ? p : p.map(([a, b]) => [-a, b]).reverse());
    S.plate('chest', paint, side([[-0.165, 0.13], [-0.165, -0.06], [-0.06, -0.13], [0.15, -0.09], [0.17, 0.13]]), 0.055, { at: [x * 0.172, 0.31, 0.225], rot: [-0.12, x * 0.24, 0], b: 0.012, dome: 0.028 });
    S.plate('chest', trim, side([[-0.06, 0.03], [-0.06, -0.025], [0.05, -0.035], [0.06, 0.03]]), 0.02, { at: [x * 0.2, 0.352, 0.268], rot: [-0.14, x * 0.24, 0], b: 0.004 });
    S.box('chest', paint, [0.06, 0.36, 0.32], { at: [x * 0.31, 0.19, -0.02], rot: [0, 0, -x * 0.06], b: 0.014, top: [1, 1.08] });
    for (let i = 0; i < 3; i++) S.box('chest', black, [0.02, 0.022, 0.2], { at: [x * 0.342, 0.1 + i * 0.05, -0.02], rot: [0, 0, -x * 0.06], b: 0.004, cell: 0.4 });
  }
  // la chepa: el motor, los escapes y los tubos
  S.box('chest', paint, [0.6, 0.24, 0.36], { at: [0, 0.46, -0.13], b: 0.028, top: [0.84, 0.72] }).box('chest', iron, [0.44, 0.34, 0.12], { at: [0, 0.24, -0.23], b: 0.014 });
  for (let i = 0; i < 4; i++) S.box('chest', gun, [0.36, 0.028, 0.06], { at: [0, 0.13 + i * 0.062, -0.295], b: 0.005, cell: 0.4 });
  S.box('chest', iron, [0.4, 0.09, 0.2], { at: [0, 0.47, 0.13], b: 0.02, top: [0.8, 0.8] });
  for (const x of [-1, 1]) {
    S.cyl('chest', gun, 0.05, 0.05, 0.46, { at: [x * 0.17, 0.62, -0.24], rot: [-0.12, 0, -x * 0.06], seg: 12, prof: [[0, 0.055], [0.05, 0.062], [0.12, 0.062], [0.16, 0.048], [0.6, 0.048], [0.64, 0.058], [0.7, 0.058], [0.74, 0.05], [0.9, 0.05], [1, 0.064]] });
    S.cyl('chest', black, 0.052, 0.052, 0.02, { at: [x * 0.182, 0.846, -0.268], rot: [-0.12, 0, -x * 0.06], seg: 10, b: 0.002 });
    S.pipe(hose, [['chest', x * 0.12, 0.5, -0.29, 0.024], ['chest', x * 0.2, 0.46, -0.36, 0.024], ['chest', x * 0.24, 0.3, -0.36, 0.024], ['chest', x * 0.2, 0.14, -0.31, 0.024], ['chest', x * 0.13, 0.06, -0.22, 0.024]]);
  }
  for (let k = 0; k < (boss ? 5 : 4); k++) S.spike('chest', trim, [(k % 2 ? 1 : -1) * 0.055, 0.57 - k * 0.03, -0.04 - k * 0.07], [0, 1, -0.5 - k * 0.2], boss ? 0.24 : 0.18, 0.034, { bend: [0, 0, -1], curl: 0.35 });
  // la cinta de munición: de la chepa al cañón, por detrás del hombro
  S.pipe(gun, [['chest', -0.2, 0.42, -0.3, 0.03], ['chest', -0.36, 0.42, -0.34, 0.034], [{ chest: 0.5, shR: 0.5 }, -0.52, 0.28, -0.29, 0.034], [{ shR: 0.6, elR: 0.4 }, -0.18, -0.18, -0.24, 0.034], [{ elR: 0.7, shR: 0.3 }, -0.17, 0, -0.17, 0.034], ['elR', -0.13, -0.12, -0.08, 0.034]], { seg: 6, sub: 3, f: 0.5, up: [0, 0, 1] });

  // la cabeza, hundida entre los hombros: el casco, el ceño, la mirilla y la mandíbula
  S.box('head', trim, [0.25, 0.17, 0.25], { at: [0, 0.035, 0], b: 0.022, top: [0.78, 0.74] }).box('head', paint, [0.075, 0.045, 0.27], { at: [0, 0.125, -0.005], b: 0.012, top: [0.6, 0.85] });
  for (const x of [-1, 1]) {
    S.box('head', iron, [0.155, 0.045, 0.1], { at: [x * 0.068, 0.082, 0.108], rot: [0.3, x * 0.1, x * 0.24], b: 0.01 });
    S.box('head', paint, [0.035, 0.13, 0.15], { at: [x * 0.128, -0.01, 0.055], rot: [0.1, x * 0.12, -x * 0.08], b: 0.01, top: [1, 1.15] });
    S.cyl('head', gun, 0.034, 0.034, 0.03, { at: [x * 0.142, 0.03, -0.03], rot: [0, 0, hx], seg: 10 });
    const h = boss ? 1.5 : 1;
    S.spike('head', horn, [x * 0.105, 0.085, -0.02], [x, 0.28, 0.1], 0.3 * h, 0.043 * (boss ? 1.2 : 1), { bend: [x * 0.05, 1, 0.55], curl: 0.75, seg: 7, n: 4 });
    S.cyl('head', black, 0.05 * (boss ? 1.18 : 1), 0.054 * (boss ? 1.18 : 1), 0.035, { at: [x * 0.12, 0.09, -0.018], rot: [0, 0, x * 1.25], seg: 10 });
  }
  S.box('head', black, [0.215, 0.075, 0.05], { at: [0, 0.028, 0.105], b: 0.008 });
  if (boss) {
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 0.066, y = 0.05 - Math.floor(i / 3) * 0.044 + (i % 3 === 1 ? -0.006 : 0.004);
      S.cyl('head', iron, 0.023, 0.025, 0.02, { at: [x, y, 0.133], rot: [hx, 0, 0], seg: 10 }).orb('head', eye, [0.0165, 0.0165, 0.011], { at: [x, y, 0.142], seg: 10, rings: 6 });
    }
    for (const x of [-1, 1]) S.lamp('head', x * 0.055, 0.03, 0.15, 0.22, [0.45, 0.06, 0.02]);
    for (let k = 0; k < 5; k++) S.spike('head', trim, [(k - 2) * 0.045, 0.115 - Math.abs(k - 2) * 0.008, -0.05], [(k - 2) * 0.16, 1, -0.35], 0.13 - Math.abs(k - 2) * 0.02, 0.018, { bend: [0, 0, -1], curl: 0.3 });
  } else {
    for (const x of [-1, 1]) S.box('head', eye, [0.09, 0.02, 0.016], { at: [x * 0.05, 0.032, 0.131], rot: [0, x * 0.08, x * 0.24], b: 0.005, cell: 0.4 });
    for (const x of [-1, 1]) S.lamp('head', x * 0.05, 0.032, 0.145, 0.19, [0.5, 0.075, 0.025]);
  }
  for (let i = 0; i < 6; i++) S.spike('head', steel, [(i - 2.5) * 0.032, -0.012, 0.128], [(i - 2.5) * 0.03, -1, 0.12], 0.038, 0.0125, { seg: 4 });
  S.box('jaw', iron, [0.2, 0.05, 0.1], { at: [0, -0.035, 0.03], b: 0.012, top: [1.12, 1.1] }).box('jaw', trim, [0.12, 0.07, 0.03], { at: [0, -0.05, 0.082], rot: [-0.2, 0, 0], b: 0.009, top: [1.3, 1] });
  for (let i = 0; i < 5; i++) S.spike('jaw', steel, [(i - 2) * 0.037, -0.014, 0.078], [(i - 2) * 0.04, 1, 0.16], i % 4 ? 0.036 : 0.055, 0.0125, { seg: 4 });

  for (const [d, x] of SIDES) {
    const sh = 'sh' + d, ho = 'ho' + d, el = 'el' + d, th = 'th' + d, kn = 'kn' + d, an = 'an' + d, dome = (p) => {
      p[1] -= 1.15 * (p[0] * x > 0 ? p[0] * p[0] : 0.35 * p[0] * p[0]) + 0.75 * p[2] * p[2];
      return p;
    };
    // los hombros: la hombrera combada, su faldón de aviso y sus púas
    S.orb(sh, black, [0.1, 0.1, 0.1], { seg: 9, rings: 6 }).cyl(sh, steel, 0.06, 0.06, 0.25, { at: [x * 0.01, 0, 0], rot: [hx, 0, 0], seg: 10 });
    S.box(ho, paint, [0.34, 0.075, 0.38], { at: [x * 0.075, 0.135, 0], rot: [0, 0, -x * 0.3], b: 0.018, cell: 0.05, warp: dome });
    S.box(ho, trim, [0.36, 0.03, 0.4], { at: [x * 0.082, 0.098, 0], rot: [0, 0, -x * 0.3], b: 0.01, cell: 0.05, warp: dome });
    S.plate(ho, warn, [[-0.15, 0.06], [-0.13, -0.07], [0.13, -0.07], [0.15, 0.06]], 0.024, { at: [x * 0.215, 0.0, 0], rot: [0.0, x * hx, 0], b: 0.005 });
    for (let k = 0; k < 3; k++) S.spike(ho, k === 1 && boss ? horn : steel, [x * (0.07 + (k === 1 ? 0.03 : 0)), 0.15, (k - 1) * 0.105], [x * 0.75, 1, (k - 1) * 0.35], (k === 1 ? 0.24 : 0.17) * (boss ? 1.25 : 1), 0.034, { bend: [x * 0.6, 1, 0], curl: 0.2, seg: 7, n: 3 });
    S.box(sh, iron, [0.11, 0.3, 0.12], { at: [0, -0.19, 0], b: 0.014 }).plate(sh, paint, [[-0.075, 0.1], [-0.07, -0.09], [0, -0.13], [0.07, -0.09], [0.075, 0.1]], 0.03, { at: [x * 0.068, -0.2, 0], rot: [0, x * hx, 0] });
    S.cyl(el, iron, 0.075, 0.075, 0.16, { rot: [0, 0, hx], seg: 10 }).cyl(el, steel, 0.05, 0.05, 0.19, { rot: [0, 0, hx], seg: 8 });
    // las piernas: el muslo, la rodilla con su eje y su guarda, la greba, los gemelos y la bota
    S.orb(th, black, [0.088, 0.088, 0.088], { seg: 9, rings: 6 }).box(th, iron, [0.115, 0.38, 0.13], { at: [0, -0.23, -0.005], b: 0.014 });
    S.box(th, paint, [0.18, 0.31, 0.09], { at: [0, -0.21, 0.065], rot: [0.04, 0, 0], b: 0.02, top: [1.08, 1.12] });
    S.plate(th, paint, [[-0.085, 0.13], [-0.075, -0.1], [0, -0.15], [0.075, -0.1], [0.085, 0.13]], 0.026, { at: [x * 0.088, -0.2, -0.01], rot: [0, x * hx, 0] });
    S.cyl(kn, iron, 0.073, 0.073, 0.17, { rot: [0, 0, hx], seg: 10 });
    for (const s of [-1, 1]) S.cyl(kn, steel, 0.048, 0.048, 0.022, { at: [s * 0.092, 0, 0], rot: [0, 0, hx], seg: 8 });
    S.plate(kn, trim, [[-0.07, 0.075], [-0.085, -0.01], [-0.045, -0.095], [0.045, -0.095], [0.085, -0.01], [0.07, 0.075]], 0.04, { at: [0, 0.015, 0.1], rot: [-0.18, 0, 0], b: 0.01, dome: 0.018 });
    S.spike(kn, steel, [0, 0.03, 0.125], [0, 0.45, 1], 0.12, 0.032, { bend: [0, 1, 0], curl: 0.3 });
    S.box(kn, iron, [0.115, 0.36, 0.12], { at: [0, -0.24, -0.01], b: 0.014 }).box(kn, paint, [0.175, 0.28, 0.075], { at: [0, -0.24, 0.068], rot: [-0.03, 0, 0], b: 0.018, top: [0.82, 0.8] });
    S.box(kn, warn, [0.15, 0.03, 0.012], { at: [0, -0.155, 0.104], rot: [-0.03, 0, 0], b: 0.003, cell: 0.4 }).box(kn, gun, [0.1, 0.2, 0.06], { at: [0, -0.2, -0.085], rot: [0.12, 0, 0], b: 0.012 });
    S.link('rod' + d, th, [0, -0.1, -0.085], kn, [0, -0.13, -0.075], 0.024, gun, chrome);
    S.cyl(an, black, 0.052, 0.052, 0.15, { rot: [0, 0, hx], seg: 10 }).box(an, iron, [0.19, 0.085, 0.3], { at: [0, -0.052, 0.035], b: 0.016, top: [0.72, 0.68], lean: [0, -0.02] });
    S.box(an, trim, [0.215, 0.055, 0.12], { at: [0, -0.07, 0.205], b: 0.014, top: [0.86, 0.72], lean: [0, -0.012] }).box(an, paint, [0.13, 0.06, 0.13], { at: [0, -0.012, 0.1], rot: [0.42, 0, 0], b: 0.012 }).box(an, gun, [0.17, 0.05, 0.05], { at: [0, -0.073, -0.12], b: 0.01 });
    for (const k of [-1, 0, 1]) S.spike(an, steel, [k * 0.07, -0.078, 0.25], [k * 0.2, 0.1, 1], 0.075, 0.021, { bend: [0, -1, 0], curl: 0.3, seg: 5 });
  }
  // el brazo izquierdo: el antebrazo, sus dos cilindros y la garra de cuatro dedos
  S.box('elL', iron, [0.1, 0.28, 0.11], { at: [0, -0.18, 0], b: 0.012 }).box('elL', paint, [0.19, 0.25, 0.2], { at: [0, -0.215, 0], b: 0.022, top: [0.82, 0.82] }).box('elL', trim, [0.2, 0.045, 0.21], { at: [0, -0.325, 0], b: 0.012 });
  S.plate('elL', warn, [[-0.03, 0.07], [-0.03, -0.07], [0.03, -0.07], [0.03, 0.07]], 0.014, { at: [0.098, -0.19, 0], rot: [0, hx, 0], b: 0.003 });
  for (let k = 0; k < 3; k++) S.spike('elL', steel, [0.085, -0.13 - k * 0.075, -0.05], [1, 0.25, -0.5], 0.09, 0.02, { bend: [0, 1, 0], curl: 0.3, seg: 5 });
  S.link('bic', 'shL', [0, -0.12, 0.08], 'elL', [0, -0.09, 0.075], 0.022, gun, chrome);
  S.cyl('clawL', black, 0.06, 0.066, 0.06, { at: [0, -0.005, 0], seg: 10 }).box('clawL', iron, [0.19, 0.075, 0.15], { at: [0, -0.06, 0], b: 0.016 }).box('clawL', steel, [0.15, 0.05, 0.03], { at: [0, -0.058, 0.082], b: 0.008 });
  for (const n of [1, 2, 3, 4]) {
    const f = n === 4 ? -1 : 1, B = 'dL' + n, k = n === 2 ? 1.1 : n === 4 ? 0.9 : 1;
    S.cyl(B, black, 0.027, 0.027, 0.055, { rot: [0, 0, hx], seg: 10 }).box(B, steel, [0.046, 0.13 * k, 0.05], { at: [0, -0.068 * k, f * 0.014], rot: [-f * 0.22, 0, 0], b: 0.009, top: [1, 1.1] });
    S.cyl(B, iron, 0.021, 0.021, 0.056, { at: [0, -0.135 * k, f * 0.03], rot: [0, 0, hx], seg: 8 });
    S.spike(B, chrome, [0, -0.135 * k, f * 0.032], [0, -1, f * 0.1], 0.17 * k, 0.026, { bend: [0, -0.1, -f], curl: 0.42, flat: 1.25, seg: 6, n: 3 });
  }
  // el derecho: el cañón rotativo, con su tambor
  S.cyl('elR', iron, 0.1, 0.108, 0.3, { at: [0, -0.15, 0], seg: 14, prof: [[0, 0.088], [0.05, 0.106], [0.16, 0.106], [0.2, 0.092], [0.52, 0.092], [0.58, 0.108], [0.86, 0.108], [0.92, 0.1], [1, 0.082]] });
  S.box('elR', paint, [0.09, 0.2, 0.17], { at: [-0.115, -0.13, 0], b: 0.018 }).cyl('elR', gun, 0.085, 0.085, 0.1, { at: [-0.12, -0.14, -0.07], rot: [0, 0, hx], seg: 10 }).plate('elR', warn, [[-0.07, 0.025], [-0.07, -0.025], [0.07, -0.025], [0.07, 0.025]], 0.012, { at: [-0.163, -0.075, 0], rot: [0, -hx, 0], b: 0.003 });
  S.box('elR', gun, [0.05, 0.05, 0.13], { at: [0.0, -0.08, 0.12], rot: [0.5, 0, 0], b: 0.01 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    S.cyl('gunR', gun, 0.0175, 0.0175, 0.46, { at: [Math.cos(a) * 0.052, -0.24, Math.sin(a) * 0.052], seg: 7, prof: [[0, 0.02], [0.1, 0.02], [0.12, 0.0165], [1, 0.0165]] });
    S.cyl('gunR', black, 0.0115, 0.0115, 0.006, { at: [Math.cos(a) * 0.052, -0.4705, Math.sin(a) * 0.052], seg: 7, b: 0.001 });
  }
  S.cyl('gunR', black, 0.03, 0.03, 0.44, { at: [0, -0.22, 0], seg: 8 }).cyl('gunR', steel, 0.08, 0.08, 0.03, { at: [0, -0.15, 0], seg: 10 }).cyl('gunR', steel, 0.08, 0.08, 0.035, { at: [0, -0.385, 0], seg: 10 }).cyl('gunR', hot, 0.032, 0.032, 0.012, { at: [0, -0.442, 0], seg: 10, b: 0.002 });
  if (boss) {
    // el Coloso, además: un lanzacohetes en cada hombro y cadenas de púas en las muñecas
    for (const x of [-1, 1]) {
      S.box('chest', paint, [0.24, 0.21, 0.32], { at: [x * 0.35, 0.67, -0.1], rot: [0, 0, -x * 0.08], b: 0.022 }).box('chest', iron, [0.12, 0.09, 0.16], { at: [x * 0.31, 0.535, -0.1], b: 0.014 }).box('chest', trim, [0.255, 0.03, 0.05], { at: [x * 0.356, 0.765, 0.035], rot: [0, 0, -x * 0.08], b: 0.008 });
      for (let i = 0; i < 6; i++) {
        const X = x * 0.35 + ((i % 3) - 1) * 0.07, Y = 0.63 + Math.floor(i / 3) * 0.078 - x * ((i % 3) - 1) * 0.0056;
        S.cyl('chest', gun, 0.031, 0.031, 0.05, { at: [X, Y, 0.065], rot: [hx, 0, 0], seg: 10 }).cyl('chest', black, 0.022, 0.022, 0.006, { at: [X, Y, 0.0905], rot: [hx, 0, 0], seg: 10 }).spike('chest', hot, [X, Y, 0.075], [0, 0, 1], 0.03, 0.015, { seg: 6 });
      }
    }
  }
  return S;
}

// ---------------------------------------------------------------- el Segador

export function ripper(far = false) {
  const S = new Shop([
    ['hips', null, 0, 1.12, 0], ['spine', 'hips', 0, 0.06, -0.02], ['chest', 'spine', 0, 0.4, 0], ['neck', 'chest', 0, 0.3, 0.06], ['head', 'neck', 0, 0.12, 0.02], ['jaw', 'head', 0, -0.03, 0.035],
    ...SIDES.flatMap(([d, x]) => [
      ['sh' + d, 'chest', x * 0.25, 0.25, 0], ['el' + d, 'sh' + d, 0, -0.36, 0], ['ha' + d, 'el' + d, 0, -0.34, 0], ['d' + d + '1', 'ha' + d, x * 0.032, -0.055, 0.01], ['d' + d + '2', 'ha' + d, 0, -0.062, 0.012], ['d' + d + '3', 'ha' + d, -x * 0.032, -0.055, 0.01], ['d' + d + '4', 'ha' + d, -x * 0.03, -0.03, 0.022],
      ['th' + d, 'hips', x * 0.12, -0.03, 0], ['kn' + d, 'th' + d, 0, -0.46, 0], ['an' + d, 'kn' + d, 0, -0.5, 0], ['to' + d, 'an' + d, 0, -0.3, 0],
    ]),
    ['Tail1', 'hips', 0, 0, -0.1], ['Tail2', 'Tail1', 0, -0.04, -0.13], ['Tail3', 'Tail2', 0, -0.02, -0.14],
  ], far);
  const hx = Math.PI / 2, bone = metal(K.paint, [0.6, 0.53, 0.42]), core = glow([2.5, 0.16, 0.05]);
  const side = (x, p) => (x > 0 ? p : p.map(([a, b]) => [-a, b]).reverse());
  // la pelvis: el eje, las dos palas y el rabo
  S.box('hips', iron, [0.17, 0.11, 0.15], { b: 0.014 }).cyl('hips', black, 0.045, 0.045, 0.3, { at: [0, -0.03, 0], rot: [0, 0, hx], seg: 10 }).box('hips', steel, [0.12, 0.035, 0.1], { at: [0, 0.055, -0.01], b: 0.008 });
  for (const x of [-1, 1]) {
    S.plate('hips', bone, side(x, [[-0.05, -0.05], [0.045, -0.075], [0.085, 0.03], [0.05, 0.1], [-0.05, 0.05]]), 0.028, { at: [x * 0.09, 0.015, 0.072], rot: [-0.12, x * 0.5, 0], dome: 0.014 });
    S.plate('hips', bone, side(x, [[-0.06, -0.06], [0.05, -0.05], [0.07, 0.07], [-0.03, 0.09]]), 0.026, { at: [x * 0.1, 0.02, -0.07], rot: [0.1, Math.PI - x * 0.6, 0] });
  }
  S.plate('hips', bone, [[-0.05, 0.04], [0, -0.11], [0.05, 0.04]], 0.024, { at: [0, -0.045, 0.085], rot: [0.2, 0, 0] });
  for (const [i, r, l] of [[1, 0.036, 0.15], [2, 0.028, 0.15], [3, 0.02, 0.1]]) {
    const n = 'Tail' + i, dy = i === 1 ? -0.04 : -0.02;
    S.box(n, i % 2 ? iron : steel, [r * 2, r * 1.8, l * 0.72], { at: [0, dy / 2, -l / 2 + 0.01], rot: [-Math.atan2(-dy, l), 0, 0], b: 0.006 }).orb(n, black, [r * 0.8, r * 0.8, r * 0.8], { seg: 8, rings: 6 });
    S.spike(n, bone, [0, r * 0.7, -l * 0.45], [0, 1, -0.6], 0.05 + 0.01 * i, 0.012, { bend: [0, 0, -1], curl: 0.3, seg: 5 });
  }
  S.spike('Tail3', steel, [0, -0.01, -0.09], [0, -0.1, -1], 0.17, 0.022, { bend: [0, 1, 0], curl: 0.4, flat: 1.4, seg: 6, n: 3 });
  // la columna a la vista: seis vértebras con sus apófisis, los cables y el vástago
  for (let i = 0; i < 6; i++) {
    const y = 0.03 + i * 0.064, w = 0.094 - i * 0.003;
    S.box('spine', i % 2 ? steel : iron, [w, 0.044, 0.078], { at: [0, y, -0.02], b: 0.008 });
    for (const x of [-1, 1]) S.spike('spine', bone, [x * w * 0.4, y, -0.035], [x, 0.1, -0.35], 0.058, 0.0135, { bend: [0, -1, 0], curl: 0.2, seg: 5 });
    S.spike('spine', bone, [0, y, -0.05], [0, -0.25, -1], 0.075, 0.016, { bend: [0, -1, 0], curl: 0.3, seg: 5 });
  }
  for (const x of [-1, 1]) S.pipe(hose, [[{ hips: 1 }, x * 0.06, 0.03, 0.01, 0.0115], [{ spine: 0.7, hips: 0.3 }, x * 0.088, 0.09, 0.01, 0.0115], ['spine', x * 0.08, 0.24, 0.005, 0.0115], [{ chest: 0.6, spine: 0.4 }, x * 0.075, -0.03, 0, 0.0115], ['chest', x * 0.05, 0.06, -0.03, 0.0115]]);
  S.link('col', 'hips', [0, 0.06, 0.045], 'chest', [0, 0.02, 0.05], 0.02, gun, chrome);
  // el pecho: el espaldar, diez costillas alrededor del núcleo, el esternón, las clavículas y los omóplatos
  S.box('chest', iron, [0.11, 0.36, 0.06], { at: [0, 0.13, -0.105], b: 0.012 }).box('chest', steel, [0.34, 0.06, 0.09], { at: [0, 0.275, -0.05], b: 0.014 });
  for (let i = 0; i < 5; i++) for (const x of [-1, 1]) {
    const y = -0.03 + i * 0.066, R = [0.115, 0.14, 0.152, 0.15, 0.135][i], D = [0.1, 0.115, 0.125, 0.125, 0.115][i], r = 0.0165 - Math.abs(i - 2) * 0.0012;
    const P = (a, dy, k = 1) => ['chest', x * R * Math.sin(a) * k, y + dy, -D * Math.cos(a) + 0.0, r * (a > 2.4 ? 0.8 : 1)];
    S.pipe(bone, [P(0.25, 0.02), P(0.75, 0.03), P(1.3, 0.012), P(1.85, -0.012), P(2.35, -0.03), P(2.8, -0.035)], { seg: 6, sub: 1, f: 0.62, up: [0, 1, 0] });
  }
  S.plate('chest', bone, [[-0.035, 0.16], [-0.045, 0.02], [-0.022, -0.15], [0.022, -0.15], [0.045, 0.02], [0.035, 0.16]], 0.036, { at: [0, 0.115, 0.125], rot: [-0.06, 0, 0], b: 0.008, dome: 0.012 });
  S.orb('chest', core, [0.056, 0.062, 0.056], { at: [0, 0.12, 0.0], seg: 9, rings: 6 }).lamp('chest', 0, 0.12, 0.07, 0.46, [0.75, 0.1, 0.04]);
  for (const y of [0.055, 0.185]) S.cyl('chest', gun, 0.066, 0.066, 0.02, { at: [0, y, 0], seg: 10 });
  for (const a of [0.8, 2.35, 3.93, 5.5]) S.cyl('chest', gun, 0.007, 0.007, 0.13, { at: [Math.sin(a) * 0.064, 0.12, Math.cos(a) * 0.064], seg: 5, b: 0.001 });
  for (const x of [-1, 1]) {
    S.pipe(bone, [['chest', x * 0.025, 0.262, 0.12, 0.018], ['chest', x * 0.1, 0.292, 0.105, 0.021], ['chest', x * 0.185, 0.3, 0.05, 0.021], ['chest', x * 0.245, 0.285, 0.0, 0.024]], { seg: 7, f: 0.8 });
    S.plate('chest', bone, side(x, [[-0.02, 0.1], [-0.05, -0.02], [0.0, -0.17], [0.1, 0.02], [0.09, 0.1]]), 0.026, { at: [x * 0.12, 0.2, -0.13], rot: [0.12, Math.PI + x * 0.3, 0], dome: 0.014 });
    S.spike('chest', steel, [x * 0.2, 0.3, -0.045], [x * 0.55, 1, -0.35], 0.25, 0.034, { bend: [x * 0.3, 0.5, -1], curl: 0.25, seg: 7, n: 3 });
    S.pipe(hose, [['chest', x * 0.07, 0.27, -0.1, 0.013], ['chest', x * 0.17, 0.25, -0.13, 0.013], [{ chest: 0.5, ['sh' + (x > 0 ? 'L' : 'R')]: 0.5 }, x * 0.262, 0.2, -0.09, 0.013], ['sh' + (x > 0 ? 'L' : 'R'), 0, -0.13, -0.035, 0.013]]);
  }
  for (let k = 0; k < 4; k++) S.spike('chest', bone, [0, 0.3 - k * 0.09, -0.125], [0, 0.65 - k * 0.12, -1], 0.17 - k * 0.018, 0.024, { bend: [0, 1, 0], curl: 0.25, flat: 0.6, seg: 6, n: 3 });
  // el cuello
  for (let i = 0; i < 3; i++) S.box('neck', i % 2 ? steel : iron, [0.06, 0.03, 0.056], { at: [0, 0.005 + i * 0.042, 0.004 * i], b: 0.007 }).spike('neck', bone, [0, 0.005 + i * 0.042, -0.02], [0, 0.15, -1], 0.055, 0.012, { seg: 5 });
  for (const x of [-1, 1]) for (const z of [-0.02, 0.022]) S.pipe(hose, [[{ chest: 1 }, x * 0.05, 0.285, 0.05 + z, 0.0085], ['neck', x * 0.05, 0.02, z, 0.0085], ['neck', x * 0.046, 0.08, z, 0.0085], ['head', x * 0.032, 0.0, z - 0.01, 0.0085]]);

  // la calavera: esmalte color hueso sobre acero, con las cuencas hondas y dos ascuas dentro
  const SK = [0.103, 0.118, 0.135], dent = (p, c, r, h, n) => {
    const e = Math.exp(-(((p[0] - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2));
    for (let q = 0; q < 3; q++) p[q] += n[q] * h * e;
  };
  S.orb('head', bone, SK, { at: [0, 0.075, -0.012], seg: 30, rings: 22, warp: (p) => {
    const n = p.map((v, q) => v / SK[q] ** 2), l = Math.hypot(...n), N = n.map((v) => v / l), jaw = smooth(0.0, -0.09, p[1]);
    p[0] *= 1 - 0.32 * jaw * smooth(-0.02, 0.08, p[2]); // (la cara se estrecha hacia el maxilar)
    p[2] *= 1 - 0.18 * smooth(0.0, 0.11, p[1]) * smooth(0, 0.1, p[2]); // (la frente, huida)
    if (p[1] < -0.06) p[1] = -0.06 + (p[1] + 0.06) * 0.45;
    for (const x of [-1, 1]) {
      dent(p, [x * 0.042, -0.018, 0.122], [0.024, 0.021, 0.05], 0.052, [-x * 0.1, 0.05, -1]);
      dent(p, [x * 0.045, 0.014, 0.115], [0.034, 0.012, 0.04], 0.017, [x * 0.1, 0.1, 1]);
      dent(p, [x * 0.074, -0.044, 0.085], [0.024, 0.016, 0.035], 0.017, [x, 0, 0.55]);
      dent(p, [x * 0.1, -0.005, 0.03], [0.03, 0.035, 0.04], 0.018, [-x, 0, 0]);
      dent(p, [x * 0.06, -0.075, 0.09], [0.022, 0.018, 0.03], 0.016, [-x, 0, -0.5]);
    }
    dent(p, [0, -0.045, 0.13], [0.012, 0.017, 0.04], 0.03, [0, 0.1, -1]);
    dent(p, [0, 0.012, 0.13], [0.014, 0.016, 0.03], 0.01, [0, 0, -1]);
    return p;
  } });
  for (const x of [-1, 1]) {
    S.cyl('head', black, 0.0215, 0.024, 0.02, { at: [x * 0.041, 0.056, 0.079], rot: [hx, 0, x * 0.1], seg: 12 }).orb('head', eye, [0.0145, 0.0145, 0.012], { at: [x * 0.041, 0.056, 0.089], seg: 10, rings: 6 });
    // (el ceño, dos chapas en uve; las sienes, dos bulones)
    S.plate('head', iron, side(x, [[-0.042, 0.004], [-0.038, -0.012], [0.042, 0.0], [0.05, 0.014]]), 0.024, { at: [x * 0.045, 0.092, 0.114], rot: [0.35, x * 0.42, x * 0.2], b: 0.004 });
    S.cyl('head', steel, 0.024, 0.027, 0.022, { at: [x * 0.092, 0.05, 0.005], rot: [0, 0, hx], seg: 10 }).cyl('head', iron, 0.012, 0.012, 0.03, { at: [x * 0.092, 0.05, 0.005], rot: [0, 0, hx], seg: 6, b: 0.002 });
    S.link('mas' + (x > 0 ? 'L' : 'R'), 'head', [x * 0.083, 0.03, 0.03], 'jaw', [x * 0.062, -0.02, 0.045], 0.008, gun, chrome);
  }
  for (const x of [-1, 1]) S.lamp('head', x * 0.041, 0.056, 0.105, 0.13, [0.55, 0.075, 0.03]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * 1.75, X = Math.sin(a) * 0.056, Z = 0.058 + Math.cos(a) * 0.045;
    S.spike('head', chrome, [X, 0.012, Z], [X * 1.5, -1, 0.12], i === 1 || i === 6 ? 0.046 : 0.034, 0.0092, { seg: 5 });
  }
  for (let k = 0; k < 5; k++) S.spike('head', steel, [0, 0.182 - k * k * 0.004, 0.035 - k * 0.036], [0, 1, -0.75 - k * 0.32], 0.1 - k * 0.007, 0.019, { bend: [0, 0, -1], curl: 0.35, flat: 0.45, seg: 6, n: 3 });
  // la mandíbula: un arco de esmalte con sus dientes y la bisagra
  S.pipe(bone, [['jaw', 0.066, 0.012, -0.012, 0.0165], ['jaw', 0.068, -0.022, 0.018, 0.0175], ['jaw', 0.05, -0.034, 0.06, 0.0175], ['jaw', 0.02, -0.038, 0.084, 0.019], ['jaw', -0.02, -0.038, 0.084, 0.019], ['jaw', -0.05, -0.034, 0.06, 0.0175], ['jaw', -0.068, -0.022, 0.018, 0.0175], ['jaw', -0.066, 0.012, -0.012, 0.0165]], { seg: 7, up: [0, 1, 0], f: 0.9 });
  S.cyl('jaw', black, 0.011, 0.011, 0.165, { at: [0, 0.008, -0.008], rot: [0, 0, hx], seg: 8 }).plate('jaw', steel, [[-0.022, 0.012], [-0.014, -0.022], [0.014, -0.022], [0.022, 0.012]], 0.018, { at: [0, -0.045, 0.1], rot: [-0.15, 0, 0], b: 0.004 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 1.6, X = Math.sin(a) * 0.052, Z = 0.032 + Math.cos(a) * 0.05;
    S.spike('jaw', chrome, [X, -0.03, Z], [X * 1.2, 1, 0.1], 0.037, 0.0088, { seg: 5 });
  }

  for (const [d, x] of SIDES) {
    const sh = 'sh' + d, el = 'el' + d, ha = 'ha' + d, th = 'th' + d, kn = 'kn' + d, an = 'an' + d, to = 'to' + d;
    // los brazos: la hombrera, el húmero, el codo, el antebrazo con sus tres cuchillas
    S.orb(sh, black, [0.055, 0.055, 0.055], { seg: 9, rings: 6 }).box(sh, bone, [0.15, 0.05, 0.17], { at: [x * 0.03, 0.058, 0], rot: [0, 0, -x * 0.3], b: 0.012, cell: 0.04, warp: (p) => {
      p[1] -= 2.6 * p[0] * p[0] + 1.6 * p[2] * p[2];
      return p;
    } });
    S.spike(sh, steel, [x * 0.06, 0.055, 0], [x, 0.55, -0.1], 0.17, 0.026, { bend: [0, 1, 0], curl: 0.3, seg: 6, n: 3 });
    S.box(sh, iron, [0.045, 0.29, 0.055], { at: [0, -0.19, 0], b: 0.008 }).plate(sh, bone, [[-0.036, 0.11], [-0.034, -0.08], [0, -0.13], [0.034, -0.08], [0.036, 0.11]], 0.024, { at: [x * 0.032, -0.18, 0], rot: [0, x * hx, 0], dome: 0.008 });
    S.link('bic' + d, sh, [0, -0.1, 0.042], el, [0, -0.08, 0.044], 0.014, gun, chrome);
    S.cyl(el, black, 0.04, 0.04, 0.085, { rot: [0, 0, hx], seg: 10 }).cyl(el, steel, 0.026, 0.026, 0.105, { rot: [0, 0, hx], seg: 8 });
    S.box(el, iron, [0.03, 0.3, 0.035], { at: [0, -0.17, 0.018], b: 0.006 }).box(el, iron, [0.024, 0.28, 0.026], { at: [0, -0.17, -0.028], b: 0.005 });
    S.box(el, bone, [0.062, 0.25, 0.1], { at: [x * 0.006, -0.175, -0.004], b: 0.014, top: [0.85, 0.72] });
    for (let k = 0; k < 3; k++) S.spike(el, steel, [x * 0.022, -0.09 - k * 0.08, -0.04], [x * 0.35, 0.7, -1], 0.13 - k * 0.012, 0.02, { bend: [0, 1, 0.2], curl: 0.35, flat: 0.5, seg: 6, n: 3 });
    // la mano: cuatro garras con su nudillo
    S.cyl(ha, black, 0.025, 0.028, 0.035, { seg: 10 }).box(ha, iron, [0.09, 0.05, 0.042], { at: [0, -0.035, 0.002], b: 0.01 }).box(ha, bone, [0.074, 0.04, 0.016], { at: [0, -0.036, -0.024], b: 0.005 });
    for (const n of [1, 2, 3, 4]) {
      const B = 'd' + d + n, k = n === 2 ? 1.08 : n === 4 ? 0.66 : 1;
      S.orb(B, black, [0.0135, 0.0135, 0.0135], { seg: 7, rings: 5 }).box(B, steel, [0.0165, 0.092 * k, 0.022], { at: [0, -0.05 * k, 0.005], rot: [-0.1, 0, 0], b: 0.004, cell: 0.4 });
      S.cyl(B, iron, 0.0105, 0.0105, 0.021, { at: [0, -0.097 * k, 0.011], rot: [0, 0, hx], seg: 7 }).spike(B, chrome, [0, -0.096 * k, 0.011], [0, -1, 0.35], 0.17 * k, 0.0125, { bend: [0, -0.4, 1], curl: 0.22, flat: 1.5, seg: 5, n: 3 });
    }
    // las patas, de ave: el fémur, la rodilla, la tibia con su filo, el metatarso y tres dedos con garra
    S.orb(th, black, [0.06, 0.06, 0.06], { seg: 9, rings: 6 }).box(th, iron, [0.06, 0.38, 0.07], { at: [0, -0.23, 0], b: 0.01 });
    S.plate(th, bone, [[-0.052, 0.12], [-0.056, 0.02], [-0.034, -0.15], [0.034, -0.15], [0.056, 0.02], [0.052, 0.12]], 0.034, { at: [0, -0.2, 0.056], rot: [0.05, 0, 0], b: 0.008, dome: 0.014 });
    S.plate(th, bone, [[-0.05, 0.1], [-0.045, -0.06], [0, -0.12], [0.045, -0.06], [0.05, 0.1]], 0.022, { at: [x * 0.045, -0.18, -0.005], rot: [0, x * hx, 0] });
    S.link('fem' + d, th, [0, -0.1, -0.05], kn, [0, -0.13, -0.05], 0.0155, gun, chrome);
    S.cyl(kn, black, 0.052, 0.052, 0.1, { rot: [0, 0, hx], seg: 10 }).cyl(kn, steel, 0.034, 0.034, 0.125, { rot: [0, 0, hx], seg: 8 }).spike(kn, bone, [0, 0.02, 0.035], [0, 0.6, 1], 0.17, 0.034, { bend: [0, 1, 0], curl: 0.3, seg: 6, n: 3 });
    S.box(kn, iron, [0.05, 0.42, 0.055], { at: [0, -0.25, 0], b: 0.009 }).plate(kn, bone, [[-0.044, 0.13], [-0.05, 0.02], [-0.02, -0.17], [0.02, -0.17], [0.05, 0.02], [0.044, 0.13]], 0.03, { at: [0, -0.215, 0.046], b: 0.008, dome: 0.018 });
    S.link('tib' + d, kn, [0, -0.2, -0.042], an, [0, -0.09, -0.04], 0.013, gun, chrome);
    S.cyl(an, black, 0.04, 0.04, 0.08, { rot: [0, 0, hx], seg: 10 }).cyl(an, steel, 0.025, 0.025, 0.1, { rot: [0, 0, hx], seg: 8 }).box(an, iron, [0.042, 0.26, 0.05], { at: [0, -0.15, 0], b: 0.008 });
    S.plate(an, bone, [[-0.032, 0.09], [-0.026, -0.1], [0.026, -0.1], [0.032, 0.09]], 0.024, { at: [0, -0.145, 0.036], dome: 0.008 }).spike(an, steel, [0, -0.015, -0.02], [0, 0.55, -1], 0.11, 0.02, { bend: [0, 1, 0], curl: 0.3, seg: 5 });
    S.cyl(to, black, 0.026, 0.026, 0.09, { rot: [0, 0, hx], seg: 10 });
    for (const k of [-1, 0, 1]) {
      const a = k * 0.42, s = Math.sin(a), c = Math.cos(a), l = k ? 0.095 : 0.12;
      S.box(to, steel, [0.03, 0.03, l], { at: [k * 0.024 + s * l * 0.5, -0.008, 0.012 + c * l * 0.5], rot: [0, a, 0], b: 0.006, cell: 0.4 }).spike(to, chrome, [k * 0.024 + s * l, -0.005, 0.012 + c * l], [s, 0.22, c], 0.1, 0.0165, { bend: [0, -1, 0], curl: 0.42, seg: 5, n: 3 });
    }
    S.spike(to, chrome, [0, -0.004, -0.015], [0, 0.12, -1], 0.085, 0.015, { bend: [0, -1, 0], curl: 0.35, seg: 5 });
  }
  return S;
}

/** El color de cada sitio, por encima del de su pieza: los bajos con el barro de por donde pisan, el hollín de los escapes y la grasa de
 * los ejes (lo fino, los desconchones y el óxido, los hace el sombreador). */
export function soil(S, name) {
  const { m } = S, seen = new Set();
  for (const f of m.F) for (const s of f.s) {
    if (seen.has(s) || f.type !== TYPE.metal) continue;
    seen.add(s);
    const p = m.P[s], c = m.C[s], low = smooth(name === 'segador' ? 0.25 : 0.42, -0.05, p[1] - (name === 'segador' ? -0.2 : 0)) * (0.55 + 0.45 * noise(p[0] * 9, p[1] * 7, p[2] * 9)), y = p[1];
    const soot = name === 'segador' ? 0 : smooth(1.86, 2.16, y) * smooth(-0.1, -0.2, p[2]), dirt = [0.17, 0.12, 0.075];
    for (let q = 0; q < 3; q++) c[q] = mix(mix(c[q], dirt[q], 0.62 * Math.max(0, low)), 0.012, 0.85 * soot);
  }
}
