/**
 * La pasarela de los Arcos (pedido del usuario: «mejora el realismo de los escenarios de Arcos»; antes, la de RepArena: una
 * rejilla de luz sobre la hierba y farolas que eran una raya). Una cinta de láminas que sale de debajo de la compuerta y corre
 * hacia ti a la velocidad de los arcos («Sensación de avance»), entre dos bordillos con su luz; la plataforma quieta donde
 * te pones, con su aro; y las farolas, plantadas en la cinta. Cómo es en cada sitio y sus medidas: src/modes/arcs/track-look.ts.
 *  - El suelo entero (la cinta, los bordillos, los remates y la plataforma) es una sola malla, sin luces ni texturas: todo lo
 *    dibuja su sombreador en metros, suavizado con lo que ocupa cada píxel (de lejos no hace aguas al correr).
 *  - Las farolas, dos mallas repetidas (el poste, con su tinta, y su luz).
 *  - Con un fondo realista, la misma cinta es un camino de tablas que viene de la neblina y sigue detrás de ti (`ROAD`): todo lo que
 *    lleva, también los bordillos, corre con el paisaje.
 * Sin reloj ni azar: el sistema de los Arcos dice lo que ha corrido y el color de la luz (el de la racha; rojo en la fiebre).
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4 } from '@iwsdk/core';
import type { Material } from '@iwsdk/core';
import { arcsLook, lampAt, ROAD, TRACK, TRACK_LOOP, trackSize, type ArcsLook, type TrackSize } from '../modes/arcs/track-look.js';
import { postMaterial } from './arc.scene-asset.js';
import { Pieces } from './lib/pieces.js';
import { COMIC } from '../style/comic.js';

/** Qué es cada trozo del suelo (el tercer número de cada punto). */
const K = { cinta: 0, bordillo: 1, lado: 2, luz: 3, remate: 4, plataforma: 5, canto: 6 } as const;
const MAX_LAMPS = 60; // (en el camino por el paisaje, 28 parejas; más de 64 irían sin tinta)

export interface ArcTrackParts {
  grp: Group;
  floor: Mesh;
  /** Lo que cambia: lo corrido (m), el pulso de la luz, su color y lo rojo de la fiebre (0-1). */
  U: { uTs: { value: number }; uTp: { value: number }; uTL: { value: Color }; uTf: { value: number } };
  lightMat: MeshBasicMaterial;
  /** Las columnas de luz (`uA`: lo que se ven, 0 a 1). */
  beamA: { value: number };
  size: TrackSize;
  /** La pone a medida (solo si cambia) y la viste con lo del sitio. */
  layout(D: number, tiltW: number, road?: boolean): void;
  look(L: ArcsLook): void;
  /** Coloca las farolas con lo que ha corrido la cinta. `low`: el lado (−1, 1) en que van bajas, como balizas (el del marcador:
   * altas, al pasar, lo tapaban); 0, ninguno. `show`: sin «Sensación de avance», ninguna. */
  lamps(scroll: number, low?: -1 | 0 | 1, show?: boolean): void;
  own: Material[];
}

const FLOOR_VERT = 'attribute vec3 aT;\nvarying vec3 vT;\n';
const FLOOR_FRAG = /* glsl */ `
varying vec3 vT; // (x, z, qué es)
uniform vec3 uTA, uTB, uTE, uTL;
uniform vec4 uTk; // (lo largo de cada lámina, de qué es, franja de peligro, medio ancho)
uniform vec4 uTm; // (farolas: x, cada cuánto y su fase; el principio de la cinta)
uniform float uTs, uTp, uTd, uTf, uTo; // (uTo: 1, el camino por el paisaje: los bordillos también corren)
uniform vec4 uTi;
uniform vec3 uTg; // (la luz de la hora)
float tHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// una raya que se repite cada 1, de w de ancho, repartida en lo que ocupa el píxel (de lejos, un tono; sin parpadeos)
float tRay(float x, float w, float fw) {
  float a = x + 0.5 * fw, b = x - 0.5 * fw;
  return clamp((floor(a) * w + min(fract(a), w) - floor(b) * w - min(fract(b), w)) / max(fw, 1e-5), 0.0, 1.0);
}
vec3 tHazard(vec2 p) {
  float f = (p.x + p.y) / 0.3, fw = fwidth(f);
  return mix(vec3(0.9, 0.5, 0.02), vec3(0.03, 0.022, 0.028), tRay(f, 0.5, fw));
}
// las láminas: su tono, su dibujo y la junta con la siguiente (s: en láminas; q: en metros, a lo ancho y a lo largo)
vec3 tSlat(float s, float fs, vec2 q, float slat, float kind) {
  float i = floor(s), l = fract(s), h = tHash(vec2(i, 3.0));
  vec3 c = mix(uTA, uTB, h);
  if (kind < 0.5) {
    // acero: gastado a manchas y con lágrimas antideslizantes (de cerca)
    c *= 0.93 + 0.14 * tNoise(vec2(q.x * 2.0 + h * 17.0, l * 2.0));
    vec2 d = q / 0.08, id = floor(d), f = fract(d) - 0.5;
    float sg = mod(id.x + id.y, 2.0) * 2.0 - 1.0, near = 1.0 - smoothstep(0.12, 0.4, max(fwidth(q.x), fwidth(q.y)) / 0.08);
    f = vec2(f.x + sg * f.y, f.y - sg * f.x) * 0.7071;
    float dr = max(abs(f.x) / 0.36, abs(f.y) / 0.1);
    c *= 1.0 + near * (0.24 * (1.0 - smoothstep(0.8, 1.05, dr)) - 0.16 * smoothstep(1.0, 1.1, dr) * (1.0 - smoothstep(1.1, 1.5, dr)));
  } else if (kind < 1.5) {
    // tablas: la veta a lo ancho, algún nudo y dos clavos en cada punta
    c *= 0.93 + 0.07 * sin(q.x * 7.0 + sin(q.x * 1.9 + h * 40.0) * 3.0 + h * 60.0 + l * 5.0) + 0.16 * (tNoise(vec2(q.x * 2.2 + h * 37.0, l * 5.0)) - 0.5);
    vec2 n = vec2(abs(abs(q.x) - (uTk.w - 0.16)), (abs(l - 0.5) - 0.25) * slat);
    c *= mix(1.0, 0.35, (1.0 - smoothstep(0.008, 0.014, length(n))) * (1.0 - smoothstep(0.004, 0.02, fwidth(q.x))));
  } else {
    // planchas de hierro: manchas y una fila de remaches junto a cada junta
    c *= 0.86 + 0.26 * tNoise(vec2(q.x * 2.4 + h * 9.0, l * 3.0));
    vec2 r = vec2((fract(q.x / 0.25) - 0.5) * 0.25, (0.5 - abs(l - 0.5)) * slat - 0.055);
    float rr = length(r), near = 1.0 - smoothstep(0.006, 0.03, fwidth(q.x));
    c *= 1.0 + near * (0.35 * (1.0 - smoothstep(0.012, 0.018, rr)) - 0.4 * smoothstep(0.014, 0.02, rr) * (1.0 - smoothstep(0.02, 0.03, rr)));
  }
  // la junta, oscura, y el canto de la siguiente, que coge luz
  c *= mix(1.0, 0.28, tRay(s + 0.035, 0.07, fs));
  return c * (1.0 + 0.16 * tRay(s - 0.035, 0.06, fs));
}
void trackColor(inout vec3 col) {
  float k = floor(vT.z + 0.5), slat = uTk.x;
  vec2 p = vT.xy;
  vec3 c = uTE, glow = vec3(0.0);
  if (k < 0.5) {
    // la cinta: lo que corre
    float z = mod(p.y - uTs, ${TRACK_LOOP.toFixed(1)}), fz = fwidth(p.y);
    float W = uTk.w, ax = abs(p.x);
    c = tSlat(z / slat, fz / slat, vec2(p.x, z), slat, uTk.y);
    if (uTk.z > 0.5) c = mix(c, tHazard(vec2(p.x, z)) * mix(1.0, 0.28, tRay(z / slat + 0.035, 0.07, fz / slat)), smoothstep(W - 0.225, W - 0.215, ax));
    else c *= 1.0 - 0.45 * smoothstep(W - 0.1, W, ax);
    // las rayas de luz, embutidas en la cinta cada metro (las de siempre), y dos hileras a lo largo
    float in_ = 1.0 - smoothstep(W - 0.42, W - 0.4, ax), e = abs(fract(z + 0.5) - 0.5);
    float ray = tRay(z + 0.02, 0.04, fz) * in_, row = (1.0 - smoothstep(0.012, 0.012 + max(fwidth(p.x), 0.006), abs(ax - 0.55))) * (1.0 - tRay(z / slat + 0.2, 0.4, fz / slat));
    c *= 1.0 - 0.6 * max(ray, row * 0.8);
    glow = uTL * uTp * (max(ray, row * 0.7) + 0.2 * exp(-e / 0.07) * in_);
    // bajo cada farola, su sombra y su charco de luz
    vec2 l = vec2(ax - uTm.x, (fract((p.y - uTm.z) / uTm.y + 0.5) - 0.5) * uTm.y);
    float d = length(l);
    c *= 1.0 - 0.55 * (1.0 - smoothstep(0.08, 0.24, d));
    // (de noche, el charco se abre y alumbra: es la luz que hay)
    float dark = 1.0 - clamp(dot(uTg, vec3(0.34)), 0.0, 1.0);
    glow += uTL * uTp * (0.22 + 0.16 * dark) * exp(-d * d / (0.16 + 0.75 * dark));
    // la sombra de la compuerta al salir y la de la plataforma, que está encima
    c *= mix(0.45, 1.0, smoothstep(0.0, 0.9, p.y - uTm.w));
    c *= 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.14, max(ax - ${TRACK.padW.toFixed(2)}, abs(p.y) - ${TRACK.padD.toFixed(2)})));
  } else if (k < 1.5) {
    float z = mod(p.y - uTs * uTo, ${TRACK_LOOP.toFixed(1)});
    c = uTE * (0.92 + 0.16 * tNoise(vec2(p.x * 9.0, z * 1.7)));
    // (en el camino: largueros de 2,5 m, con su junta y sus dos tornillos)
    if (uTo > 0.5) c *= (1.0 + 0.22 * (tHash(vec2(floor(z / 2.5), 8.0)) - 0.5)) * mix(1.0, 0.3, tRay(z / 2.5 + 0.004, 0.008, fwidth(p.y) / 2.5));
  }
  else if (k < 2.5) c = uTE * 0.55;
  else if (k < 3.5) glow = uTL * uTp * 1.1 + vec3(0.12) * uTp;
  else if (k < 4.5) {
    // los remates por donde entra y sale la cinta: una chapa con su peine
    c = uTk.z > 0.5 ? tHazard(p) : uTE * 1.25 * (0.9 + 0.2 * tNoise(p * 5.0));
    float side = p.y < 0.0 ? p.y - (uTm.w + 0.02) : ${TRACK.to.toFixed(1)} - 0.02 - p.y; // (hacia la cinta)
    c *= mix(1.0, 0.25, tRay(p.x / 0.08, 0.4, fwidth(p.x) / 0.08) * smoothstep(-0.075, -0.07, side));
  } else if (k < 5.5) {
    // la plataforma quieta: del mismo suelo, con su marco y el aro donde te pones
    vec2 b = vec2(${TRACK.padW.toFixed(2)}, ${TRACK.padD.toFixed(2)}) - abs(p);
    float ed = min(b.x, b.y), r = length(p), fr = fwidth(r);
    c = tSlat(p.y / 0.2 + 0.5, fwidth(p.y) / 0.2, p, 0.2, uTk.y) * 1.08;
    c = mix(uTE * 1.35, c, smoothstep(0.07, 0.07 + max(fwidth(ed), 0.004), ed));
    c *= mix(1.0, 0.4, (1.0 - smoothstep(0.0, 0.008 + fwidth(ed), abs(ed - 0.072))));
    float ring = 1.0 - smoothstep(0.024, 0.024 + max(fr, 0.004), abs(r - 0.47));
    c = mix(c, vec3(0.04, 0.72, 0.52), ring * 0.95);
    glow = vec3(0.03, 0.6, 0.44) * (0.25 * ring + 0.12 * exp(-abs(r - 0.47) / 0.06) + 0.05 * (1.0 - smoothstep(0.3, 0.44, r)));
  } else c = uTE * 0.4;
  // (en la fiebre, el suelo enrojece; y lo que no es luz, tan claro como el día y con el tinte de la tormenta)
  c = mix(c, vec3(dot(c, vec3(0.45, 0.4, 0.15))) * vec3(1.9, 0.42, 0.3), uTf * 0.45);
  // (la pasarela está alumbrada: de noche oscurece, pero menos que el campo)
  col = c * uTd / 1.08 * uTi.rgb * mix(uTg, vec3(1.0), 0.22) + glow;
}
`;

/** El suelo: cada trozo, sus esquinas en el mundo y lo que es (x, z y qué, para su dibujo). */
function floorGeo(S: TrackSize): BufferGeometry {
  const pos: number[] = [], aT: number[] = [], W = S.half, { y, kerbW: kw, kerbH: kh, padW, padD, padY } = TRACK, lip = S.road ? 0 : TRACK.lip;
  const foot = S.road ? -ROAD.deep - 0.1 : 0; // (el camino, elevado: su canto llega hasta la hierba)
  const quad = (a: number[], b: number[], c: number[], d: number[], k: number): void => {
    for (const v of [a, b, c, a, c, d]) pos.push(v[0], v[1], v[2]), aT.push(v[0], v[2], k);
  };
  // (de cara arriba: en el orden que mira al cielo)
  const flat = (x0: number, x1: number, z0: number, z1: number, h: number, k: number): void => quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], k);
  const { z0, z1 } = S;
  // la cinta, partida por la plataforma en trozos (debajo de ella no se pinta dos veces)
  flat(-W, W, z0, -padD, y, K.cinta);
  flat(-W, -padW, -padD, padD, y, K.cinta);
  flat(padW, W, -padD, padD, y, K.cinta);
  flat(-W, W, padD, z1, y, K.cinta);
  for (const s of [-1, 1]) {
    // el bordillo: arriba, los dos lados y la tira de luz en el canto de dentro
    const xi = s * W, xo = s * (W + kw), xl = s * (W + 0.022), lo = Math.min(xl, xo), hi = Math.max(xl, xo);
    flat(lo, hi, z0 - lip, z1 + lip, kh, K.bordillo);
    flat(Math.min(xi, xl), Math.max(xi, xl), z0 - lip, z1 + lip, kh, K.luz);
    const inn = (x: number, a: number, b: number, dir: number, k: number): void => (dir > 0 ? quad([x, a, z1 + lip], [x, a, z0 - lip], [x, b, z0 - lip], [x, b, z1 + lip], k) : quad([x, a, z0 - lip], [x, a, z1 + lip], [x, b, z1 + lip], [x, b, z0 - lip], k));
    inn(xi, 0, kh - 0.022, -s, K.lado);
    inn(xi, kh - 0.022, kh, -s, K.luz);
    inn(xo, foot, kh, s, K.lado);
    // (las puntas)
    quad([lo - (s < 0 ? 0 : 0.022), 0, z1 + lip], [hi + (s < 0 ? 0.022 : 0), 0, z1 + lip], [hi + (s < 0 ? 0.022 : 0), kh, z1 + lip], [lo - (s < 0 ? 0 : 0.022), kh, z1 + lip], K.lado);
  }
  // los remates de los dos extremos (montan 2 cm sobre la cinta); el camino no los tiene: se pierde en la neblina
  if (!S.road) {
    flat(-W, W, z0 - lip, z0 + 0.1, y + 0.006, K.remate);
    flat(-W, W, z1 - 0.1, z1 + lip, y + 0.006, K.remate);
  }
  // la plataforma quieta y su canto
  flat(-padW, padW, -padD, padD, padY, K.plataforma);
  quad([-padW, 0, padD], [padW, 0, padD], [padW, padY, padD], [-padW, padY, padD], K.canto);
  quad([padW, 0, -padD], [-padW, 0, -padD], [-padW, padY, -padD], [padW, padY, -padD], K.canto);
  quad([padW, 0, padD], [padW, 0, -padD], [padW, padY, -padD], [padW, padY, padD], K.canto);
  quad([-padW, 0, -padD], [-padW, 0, padD], [-padW, padY, padD], [-padW, padY, -padD], K.canto);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aT', new BufferAttribute(new Float32Array(aT), 3));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- las farolas

/** El poste de foco (la fortaleza, el risco): recto, con su funda y un brazo hacia la pista con el foco debajo. */
function posteGeo(): { body: BufferGeometry; light: BufferGeometry } {
  const b = new Pieces()
    .box(0.2, 0.035, 0.2, [0, 0.018, 0], { part: 2, along: 'x' })
    .box(0.12, 0.3, 0.12, [0, 0.18, 0], { part: 3 })
    .box(0.07, 2.36, 0.07, [0, 1.2, 0], { part: 0, bevel: 0.008 })
    .box(0.42, 0.055, 0.06, [-0.17, 2.44, 0], { part: 1, rot: [0, 0, -0.38] })
    .box(0.34, 0.05, 0.13, [-0.45, 2.55, 0], { part: 2, along: 'x', bevel: 0.01 });
  const l = new Pieces().box(0.28, 0.018, 0.09, [-0.45, 2.518, 0]).box(0.012, 1.7, 0.028, [-0.041, 1.35, 0]);
  return { body: b.build(), light: l.build() };
}
/** El farol: un poste con su pie, el brazo con su puntal y el farol colgando de la cadena. */
function farolGeo(): { body: BufferGeometry; light: BufferGeometry } {
  const x = -0.33, b = new Pieces()
    .box(0.19, 0.1, 0.19, [0, 0.05, 0], { part: 3, bevel: 0.012 })
    .box(0.085, 2.62, 0.085, [0, 1.35, 0], { part: 0, bevel: 0.01 })
    .box(0.12, 0.035, 0.12, [0, 2.675, 0], { part: 2, along: 'x' })
    .box(0.5, 0.06, 0.06, [-0.19, 2.56, 0], { part: 1 })
    .box(0.3, 0.045, 0.045, [-0.13, 2.43, 0], { part: 1, rot: [0, 0, -0.75] })
    .box(0.014, 0.12, 0.014, [x, 2.47, 0], { part: 2 })
    .cyl(0.012, 0.105, 0.075, [x, 2.385, 0], { part: 2, seg: 4, rot: [0, Math.PI / 4, 0] })
    .box(0.135, 0.022, 0.135, [x, 2.1, 0], { part: 2, along: 'x' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.014, 0.25, 0.014, [x + sx * 0.056, 2.23, sz * 0.056], { part: 2 });
  const l = new Pieces().box(0.082, 0.215, 0.082, [x, 2.228, 0]);
  return { body: b.build(), light: l.build() };
}

/** Las columnas de luz de la fiebre: de cada farola, un haz rojo hacia el cielo, que se apaga al subir. Un plano por columna, de
 * pie y siempre de cara a ti. */
function columnas(uTL: { value: Color }): InstancedMesh {
  const g = new PlaneGeometry(0.95, 1);
  g.translate(0, 0.5, 0);
  const m = new InstancedMesh(g, new ShaderMaterial({
    uniforms: { uTL, uA: { value: 0 } },
    vertexShader: `varying vec3 vQ;
void main() {
  vQ = vec3(uv.x * 2.0 - 1.0, uv.y, 0.0);
  vec3 o = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, to = cameraPosition - o;
  vec2 r = normalize(vec2(to.z, -to.x) + vec2(1e-5, 0.0));
  vQ.z = smoothstep(1.2, 4.5, length(to.xz)); // (a tu lado, se apaga: no tapa nada)
  o += vec3(r.x * position.x, position.y * length(instanceMatrix[1].xyz), r.y * position.x);
  gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.0);
}`,
    fragmentShader: `uniform vec3 uTL; uniform float uA; varying vec3 vQ;
void main() {
  float x = vQ.x * vQ.x, up = pow(1.0 - vQ.y, 1.35) * smoothstep(0.0, 0.02, vQ.y), edge = 1.0 - smoothstep(0.55, 1.0, abs(vQ.x));
  gl_FragColor = vec4((uTL * 0.62 * exp(-x * 5.0) + (uTL + vec3(0.16, 0.1, 0.08)) * 0.7 * exp(-x * 60.0)) * edge * up * uA * vQ.z, 1.0);
}`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false, side: DoubleSide,
  }), MAX_LAMPS);
  m.name = 'lamp-column';
  m.frustumCulled = false;
  m.userData.noInk = true;
  return m;
}
/** Lo que miden: enteras y, del lado del marcador, cortas (que nunca lo tapen). */
const COLUMN = [9, 1.0] as const;

/** La baliza baja de acero: un bolardo con su funda y su aro de luz. */
function bolardoGeo(): { body: BufferGeometry; light: BufferGeometry } {
  const b = new Pieces()
    .box(0.2, 0.035, 0.2, [0, 0.018, 0], { part: 2, along: 'x' })
    .box(0.12, 0.3, 0.12, [0, 0.18, 0], { part: 3 })
    .box(0.085, 0.36, 0.085, [0, 0.45, 0], { part: 0, bevel: 0.008 })
    .box(0.13, 0.05, 0.13, [0, 0.755, 0], { part: 2, along: 'x', bevel: 0.01 });
  return { body: b.build(), light: new Pieces().box(0.105, 0.1, 0.105, [0, 0.68, 0]).build() };
}
/** La baliza baja de madera: un poste corto con el farol encima. */
function farolilloGeo(): { body: BufferGeometry; light: BufferGeometry } {
  const b = new Pieces()
    .box(0.19, 0.1, 0.19, [0, 0.05, 0], { part: 3, bevel: 0.012 })
    .box(0.085, 0.56, 0.085, [0, 0.37, 0], { part: 0, bevel: 0.01 })
    .box(0.15, 0.025, 0.15, [0, 0.662, 0], { part: 2, along: 'x' })
    .cyl(0.014, 0.115, 0.08, [0, 0.962, 0], { part: 2, seg: 4, rot: [0, Math.PI / 4, 0] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.014, 0.25, 0.014, [sx * 0.056, 0.798, sz * 0.056], { part: 2 });
  return { body: b.build(), light: new Pieces().box(0.082, 0.215, 0.082, [0, 0.795, 0]).build() };
}

export function createArcTrack(): ArcTrackParts {
  const grp = new Group();
  grp.name = 'arc-track';
  const own: Material[] = [];
  // el suelo
  const U = {
    uTA: { value: new Color() }, uTB: { value: new Color() }, uTE: { value: new Color() }, uTL: { value: new Color(0x3cf0c6) },
    uTk: { value: new Vector4(0.25, 0, 1, 1.75) }, uTm: { value: new Vector4(1.58, 2.4, 0, -10) },
    uTs: { value: 0 }, uTp: { value: 0.8 }, uTd: COMIC.uK, uTi: COMIC.uTint, uTg: COMIC.land.sun, uTf: { value: 0 }, uTo: { value: 0 },
  };
  const mat = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = FLOOR_VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vT = aT;');
    sh.fragmentShader = FLOOR_FRAG + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  trackColor(diffuseColor.rgb);');
  };
  mat.customProgramCacheKey = () => 'arc-track';
  own.push(mat);
  const floor = new Mesh(floorGeo(trackSize(11, 200)), mat);
  floor.name = 'arc-track-floor';
  floor.userData.noInk = true;
  grp.add(floor);
  // las farolas
  const lightMat = new MeshBasicMaterial({ color: 0x3cf0c6, toneMapped: false });
  own.push(lightMat);
  const inst = (geo: BufferGeometry, m: Material, name: string): InstancedMesh => {
    const i = new InstancedMesh(geo, m, MAX_LAMPS);
    i.name = name;
    i.frustumCulled = false;
    i.count = 0;
    grp.add(i);
    return i;
  };
  // (una malla por cada forma de farola, alta y baja: se enseñan las del sitio)
  const pair = (g: { body: BufferGeometry; light: BufferGeometry }): [InstancedMesh, InstancedMesh] => {
    const p: [InstancedMesh, InstancedMesh] = [inst(g.body, postMaterial(), 'lamp-body'), inst(g.light, lightMat, 'lamp-light')];
    p[1].userData.noInk = true;
    p[0].count = MAX_LAMPS; // (el contorno se prepara con todas)
    return p;
  };
  const sets = { poste: [pair(posteGeo()), pair(bolardoGeo())], farol: [pair(farolGeo()), pair(farolilloGeo())] };
  const cols = columnas(U.uTL);
  grp.add(cols);
  const M = new Matrix4(), Q = [new Quaternion(), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)], P = new Vector3(), Sc = new Vector3();
  let kind: ArcsLook['lamp'] = 'poste', key = '';
  const parts: ArcTrackParts = {
    grp, floor, U, lightMat, beamA: (cols.material as ShaderMaterial).uniforms.uA as { value: number }, size: trackSize(11, 200), own,
    layout(D, tiltW, road = false) {
      const k = `${road ? 'camino' : D}:${tiltW}`;
      if (k === key) return;
      key = k;
      const S = (parts.size = trackSize(D, tiltW, road));
      U.uTo.value = road ? 1 : 0;
      floor.geometry.dispose();
      floor.geometry = floorGeo(S);
      U.uTk.value.w = S.half;
      U.uTm.value.set(S.lampX, S.gap, S.z0 + 0.15, S.z0);
    },
    look(L) {
      U.uTA.value.setHex(L.a);
      U.uTB.value.setHex(L.b);
      U.uTE.value.setHex(L.edge);
      U.uTk.value.set(L.slat, L.belt, L.hazard ? 1 : 0, parts.size.half);
      kind = L.lamp;
      for (const n of ['poste', 'farol'] as const) for (const p of sets[n]) for (const m of p) m.visible = n === kind;
    },
    lamps(scroll, low = 0, show = true) {
      const S = parts.size, n = [0, 0];
      let nc = 0;
      U.uTm.value.x = show ? S.lampX : 99; // (su sombra y su charco de luz)
      for (let i = 0; show && i < S.lamps; i++) {
        const { z, up } = lampAt(i, scroll, S);
        for (let s = 0; s < 2; s++) {
          const k = low && low === (s ? -1 : 1) ? 1 : 0, set = sets[kind][k];
          M.compose(P.set(s ? -S.lampX : S.lampX, TRACK.y, z), Q[s], Sc.set(1, Math.max(0.001, up), 1));
          for (const m of set) m.setMatrixAt(n[k], M);
          n[k]++;
          cols.setMatrixAt(nc++, M.compose(P, Q[s], Sc.set(1, Math.max(0.001, up * COLUMN[k]), 1)));
        }
      }
      sets[kind].forEach((set, k) => {
        for (const m of set) {
          m.count = n[k];
          m.instanceMatrix.needsUpdate = true;
        }
      });
      cols.visible = parts.beamA.value > 0.01;
      cols.count = nc;
      cols.instanceMatrix.needsUpdate = true;
      U.uTm.value.z = S.z0 + 0.15 + (scroll % S.gap);
    },
  };
  parts.look(arcsLook('arena'));
  parts.layout(11, 200);
  parts.lamps(0);
  return parts;
}
