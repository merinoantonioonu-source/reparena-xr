/**
 * El arco de energía de los Arcos (RepArena, src/40_models.js: arcFrame, makeArcObj, makeSawObj), con lo del sitio (pedido del
 * usuario: «mejora el realismo de los escenarios de Arcos»): un marco de verdad —dos postes con su funda, su dintel, sus
 * escuadras y sus pies con ruedas, de acero, madera o hierro como la compuerta del sitio— con una barra de luz roja que va a una
 * altura (barY), inclinada (tilt) y más o menos ancha (hw: media separación entre los extremos; 1 = 2 m), que sale de los
 * emisores de sus extremos, y una cortina de energía por encima de la barra. La valla baja (jump) es otra cosa: dos postes
 * bajos, una hoja con tres sierras dentadas que giran y la cortina hasta el suelo. Debajo, en el suelo, su sombra y su luz.
 *  - Cada arco son pocas mallas (cada una junta sus piezas: `Pieces`) y se reutiliza: `shapeArc` le da otra altura, otra
 *    inclinación y otro ancho estirándolo por el medio (los grosores no cambian), sin crear nada en plena ronda.
 *  - Los materiales del marco son compartidos: cambiar de sitio (`setArcsLook`) solo cambia sus colores y su dibujo.
 * Sin azar ni reloj (el chisporroteo lo pone el juego con las líneas `lines`). Sin texturas de lienzo.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DataTexture, DoubleSide, ExtrudeGeometry, Group, Line, LineBasicMaterial, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RedFormat, RGBAFormat, ShaderMaterial, Shape, UnsignedByteType, Vector4 } from '@iwsdk/core';
import type { Material, Object3D } from '@iwsdk/core';
import { ARC_PARTS, ARCS_LOOKS, type ArcsLook } from '../modes/arcs/track-look.js';
import { fieldMesh } from '../modes/arcs/wall-looks.js';
import { Pieces } from './lib/pieces.js';
import { wearOwn } from './lib/wear.js';
import { asLand } from '../style/daylight.js';

// ---------------------------------------------------------------- los materiales

/** Lo que visten los marcos y las farolas (cada parte, `ARC_PARTS`: su color lineal y su dibujo). Lo pone `setArcsLook`. */
const SKIN = ARC_PARTS.map(() => new Vector4(1, 1, 1, 0));
const newOwn = (): MeshStandardMaterial => wearOwn(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.15 }), 0.8, SKIN);
let own: MeshStandardMaterial | null = null, post: MeshStandardMaterial | null = null;
/** El material de los marcos y los demás obstáculos: uno para todos. */
export function ownMaterial(): MeshStandardMaterial {
  return (own ??= newOwn());
}
/** El de las farolas: el mismo, pero de paisaje (con la luz de la hora; los obstáculos se leen siempre igual de bien). */
export function postMaterial(): MeshStandardMaterial {
  return (post ??= asLand(newOwn()));
}
/** Viste los arcos, las farolas y los obstáculos con lo del sitio (src/modes/arcs/track-look.ts). */
export function setArcsLook(L: ArcsLook): void {
  const c = new Color();
  L.skin.forEach(([hex, pat], i) => {
    c.setHex(hex);
    SKIN[i]?.set(c.r, c.g, c.b, pat);
  });
}
setArcsLook(ARCS_LOOKS.arena);

/** Un degradado de luz de una línea (más claro en el centro): la luz de la barra. */
function beamTex(): DataTexture {
  const n = 64, d = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, k = Math.max(0, 1 - Math.abs(u - 0.5) * 2); // 0 en los bordes, 1 en medio
    d[i] = Math.round(255 * (0.35 * k + 0.65 * Math.pow(k, 4)));
  }
  const t = new DataTexture(d, 1, n, RedFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Un destello: el centro vivo, una corona suave y cuatro rayos finos (las chispas de los extremos). */
function glintTex(): DataTexture {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n - 0.5, y = (j + 0.5) / n - 0.5, r = Math.min(1, Math.hypot(x, y) * 2), ray = Math.max(0, 1 - Math.min(Math.abs(x), Math.abs(y)) * 30) * Math.max(0, 1 - r);
      d.set([255, 255, 255, Math.round(255 * Math.min(1, Math.pow(1 - r, 3) + 0.7 * ray * ray))], (j * n + i) * 4);
    }
  const t = new DataTexture(d, n, n, RGBAFormat, UnsignedByteType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
const BEAM = beamTex(), GLINT = glintTex();
const redGlow = new MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false });
const zapMat = new LineBasicMaterial({ color: 0xffd0c8, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
const sparkMat = new MeshBasicMaterial({ map: GLINT, color: 0xffb890, transparent: true, opacity: 1, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide });

/** El reloj de lo que se mueve en los sombreadores de los arcos (la cortina): lo pone el juego. */
export const ARC_CLOCK = { value: 0 };
/** La cortina de energía de los arcos rectos y de las vallas: roja, más viva junto a la barra, con unas líneas que la recorren.
 * `uA`, lo que se ve (con el peligro, late). Sus `uv`: x, en metros; y, de 0 (en la barra) a 1. */
function curtainMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uA: { value: 0.18 }, uT: ARC_CLOCK },
    vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uA; uniform float uT; varying vec2 vU; varying float vY;
void main(){
  float near = exp(-vU.y * 3.2), line = 0.5 + 0.5 * sin(vY * 46.0 - uT * 7.0), wave = 0.5 + 0.5 * sin(vY * 5.0 + vU.x * 1.7 - uT * 2.6);
  float a = uA * (0.62 + 1.1 * near + 0.24 * line * line * line + 0.3 * wave * near);
  gl_FragColor = vec4(vec3(1.0, 0.13, 0.07) * a, 1.0);
}`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false,
  });
}
/** Lo que un arco hace en el suelo: la sombra de sus pies y la de su barra, y la luz roja que cae de ella (`uG`: con el peligro,
 * más). Se pinta una vez: oscurece (alfa) y, encima, suma la luz. `uW`: medio ancho entre los postes (m); `uP`: una mancha
 * redonda (x, z, sombra, luz): la del rayo del láser o la de la bola de la maza. */
export function floorMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uG: { value: 0.3 }, uS: { value: 1 }, uW: { value: 1.1 }, uC: { value: new Color(1.0, 0.1, 0.05) }, uP: { value: new Vector4(0, 0, 0, 0) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uG; uniform float uS; uniform float uW; uniform vec3 uC; uniform vec4 uP; varying vec2 vP;
void main(){
  float ax = abs(vP.x), foot = length(vec2((ax - uW) * 1.35, vP.y * 0.9)), in_ = 1.0 - smoothstep(uW - 0.1, uW + 0.25, ax);
  float sh = 0.62 * (1.0 - smoothstep(0.08, 0.34, foot)) + 0.2 * exp(-vP.y * vP.y / 0.02) * in_;
  float li = exp(-vP.y * vP.y / 0.09) * in_, r = length(vP - uP.xy);
  sh += uP.z * (1.0 - smoothstep(0.05, 0.3, r));
  gl_FragColor = vec4(uC * (li * uG + uP.w * exp(-r * r / 0.05)), min(0.7, sh) * uS);
}`,
    transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

// ---------------------------------------------------------------- las formas

/** Una malla que se estira por el medio: lo de la derecha se corre `dx`, lo de la izquierda, `−dx`, y lo que está por encima
 * de `cut`, `dy` hacia arriba: los postes y los remates no engordan. Sus puntos de siempre se guardan la primera vez. */
export function stretch(g: BufferGeometry, dx: number, dy: number, cut = 0.5): void {
  const p = g.attributes.position as BufferAttribute, S = (g.userData.st ??= { base: new Float32Array(p.array as Float32Array), x: 0, y: 0 }) as { base: Float32Array; x: number; y: number };
  if (Math.abs(S.x - dx) < 1e-5 && Math.abs(S.y - dy) < 1e-5) return;
  S.x = dx;
  S.y = dy;
  for (let i = 0; i < p.count; i++) {
    const x = S.base[i * 3], y = S.base[i * 3 + 1];
    p.setXY(i, x + (x > 1e-4 ? dx : x < -1e-4 ? -dx : 0), y + (y > cut ? dy : 0));
  }
  p.needsUpdate = true;
  g.computeBoundingSphere();
}

/** Los pies de un poste en x: la placa, las dos ruedas y los dos puntales (`k`: su alto; en la valla, más bajos). */
export function feet(b: Pieces, x: number, k = 1): Pieces {
  b.box(0.2, 0.05, 0.44, [x, 0.075, 0], { part: 2, along: 'z', bevel: 0.01 });
  for (const s of [-1, 1]) {
    b.cyl(0.05, 0.05, 0.05, [x, 0.05, s * 0.16], { part: 2, seg: 10, rot: [0, 0, Math.PI / 2] });
    b.box(0.03, 0.34 * k, 0.04, [x, 0.08 + 0.14 * k, s * (0.08 + 0.045 * k)], { part: 2, rot: [s * -0.55, 0, 0] });
  }
  return b;
}
/** El marco de un arco (con hw 1): los postes con su funda, el dintel, las escuadras y los pies; y sus líneas de luz. */
export function frameGeo(H: number): { frame: BufferGeometry; lights: BufferGeometry } {
  const b = new Pieces(), l = new Pieces();
  for (const s of [-1, 1]) {
    b.box(0.1, H - 0.05, 0.14, [s * 1.1, 0.05 + (H - 0.05) / 2, 0], { part: 0, bevel: 0.012 });
    b.box(0.128, 0.36, 0.168, [s * 1.1, 0.66, 0], { part: 3 });
    b.box(0.03, 0.34, 0.09, [s * 1.01, H - 0.1, 0], { part: 2, rot: [0, 0, s * 0.785] });
    l.box(0.014, H - 0.5, 0.03, [s * 1.044, H / 2 + 0.1, 0]);
    feet(b, s * 1.1);
  }
  b.box(2.36, 0.12, 0.17, [0, H + 0.055, 0], { part: 1, bevel: 0.014 });
  l.box(2.0, 0.014, 0.03, [0, H - 0.008, 0]);
  return { frame: b.build(), lights: l.build() };
}
/** El de la valla baja: dos postes bajos con su tapa y sus pies. */
function hurdleGeo(top: number): { frame: BufferGeometry; lights: BufferGeometry } {
  const b = new Pieces(), l = new Pieces();
  for (const s of [-1, 1]) {
    b.box(0.1, top - 0.05, 0.14, [s * 1.1, 0.05 + (top - 0.05) / 2, 0], { part: 0, bevel: 0.012 });
    b.box(0.13, 0.04, 0.17, [s * 1.1, top, 0], { part: 3 });
    l.box(0.014, 0.08, 0.03, [s * 1.044, top - 0.07, 0]);
    feet(b, s * 1.1, 0.45);
  }
  return { frame: b.build(), lights: l.build() };
}
/** Los emisores de los extremos de la barra (y, en la valla, la hoja que une las sierras). */
function endsGeo(jump: boolean): BufferGeometry {
  const b = new Pieces();
  for (const s of [-1, 1]) {
    b.box(0.09, 0.13, 0.2, [s * 1.0, 0, 0], { part: 2, bevel: 0.01 });
    if (!jump) b.cyl(0.03, 0.05, 0.08, [s * 0.92, 0, 0], { part: 2, seg: 8, rot: [0, 0, s * Math.PI / 2] });
  }
  if (jump) b.box(1.92, 0.045, 0.028, [0, 0, -0.012], { part: 2 });
  return b.build();
}
/** Las láminas de luz de la barra, cruzadas (de cualquier lado se ve una), juntas. */
function glowGeo(jump: boolean): BufferGeometry {
  const n = jump ? 2 : 3, h = jump ? 0.2 : 0.26, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * (jump ? Math.PI / 2 : Math.PI / 3), c = Math.cos(a) * h / 2, s = Math.sin(a) * h / 2, k = i * 4;
    pos.push(-1.0, c, s, 1.0, c, s, -1.0, -c, -s, 1.0, -c, -s);
    uv.push(0, 1, 1, 1, 0, 0, 1, 0);
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}
let saw: BufferGeometry | null = null;
/** Una sierra de disco con sus dientes, tumbada (gira sobre su eje y). Compartida. */
export function sawGeo(): BufferGeometry {
  if (saw) return saw;
  const s = new Shape(), n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 0.82) / n) * Math.PI * 2;
    if (i) s.lineTo(Math.cos(a) * 0.118, Math.sin(a) * 0.118);
    else s.moveTo(Math.cos(a) * 0.118, Math.sin(a) * 0.118);
    s.lineTo(Math.cos(b) * 0.146, Math.sin(b) * 0.146);
  }
  s.closePath();
  const disc = new ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, steps: 1 });
  disc.translate(0, 0, -0.006);
  disc.rotateX(-Math.PI / 2);
  return (saw = new Pieces().add(disc, [0, 0, 0], { part: 2, along: 'x' }).cyl(0.03, 0.03, 0.03, [0, 0, 0], { part: 3, seg: 8 }).build());
}
/** Una lámina de cuatro esquinas (en metros), que se reescribe al reutilizarla: [arriba izq., arriba der., abajo izq., abajo der.]. */
export function quadGeo(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(8), 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
}
export function setQuad(g: BufferGeometry, pts: readonly number[], uv?: readonly number[]): void {
  const p = g.attributes.position as BufferAttribute, u = g.attributes.uv as BufferAttribute;
  for (let i = 0; i < 4; i++) {
    p.setXYZ(i, pts[i * 2], pts[i * 2 + 1], 0);
    if (uv) u.setXY(i, uv[i * 2], uv[i * 2 + 1]);
  }
  p.needsUpdate = true;
  if (uv) u.needsUpdate = true;
  g.computeBoundingSphere();
}

const lineObj = (): Line => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(26 * 3), 3));
  const l = new Line(g, zapMat);
  l.frustumCulled = false;
  l.userData.noInk = true;
  return l;
};
const noInk = <M extends Mesh>(m: M): M => {
  m.userData.noInk = true;
  return m;
};
let floorPlane: PlaneGeometry | null = null, sparkGeo: PlaneGeometry | null = null;
/** El dibujo del suelo de un obstáculo (su sombra y su luz), a ras de la pasarela y por encima de la plataforma. */
export function floorDecal(): Mesh {
  if (!floorPlane) {
    floorPlane = new PlaneGeometry(4.4, 1.5);
    floorPlane.rotateX(-Math.PI / 2);
  }
  const m = noInk(new Mesh(floorPlane, floorMaterial()));
  m.name = 'arc-floor';
  m.position.y = 0.026;
  m.renderOrder = -1;
  return m;
}

// ---------------------------------------------------------------- el arco

/** Lo que el juego mueve de un arco (cada uno, con sus propios materiales de luz: cambian con el peligro). */
export interface ArcParts {
  grp: Group;
  jump: boolean;
  bar: Group;
  coreMat: MeshBasicMaterial;
  glowMat: MeshBasicMaterial;
  /** La cortina de energía (`uA`, lo que se ve) y su material, para volver a ponérselo (los inclinados llevan el campo de
   * fuerza: src/modes/arcs/wall-looks.ts). */
  curtain: Mesh;
  curtainMat: ShaderMaterial;
  /** Los dos rayitos que chisporrotean a lo largo de la barra (26 puntos cada uno). */
  lines: Line[];
  /** Los extremos de la barra (chispas) y las sierras que giran (solo en la valla). */
  ends: Mesh[];
  saws: Object3D[];
  /** Su sombra y su luz en el suelo (`uG`). */
  floor: Mesh;
  floorMat: ShaderMaterial;
  /** Lo que se estira al cambiar de ancho o de alto (lo mueve `shapeArc`). */
  frames: BufferGeometry[];
  bars: BufferGeometry[];
  barY: number;
  H: number;
  hw: number;
  own: Material[];
}

const HURDLE_Y = 0.14, SAW_X = [-0.62, 0, 0.62];

/** El arco: barY (altura de la barra), H (altura del marco), tilt (inclinación, rad), jump (la valla baja con sierras) y hw. */
export function createArc(barY = 1.4, H = 2.55, tilt = 0, jump = false, hw = 1): ArcParts {
  const grp = new Group(), bar = new Group();
  grp.name = jump ? 'arc-hurdle' : 'arc';
  const coreMat = new MeshBasicMaterial({ color: 0xffb0a0, toneMapped: false });
  const glowMat = new MeshBasicMaterial({ map: BEAM, color: 0xff2a14, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, side: DoubleSide });
  const curtainMat = curtainMaterial();
  // el marco (y sus líneas de luz)
  const F = jump ? hurdleGeo(HURDLE_Y + 0.12) : frameGeo(H), frame = new Mesh(F.frame, ownMaterial()), lights = noInk(new Mesh(F.lights, redGlow));
  frame.name = 'arc-frame';
  grp.add(frame, lights);
  // la barra (en su grupo: se inclina entera): los emisores, el núcleo, su luz, las chispas y los rayitos
  const cg = new CylinderGeometry(0.02, 0.02, 1.9, 8);
  cg.rotateZ(Math.PI / 2);
  const ends = new Mesh(endsGeo(jump), ownMaterial()), core = noInk(new Mesh(cg, coreMat)), glow = noInk(new Mesh(glowGeo(jump), glowMat));
  bar.add(ends, core, glow);
  sparkGeo ??= new PlaneGeometry(1, 1);
  const sparks: Mesh[] = [], saws: Object3D[] = [];
  for (const s of [-1, 1]) {
    const k = noInk(new Mesh(sparkGeo, sparkMat));
    k.scale.setScalar(0.34);
    k.userData.sg = s;
    bar.add(k);
    sparks.push(k);
  }
  if (jump) for (const x of SAW_X) {
    const d = new Mesh(sawGeo(), ownMaterial());
    d.rotation.x = Math.PI / 2;
    d.position.set(x, 0, 0.014);
    bar.add(d);
    saws.push(d);
  }
  const lines = [lineObj(), lineObj()];
  bar.add(...lines);
  const curtain = fieldMesh(new Mesh(quadGeo(), curtainMat)), floor = floorDecal();
  curtain.frustumCulled = false;
  grp.add(bar, curtain, floor);
  const P: ArcParts = { grp, jump, bar, coreMat, glowMat, curtain, curtainMat, lines, ends: sparks, saws, floor, floorMat: floor.material as ShaderMaterial, frames: [F.frame, F.lights], bars: [ends.geometry, cg, glow.geometry], barY, H, hw: 1, own: [coreMat, glowMat, curtainMat, floor.material as Material] };
  shapeArc(P, barY, tilt, hw);
  return P;
}

/** Le da a un arco (nuevo o reutilizado) su altura, su inclinación y su ancho. Con `spin` (la rueda), la barra ya la gira el
 * juego y va sin cortina (no la sigue). */
export function shapeArc(P: ArcParts, barY: number, tilt: number, hw: number, spin = false): void {
  const { H, jump } = P, dx = 1.1 * (hw - 1), dy = jump ? barY - HURDLE_Y : 0;
  P.barY = barY;
  P.hw = hw;
  for (const g of P.frames) stretch(g, dx, dy, jump ? 0.17 : 99);
  for (const g of P.bars) stretch(g, dx, 0, 99); // (los emisores, siempre pegados a los postes)
  P.bar.position.y = barY;
  P.bar.rotation.set(0, 0, tilt);
  for (const s of P.ends) s.position.set((s.userData.sg as number) * (0.95 + dx), 0, 0.02);
  P.saws.forEach((s, i) => {
    s.position.x = SAW_X[i] * hw;
    s.rotation.set(Math.PI / 2, 0, 0);
    s.scale.set(1, 1, 1);
  });
  for (const l of P.lines) l.scale.x = hw * 0.95;
  // la cortina de energía: por encima de la barra, siguiéndola; en la valla, por debajo, hasta el suelo
  const w = hw, m = Math.tan(tilt) * w;
  P.curtain.visible = !spin;
  P.curtain.material = P.curtainMat;
  if (jump) setQuad(P.curtain.geometry, [-w, barY - 0.01, w, barY - 0.01, -w, 0.012, w, 0.012], [-w, 0, w, 0, -w, 1, w, 1]);
  else {
    const lo = (y: number): number => Math.min(H - 0.03, Math.max(0.03, y + 0.02));
    setQuad(P.curtain.geometry, [-w, H - 0.015, w, H - 0.015, -w, lo(barY - m), w, lo(barY + m)], [-w, 1, w, 1, -w, 0, w, 0]);
  }
  P.floorMat.uniforms.uW.value = 1.1 * hw;
}
