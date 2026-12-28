/**
 * Lo que vive a lo lejos en los entornos de día (pedido del usuario: paisajes «más inmersivos»): bandadas de aves que planean en
 * grandes círculos y baten las alas a ratos (gaviotas en la isla), y la bruma baja que se arrastra por la hierba (siempre en el
 * cementerio; en los demás, al alba y con niebla). Dos mallas, una pasada cada una; todo lo mueve la tarjeta gráfica.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, Vector3, Vector4 } from '@iwsdk/core';
import { NOISE_GLSL } from '../style/rock-grain.js';
import { rng } from './placement.js';
import type { SceneKind } from './scenery.js';

/** Las bandadas de cada sitio: cuántas aves, a qué altura vuelan (m) y su color. */
export const FLOCK: Record<SceneKind, { n: number[]; y: number; col: number }> = {
  nature: { n: [7, 5], y: 24, col: 0x3b4250 }, village: { n: [9, 4], y: 22, col: 0x3b4250 }, island: { n: [5, 4, 3], y: 15, col: 0xf2f4f6 },
  cliff: { n: [3, 2], y: 17, col: 0x3a3f4a }, sky: { n: [8, 5], y: 13, col: 0x4a5264 }, cemetery: { n: [], y: 0, col: 0 },
};
/** Cuánta bruma baja hay (0 a 1): la del cementerio, siempre; con el sol muy bajo o el tiempo cerrado, en los demás. */
export const mistK = (kind: SceneKind, dawn: number, fogK: number): number => (kind === 'cemetery' ? 0.75 : kind === 'nature' || kind === 'village' ? Math.min(0.6, dawn * 0.5 + Math.max(0, fogK - 1.2) * 0.35) : 0);

const BIRD_V = /* glsl */ `
attribute vec4 aC; // (el centro de su vuelo y su radio)
attribute vec4 aO; // (su sitio en la bandada y su compás)
attribute float aV; // (a qué paso gira: con signo)
uniform float uT;
varying float vL;
void main() {
  float an = uT * aV + aO.w * 0.02 + aC.w, ca = cos(an), sa = sin(an), s = sign(aV);
  // (cada una, algo a su aire dentro de la bandada)
  vec3 c = vec3(aC.x + ca * aC.w, aC.y + 1.2 * sin(uT * 0.13 + aC.w), aC.z + sa * aC.w) + aO.xyz + 0.5 * vec3(sin(uT * 0.31 + aO.w), sin(uT * 0.43 + aO.w * 1.7), cos(uT * 0.27 + aO.w));
  vec3 fw = vec3(-sa, 0.0, ca) * s, rt = vec3(-fw.z, 0.0, fw.x);
  // (planea y, a ratos, unos aletazos; ladeada hacia dentro de la vuelta)
  float beat = smoothstep(0.1, 0.5, sin(uT * 0.5 + aO.w * 2.3)), w = abs(position.x), up = w * (0.16 + beat * 0.62 * sin(uT * (8.0 + fract(aO.w) * 2.0) + aO.w * 5.0));
  vec3 p = c + rt * position.x * (1.0 - 0.18 * beat) + fw * position.z + vec3(0.0, up + position.y - position.x * s * 0.3, 0.0);
  vL = 0.82 + 0.35 * up;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const BIRD_F = /* glsl */ `
uniform vec3 uCol; uniform vec4 uFar;
varying float vL;
void main() { gl_FragColor = vec4(mix(uCol * vL, uFar.rgb, uFar.a), 1.0); }`;

const MIST_V = /* glsl */ `
varying vec3 vP;
varying vec2 vU;
void main() { vP = position; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MIST_F = /* glsl */ `
uniform float uT; uniform vec4 uMist;
varying vec3 vP;
varying vec2 vU;
${NOISE_GLSL}
void main() {
  // (jirones que se arrastran con el viento; se deshacen por arriba y tocan el suelo sin raya)
  float r = length(vP.xz), a = atan(vP.x, vP.z) * r, n = gLoop(vec2(vU.y * 1.7 - uT * 0.03, (a + uT * 0.35) * 0.32), 1e4) * 0.6 + gNoise(vec2((a + uT * 0.6) * 0.75, vU.y * 3.1 + uT * 0.05 + r)) * 0.4;
  float edge = smoothstep(3.14159, 2.7, abs(atan(vP.x, vP.z)));
  float k = smoothstep(0.3, 0.72, n) * smoothstep(1.0, 0.25, vU.y) * smoothstep(0.0, 0.16, vU.y) * mix(0.35, 1.0, edge);
  gl_FragColor = vec4(uMist.rgb, k * uMist.a);
}`;

/** La malla de las aves de `kind`: dos alas de dos trozos y un cuerpo afilado cada una (6 triángulos). */
export function flock(kind: SceneKind, seed: number): BufferGeometry {
  const F = FLOCK[kind], R = rng(907 + seed * 13), pos: number[] = [], c: number[] = [], o: number[] = [], v: number[] = [], idx: number[] = [];
  F.n.forEach((n, f) => {
    // (cada bandada, su círculo: nunca encima de ti; las de la izquierda y las de la derecha giran al revés)
    const a = R() * Math.PI * 2 + f * 2.2, far = 40 + R() * 12, rad = 9 + R() * 9, C = [Math.sin(a) * far, F.y + R() * 7, -Math.cos(a) * far, rad], sp = ((f % 2 ? -1 : 1) * (3.6 + R())) / rad;
    for (let i = 0; i < n; i++) {
      const O = [(R() - 0.5) * 9, (R() - 0.5) * 3, (R() - 0.5) * 9, R() * 40], s = 0.75 + R() * 0.35, b = pos.length / 3;
      const P = [[0, 0, 0.34], [0, 0, -0.36], [0.07, 0, 0.12], [-0.07, 0, 0.12], [0.42, 0.02, 0.16], [0.4, 0, -0.06], [0.95, 0, -0.1], [-0.42, 0.02, 0.16], [-0.4, 0, -0.06], [-0.95, 0, -0.1]];
      for (const p of P) {
        pos.push(p[0] * s, p[1] * s, p[2] * s);
        c.push(...C);
        o.push(...O);
        v.push(sp);
      }
      for (const t of [0, 3, 2, 3, 1, 2, 2, 5, 4, 5, 6, 4, 3, 7, 8, 8, 7, 9]) idx.push(b + t);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aC', new BufferAttribute(new Float32Array(c), 4));
  g.setAttribute('aO', new BufferAttribute(new Float32Array(o), 4));
  g.setAttribute('aV', new BufferAttribute(new Float32Array(v), 1));
  g.setIndex(idx);
  return g;
}

/** Tres cortinas bajas de bruma, a 11, 17 y 25 m. */
function curtains(): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], N = 48;
  for (const [r, h] of [[25, 3], [17, 2.1], [11, 1.3]]) {
    const b = pos.length / 3;
    for (let i = 0; i <= N; i++)
      for (let j = 0; j < 2; j++) {
        const a = -Math.PI + (i / N) * Math.PI * 2;
        pos.push(Math.sin(a) * r, j * h, Math.cos(a) * r);
        uv.push(i / N, j);
      }
    for (let i = 0; i < N; i++) idx.push(b + i * 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

export class LowAir {
  readonly root = new Group();
  private readonly t = { value: 0 };
  private readonly col = { value: new Vector3(0.23, 0.26, 0.31) };
  private readonly far = { value: new Vector4(0.7, 0.8, 0.9, 0.3) };
  private readonly fog = { value: new Vector4(0.8, 0.85, 0.9, 0) };
  private readonly birds: Mesh;
  private readonly mist: Mesh;
  private kind: SceneKind = 'nature';
  private key = '';
  private fly = true;
  private readonly c = new Color();

  constructor() {
    this.birds = new Mesh(new BufferGeometry(), new ShaderMaterial({ uniforms: { uT: this.t, uCol: this.col, uFar: this.far }, vertexShader: BIRD_V, fragmentShader: BIRD_F, side: 2, fog: false, toneMapped: false }));
    this.mist = new Mesh(curtains(), new ShaderMaterial({ uniforms: { uT: this.t, uMist: this.fog }, vertexShader: MIST_V, fragmentShader: MIST_F, side: 2, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.birds.name = 'aves-lejanas';
    this.mist.name = 'bruma-baja';
    for (const m of [this.birds, this.mist]) {
      m.frustumCulled = false;
      m.userData.noInk = true;
    }
    this.mist.renderOrder = 1;
    this.root.add(this.birds, this.mist);
    this.root.visible = false;
  }

  set(kind: SceneKind, seed: number): void {
    const key = `${kind}:${seed}`;
    this.kind = kind;
    if (key === this.key) return;
    this.key = key;
    this.birds.geometry.dispose();
    this.birds.geometry = flock(kind, seed);
    const c = FLOCK[kind].col;
    this.col.value.set(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
  }

  /** La hora: el color de la niebla (en pantalla), si amanece (0 a 1), lo cerrado del tiempo, si es de noche y si llueve o nieva. */
  look(fog: number, dawn: number, fogK: number, night: number, wet: number): void {
    const c = this.c.setHex(fog), s = (x: number): number => Math.pow(x, 1 / 2.2);
    this.far.value.set(s(c.r), s(c.g), s(c.b), Math.min(0.85, 0.28 * fogK));
    // (de noche, a la luz de la luna: con el color de la niebla, negra, no se veía)
    const m = night * 0.75;
    this.fog.value.set(s(c.r) + (0.42 - s(c.r)) * m, s(c.g) + (0.5 - s(c.g)) * m, s(c.b) + (0.62 - s(c.b)) * m, mistK(this.kind, dawn, fogK));
    this.fly = night < 0.5 && wet < 0.4 && fogK < 2.2; // (de noche, con lluvia o con niebla cerrada, posadas)
  }

  /** Cada fotograma: `red`, cuánta tormenta roja (sin aves ni bruma). */
  update(t: number, red: number): void {
    this.t.value = t % 3600;
    this.birds.visible = this.fly && red < 0.3 && FLOCK[this.kind].n.length > 0;
    this.mist.visible = this.fog.value.w > 0.02 && red < 0.3;
  }
}
