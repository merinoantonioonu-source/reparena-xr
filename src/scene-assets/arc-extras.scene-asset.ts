/**
 * Los obstáculos nuevos de los Arcos y el orbe (RepArena, src/71_arcs.js: ArcObs, MACE, ArcOrb), con lo del sitio (pedido del
 * usuario: «mejora el realismo de los escenarios de Arcos»; antes, el láser y las paredes flotaban sin nada que los sujetara y la
 * cadena de la maza eran aros sueltos):
 *  - el láser: un rayo rojo de pie entre dos carros que corren por los raíles del dintel y del suelo de su marco;
 *  - las paredes que se cierran: dos hojas rojas con franjas, casi opacas, que corren por los raíles de su marco, con el canto
 *    del hueco en verde (por ahí se pasa), del grosor de una puerta;
 *  - la maza: su pórtico con pies, y colgando de él, una cadena de eslabones enlazados y una bola de acero con doce pinchos;
 *  - el orbe dorado.
 * Los marcos son los de los arcos (arc.scene-asset.ts: madera, hierro o acero, según el sitio). Sin azar ni reloj: el juego los
 * mueve. Los materiales de luz son de cada uno (cambia con el peligro) y se reutilizan: nada se crea en plena ronda.
 */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DoubleSide, Group, IcosahedronGeometry, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RGBAFormat, ShaderMaterial, Sprite, SpriteMaterial, TorusGeometry, UnsignedByteType } from '@iwsdk/core';
import type { Material } from '@iwsdk/core';
import { feet, floorDecal, frameGeo, ownMaterial, stretch } from './arc.scene-asset.js';
import { Pieces } from './lib/pieces.js';

const redGlow = new MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false });

// el resplandor del láser (RepArena: TX.beam): blanco, brillante en el centro y transparente hacia los extremos, para
// teñirlo del color del material (rojo anaranjado)
function beamTex(): DataTexture {
  const n = 64, d = new Uint8Array(n * 4), stops: [number, number][] = [[0, 0], [0.42, 0.35], [0.5, 1], [0.58, 0.35], [1, 0]];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    let a = 0;
    for (let k = 0; k < stops.length - 1; k++) if (t >= stops[k][0] && t <= stops[k + 1][0]) a = stops[k][1] + ((stops[k + 1][1] - stops[k][1]) * (t - stops[k][0])) / (stops[k + 1][0] - stops[k][0]);
    d.set([255, 255, 255, Math.round(255 * a)], i * 4);
  }
  const t = new DataTexture(d, n, 1, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
const BEAM = beamTex();

const noInk = <T extends Mesh>(m: T): T => {
  m.userData.noInk = true;
  return m;
};
/** El marco de siempre con sus dos raíles (en el dintel y en el suelo), por los que corren el láser y las paredes. */
function railFrame(H: number, name: string): Group {
  const F = frameGeo(H), g = new Group(), rails = new Pieces();
  for (const y of [0.028, H - 0.03]) rails.box(2.1, 0.034, 0.07, [0, y, 0], { part: 2 });
  g.name = name;
  g.add(new Mesh(F.frame, ownMaterial()), noInk(new Mesh(F.lights, redGlow)), new Mesh(rails.build(), ownMaterial()));
  return g;
}

/** El láser: un rayo de pie entre sus dos carros (su grupo se mueve en x) y su marco. */
export interface LaserParts {
  grp: Group;
  beam: Group;
  mat: MeshBasicMaterial;
  coreMat: MeshBasicMaterial;
  floorMat: ShaderMaterial;
  own: Material[];
}
export function createLaser(H = 2.55): LaserParts {
  const grp = railFrame(H, 'laser'), beam = new Group(), y0 = 0.1, y1 = H - 0.1, len = y1 - y0;
  const mat = new MeshBasicMaterial({ map: BEAM, color: 0xff2a14, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide }), coreMat = new MeshBasicMaterial({ color: 0xffd0d0, toneMapped: false });
  const core = noInk(new Mesh(new CylinderGeometry(0.013, 0.013, len, 6), coreMat));
  core.position.y = (y0 + y1) / 2;
  beam.add(core);
  for (let i = 0; i < 2; i++) {
    const p = noInk(new Mesh(new PlaneGeometry(0.24, len), mat));
    p.position.y = (y0 + y1) / 2;
    p.rotation.y = (i * Math.PI) / 2;
    beam.add(p);
  }
  // los dos carros, con sus ruedas y su emisor
  const c = new Pieces();
  for (const [y, s] of [[0.065, 1], [H - 0.065, -1]]) {
    c.box(0.2, 0.05, 0.15, [0, y, 0], { part: 3, bevel: 0.01 });
    c.cyl(s > 0 ? 0.025 : 0.05, s > 0 ? 0.05 : 0.025, 0.05, [0, y + s * 0.05, 0], { part: 2, seg: 10 });
    for (const x of [-0.07, 0.07]) c.cyl(0.026, 0.026, 0.17, [x, y - s * 0.012, 0], { part: 2, seg: 8, rot: [Math.PI / 2, 0, 0] });
  }
  beam.add(new Mesh(c.build(), ownMaterial()));
  const floor = floorDecal(), floorMat = floor.material as ShaderMaterial;
  floorMat.uniforms.uG.value = 0;
  floorMat.uniforms.uP.value.w = 0.7;
  grp.add(beam, floor);
  return { grp, beam, mat, coreMat, floorMat, own: [mat, coreMat, floorMat] };
}

/** Las paredes: rojas casi opacas con franjas (RepArena: WALL_TEX; regla del usuario) y el canto del hueco en verde. `uX`,
 * dónde está el canto a ras de suelo; `uK`, lo que se inclina (m por m de alto); `uF`, hasta dónde llega el marco (lo que se
 * mete en el poste no se ve); `uE`, el ancho del canto verde (0: sin); `uA`, lo que tapa. */
function wallMaterial(edge: number, limit: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uX: { value: 0 }, uK: { value: 0 }, uF: { value: limit }, uE: { value: edge }, uA: { value: 0.9 } },
    vertexShader: 'uniform float uX; uniform float uK; varying vec2 vQ; varying float vX; varying float vN; void main(){ vec3 p = position; vQ = p.xy; vN = abs(normal.x); p.x += uX - uK * p.y; vX = p.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: `uniform float uF; uniform float uE; uniform float uA; varying vec2 vQ; varying float vX; varying float vN;
void main(){
  if (abs(vX) > uF) discard;
  float f = (vQ.x + vQ.y) / 0.32, w = max(fwidth(f), 1e-4), s = abs(fract(f) - 0.5) * 2.0, st = smoothstep(0.5 - w, 0.5 + w, s);
  vec3 c = mix(vec3(0.098, 0.016, 0.04), vec3(0.82, 0.08, 0.17), st) * (0.86 + 0.2 * smoothstep(0.0, 2.4, vQ.y));
  float e = min(vQ.y - 0.04, 2.47 - vQ.y);
  c *= mix(0.45, 1.0, smoothstep(0.03, 0.05, e));
  float a = 0.94 * uA, x = abs(vQ.x);
  if (uE > 0.0) {
    c += vec3(0.02, 0.3, 0.22) * exp(-max(0.0, x - uE) / 0.05);
    float g = max(step(0.5, vN), 1.0 - smoothstep(uE, uE + max(fwidth(vQ.x), 0.002), x));
    c = mix(c, vec3(0.24, 0.94, 0.78), g);
    a = mix(a, 1.0, g);
  }
  gl_FragColor = vec4(c, a);
}`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
}
/** Las dos paredes (su material dice dónde está cada una: `uX`, `uK`) y su marco. */
export interface WallsParts {
  grp: Group;
  mats: [ShaderMaterial, ShaderMaterial];
  floorMat: ShaderMaterial;
  own: Material[];
}
const WALL_HW = 1.1, WALL_D = 0.05;
export function createWalls(H = 2.55): WallsParts {
  const grp = railFrame(H, 'walls'), dx = 1.1 * (WALL_HW - 1), limit = 1.1 * WALL_HW - 0.05;
  for (const c of grp.children) stretch((c as Mesh).geometry, dx, 0, 99);
  const mk = (s: number): ShaderMaterial => {
    const m = wallMaterial(0.045, limit), g = new BoxGeometry(2.6, H - 0.12, WALL_D);
    g.translate(s * 1.3, H / 2, 0);
    const pl = noInk(new Mesh(g, m));
    pl.frustumCulled = false; // (la mueve su sombreador)
    grp.add(pl);
    return m;
  };
  const a = mk(-1), b = mk(1), floor = floorDecal(), floorMat = floor.material as ShaderMaterial;
  floorMat.uniforms.uW.value = 1.1 * WALL_HW;
  floorMat.uniforms.uG.value = 0.12;
  grp.add(floor);
  return { grp, mats: [a, b], floorMat, own: [a, b, floorMat] };
}
/** Coloca las dos paredes: el canto de cada una a ras de suelo (x) y lo que se inclinan (rad). */
export function setWalls(W: WallsParts, left: number, right: number, ang = 0): void {
  W.mats[0].uniforms.uX.value = left;
  W.mats[1].uniforms.uX.value = right;
  W.mats[0].uniforms.uK.value = W.mats[1].uniforms.uK.value = Math.tan(ang);
}
/** Una base de la misma reja (sin canto verde) de w × h, con los pies en el suelo (la del oblicuo de los abdominales). */
export function createSill(w: number, h: number): { mesh: Mesh; mat: ShaderMaterial } {
  const mat = wallMaterial(0, 99), g = new PlaneGeometry(w, h);
  g.translate(0, h / 2, 0);
  return { mesh: noInk(new Mesh(g, mat)), mat };
}

/** La maza: el pórtico y, colgando de `arm`, la cadena y la bola (`ball`) con su halo (`glow`). */
export interface MaceParts {
  grp: Group;
  frame: BufferGeometry;
  arm: Group;
  ball: Group;
  glow: Sprite;
  glowMat: SpriteMaterial;
  floorMat: ShaderMaterial;
  L: number;
  own: Material[];
}
/** Un resplandor redondo que se difumina hacia fuera (RepArena: glowSprite): sin bordes, para que no se vea un plano. */
let GLOW_TEX: DataTexture | null = null;
export function roundGlowTex(): DataTexture {
  if (GLOW_TEX) return GLOW_TEX;
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.min(1, Math.hypot((x + 0.5) / n - 0.5, (y + 0.5) / n - 0.5) * 2);
    d.set([255, 255, 255, Math.round(255 * Math.pow(1 - r, 2))], (y * n + x) * 4);
  }
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return (GLOW_TEX = t);
}
const MACE_PIV = 3.4, BALL = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.6, roughness: 0.35 });
let ballGeo: BufferGeometry | null = null;
/** La bola con sus doce pinchos, repartidos por la esfera (la espiral de Fibonacci: sin azar). Compartida. */
function maceBall(): BufferGeometry {
  if (ballGeo) return ballGeo;
  const b = new Pieces(), core = new IcosahedronGeometry(0.16, 1).toNonIndexed();
  core.computeVertexNormals(); // (cada cara, plana: acero forjado)
  b.add(core, [0, 0, 0], { part: 0 });
  for (let i = 0; i < 12; i++) {
    const k = (i + 0.5) / 12, th = Math.acos(1 - 2 * k), ph = i * 2.399963, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)] as const;
    // (de pie sobre la bola, hacia fuera)
    b.cyl(0, 0.034, 0.15, [n[0] * 0.21, n[1] * 0.21, n[2] * 0.21], { part: 1, seg: 6, rot: [Math.atan2(Math.hypot(n[0], n[2]), n[1]), 0, 0], yaw: Math.atan2(n[0], n[2]) });
  }
  const g = b.build(), P = g.attributes.aPart, c = new Float32Array(P.count * 3), A = new Color(0x4a4658), B = new Color(0xcdd2dc);
  for (let i = 0; i < P.count; i++) {
    const q = P.getX(i) ? B : A;
    c.set([q.r, q.g, q.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return (ballGeo = g);
}
const chains = new Map<number, BufferGeometry>();
/** Una cadena de `len` m hacia abajo: eslabones alargados, cada uno metido en el anterior y girado un cuarto de vuelta. */
function chain(len: number): BufferGeometry {
  const key = Math.round(len * 100), have = chains.get(key);
  if (have) return have;
  const r = 0.03, t = 0.0105, k = 1.7, n = Math.max(2, Math.round(len / (2 * r * k - 2 * t))), step = len / n, b = new Pieces();
  for (let i = 0; i < n; i++) {
    const l = new TorusGeometry(r, t, 5, 9);
    l.scale(1, (step + 2 * t) / (2 * r), 1);
    l.computeVertexNormals();
    b.add(l, [0, -(i + 0.5) * step, 0], { part: 2, yaw: i % 2 ? Math.PI / 2 : 0 });
  }
  const g = b.build();
  chains.set(key, g);
  return g;
}
export function createMace(piv: number, L: number): MaceParts {
  const grp = new Group(), arm = new Group(), ball = new Group(), b = new Pieces();
  grp.name = 'mace';
  for (const s of [-1, 1]) {
    b.box(0.1, MACE_PIV, 0.14, [s * 1.2, 0.05 + MACE_PIV / 2, 0], { part: 0, bevel: 0.012 });
    b.box(0.128, 0.36, 0.168, [s * 1.2, 0.66, 0], { part: 3 });
    b.box(0.05, 0.62, 0.07, [s * 0.99, MACE_PIV - 0.17, 0], { part: 1, rot: [0, 0, s * 0.785] });
    feet(b, s * 1.2);
  }
  b.box(2.66, 0.15, 0.17, [0, MACE_PIV + 0.11, 0], { part: 1, bevel: 0.014 });
  b.box(0.16, 0.1, 0.13, [0, MACE_PIV, 0], { part: 2, bevel: 0.012 });
  const frame = b.build();
  grp.add(new Mesh(frame, ownMaterial()));
  arm.position.y = piv;
  arm.add(new Mesh(chain(L - 0.15), ownMaterial()));
  ball.position.y = -L;
  ball.add(new Mesh(maceBall(), BALL));
  arm.add(ball);
  // el resplandor rojo de la bola (con el peligro, más fuerte): redondo y difuminado, siempre de cara a ti (antes, un cuadrado
  // de color liso, que en las gafas se veía como un plano alrededor de la bola)
  const glowMat = new SpriteMaterial({ map: roundGlowTex(), color: 0xff2a14, transparent: true, opacity: 0.25, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  const glow = new Sprite(glowMat);
  glow.userData.noInk = true;
  glow.scale.setScalar(0.75);
  ball.add(glow);
  const floor = floorDecal(), floorMat = floor.material as ShaderMaterial;
  floorMat.uniforms.uW.value = 1.2;
  floorMat.uniforms.uG.value = 0;
  floorMat.uniforms.uP.value.z = 0.5;
  grp.add(arm, floor);
  const M: MaceParts = { grp, frame, arm, ball, glow, glowMat, floorMat, L, own: [glowMat, floorMat] };
  shapeMace(M, piv);
  return M;
}
/** Le da su altura (lo alto del pórtico, de donde cuelga). */
export function shapeMace(M: MaceParts, piv: number): void {
  stretch(M.frame, 0, piv - MACE_PIV, 1.6);
  M.arm.position.y = piv;
}

/** El orbe: un octaedro dorado con un núcleo claro y dos aros que giran. */
export interface OrbParts {
  grp: Group;
  rings: [Mesh, Mesh];
  ringMat: MeshBasicMaterial;
  ring2Mat: MeshBasicMaterial;
  bodyMat: MeshStandardMaterial;
  /** La gema (gira sobre sí misma) y su halo de luz detrás. */
  gem: Mesh;
  halo: Sprite;
  haloMat: SpriteMaterial;
  own: Material[];
}

/** El halo de los orbes: un resplandor suave dibujado una vez (compartido por todos). */
let ORB_HALO: DataTexture | null = null;
function orbHaloTex(): DataTexture {
  if (ORB_HALO) return ORB_HALO;
  const N = 64, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N - 0.5, y = (j + 0.5) / N - 0.5, r = Math.sqrt(x * x + y * y) * 2;
      // (un núcleo brillante y una corona que se desvanece, con cuatro rayos finos: un destello de joya)
      const ray = Math.max(0, 1 - Math.min(Math.abs(x), Math.abs(y)) * 40) * Math.max(0, 1 - r);
      const a = Math.min(1, Math.pow(Math.max(0, 1 - r), 2.2) + 0.6 * ray);
      d.set([255, 255, 255, Math.round(255 * a)], (j * N + i) * 4);
    }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return (ORB_HALO = t);
}

/** La talla de la gema: cada cara con su tono (claras, medias y oscuras, siempre igual): así se ven las facetas aunque la luz
 * de cómic las aplane. Hecha una vez y compartida. */
let GEM_GEO: BufferGeometry | null = null;
function gemGeo(): BufferGeometry {
  if (GEM_GEO) return GEM_GEO;
  const g = new IcosahedronGeometry(0.095, 1).toNonIndexed(), n = g.attributes.position.count, c = new Float32Array(n * 3);
  const tones = [1, 0.78, 0.92, 0.62, 1, 0.85];
  for (let f = 0; f < n / 3; f++) {
    const k = tones[(f * 7) % tones.length];
    for (let v = 0; v < 3; v++) c.set([k, k * 0.97, k * 0.9], (f * 3 + v) * 3);
  }
  g.setAttribute('color', new BufferAttribute(c, 3));
  return (GEM_GEO = g);
}

/**
 * El orbe (pedido del usuario: «más atractivos, más relieve, más sombreado»): una gema dorada tallada (80 caras, con poca luz
 * propia para que el sombreado de cómic le dé relieve y claroscuro) que gira sobre sí misma, con un núcleo de luz, un halo
 * con destello detrás y sus dos aros.
 */
export function createOrb(): OrbParts {
  const grp = new Group();
  grp.name = 'orb';
  const bodyMat = new MeshStandardMaterial({ color: 0xffcf5a, emissive: 0xffb02a, emissiveIntensity: 0.16, metalness: 0.45, roughness: 0.22, flatShading: true, vertexColors: true });
  const gem = new Mesh(gemGeo(), bodyMat);
  // (las caras de la talla, más marcadas: estirada un poco en vertical, como una gema)
  gem.scale.set(1, 1.18, 1);
  const core = noInk(new Mesh(new IcosahedronGeometry(0.04, 1), new MeshBasicMaterial({ color: 0xfffbe6, toneMapped: false })));
  core.position.z = 0.0;
  const ringMat = new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring2Mat = new MeshBasicMaterial({ color: 0x7ff7e0, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const r1 = noInk(new Mesh(new TorusGeometry(0.15, 0.008, 6, 36), ringMat)), r2 = noInk(new Mesh(new TorusGeometry(0.15, 0.008, 6, 36), ring2Mat));
  const haloMat = new SpriteMaterial({ map: orbHaloTex(), color: 0xffc04a, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const halo = new Sprite(haloMat);
  halo.scale.setScalar(0.42);
  halo.renderOrder = -1;
  halo.userData.noInk = true;
  grp.add(halo, gem, core, r1, r2);
  return { grp, rings: [r1, r2], ringMat, ring2Mat, bodyMat, gem, halo, haloMat, own: [bodyMat, ringMat, ring2Mat, haloMat, core.material as Material] };
}
