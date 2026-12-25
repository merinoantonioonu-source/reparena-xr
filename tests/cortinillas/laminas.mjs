// Qué se ve en cada cortinilla: los momentos de cada ejercicio (posturas.mjs), sus aparatos (cosas.mjs), los músculos que trabajan, los
// enemigos del juego y las flechas. Las medidas, en metros, con la figura en el centro mirando a +z; `x`, dónde cae en la viñeta (0 a 1).
import { kindOf } from '../../src/ui/cortinilla-textos.ts';
import { SITIOS } from './sitios.mjs';

// ---------------------------------------------------------------- piezas que se repiten
const GO = '60,240,198', T = (K, p, s = 1, turn = 0) => new K.Matrix4().compose({ x: p[0], y: p[1], z: p[2] }, new K.Quaternion(0, Math.sin(turn / 2), 0, Math.cos(turn / 2)), { x: s, y: s, z: s });
/** Flechas: baja (ámbar), sube (turquesa) y avanza. Por detrás de la figura, para no taparla. */
const down = (z = -0.62, a = 1.42, b = 0.72, x = 0) => ({ pts: [[x, a, z], [x, b, z]] }), up = (z = -0.52, a = 0.72, b = 1.46, x = 0) => ({ pts: [[x, a, z], [x, b, z]], rgb: GO }), curve = (a, b, d, rgb, w) => ({ pts: [a, b, d], rgb, w }), detras = (q) => ({ ...q, behind: true });
const foe = (file, clip, t, h, o = {}) => ({ file, clip, t, h, ...o });
const FOE = {
  destructor: foe('robots/destructor', 'Amenaza', 0.5, 1.72), segador: foe('robots/segador', 'Amenaza', 0.5, 1.66), coloso: foe('robots/coloso', 'Amenaza', 0.5, 1.82),
  zombi: foe('zombie_basic', 'Idle_Attack', 0.3, 1.45), gordo: foe('zombie_chubby', 'Idle_Attack', 0.3, 1.45), raptor: foe('raptor', 'Armature|Velociraptor_Attack', 0.35, 1.35, { yaw: 58, side: 0.74, hit: 0.66, x: 0.8 }),
  demonio: foe('monstruitos/demon', 'Roar', 0.45, 1.3), ciclope: foe('monstruitos/cyclops', 'Roar', 0.45, 1.25), yeti: foe('monstruitos/yeti', 'Roar', 0.45, 1.3), marciano: foe('monstruitos/alien_tall', 'Roar', 0.45, 1.35),
  cangrejo: foe('monstruitos/crab', 'Roar', 0.45, 0.95), seta: foe('monstruitos/mushroom', 'Roar', 0.45, 1.15), calavera: foe('monstruitos/skull', 'Roar', 0.55, 0.95, { fly: 0.55, yaw: 30 }),
  abeja: foe('monstruitos/bee', 'Flying', 0.2, 0.85, { fly: 0.85 }), murcielago: foe('monstruitos/bat', 'Bite_Front', 0.3, 0.72, { fly: 0.95 }), cthulhu: foe('monstruitos/cthulhu', 'Flying', 0.2, 0.72, { fly: 0.9 }), dragon: foe('monstruitos/yellowdragon', 'Bite_Front', 0.3, 0.8, { fly: 0.8 }),
  esqueleto: foe('kaykit/esqueleto_warrior', 'Taunt', 0.6, 1.45), capitan: foe('piratas/capitan', 'Idle', 0.3, 1.5), diablillo: foe('imp', 'Amenaza', 0.5, 1.55, { turn: 180 }),
};
const at = (f, o) => ({ ...f, ...o });
/** La batalla diminuta de las flexiones y las planchas: tres bichos a ras de suelo. */
const bichos = (a, b, d, x = 0.68) => [at(FOE[a], { h: 0.44, x, fly: 0, yaw: 42 }), at(FOE[b], { h: 0.46, x: x + 0.115, back: 34, fly: 0, yaw: 42 }), at(FOE[d], { h: 0.5, x: x + 0.225, back: -12, fly: 0, yaw: 42 })];
// los aparatos en las manos
const mid = (K) => { const a = K.G.L.p, b = K.G.R.p; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; };
const MANCUERNAS = (K) => [...K.C.dumbbell(K.G.L), ...K.C.dumbbell(K.G.R)], BARRA = (K) => K.C.barbell(K.G.L, K.G.R), KETTLE = (d) => (K) => K.C.kettle(mid(K), [1, 0, 0], d), FLEX = (K) => K.C.flexbar(K.G.L, K.G.R), SILLA = (K) => K.C.chair(-0.06, 0.45);
const PIERNAS = { cuadriceps: 1, gluteo: 0.9 }, EMPUJE = { pecho: 1, triceps: 1, hombro: 0.6 }, TIRON = { dorsal: 1, biceps: 1, trapecio: 0.8 }, TRONCO = { abdomen: 1, oblicuo: 0.8 };
const CARGA = [0, 1.18, 0.86], BAJA = [0, 0.86, 0.72]; // (la bola: a un metro del pecho, de pie y agachado)

/** Dos momentos de Combate: la carga y el disparo. */
const combate = (work, a, b, more = {}) => ({ work, steps: [a, { x: 0.27, ...b }], ...more });
const SUELO = { yaw: -72, pitch: 12, s: 262, up: 92, ringR: 0.95 };

// ---------------------------------------------------------------- sitios
const head = (K, d = [0, 0.085, 0.045]) => [K.eye[0] + d[0], K.eye[1] + d[1], K.eye[2] + d[2]];
const aro = (r = 0.29, n = [0, 0, 1]) => (K) => K.C.ring(head(K), n, r);
/** Las paralelas del remo y la barra de dominadas. */
const PARALELAS = (K) => K.C.parallel(), ALTA = (K) => K.C.highbar();
/** El río de los abdominales: el agua y la balsa. */
const RIO = { before: (c, P, K, me) => me.pool(c, P, { at: [0, -0.1, -0.05], r: 1.32, rx: 0.82, wob: 0.025 }), under: (K) => K.C.raft(), noRing: true, noShadow: true, floorY: -0.1 };
/** Una plataforma de la Travesía bajo los pies, y las que hagan falta más. */
const ISLA = (...L) => (K) => L.flatMap(([p, w, d, h, sd], i) => K.C.island(p, w, d, h ?? 0.5, sd ?? i + 1));
const fruta = (p, name = 'Apple', h = 0.17) => async (K, model) => K.place(await model('frutas', { only: new RegExp('^' + name + '$'), h, tono: 'fruta' }), T(K, [p[0], p[1] - h / 2, p[2]]), K.C.move);
const TREK = { s: 166, up: 82, yaw: -58, pitch: 9, noRing: true, plain: true, noShadow: true };
/** El tramo de la Travesía: gesto, avance y salto del hueco. */
const travesia = (work, a, b, more = {}) => ({
  work, ...TREK, ...more,
  steps: [
    { under: ISLA([[0, 0, 0], 1.5, 2.0]), ...a },
    { pose: 'anda', under: ISLA([[0, 0, 0.1], 1.5, 2.3, 0.5, 3]), before: (c, P, K, me) => me.speed(c, P, [-0.4, 0.3, -1.5], [0.4, 1.6, -0.35], 9), arrows: { pts: [[0, 1.98, -0.55], [0, 1.98, 0.75]], rgb: GO }, ...b },
    { pose: 'vuela', s: 156, at: [0, 0, 0.05], under: ISLA([[0, 0, -1.08], 1.3, 0.95, 0.5, 5], [[0, 0, 1.12], 1.3, 0.95, 0.5, 6]), arrows: detras(curve([0, 0.72, -1.25], [0, 2.9, 0.0], [0, 0.72, 1.3], GO, 28)), ...(more.salto ?? {}) },
  ],
});

export const LAMINAS = {
  // ------------------------------------------------ Combate, de pie
  'combat-squat': combate(PIERNAS, { pose: 'squat1', balls: true, arrows: down() }, { pose: 'squat2', ray: 'R', foe: FOE.destructor, arrows: up() }),
  'combat-lunge': combate(PIERNAS, { pose: 'lunge1', balls: true, arrows: down(-0.78, 1.5, 0.86) }, { pose: 'lunge2', ray: 'R', foe: FOE.diablillo, arrows: up() }),
  'combat-jsquat': combate({ ...PIERNAS, gemelo: 0.9 }, { pose: 'jsquat1', bola: BAJA, arrows: down(-0.74) }, { pose: 'jsquat2', ray: 'R', foe: FOE.abeja, arrows: up(-0.5, 0.3, 1.25) }, { s: 172, up: 54 }),
  'combat-slunge': combate({ ...PIERNAS, gluteo_lado: 1 }, { pose: 'slunge1', balls: true, x: 0.46, arrows: curve([-0.5, 1.2, 0], [-0.1, 1.62, 0], [0.34, 1.36, 0]) }, { pose: 'slunge2', ray: 'R', foe: FOE.cangrejo, arrows: up() }, { s: 206, up: 74 }),
  'combat-skater': combate({ ...PIERNAS, gluteo_lado: 1, gemelo: 0.7 }, { pose: 'skater1', x: 0.46, arrows: curve([-0.95, 0.62, 0], [-0.1, -0.08, 0.1], [0.92, 0.5, 0]) }, { pose: 'skater2', ray: 'R', foe: FOE.raptor, arrows: down(-0.7, 1.72, 1.12) }, { s: 200 }),
  // ------------------------------------------------ Combate, con pesas
  'combat-thruster': combate({ ...PIERNAS, hombro: 1, triceps: 0.8 }, { pose: 'thruster1', gear: MANCUERNAS, bola: BAJA, arrows: down() }, { pose: 'thruster2', gear: MANCUERNAS, ray: CARGA, foe: FOE.coloso, arrows: up(-0.8, 1.15, 1.95) }, { s: 172, up: 54 }),
  'combat-frontsq': combate({ ...PIERNAS, hombro: 0.9 }, { pose: 'frontsq1', gear: MANCUERNAS, bola: BAJA, arrows: down() }, { pose: 'frontsq2', gear: MANCUERNAS, ray: [0, 1.36, 0.92], foe: FOE.segador, arrows: up() }),
  'combat-swing': combate({ gluteo: 1, femoral: 1, lumbar: 0.7 }, { pose: 'swing1', gear: KETTLE([0, -0.55, -0.83]), bola: [0, 0.95, 0.85], x: 0.42, arrows: curve([0, 1.32, 0.12], [0, 1.42, -0.35], [0, 1.02, -0.72]) }, { pose: 'swing2', gear: KETTLE([0, -0.25, 1]), ray: [0, 1.32, 0.96], foe: FOE.esqueleto, arrows: curve([0, 0.5, -0.2], [0, 0.42, 0.72], [0, 1.02, 0.78], GO, 22) }),
  'combat-dlrow': combate({ femoral: 1, gluteo: 1, lumbar: 0.9, trapecio: 0.6 }, { pose: 'dlrow1', gear: BARRA, bola: [0, 0.78, 0.92], x: 0.42, arrows: down(-0.72, 1.45, 0.85) }, { pose: 'dlrow2', gear: BARRA, ray: CARGA, foe: FOE.gordo, arrows: up() }),
  'combat-curl': combate({ 'biceps.R': 1, 'antebrazo.R': 0.7 }, { pose: 'curl1', gear: MANCUERNAS, bola: CARGA, x: 0.42, arrows: curve([-0.3, 0.86, 0.3], [-0.3, 1.0, 0.66], [-0.3, 1.42, 0.44], GO, 22) }, { pose: 'curl2b', gear: MANCUERNAS, ray: CARGA, foe: FOE.demonio, arrows: curve([-0.3, 1.5, 0.42], [-0.3, 1.3, 0.72], [-0.3, 0.92, 0.5], undefined, 22) }, { yaw: -52 }),
  'combat-curl2': combate({ biceps: 1, antebrazo: 0.7 }, { pose: 'kb1', gear: KETTLE([0, -1, 0.12]), bola: [0, 1.18, 0.95], x: 0.42, arrows: up(0.6, 0.72, 1.12) }, { pose: 'kb2', gear: KETTLE([0, -1, 0.1]), ray: CARGA, foe: FOE.yeti, arrows: down(0.56, 1.5, 0.98) }, { yaw: -56 }),
  'combat-fraise': combate({ hombro: 1, pecho: 0.4 }, { pose: 'fraise1', gear: KETTLE([0, -1, 0.08]), bola: [0, 1.02, 1.0], x: 0.42, arrows: curve([0, 0.72, 0.5], [0, 0.78, 0.86], [0, 1.02, 0.78], GO, 20) }, { pose: 'fraise2', gear: KETTLE([0, -1, 0.1]), ray: CARGA, foe: FOE.murcielago, arrows: curve([0, 1.58, 0.62], [0, 1.44, 0.9], [0, 1.0, 0.72], undefined, 22) }, { yaw: -60 }),
  // (de cerca, que es cosa de las muñecas; el enemigo, detrás, en su sitio)
  'combat-twist': combate({ antebrazo: 1 }, { pose: 'twist1', gear: FLEX, x: 0.36, bola: [0, 1.17, 0.82], bolaR: 0.07, arrows: [curve([-0.3, 1.34, 0.2], [-0.3, 1.56, 0.42], [-0.3, 1.3, 0.66], undefined, 26), curve([0.3, 1.02, 0.16], [0.3, 0.82, 0.42], [0.3, 1.06, 0.66], undefined, 26)] }, { pose: 'twist2', gear: FLEX, x: 0.22, ray: [0, 1.18, 0.95], foe: at(FOE.marciano, { s: 214, back: 236, grid: true, x: 0.79 }), arrows: [curve([-0.3, 1.3, 0.66], [-0.3, 1.56, 0.42], [-0.3, 1.34, 0.2], GO, 26), curve([0.3, 1.06, 0.66], [0.3, 0.82, 0.42], [0.3, 1.02, 0.16], GO, 26)] }, { yaw: -42, s: 350, up: -178, plain: true, noRing: true, noShadow: true }),
  // ------------------------------------------------ Combate, sentado y en el suelo
  'combat-dips': combate({ triceps: 1, pecho: 0.6, hombro: 0.6 }, { pose: 'dips1', gear: SILLA, bola: [0, 0.78, 1.0], x: 0.36, at: [0, 0, 0.1], arrows: down(-0.36, 1.6, 1.08) }, { pose: 'dips2', gear: SILLA, at: [0, 0, 0.1], ray: [0, 0.98, 1.0], foe: FOE.capitan, arrows: up(-0.52, 1.1, 1.62) }, { yaw: -64, s: 226, ringR: 0.85 }),
  'combat-pushup': combate(EMPUJE, { pose: 'pushup1', arrows: { pts: [[0, 1.0, 0.1], [0, 0.48, 0.1]] } }, { pose: 'pushup2', x: 0.3, ray: [0, 0.16, 0.98], foe: bichos('cangrejo', 'seta', 'demonio'), arrows: up(0.05, 0.66, 1.16) }, SUELO),
  'combat-plank1': { work: { ...EMPUJE, abdomen: 0.8 }, ...SUELO, s: 250, steps: [{ pose: 'plank11', ray: 'R', x: 0.34, foe: [at(FOE.seta, { h: 0.62, x: 0.86, yaw: 42, hit: 0.7 })], arrows: curve([-0.35, 0.2, 0.55], [-0.35, 0.24, 0.98], [-0.35, 0.66, 1.0], GO, 20) }, { pose: 'pushup1', x: 0.44, bola: [0, 0.16, 0.98], arrows: { pts: [[0, 1.0, 0.1], [0, 0.48, 0.1]] } }] },
  'combat-splank': combate({ oblicuo: 1, gluteo_lado: 0.8, hombro: 0.6 }, { pose: 'splank1', arrows: up(-0.08, 0.72, 1.12) }, { pose: 'splank1', x: 0.32, ray: 'R', foe: [at(FOE.dragon, { h: 0.62, x: 0.8, fly: 0.75 })] }, { ...SUELO, yaw: -78, s: 240, pitch: 10, up: 76 }),
  'combat-superman': combate({ lumbar: 1, gluteo: 1, trapecio: 0.8, femoral: 0.6 }, { pose: 'super1', x: 0.44, bola: [0, 0.52, 0.98], arrows: [up(0.62, 0.78, 1.16), up(-0.86, 0.58, 0.96)] }, { pose: 'super2', x: 0.3, ray: [0, 0.3, 1.12], foe: [at(FOE.calavera, { h: 0.62, x: 0.8, fly: 0.5 })], arrows: down(0.5, 1.0, 0.5) }, { ...SUELO, s: 226 }),
  'combat-fpress': combate(EMPUJE, { pose: 'fpress1', gear: MANCUERNAS, bola: [0, 0.98, -0.1], arrows: down(-0.95, 0.98, 0.46) }, { pose: 'fpress2', gear: MANCUERNAS, x: 0.3, ray: [0, 0.98, -0.1], foe: [at(FOE.cthulhu, { h: 0.66, x: 0.78, fly: 0.78 })], arrows: up(-0.95, 0.46, 0.98) }, { ...SUELO, s: 236, up: 72 }),
  'combat-inchworm': combate({ ...TRONCO, hombro: 0.8, pecho: 0.8 }, { pose: 'inch1', x: 0.42, arrows: curve([0, 0.72, 0.52], [0, 0.6, 0.98], [0, 0.18, 1.12]), mid: SITIOS.linea }, { pose: 'inch3', x: 0.25, foe: [at(FOE.cangrejo, { h: 0.5, x: 0.66, fly: 0.75, yaw: 62 }), at(FOE.seta, { h: 0.52, x: 0.8, fly: 0.35, yaw: 30 }), at(FOE.demonio, { h: 0.56, x: 0.91, fly: 1.0, yaw: 12 })], arrows: up(), mid: (c, P, K, me) => me.wave(c, P, [0, 0.01, 0]) }, { yaw: -62, s: 206 }),
  // ------------------------------------------------ Arcos
  'arcs-squat': { work: PIERNAS, s: 196, steps: [
    { pose: 'agacha', gear: (K) => K.C.arch(0.02, 1.42), arrows: down(-0.72, 1.3, 0.72) },
    { pose: 'valla', gear: (K) => K.C.hurdle(-0.02, 0.32), arrows: detras(curve([0, 0.45, -0.95], [0, 2.5, 0], [0, 0.45, 0.95], GO, 26)), s: 186 },
    { pose: 'lado', yaw: -16, at: [0.12, 0, 0], ring: [0.3, 0, 0], before: (c, P, K, me) => me.wall(c, P, [[-0.92, 0.0, -0.32], [0.02, 0.0, -0.32], [0.02, 1.03, -0.32], [-0.92, 0.62, -0.32]]), under: (K) => [K.C.slab([-0.95, 0.62, -0.32], [1.0, 1.62, -0.32], 0.075, 0.08, 'rosa'), K.C.rod([-0.95, 0, -0.32], [-0.95, 0.66, -0.32], 0.036, 'rosa'), K.C.rod([1.0, 0, -0.32], [1.0, 1.66, -0.32], 0.036, 'rosa')], arrows: curve([-0.35, 1.5, 0], [0.1, 1.88, 0], [0.62, 1.72, 0], GO, 22) },
  ] },
  'arcs-abs': { work: TRONCO, yaw: -64, pitch: 13, s: 214, up: 78, steps: [
    { pose: 'abs1', ...RIO, at: [0, 0, -0.1], gear: SITIOS.puente, arrows: { ...down(0.52, 1.5, 1.0), w: 24 } },
    { pose: 'abs2', ...RIO, gear: [fruta([0, 0.92, 0.5], 'Apple', 0.24)], arrows: curve([0, 0.4, -0.95], [0, 1.1, -0.95], [0, 1.24, -0.32], GO) },
    { pose: 'abs3', ...RIO, yaw: -30, under: (K) => [...K.C.raft(), K.C.rock([-0.72, -0.05, 0.25], [0.4, 1.16, 0.4], 5), K.C.rock([1.16, -0.05, -0.1], [0.26, 0.86, 0.36], 6)], arrows: curve([-0.18, 1.3, 0], [0.22, 1.56, 0], [0.68, 1.34, 0], GO, 22) },
  ] },
  // ------------------------------------------------ Barras
  'bars-row': { work: TIRON, yaw: -62, pitch: 9, s: 246, up: 64, ringR: 0.9, gear: PARALELAS, steps: [{ pose: 'row1', at: [0, 0, 0.08], after: (c, P, K, me) => me.bubble(c, P([0, 1.34, -0.72]), 34) }, { pose: 'row2', at: [0, 0, 0.08], arrows: up(0.62, 0.92, 1.42, 0.0), after: (c, P, K, me) => me.bubble(c, P(head(K, [0, 0.27, -0.02])), 34, true) }] },
  'bars-row-cuerda': { work: TIRON, yaw: -62, pitch: 9, s: 216, up: 62, ringR: 0.9, gear: PARALELAS, steps: [{ pose: 'row1', at: [0, 0, 0.08], before: SITIOS.cable }, { pose: 'row2', at: [0, 0, 0.08], before: SITIOS.cable, arrows: { pts: [[0, 1.28, 0.72], [0, 1.74, -0.62]], rgb: GO } }] },
  'bars-row-parapente': { work: TIRON, yaw: -52, pitch: 6, s: 160, up: 66, noRing: true, plain: true, noShadow: true, gear: [PARALELAS, (K) => K.C.canopy([0, 2.22, -0.2], [K.G.L.p, K.G.R.p])], steps: [{ pose: 'row1', at: [0, 0, 0.08], before: (c, P, K, me, w, h) => me.clouds(c, w, h, [[0.16, 0.86, 1.5, 0.75], [0.84, 0.92, 1.8, 0.7], [0.5, 1.0, 2.1, 0.75], [0.88, 0.32, 0.8, 0.5]]) }, { pose: 'row2', at: [0, 0, 0.08], up: 92, before: (c, P, K, me, w, h) => me.clouds(c, w, h, [[0.2, 0.98, 1.6, 0.75], [0.76, 1.02, 1.8, 0.7], [0.12, 0.4, 0.8, 0.5], [0.52, 1.06, 2.0, 0.7]]), arrows: { pts: [[0, 0.45, 1.45], [0, 1.35, 1.45]], rgb: GO } }] },
  'bars-pullup': { work: TIRON, s: 136, up: 50, yaw: -36, pitch: 4, gear: ALTA, steps: [{ pose: 'pull1', after: (c, P, K, me) => me.bubble(c, P([0, 2.56, 0.0]), 24) }, { pose: 'pull2', arrows: up(0.03, 0.4, 1.12, -0.02), after: (c, P, K, me) => me.bubble(c, P(head(K, [0, 0.26, 0])), 24, true) }] },
  'bars-hang': { work: { antebrazo: 1, dorsal: 0.8, hombro: 0.6 }, s: 144, up: 76, yaw: -36, pitch: 12, gear: ALTA, steps: [{ pose: 'pull1' }, { pose: 'hang1', noRing: true, before: SITIOS.charco, under: async (K, model) => { const M = await model('tentaculo', { clip: 'Tentacle_Idle', t: 0.4, h: 0.74 }), N = await model('tentaculo', { clip: 'Tentacle_Attack', t: 0.35, h: 0.6 }); return [[M, -0.4, 0.42, 0.9, 1], [N, 0.36, 0.46, 1.9, 0.95], [M, 0.46, -0.32, 3.4, 0.8], [N, -0.46, -0.3, 5.2, 0.85]].flatMap(([m, x, z, a, k]) => K.place(m, T(K, [x, -0.04, z], k, a), K.C.move)); } }] },
  'bars-hang-remolino': { work: { antebrazo: 1, dorsal: 0.8, hombro: 0.6 }, s: 144, up: 76, yaw: -36, pitch: 14, gear: ALTA, steps: [{ pose: 'pull1' }, { pose: 'hang1', noRing: true, before: SITIOS.remolino }] },
  // ------------------------------------------------ Toques
  'touch-slam': { work: PIERNAS, s: 170, up: 56, steps: [
    { pose: 'slam1', s: 190, gear: (K) => [K.C.gem([-0.13, 0.12, 0.66], 'naranja', 0.095)], arrows: { pts: [[-0.13, 1.0, 1.0], [-0.13, 0.42, 1.0]], w: 24 } },
    { pose: 'slam2', at: [0.12, 0, 0], gear: aro(), arrows: curve([-0.5, 1.55, 0], [-0.1, 1.86, 0], [0.24, 1.66, 0], GO, 22) },
    { pose: 'slam3', s: 158, gear: aro(), arrows: up(-0.55, 0.2, 1.05) },
  ] },
  'touch-jump': { work: { ...PIERNAS, gemelo: 0.9 }, s: 142, up: 56, steps: [{ pose: 'tjump1', arrows: down(-0.78), gear: (K) => K.C.ring([0, 1.94, 0.06]) }, { pose: 'tjump2', arrows: up(-0.55, 0.25, 1.1), gear: [aro(0.29), (K) => [K.C.gem([K.G.R.p[0], K.G.R.p[1] + 0.17, K.G.R.p[2] + 0.03], 'naranja', 0.09)]] }] },
  'touch-abs': { tira: true, work: TRONCO, yaw: -62, pitch: 11, s: 262, up: 66, ringR: 0.7, steps: [
    { pose: 'tabs1', at: [0, 0, 0.04], gear: aro(0.24, [0, 0.12, 1]), arrows: curve([0, 0.36, -0.72], [0, 0.86, -0.8], [0, 1.08, -0.42], GO, 22) },
    { pose: 'tabs2', at: [0, 0, 0.04], gear: (K) => [K.C.gem([0.1, 0.76, 0.32], 'azul', 0.075), K.C.gem([-0.1, 0.76, 0.32], 'naranja', 0.075)] },
    { pose: 'tabs3', yaw: -40, at: [0, 0, 0.04], work: { ...TRONCO, oblicuo: 1 }, gear: (K) => [K.C.gem([0.4, 0.56, 0.26], 'naranja', 0.08)], arrows: curve([-0.62, 1.12, 0.2], [-0.1, 1.44, 0.3], [0.42, 1.12, 0.3], GO, 22) },
    { pose: 'tabs4', yaw: -40, at: [0, 0, 0.04], work: { ...TRONCO, oblicuo: 1 }, gear: (K) => [K.C.gem([0.44, 0.24, 0.36], 'azul', 0.08)], arrows: curve([0, 0.86, -0.4], [0.35, 0.95, -0.2], [0.6, 0.62, 0.02], GO, 22) },
  ] },
  'touch-pushup': { work: EMPUJE, ...SUELO, s: 290, steps: [{ pose: 'pushup1', gear: (K) => K.C.ring(head(K, [0, 0.0, 0.02]), [0, 1, 0], 0.24), arrows: { pts: [[0, 0.98, 0.1], [0, 0.48, 0.1]] } }, { pose: 'pushup2', gear: (K) => K.C.ring([K.eye[0], 0.24, K.eye[2] + 0.06], [0, 1, 0], 0.24), arrows: up(0.05, 0.68, 1.16) }] },
  'touch-combo': { tira: true, work: PIERNAS, s: 170, up: 56, steps: [
    { pose: 'agacha', gear: aro(), arrows: down(-0.72) },
    { pose: 'zanca', gear: aro(), arrows: { pts: [[-0.55, 1.5, -0.75], [-0.55, 1.02, 0.35]] } },
    { pose: 'slam3', s: 158, gear: aro(), arrows: up(-0.55, 0.2, 1.05) },
    { pose: 'golpe', work: { hombro: 1, triceps: 0.9, oblicuo: 0.7 }, x: 0.42, gear: (K) => [K.C.gem([K.G.R.p[0], K.G.R.p[1], K.G.R.p[2] + 0.17], 'naranja', 0.1)], after: (c, P, K, me) => me.flash(c, P([K.G.R.p[0], K.G.R.p[1], K.G.R.p[2] + 0.1]), 46, '255,170,80') },
    { pose: 'estira', s: 158, work: { gemelo: 1, hombro: 1, dorsal: 0.8 }, gear: (K) => [K.C.gem([K.G.R.p[0], K.G.R.p[1] + 0.17, K.G.R.p[2] + 0.05], 'naranja', 0.095)], arrows: up(-0.55, 0.9, 1.75) },
  ] },
  'touch-combo-suelo': { tira: true, work: EMPUJE, ...SUELO, s: 200, steps: [
    { pose: 'pushup1', gear: (K) => K.C.ring(head(K, [0, 0.0, 0.02]), [0, 1, 0], 0.24), arrows: { pts: [[0, 1.08, 0.1], [0, 0.52, 0.1]] } },
    { pose: 'pushup2', work: { ...TRONCO, hombro: 0.8 }, gear: (K) => K.C.ring(head(K, [0, 0.0, 0.02]), [0, 1, 0], 0.24) },
    { pose: 'plank11', s: 184, x: 0.45, work: { hombro: 1, oblicuo: 0.8, abdomen: 0.8 }, gear: (K) => [K.C.gem([K.G.R.p[0], K.G.R.p[1] + 0.02, K.G.R.p[2] + 0.16], 'naranja', 0.085)] },
  ] },
  // ------------------------------------------------ Travesía
  'trek-squat': travesia(PIERNAS, { pose: 'agacha', arrows: down(-0.72, 1.5, 0.86) }),
  'trek-lunge': travesia(PIERNAS, { pose: 'zanca', arrows: down(-0.78, 1.55, 0.9) }),
  'trek-jsquat': travesia({ ...PIERNAS, gemelo: 0.8 }, { pose: 'jsquat1', arrows: down(-0.78, 1.5, 0.86) }, { pose: 'slam3', s: 150, arrows: { pts: [[0, 2.16, -0.55], [0, 2.16, 0.75]], rgb: GO } }),
  'trek-frontsq': travesia({ ...PIERNAS, hombro: 0.8 }, { pose: 'frontsq1', gear: MANCUERNAS, arrows: down(-0.72, 1.5, 0.86) }, { pose: 'frontsq2', gear: MANCUERNAS }),
  'trek-curl': travesia({ biceps: 1, antebrazo: 0.6 }, { pose: 'curl1', gear: MANCUERNAS, arrows: curve([-0.3, 0.86, 0.3], [-0.3, 1.0, 0.7], [-0.3, 1.42, 0.46], GO, 20) }, { pose: 'curl2b', gear: MANCUERNAS }),
  'trek-curl2': travesia({ biceps: 1, antebrazo: 0.6 }, { pose: 'kb1', gear: KETTLE([0, -1, 0.12]), arrows: up(0.62, 0.72, 1.14) }, { pose: 'kb2', gear: KETTLE([0, -1, 0.1]) }),
  'trek-pushup': travesia(EMPUJE, { pose: 'pushup1', under: ISLA([[0, 0, 0.05], 1.2, 2.5]), gear: (K) => [K.C.box([0, 0.78, 0.45], [1.3, 0.15, 0.17], 'madera', null, 0.03), K.C.rod([-0.6, 0, 0.45], [-0.6, 0.74, 0.45], 0.05, 'madera'), K.C.rod([0.6, 0, 0.45], [0.6, 0.74, 0.45], 0.05, 'madera')], arrows: { pts: [[0, 1.3, -0.35], [0, 0.6, -0.35]], w: 22 } }, { pose: 'pushup2', under: ISLA([[0, 0, 0.05], 1.2, 2.5, 0.5, 3]), before: (c, P, K, me) => me.speed(c, P, [-0.4, 0.15, -1.9], [0.4, 0.8, -0.8], 7), arrows: { pts: [[0, 1.02, -0.55], [0, 1.02, 0.65]], rgb: GO } }, { s: 204, yaw: -74, pitch: 12, up: 104, salto: { pose: 'empuja', at: [0, 0, 0.1], under: ISLA([[0, 0, -0.95], 1.2, 0.95, 0.5, 5], [[0, 0, 1.18], 1.2, 0.8, 0.5, 6]), s: 200, arrows: detras(curve([0, 0.5, -1.15], [0, 1.95, 0.1], [0, 0.42, 1.3], GO, 26)) } }),
  'trek-pushup-vuelo': { work: EMPUJE, s: 206, yaw: -58, pitch: 24, up: 150, noRing: true, plain: true, noShadow: true, gear: SITIOS.alas, steps: [{ pose: 'ladea', yaw: -28, at: [0.05, 0, 0.1], before: SITIOS.cielo, arrows: curve([-0.35, 1.02, 0.2], [0.15, 1.4, 0.2], [0.72, 1.0, 0.2], GO, 22) }, { pose: 'pushup2', before: SITIOS.cielo, arrows: up(-0.8, 0.62, 1.22) }, { pose: 'pushup1', before: SITIOS.cielo, arrows: down(-0.8, 1.16, 0.56) }] },
  'trek-pie-vuelo': { work: PIERNAS, s: 172, up: 76, yaw: -40, noRing: true, plain: true, noShadow: true, gear: SITIOS.alasPie, steps: [{ pose: 'pie', before: SITIOS.cielo, arrows: up(-0.8, 0.5, 1.35) }, { pose: 'agacha', before: SITIOS.cielo, arrows: down(-0.9, 1.6, 0.8) }, { pose: 'lado', yaw: -16, at: [0.12, 0, 0], before: SITIOS.cielo, arrows: curve([-0.3, 1.7, 0], [0.2, 2.02, 0], [0.8, 1.72, 0], GO, 22) }] },
  // ------------------------------------------------ Flow
  'flow-flowbat': { work: { hombro: 1, oblicuo: 0.9, triceps: 0.6 }, s: 196, yaw: -30, gear: (K) => [...K.C.bat(K.G.L, 'azul'), ...K.C.bat(K.G.R, 'naranja')], steps: [
    { pose: 'bat1', x: 0.36, gear: (K) => [...K.C.orb([1.42, 1.36, 0.9], [-0.8, -0.5, -0.2], 'azul', 0.12)], arrows: curve([-0.62, 1.72, 0.35], [-0.1, 1.95, 0.75], [0.3, 1.66, 1.02], '255,170,90', 24), after: SITIOS.golpe },
    { pose: 'bat2', work: PIERNAS, under: (K) => { const a = [-0.92, 0.05, -0.1], b = [0.92, 0.05, -0.1], d = [0, 1.78, -0.1]; return [K.C.rod(a, b, 0.032, 'malva'), K.C.rod(b, d, 0.032, 'malva'), K.C.rod(d, a, 0.032, 'malva'), ...[a, b, d].map((p) => K.C.ball(p, 0.032, 'malva'))]; }, arrows: down(-0.1, 1.9, 1.35, 1.1) },
  ] },
  'flow-flowtai': { work: { hombro: 0.8, cuadriceps: 1, dorsal: 0.5 }, s: 200, yaw: -20, pitch: 7, steps: [{ pose: 'tai1', gear: SITIOS.cintas([[-0.62, 1.95, 1.9], [-0.78, 1.38, 1.1]], [[1.45, 1.0, 1.9], [0.95, 1.55, 1.1]]) }, { pose: 'tai2', gear: SITIOS.cintas([[-0.95, 1.3, 1.8], [-0.5, 0.85, 1.15]], [[1.55, 1.15, 1.7], [1.05, 0.62, 1.05]]) }] },
};
/** Cómo se encuadra la ficha del menú de los que no van como todos (ver Pintor.ficha). */
const BRAZOS = { desde: 0.72 };
const FICHAS = {
  'combat-jsquat': { pasos: [0, 1], suelo: 0 }, 'combat-thruster': { pasos: [0, 1] }, 'combat-frontsq': { pasos: [0, 1] }, 'combat-swing': { pasos: [0, 1] }, 'combat-dlrow': { pasos: [0, 1] },
  'combat-curl': BRAZOS, 'combat-curl2': BRAZOS, 'combat-fraise': BRAZOS, 'combat-twist': BRAZOS, 'combat-splank': { pasos: [0] }, 'combat-plank1': { pasos: [0] },
  'arcs-squat': { pasos: [0, 1] }, 'arcs-abs': { pasos: [1] },
  'bars-pullup': { pasos: [0, 1] }, 'bars-hang': { pasos: [1], suelo: 0, fit: 'cuerpo' },
  'touch-slam': { pasos: [0, 2], hasta: 2.2 }, 'touch-jump': { pasos: [0, 1], hasta: 2.34 }, 'touch-abs': { pasos: [0, 1] }, 'touch-combo': { pasos: [0, 2, 3], hasta: 2.2 },
  'flow-flowbat': { pasos: [0] }, 'flow-flowtai': { pasos: [0, 1], fit: 'cuerpo' },
  ...Object.fromEntries(['squat', 'lunge', 'jsquat', 'frontsq'].map((e) => ['trek-' + e, { pasos: [0], fit: 'cuerpo' }])), 'trek-curl': { pasos: [0, 1], ...BRAZOS, fit: 'cuerpo' }, 'trek-curl2': { pasos: [0, 1], ...BRAZOS, fit: 'cuerpo' }, 'trek-pushup': { pasos: [0], desde: -0.04 },
};
for (const [k, L] of Object.entries(LAMINAS)) Object.assign(L, { kind: kindOf(k), ficha: FICHAS[k] });
