/**
 * Lo que se ve de los retos nuevos de Arcos de pie (stand-plus.ts):
 *  - **Los biombos lacados** (elegidos por el usuario de los modelos: los cuatro, al azar): tres hojas en zigzag de 2,3 m, con
 *    su marco, sus patas, sus esquinas de metal dorado y un dibujo en cada hoja que sigue de una a otra: A1, rojo con grullas,
 *    nubes y el sol; A2, negro con montañas doradas y el sol rojo; A3, celosía dorada arriba y medallón abajo; A4, granate
 *    con un dragón dorado. Se hacen una vez (los dibujos, en lienzos) y cada biombo es una copia que comparte sus mallas y
 *    materiales (nada nuevo en plena partida), de un montón que se reutiliza.
 *  - **El techo que baja**: un techo de energía (el campo de fuerza de los inclinados) sobre dos largueros de luz, con postes
 *    hasta el suelo (nada flota; de lo del sitio, como los arcos) y una barra encendida a la entrada. Se reutiliza.
 *  - **El orbe alto**: el orbe de los Arcos en turquesa, con una columna de luz hasta el suelo que dice dónde está.
 * Con material estándar de colores claros y lisos: el estilo Cómic les pone su sombreado y su contorno.
 */
import { AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from '@iwsdk/core';
import type { BufferAttribute, BufferGeometry, Material, Object3D, ShaderMaterial } from '@iwsdk/core';
import { floorDecal, ownMaterial, quadGeo, setQuad } from '../../scene-assets/arc.scene-asset.js';
import { Pieces } from '../../scene-assets/lib/pieces.js';
import { warmKeep } from '../../style/warm.js';
import { fieldMaterial, fieldMesh } from './wall-looks.js';
import { SCREEN, SCREEN_LOOKS } from './stand-plus.js';

// ---------------------------------------------------------------- los dibujos de las hojas

const PW = 160, PH = 1000, K = PH / 768; // (cada hoja, un lienzo alto: 0,25 m × 1,9 m de dibujo)
const GOLD = '#e8b84a', GOLD2 = '#ffd978';
type G2 = CanvasRenderingContext2D;
const Y = (y: number): number => y * K;
const X = (x: number): number => x * PW / 256;

function canvas(): [HTMLCanvasElement, G2] {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  return [c, c.getContext('2d')!];
}
function goldGrad(g: G2): CanvasGradient {
  const gr = g.createLinearGradient(0, 0, PW, PH);
  gr.addColorStop(0, GOLD2);
  gr.addColorStop(0.5, GOLD);
  gr.addColorStop(1, '#b8862c');
  return gr;
}
function cloud(g: G2, x: number, y: number, s: number): void {
  g.beginPath();
  for (let i = 0; i < 4; i++) g.arc(x + i * 11 * s, y - (i % 2) * 5 * s, 9 * s, Math.PI, 0);
  g.stroke();
  g.beginPath();
  g.moveTo(x - 9 * s, y);
  g.lineTo(x + 42 * s, y);
  g.stroke();
}
function crane(g: G2, x: number, y: number, s: number, flip: boolean): void {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -s : s, s);
  g.beginPath();
  g.ellipse(0, 0, 21, 8, -0.2, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(16, -5);
  g.quadraticCurveTo(30, -19, 32, -36);
  g.stroke();
  g.beginPath();
  g.arc(34, -38, 4, 0, Math.PI * 2);
  g.fill();
  const fs = g.fillStyle;
  g.fillStyle = '#d42a1e';
  g.beginPath();
  g.arc(34, -40, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fs;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(37, -38);
  g.lineTo(49, -34);
  g.stroke();
  g.beginPath();
  g.moveTo(-4, -4);
  g.quadraticCurveTo(-19, -44, 6, -69);
  g.quadraticCurveTo(0, -34, 11, -5);
  g.fill();
  g.beginPath();
  g.moveTo(-19, 1);
  g.lineTo(-36, 6);
  g.lineTo(-21, 6);
  g.fill();
  g.beginPath();
  g.moveTo(-2, 6);
  g.lineTo(-12, 31);
  g.moveTo(2, 6);
  g.lineTo(-4, 33);
  g.stroke();
  g.restore();
}
function border(g: G2, col: string, w: number): void {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.strokeRect(w / 2 + 6, w / 2 + 6, PW - w - 12, PH - w - 12);
  g.lineWidth = 1.5;
  g.strokeRect(19, 19, PW - 38, PH - 38);
}
/** A1 · rojo lacado con grullas, nubes y el sol (la escena sigue de hoja en hoja: i = 0..2). */
function paintA1(g: G2, i: number): void {
  const bg = g.createLinearGradient(0, 0, 0, PH);
  bg.addColorStop(0, '#c4241c');
  bg.addColorStop(1, '#8e1410');
  g.fillStyle = bg;
  g.fillRect(0, 0, PW, PH);
  g.fillStyle = g.strokeStyle = goldGrad(g);
  g.lineWidth = 2.5;
  for (let k = 0; k < 9; k++) cloud(g, X(30 + (i * 37 + k * 53) % 120), Y(120 + k * 165 + i * 30) / 2.08, 0.9 + (k % 3) * 0.15);
  if (i === 0) {
    crane(g, X(120), Y(420) / 2.08, 1.4, false);
    crane(g, X(110), Y(1150) / 2.08, 1.2, true);
  }
  if (i === 1) crane(g, X(130), Y(700) / 2.08, 1.3, true);
  if (i === 2) {
    crane(g, X(110), Y(300) / 2.08, 1.2, false);
    crane(g, X(120), Y(1000) / 2.08, 1.5, false);
  }
  if (i === 1) {
    g.fillStyle = '#f0e0c0';
    g.beginPath();
    g.arc(X(150), Y(300) / 2.08, 29, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d83a22';
    g.beginPath();
    g.arc(X(150), Y(300) / 2.08, 25, 0, Math.PI * 2);
    g.fill();
  }
  border(g, GOLD, 5);
}
/** A2 · negro lacado con montañas doradas, pinos, agua y el sol rojo. */
function paintA2(g: G2, i: number): void {
  g.fillStyle = '#141018';
  g.fillRect(0, 0, PW, PH);
  const off = i * PW;
  g.fillStyle = goldGrad(g);
  for (let layer = 0; layer < 3; layer++) {
    g.globalAlpha = 0.45 + layer * 0.27;
    g.beginPath();
    g.moveTo(0, PH);
    for (let x = 0; x <= PW; x += 5) {
      const Xx = (x + off) * 256 / PW;
      g.lineTo(x, PH * (0.45 + layer * 0.14) - 162 * Math.abs(Math.sin(Xx * 0.006 + layer * 1.7)) - 31 * Math.sin(Xx * 0.021 + layer));
    }
    g.lineTo(PW, PH);
    g.fill();
  }
  g.globalAlpha = 1;
  if (i === 2) {
    g.fillStyle = '#d42a1e';
    g.beginPath();
    g.arc(X(120), 170, 33, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#2b4a2a';
  if (i === 0) for (let k = 0; k < 3; k++) {
    g.beginPath();
    g.ellipse(X(70 + k * 30), 350 - k * 8, 29, 9, -0.1, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    const y = PH * 0.875 + k * 14;
    g.beginPath();
    g.moveTo(19, y);
    g.bezierCurveTo(56, y - 6, 100, y + 6, 141, y - 2);
    g.stroke();
  }
  border(g, GOLD, 5);
}
/** A3 · celosía dorada arriba (con fondo: no se ve a través) y rojo con un medallón abajo. */
function paintA3(g: G2): void {
  g.fillStyle = '#9c1812';
  g.fillRect(0, 0, PW, PH);
  const cx = 19, cy = 19, cw = PW - 38, ch = PH * 0.42, n = 4, s = cw / n;
  g.fillStyle = '#2a0c0a';
  g.fillRect(cx, cy, cw, ch);
  g.strokeStyle = goldGrad(g);
  g.lineWidth = 4.5;
  for (let a = 0; a <= n; a++) for (let b = 0; b <= Math.ceil(ch / s); b++) {
    const x = cx + a * s, y = cy + b * s;
    if (y > cy + ch) continue;
    g.beginPath();
    g.moveTo(x, y - s / 2);
    g.lineTo(x + s / 2, y);
    g.lineTo(x, y + s / 2);
    g.lineTo(x - s / 2, y);
    g.closePath();
    g.stroke();
  }
  g.fillStyle = '#9c1812';
  g.fillRect(0, cy + ch, PW, 12);
  g.fillRect(0, 0, PW, cy);
  g.fillRect(0, 0, cx, PH);
  g.fillRect(PW - cx, 0, cx, PH);
  const my = PH * 0.72;
  g.strokeStyle = GOLD;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(PW / 2, my, 44, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    g.moveTo(PW / 2, my);
    g.lineTo(PW / 2 + Math.cos(a) * 31, my + Math.sin(a) * 31);
  }
  g.stroke();
  g.beginPath();
  g.arc(PW / 2, my, 14, 0, Math.PI * 2);
  g.stroke();
  border(g, GOLD, 5);
}
/** A4 · granate con el dragón dorado que cruza las tres hojas (la cabeza y la perla, en la primera). */
function paintA4(g: G2, i: number): void {
  const bg = g.createRadialGradient(PW / 2, PH / 2, 25, PW / 2, PH / 2, PH * 0.7);
  bg.addColorStop(0, '#7a1424');
  bg.addColorStop(1, '#3a0610');
  g.fillStyle = bg;
  g.fillRect(0, 0, PW, PH);
  g.strokeStyle = 'rgba(232,184,74,.25)';
  g.lineWidth = 2;
  for (let k = 0; k < 16; k++) cloud(g, X(20 + (k * 71) % 160), 38 + k * 60, 0.9);
  const off = i * PW, pts: [number, number][] = [];
  for (let x = -6; x <= PW + 6; x += 3) pts.push([x, PH * 0.5 + 325 * Math.sin((x + off) * 0.0152 + 0.6)]);
  const thick = (x: number): number => 21 - x * 0.03;
  g.fillStyle = goldGrad(g);
  g.strokeStyle = '#6a3c08';
  g.lineWidth = 2;
  g.beginPath();
  pts.forEach(([x, y], k) => (k ? g.lineTo(x, y - thick(x + off)) : g.moveTo(x, y - thick(x + off))));
  for (let k = pts.length - 1; k >= 0; k--) g.lineTo(pts[k][0], pts[k][1] + thick(pts[k][0] + off));
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = '#a06a14';
  g.lineWidth = 1.5;
  for (let k = 0; k < pts.length; k += 3) {
    g.beginPath();
    g.arc(pts[k][0], pts[k][1], 7, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  g.fillStyle = '#d83a22';
  for (let k = 2; k < pts.length; k += 5) {
    const [x, y] = pts[k], t = thick(x + off);
    g.beginPath();
    g.moveTo(x - 5, y - t);
    g.lineTo(x, y - t - 14);
    g.lineTo(x + 5, y - t);
    g.fill();
  }
  if (i === 0) {
    const [x, y] = pts[5];
    g.fillStyle = goldGrad(g);
    g.beginPath();
    g.ellipse(x + 6, y - 12, 36, 24, -0.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6a3c08';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x + 11, y - 22, 6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c41a12';
    g.beginPath();
    g.arc(x + 12, y - 22, 3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = GOLD2;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x + 31, y - 6);
    g.bezierCurveTo(x + 69, y + 6, x + 56, y + 50, x + 87, y + 37);
    g.stroke();
    g.fillStyle = GOLD2;
    g.beginPath();
    g.arc(x + 75, y - 106, 16, 0, Math.PI * 2);
    g.fill();
  }
  border(g, GOLD2, 6);
}
const PAINT: ((g: G2, i: number) => void)[] = [paintA1, paintA2, paintA3, paintA4];
/** El marco (y las patas) de cada modelo. */
const FRAME = [0x16100e, 0x2a1a12, 0x16100e, 0xc8962e], LEG = [0x16100e, 0x16100e, 0x16100e, 0x5a1010];

// ---------------------------------------------------------------- el biombo

const N = 3, FOLD = 0.42, FW = 0.035, DEPTH = 0.04, FOOT = 0.2;
const LW = SCREEN.w / (N * Math.cos(FOLD));
const Y_AXIS = new Vector3(0, 1, 0);

/** Un modelo de biombo, centrado en x y en z, con los pies en el suelo. */
function buildScreen(k: number, shared: { box: BoxGeometry; back: MeshStandardMaterial; gold: MeshStandardMaterial }): Group {
  const grp = new Group(), h = SCREEN.h;
  grp.name = `biombo-${k + 1}`;
  const frame = new MeshStandardMaterial({ color: FRAME[k], roughness: 0.45, metalness: k === 3 ? 0.4 : 0.05 });
  const leg = new MeshStandardMaterial({ color: LEG[k], roughness: 0.6 });
  const panelGeo = new PlaneGeometry(LW - FW * 2, h - FOOT - FW * 2);
  const cur = new Vector3(-SCREEN.w / 2, 0, 0), end = new Vector3();
  const box = (m: Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: Object3D): Mesh => {
    const b = new Mesh(shared.box, m);
    b.scale.set(sx, sy, sz);
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  };
  for (let i = 0; i < N; i++) {
    const a = i % 2 ? -FOLD : FOLD, leaf = new Group();
    const [c, g] = canvas();
    PAINT[k](g, i);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const face = new Mesh(panelGeo, new MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.05 }));
    const py = FOOT + (h - FOOT) / 2;
    face.position.set(LW / 2, py, DEPTH / 2 + 0.002);
    face.userData.noInk = true; // (el contorno, del marco)
    const back = new Mesh(panelGeo, shared.back);
    back.rotation.y = Math.PI;
    back.position.set(LW / 2, py, -DEPTH / 2 - 0.002);
    back.userData.noInk = true;
    leaf.add(face, back);
    box(frame, FW, h - 0.1, DEPTH + 0.012, FW / 2, 0.1 + (h - 0.1) / 2, 0, leaf);
    box(frame, FW, h - 0.1, DEPTH + 0.012, LW - FW / 2, 0.1 + (h - 0.1) / 2, 0, leaf);
    box(frame, LW, FW, DEPTH + 0.012, LW / 2, h - FW / 2, 0, leaf);
    box(frame, LW, FW, DEPTH + 0.012, LW / 2, FOOT + FW / 2, 0, leaf);
    box(leg, 0.05, 0.12, 0.08, 0.05, 0.06, 0, leaf);
    box(leg, 0.05, 0.12, 0.08, LW - 0.05, 0.06, 0, leaf);
    for (const [px, py2] of [[0.02, h - 0.02], [LW - 0.02, h - 0.02], [0.02, FOOT + 0.02], [LW - 0.02, FOOT + 0.02]]) {
      const m = box(shared.gold, 0.06, 0.06, DEPTH + 0.02, px, py2, 0, leaf);
      m.userData.noInk = true;
    }
    leaf.rotation.y = a;
    leaf.position.copy(cur);
    end.set(LW, 0, 0).applyAxisAngle(Y_AXIS, a).add(cur);
    grp.add(leaf);
    cur.copy(end);
  }
  // centrado (las hojas en zigzag: el centro de su fondo)
  const zc = -Math.sin(FOLD) * LW / 2;
  for (const c of grp.children) c.position.z -= zc;
  return grp;
}

/** Los cuatro biombos (hechos una vez) y sus copias, que se reutilizan. */
export class ScreenLooks {
  private protos: Group[] = [];
  private pool: Group[][] = [];

  /** Los hace (en el arranque: pinta sus doce hojas) y los deja para precompilar. */
  build(): void {
    if (this.protos.length) return;
    const shared = { box: new BoxGeometry(1, 1, 1), back: new MeshStandardMaterial({ color: 0x3a1510, roughness: 0.6 }), gold: new MeshStandardMaterial({ color: 0xe8b84a, emissive: 0x3a2400, roughness: 0.3, metalness: 0.6 }) };
    for (let k = 0; k < SCREEN_LOOKS; k++) {
      const p = buildScreen(k, shared), sh = floorDecal(), u = (sh.material as ShaderMaterial).uniforms;
      // (su sombra en el suelo: sin ella parecía flotar)
      u.uW.value = SCREEN.w / 2 - 0.06;
      u.uG.value = 0;
      p.add(sh);
      this.protos.push(p);
      this.pool.push([]);
      warmKeep(p.clone());
    }
  }
  /** Un biombo del modelo `k` (copia: comparte mallas y materiales). */
  take(k: number): Group {
    const g = this.pool[k].pop() ?? this.protos[k].clone();
    g.userData.look = k;
    g.scale.set(1, 1, 1);
    g.visible = true;
    return g;
  }
  give(g: Group): void {
    g.parent?.remove(g);
    this.pool[g.userData.look as number]?.push(g);
  }
}

// ---------------------------------------------------------------- el techo que baja

export interface RoofParts {
  grp: Group;
  /** Lo que es campo de fuerza (el techo y las cortinas de la entrada y la salida): parpadean cuando te va a dar. */
  fields: Mesh[];
  /** La barra de la entrada (se enciende cuando te va a dar) y los largueros. */
  lip: Mesh;
  rails: Mesh;
  frame: Mesh;
  own: Material[];
  /** Cuántas parejas de postes. */
  n: number;
}

const ROOF_W = 2.3, ROOF_TOP = 2.55, ROOF_Y = 1.2;
let railGeo: BufferGeometry | null = null, lipGeo: BoxGeometry | null = null, railMat: MeshBasicMaterial | null = null;
/** Las parejas de postes de un techo de `len` m (cada metro y medio, como mucho). */
export const roofPosts = (len: number): number => Math.max(2, Math.ceil(len / 1.5) + 1);

/** Un techo con `n` parejas de postes: el armazón (los postes con sus pies, por fuera de la pista, y las vigas de la entrada y
 * de la salida; de lo del sitio, como los arcos), sus largueros de luz y sus láminas de campo de fuerza. `shapeRoof` le da su
 * largo y su altura: se reutiliza. */
export function createRoof(n: number): RoofParts {
  const grp = new Group(), b = new Pieces(), at: number[] = [], up: number[] = [];
  grp.name = 'roof';
  for (let i = 0; i < n; i++) {
    const end = i === 0 || i === n - 1, hp = end ? ROOF_TOP : ROOF_Y + 0.03, from = b.count;
    for (const s of [-1, 1]) {
      b.box(end ? 0.09 : 0.065, hp - 0.03, end ? 0.09 : 0.065, [s * ROOF_W / 2, 0.03 + (hp - 0.03) / 2, 0], { part: 0, bevel: 0.008 });
      b.box(0.15, 0.03, 0.2, [s * ROOF_W / 2, 0.025, 0], { part: 2, along: 'z' });
    }
    if (end) b.box(ROOF_W + 0.13, 0.11, 0.13, [0, ROOF_TOP, 0], { part: 1, bevel: 0.012 });
    for (let k = from; k < b.count; k++) at.push(i), up.push(end ? 0 : 1);
  }
  const g = b.build();
  g.userData.roof = { base: new Float32Array(g.attributes.position.array as Float32Array), at, up };
  const frame = new Mesh(g, ownMaterial());
  frame.name = 'roof-frame';
  // el techo y las cortinas de la entrada y la salida (el dibujo va en metros: sus esquinas, en `shapeRoof`)
  const fields = [0, 1, 2].map(() => fieldMesh(new Mesh(quadGeo(), fieldMaterial())));
  fields[0].rotation.x = -Math.PI / 2;
  for (const f of fields) f.frustumCulled = false;
  // los largueros de luz, a los lados, y la barra de la entrada
  railGeo ??= new Pieces().box(0.06, 0.06, 1, [-ROOF_W / 2, 0, -0.5]).box(0.06, 0.06, 1, [ROOF_W / 2, 0, -0.5]).build();
  lipGeo ??= new BoxGeometry(ROOF_W, 0.08, 0.08);
  railMat ??= new MeshBasicMaterial({ color: 0xff5a7a, toneMapped: false });
  const rails = new Mesh(railGeo, railMat), lipMat = new MeshBasicMaterial({ color: 0xffb0a0, toneMapped: false }), lip = new Mesh(lipGeo, lipMat);
  rails.userData.noInk = lip.userData.noInk = true;
  grp.add(frame, ...fields, rails, lip);
  return { grp, fields, lip, rails, frame, own: [lipMat], n };
}

/** Le da su largo (`len` m hacia atrás desde su borde de delante, z = 0) y su altura (`y`, la de su cara de abajo). */
export function shapeRoof(P: RoofParts, len: number, y: number): void {
  const g = P.frame.geometry, p = g.attributes.position as BufferAttribute, R = g.userData.roof as { base: Float32Array; at: number[]; up: number[] }, dy = y - ROOF_Y, dz = -len / (P.n - 1);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, R.base[i * 3], R.base[i * 3 + 1] + (R.up[i] && R.base[i * 3 + 1] > 0.5 ? dy : 0), R.base[i * 3 + 2] + R.at[i] * dz);
  p.needsUpdate = true;
  g.computeBoundingSphere();
  const w = ROOF_W / 2;
  setQuad(P.fields[0].geometry, [-w, len, w, len, -w, 0, w, 0]);
  P.fields[0].position.set(0, y + 0.01, 0);
  for (let i = 1; i < 3; i++) {
    setQuad(P.fields[i].geometry, [-w, ROOF_TOP - 0.05, w, ROOF_TOP - 0.05, -w, y, w, y]);
    P.fields[i].position.z = i === 1 ? 0 : -len;
  }
  P.rails.scale.z = len;
  P.rails.position.y = P.lip.position.y = y + 0.03;
}

// ---------------------------------------------------------------- el orbe alto: su columna de luz

let beamGeo: CylinderGeometry | null = null, beamMat: MeshBasicMaterial | null = null;
/** Una columna de luz turquesa (1 m de alto: se escala a la altura del orbe) con su base en el suelo. */
export function createBeam(): Mesh {
  beamGeo ??= new CylinderGeometry(0.03, 0.09, 1, 10, 1, true);
  beamMat ??= new MeshBasicMaterial({ color: 0x7ff7e0, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const m = new Mesh(beamGeo, beamMat);
  m.userData.noInk = true;
  return m;
}
