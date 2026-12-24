/**
 * Las luces de los sitios cuando oscurece (pedido del usuario: «la hora y el tiempo se notan en todo lo dibujado»): los faroles, las
 * velas y las calabazas talladas del cementerio estaban apagados en plena noche. Cada uno lleva su llama (las velas), su resplandor y un
 * charco de luz cálida en el suelo, que tiemblan un poco, como el fuego. Las ventanas de las casas (la aldea, la isla) se encienden al
 * anochecer: su material, con `asWindow`.
 *
 * Todas las de un sitio son un solo dibujo (`lampMesh`), con la misma fuerza (`LAMP.uK`, que pone EnvSystem con la hora) y el reloj del
 * viento (en pausa, quietas). Dónde está la llama de cada pieza, `LAMPS`: medido en sus modelos. Se prueba en tests/unit/lamps.test.ts.
 */
import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial } from '@iwsdk/core';
import type { MeshStandardMaterial } from '@iwsdk/core';
import type { Phase, Weather } from './sky-plan.js';
import { GUST } from '../style/wind.js';

/** De cada pieza (en sus medidas): dónde queda su luz, lo ancho del resplandor, las mechas que llevan llama y su charco (radio y cuánto
 * se adelanta). */
interface Lamp {
  at: readonly [number, number, number];
  glow: number;
  wicks?: readonly (readonly [number, number, number])[];
  pool?: number;
  ahead?: number;
}
const JACK: Lamp = { at: [0, 0.48, 0.5], glow: 1.25, pool: 1.3, ahead: 1.1 };
export const LAMPS: Readonly<Record<string, Lamp>> = {
  lantern_standing: { at: [0, 0.3, 0], glow: 1.3, pool: 2.2 },
  post_lantern: { at: [0, 1.97, 1], glow: 1.5, pool: 3, ahead: 1 },
  post_skull: { at: [0, 1.98, 1], glow: 1.3, pool: 2.4, ahead: 1 },
  tree_dead_large_decorated: { at: [-0.75, 2.1, -0.42], glow: 1.4, pool: 2.4 },
  pumpkin_orange_jackolantern: JACK,
  pumpkin_yellow_jackolantern: JACK,
  candle_triple: { at: [0.13, 0.72, 0.03], glow: 1, pool: 1.5, wicks: [[0.182, 0.567, 0.119], [0.214, 0.781, -0.043], [-0.007, 0.627, 0]] },
  skull_candle: { at: [0.05, 1.18, -0.09], glow: 1.1, pool: 1.6, wicks: [[0.141, 1.038, -0.008], [0.101, 1.24, -0.234], [-0.08, 1.092, -0.025]] },
  shrine_candles: { at: [0, 1.65, 0.06], glow: 1.3, pool: 1.8, ahead: 0.5, wicks: [[-0.098, 1.187, 0.325], [0.097, 1.634, -0.012], [0.025, 1.786, -0.105], [-0.056, 1.677, 0.032]] },
};

/** Una luz puesta: dónde, lo que mide y qué es (0, el resplandor; 1, el charco en el suelo; 2, una llama). */
export interface LampSpot {
  x: number;
  y: number;
  z: number;
  s: number;
  kind: 0 | 1 | 2;
}
/** Las luces de las piezas puestas en un sitio (`puts`: su modelo, dónde, su giro y su tamaño). Sobre un bloque —no en el suelo—, sin
 * charco: quedaría en el aire. */
export function lampSpots(puts: readonly { n: string; x: number; y: number; z: number; s: number; ry: number }[]): LampSpot[] {
  const out: LampSpot[] = [];
  for (const u of puts) {
    const L = LAMPS[u.n];
    if (!L) continue;
    const c = Math.cos(u.ry), s = Math.sin(u.ry), add = (p: readonly [number, number, number], size: number, kind: 0 | 1 | 2): void => {
      out.push({ x: u.x + u.s * (c * p[0] + s * p[2]), y: u.y + u.s * p[1], z: u.z + u.s * (c * p[2] - s * p[0]), s: u.s * size, kind });
    };
    add(L.at, L.glow, 0);
    for (const w of L.wicks ?? []) add([w[0], w[1] + 0.07, w[2]], 0.26, 2);
    if (L.pool && u.y < 0.1) add([L.at[0], 0, L.ahead ?? L.at[2]], 2 * L.pool, 1);
  }
  return out;
}

/** Cuánto lucen a cada hora y con cada tiempo (0, apagadas; 1, de noche). */
export function lampFor(phase: Phase, weather: Weather): number {
  const h = phase === 'noche' ? 1 : phase === 'ocaso' ? 0.7 : phase === 'alba' ? 0.3 : 0;
  return Math.max(h, weather === 'tormenta' ? 0.8 : weather === 'lluvia' ? 0.35 : 0);
}

/** Lo que lucen ahora (la pone `lampLight`) y lo que espesa la niebla, que también se las come. */
export const LAMP = { uK: { value: 0 }, uFog: { value: 0 } };
const windows = new Set<MeshStandardMaterial>(), GLOW = new Color(1, 0.55, 0.16);
/** El material de las ventanas: de día, un cristal oscuro (el del kit brillaba en blanco a todas horas); se enciende con las luces. */
export function asWindow<T extends MeshStandardMaterial>(m: T): T {
  windows.add(m);
  m.color.setHex(0x3a4a5a);
  m.emissive.copy(GLOW).multiplyScalar(LAMP.uK.value);
  return m;
}
/** Cada fotograma: su fuerza y la niebla. Solo cambia uniformes. */
export function lampLight(k: number, fog: number): void {
  LAMP.uFog.value = fog;
  if (Math.abs(k - LAMP.uK.value) < 1e-4) return;
  LAMP.uK.value = k;
  for (const m of windows) m.emissive.copy(GLOW).multiplyScalar(k);
}

const VERT = /* glsl */ `
attribute vec2 aLamp;
uniform float uT;
uniform float uFog;
varying vec2 vP;
varying float vKind;
varying float vA;
void main() {
  vP = position.xy * 2.0;
  vKind = aLamp.x;
  vec3 at = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float s = length(instanceMatrix[0].xyz), ph = aLamp.y * 6.2832;
  // (tiembla poco y sin prisa: como el fuego tras un cristal, no como una bombilla rota)
  vA = 0.88 + 0.08 * sin(uT * 5.3 + ph) + 0.05 * sin(uT * 11.7 + 2.0 * ph);
  vec4 mv;
  if (vKind > 0.5 && vKind < 1.5) mv = viewMatrix * vec4(at + vec3(position.x, 0.0, -position.y) * s, 1.0);
  else {
    mv = viewMatrix * vec4(at, 1.0);
    float up = position.y;
    if (vKind > 1.5) {
      // la llama: de pie, y su punta se mece
      vec3 y = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
      mv.xyz += vec3(position.x * 0.62 * s, 0.0, 0.0) + y * up * s + vec3((up + 0.5) * (up + 0.5) * s * 0.16 * sin(uT * 4.1 + ph), 0.0, 0.0);
    } else mv.xy += position.xy * s;
    // (algo hacia ti, sin moverse de su sitio en la vista: el propio farol no la tapa)
    mv.xyz *= 1.0 - min(0.5, 0.36 / max(0.4, length(mv.xyz)));
  }
  float f = uFog * length(mv.xyz);
  vA *= exp(-f * f);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform float uK;
varying vec2 vP;
varying float vKind;
varying float vA;
void main() {
  float d = length(vP), a;
  vec3 c;
  if (vKind > 1.5) {
    // la llama: una gota, ancha abajo y en punta arriba; casi blanca por dentro
    float v = clamp(0.5 * vP.y + 0.5, 0.001, 0.999), w = 1.75 * pow(v, 0.5) * pow(1.0 - v, 0.85), e = abs(vP.x) / max(w, 0.02);
    a = 1.0 - smoothstep(0.7, 1.0, e);
    c = mix(vec3(1.0, 0.93, 0.7), vec3(1.0, 0.48, 0.1), smoothstep(0.15, 1.0, max(e, 1.25 * v)));
  } else if (vKind > 0.5) {
    a = 0.42 * (1.0 - smoothstep(0.0, 1.0, d)) * (1.0 - 0.45 * d);
    c = vec3(1.0, 0.52, 0.18);
  } else {
    float g = max(0.0, 1.0 - d);
    a = 0.75 * g * g * g + 0.5 * pow(g, 9.0);
    c = mix(vec3(1.0, 0.5, 0.15), vec3(1.0, 0.86, 0.55), g * g);
  }
  a *= vA * uK;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c, a);
}`;

const mat = new ShaderMaterial({ uniforms: { uT: GUST.uT, uK: LAMP.uK, uFog: LAMP.uFog }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false });
/** Las luces de un sitio, en un solo dibujo (null si no lleva ninguna). */
export function lampMesh(spots: readonly LampSpot[]): InstancedMesh | null {
  if (!spots.length) return null;
  const g = new PlaneGeometry(1, 1), a = new Float32Array(2 * spots.length), im = new InstancedMesh(g, mat, spots.length), m = new Matrix4();
  spots.forEach((o, i) => {
    im.setMatrixAt(i, m.makeScale(o.s, o.s, o.s).setPosition(o.x, o.y + (o.kind === 1 ? 0.035 : 0), o.z));
    a[2 * i] = o.kind;
    a[2 * i + 1] = (i * 0.6180339887) % 1;
  });
  g.setAttribute('aLamp', new InstancedBufferAttribute(a, 2));
  im.instanceMatrix.needsUpdate = true;
  im.frustumCulled = false;
  im.renderOrder = 1;
  im.name = 'luces';
  im.userData.noInk = true;
  im.userData.own = true;
  return im;
}
