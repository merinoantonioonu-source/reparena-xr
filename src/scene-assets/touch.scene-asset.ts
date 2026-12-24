/**
 * Los objetivos del modo Toques, con cuerpo (antes, un tubo plano de un color, un rombo y un disco): el aro de neón de la cabeza (un
 * tubo de vidrio con su gas encendido, sujeto por grapas a un soporte de acero, y ocho flechas que giran apuntando al hueco), el
 * diamante tallado de las manos y el pulsador del suelo (una base atornillada con su tapa de luz). Un solo sombreador (`neonMaterial`)
 * los pinta, los apaga, los hace añicos, vacía el tubo mientras esperan y los borra al llegar a los ojos (una barra de acero a un palmo
 * de la cara tapaba la vista): todo con uniformes, sin crear nada en plena ronda. Cada uno, dos dibujos: lo sólido (con su contorno de
 * tinta y la luz de la hora, como el resto del cómic) y su resplandor. Sin azar ni reloj: el juego los mueve
 * (src/modes/touch/touch-look.ts). La silueta de la mano (el icono) la pone el juego, que dibuja el lienzo.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, FrontSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3 } from '@iwsdk/core';
import { COMIC, outN } from '../style/comic.js';

const TAU = Math.PI * 2;
/** Qué es cada trozo de la malla de luz: el tubo, las flechas, un resplandor plano, uno que te mira, las caras de la gema, la tapa del
 * pulsador, la onda del suelo, los trozos del soporte (solo se ven al romperse), el aro de luz que se abre al acertar, el acero del
 * soporte y la tinta (la forma, algo más grande y del revés). */
const K = { tube: 0, chev: 1, flat: 2, face: 3, gem: 4, cap: 5, wave: 6, frag: 7, burst: 8, steel: 9, ink: 10 } as const;

/** Trozos en una sola malla, con su clase (`aKind`) y la pieza de la que son (`aSeg`: su centro y su azar), para que al romperse vuele
 * cada una por su lado. */
class Light {
  private pos: number[] = [];
  private nor: number[] = [];
  private seg: number[] = [];
  private kind: number[] = [];
  private n = 0;
  add(geo: BufferGeometry, kind: number, centre?: Vector3, tone?: number): this {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, m = g.attributes.normal;
    const c = centre ?? new Vector3(), w = tone ?? (this.n++ * 0.61803) % 1;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nor.push(m.getX(i), m.getY(i), m.getZ(i));
      this.seg.push(c.x, c.y, c.z, w);
      this.kind.push(kind);
    }
    return this;
  }
  /** Una pieza con su contorno. */
  inked(geo: BufferGeometry, kind: number, centre?: Vector3, tone?: number): this {
    return this.add(geo, kind, centre, tone).ink(geo, centre);
  }
  /** El contorno de tinta: la forma del revés, con las normales de las esquinas promediadas (que el borde no se abra). */
  ink(geo: BufferGeometry, centre?: Vector3): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    outN(g);
    const p = g.attributes.position, m = g.attributes.aOutN, c = centre ?? new Vector3();
    for (let i = 0; i < p.count; i++) {
      const j = i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1; // (al revés: de ella solo se ven las caras de atrás)
      this.pos.push(p.getX(j), p.getY(j), p.getZ(j));
      this.nor.push(m.getX(j), m.getY(j), m.getZ(j));
      this.seg.push(c.x, c.y, c.z, 0);
      this.kind.push(K.ink);
    }
    return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('aSeg', new BufferAttribute(new Float32Array(this.seg), 4));
    g.setAttribute('aKind', new BufferAttribute(new Float32Array(this.kind), 1));
    g.computeBoundingSphere();
    return g;
  }
}
/** De unos triángulos (de tres en tres puntos), una malla con las caras planas. */
function facets(tri: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(tri), 3));
  g.computeVertexNormals();
  return g;
}

/** Los uniformes de lo que da luz. */
export interface NeonUniforms {
  uCol: { value: Color };
  uT: { value: number };
  /** Lo que han girado las flechas (rad), el pulso de la música (0-1) y si está a tu alcance (0-1: brilla más). */
  uSpin: { value: number };
  uPulse: { value: number };
  uNear: { value: number };
  /** Lo que queda de tiempo (1, entero; 0, se acabó: el tubo se va vaciando). */
  uLeft: { value: number };
  /** Apagado (0-1), lo que lleva rompiéndose (s; 0, entero) y hacia dónde vuelan los trozos y les tira el suelo (en su espacio). */
  uOff: { value: number };
  uBreak: { value: number };
  uFwd: { value: Vector3 };
  uG: { value: Vector3 };
  /** Lo que se ha hundido la tapa (m), lo que se ve de todo (0-1) y hasta dónde se abre el aro de luz al acertar (m; 0, fallado). */
  uPress: { value: number };
  uFade: { value: number };
  uWave: { value: number };
  /** La tinta (0, en «Realista») y la luz de la hora, la de las demás figuras (src/style/daylight.ts). */
  uInk: { value: number };
  uSun: { value: Color };
  uShade: { value: Color };
  uSunDir: { value: Vector3 };
}

const VERT = /* glsl */ `
attribute vec4 aSeg;
attribute float aKind;
uniform float uSpin, uBreak, uPress, uWave, uInk;
uniform vec3 uFwd, uG;
varying vec3 vN, vV, vP;
varying float vK, vW;
mat3 turn(vec3 a, float t) {
  float s = sin(t), c = cos(t), k = 1.0 - c;
  return mat3(k * a.x * a.x + c, k * a.x * a.y + s * a.z, k * a.x * a.z - s * a.y, k * a.x * a.y - s * a.z, k * a.y * a.y + c, k * a.y * a.z + s * a.x, k * a.x * a.z + s * a.y, k * a.y * a.z - s * a.x, k * a.z * a.z + c);
}
void main() {
  vec3 p = position, n = normal, c = aSeg.xyz;
  float w = aSeg.w;
  vK = aKind;
  vW = w;
  vP = position;
  if (aKind > 0.5 && aKind < 1.5) {
    mat3 R = turn(vec3(0.0, 0.0, 1.0), uSpin);
    p = R * p;
    n = R * n;
    c = R * c;
  }
  bool piece = aKind < 1.5 || (aKind > 3.5 && aKind < 4.5) || (aKind > 6.5 && aKind < 7.5);
  if (uBreak > 0.0 && piece) {
    // cada trozo, por su lado: hacia fuera y hacia delante, dando vueltas, y cae
    mat3 R = turn(normalize(vec3(w - 0.5, fract(w * 7.31) - 0.5, fract(w * 13.7) - 0.47)), uBreak * (6.0 + 11.0 * fract(w * 5.17)));
    p = c + R * (p - c) * max(0.0, 1.0 - 0.8 * uBreak);
    n = R * n;
    vec3 o = c / max(1e-3, length(c));
    p += (o * (3.0 + 6.0 * fract(w * 3.3)) + uFwd * (0.45 + 0.9 * fract(w * 9.1))) * uBreak * (1.0 - 0.3 * uBreak) + uG * uBreak * uBreak;
  }
  vec4 mv;
  if (aKind > 7.5 && aKind < 8.5) {
    // el aro de luz del acierto: nace por delante de ti y se abre (sin acertar, un punto: no se pinta)
    float k = clamp(uBreak * 2.3, 0.0, 1.0);
    mv = modelViewMatrix * vec4(uFwd * (0.24 + 0.1 * k), 1.0);
    mv.xy += position.xy * uWave * (1.0 - (1.0 - k) * (1.0 - k));
    vN = vec3(0.0, 0.0, 1.0);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
    return;
  }
  // (los trozos del soporte, encogidos hasta que se rompe; entonces, el soporte entero y la tinta desaparecen)
  if (aKind > 6.5 && aKind < 7.5 && uBreak <= 0.0) p = c;
  if (aKind > 8.5 && (uBreak > 0.0 || (aKind > 9.5 && uInk < 0.5))) p = vec3(0.0);
  if (aKind > 2.5 && aKind < 3.5) {
    // (de cara a ti, del tamaño de la pieza)
    mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * length(modelMatrix[0].xyz);
    vN = vec3(0.0, 0.0, 1.0);
  } else {
    if (aKind > 4.5 && aKind < 5.5) p.y -= uPress;
    vec4 at = modelMatrix * vec4(p, 1.0);
    if (uBreak > 0.0 && piece) at.y = max(at.y, 0.012 + 0.02 * w); // (los trozos se quedan en el suelo)
    mv = viewMatrix * at;
    vN = normalize(normalMatrix * n);
  }
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  if (aKind > 9.5) {
    // (como los contornos del cómic: el mismo grosor en la pantalla hasta 2,5 m; más lejos, más fino)
    vec2 oD = (projectionMatrix * vec4(vN, 0.0)).xy;
    float oL = length(oD);
    gl_Position.xy += oD / max(oL, 1e-4) * smoothstep(0.03, 0.3, oL) * 0.006 * min(gl_Position.w, 2.5);
  }
}`;

const FRAG = /* glsl */ `
uniform vec3 uCol, uSun, uShade, uSunDir;
uniform float uT, uPulse, uNear, uLeft, uOff, uBreak, uFade;
varying vec3 vN, vV, vP;
varying float vK, vW;
#define TAU 6.2831853
void main() {
  // c, el color; g, cuánto se pinta; a, cuánto tapa lo de detrás (g = a, algo sólido; a menor, una luz)
  vec3 V = normalize(vV), N = normalize(vN), c = uCol;
  float a = 0.0, g = 0.0, on = 1.0 - uOff, f = clamp(dot(N, V), 0.0, 1.0);
  // (pegado a los ojos se desvanece: al atravesarlo llenaba la vista)
  float near = smoothstep(0.13, 0.4, length(vV));
  // la luz del cielo sobre el vidrio y las caras: arriba clara, abajo oscura
  vec3 up = viewMatrix[1].xyz, R = reflect(-V, N);
  float sky = smoothstep(-0.2, 0.9, dot(R, up));
  float glint = smoothstep(0.93, 0.985, dot(R, normalize(up + vec3(0.35, 0.0, 0.5))));
  float broken = uBreak > 0.0 ? max(0.0, 1.0 - uBreak * 1.35) : 1.0;
  if (vK < 0.5) {
    // el tubo: el gas, casi blanco en el centro; el vidrio, más oscuro hacia el borde y con el brillo del cielo; y la luz, que corre
    // por él y se va vaciando mientras te espera
    float ang = fract(atan(vP.x, vP.y) / TAU + 1.0);
    float lit = mix(0.24, 1.0, smoothstep(-0.012, 0.012, uLeft - ang)) * on;
    float gas = 0.88 + 0.12 * sin(ang * TAU * 4.0 - uT * 6.0) + 0.06 * sin(ang * TAU * 11.0 + uT * 13.0);
    vec3 glass = mix(vec3(0.11, 0.12, 0.15), vec3(0.42, 0.45, 0.5), sky);
    vec3 neon = mix(uCol * (0.42 + 0.6 * f), vec3(1.0), smoothstep(0.55, 0.98, f) * (0.72 + 0.2 * uPulse)) * gas * (1.0 + 0.3 * uPulse + 0.15 * uNear);
    c = mix(glass * (0.5 + 0.5 * f), neon, lit) + vec3(0.9) * glint * 0.7;
    a = g = broken * near;
  } else if (vK < 1.5) {
    // las flechas: dos planos con su lomo, encendidas
    float side = 0.55 + 0.45 * clamp(dot(N, normalize(up + vec3(-0.4, 0.0, 0.6))), 0.0, 1.0);
    c = mix(vec3(0.2, 0.21, 0.24), uCol * (1.0 + 0.35 * uPulse) + 0.12, on) * side;
    a = g = broken * near;
  } else if (vK < 2.5) {
    // el resplandor alrededor del tubo: tiñe un poco lo de detrás y se le suma
    float r = length(vP.xy);
    g = exp(-abs(r - 1.14) * 7.5) * smoothstep(1.95, 1.4, r) * (0.5 + 0.25 * uPulse + 0.2 * uNear) * on * near * step(uBreak, 0.0);
    a = g * 0.6;
  } else if (vK < 3.5) {
    // detrás de la gema: su resplandor y un aro fino con marcas, que también se vacía
    float r = length(vP.xy), ang = fract(atan(vP.x, vP.y) / TAU + 1.0);
    float ring = smoothstep(0.075, 0.03, abs(r - 1.62)) * mix(0.18, 1.0, smoothstep(-0.012, 0.012, uLeft - ang));
    float mark = smoothstep(0.06, 0.02, abs(r - 1.86)) * step(0.72, fract(ang * 12.0 + uT * 0.25));
    float glow = pow(max(0.0, 1.0 - r / 2.2), 2.2) * (0.55 + 0.3 * uPulse), k = on * near * step(uBreak, 0.0);
    c = mix(uCol, vec3(1.0), 0.35 * ring);
    g = clamp(glow + mark * 0.7 + ring, 0.0, 1.0) * k;
    a = clamp(glow * 0.6 + mark * 0.7 + ring, 0.0, 1.0) * k;
  } else if (vK < 4.5) {
    // las caras de la gema: cada una con su tono, la luz del cielo en las de arriba, el fondo encendido y el destello en los cantos
    float t = 0.72 + 0.5 * fract(vW * 17.0 + dot(floor(N * 3.0 + 0.5), vec3(0.37, 0.61, 0.13)));
    float rim = pow(1.0 - f, 2.5), inner = 0.5 + 0.5 * sin(dot(vP, vec3(7.0, 5.0, 9.0)) + uT * 2.2);
    vec3 lit = uCol * t * (0.5 + 0.55 * f) + uCol * inner * 0.22 + mix(uCol, vec3(1.0), 0.6) * sky * sky * 0.55 + vec3(1.0) * glint * 0.9 + mix(uCol, vec3(1.0), 0.5) * rim * 0.6;
    c = mix(vec3(0.17, 0.18, 0.21) * (0.5 + sky), lit * (1.0 + 0.2 * uPulse), on);
    a = g = broken * near;
  } else if (vK < 5.5) {
    // la tapa del pulsador: círculos de luz que van hacia el centro, llamando a golpearla
    float r = length(vP.xz) / 0.12, w = 0.5 + 0.5 * cos(r * 11.0 + uT * 9.0);
    vec3 lit = mix(uCol * 0.62, mix(uCol, vec3(1.0), 0.72), w * smoothstep(1.0, 0.2, r) * (0.55 + 0.45 * uNear)) * (0.75 + 0.35 * f + 0.25 * uPulse);
    c = mix(vec3(0.16, 0.17, 0.2) * (0.6 + sky), lit, on) + vec3(0.8) * glint * 0.5;
    a = g = 1.0;
  } else if (vK > 9.5) {
    // la tinta (se va antes que lo que rodea: de cerca, un trazo negro)
    c = vec3(0.011, 0.006, 0.016);
    a = g = smoothstep(0.38, 0.7, length(vV));
  } else if (vK > 8.5) {
    // el acero, a la luz de la hora y con el reflejo del neón que lleva al lado
    vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz), st = vW < 0.25 ? vec3(0.07, 0.09, 0.14) : vW < 0.5 ? vec3(0.32, 0.36, 0.44) : vW < 0.75 ? vec3(0.56, 0.62, 0.69) : vec3(0.1, 0.12, 0.17);
    float d = dot(N, L), lit = smoothstep(0.0, 0.035, d);
    c = st * mix(uShade, uSun, lit) * (0.92 + 0.15 * clamp(d, 0.0, 1.0)) + 0.3 * uSun * smoothstep(0.9, 0.93, dot(reflect(-L, N), V)) * lit;
    c += uCol * on * (0.55 + 0.3 * uPulse) * exp(-length(vec2(length(vP.xy) - 1.14, vP.z - 0.04)) * 11.0);
    a = g = near;
  } else if (vK > 7.5) {
    // el aro de luz que se abre al acertar: fino, y se apaga mientras crece
    float r = length(vP.xy), k = clamp(uBreak * 2.3, 0.0, 1.0), rim = smoothstep(0.1, 0.0, abs(r - 0.9)), in_ = 0.4 * smoothstep(0.9, 0.0, abs(r - 0.9) * 1.6) * step(r, 0.9);
    c = mix(uCol, vec3(1.0), 0.6 * rim * (1.0 - k));
    g = clamp(rim + in_, 0.0, 1.0) * (1.0 - k * k) * smoothstep(0.15, 0.5, length(vV));
    a = g * 0.75;
  } else if (vK > 6.5) {
    // los trozos del soporte: acero, a la luz del cielo
    c = mix(vec3(0.09, 0.1, 0.13), vec3(0.4, 0.44, 0.52), sky) * (0.6 + 0.4 * f) + vec3(0.8) * glint * 0.6;
    a = g = broken * near;
  } else {
    // en el suelo: el resplandor del pulsador y la onda que sale de él (al golpearlo, grande y de una vez)
    float r = length(vP.xz), k = uBreak > 0.0 ? min(1.0, uBreak * 2.2) : fract(uT * 0.8), at = uBreak > 0.0 ? 0.2 + 0.72 * (1.0 - (1.0 - k) * (1.0 - k)) : 0.17 + 0.26 * k;
    float glow = smoothstep(0.42, 0.16, r) * step(uBreak, 0.0) * 0.5, w = smoothstep(uBreak > 0.0 ? 0.075 : 0.03, 0.0, abs(r - at)) * (1.0 - k) * (uBreak > 0.0 ? 1.4 : 0.8);
    c = mix(uCol, vec3(1.0), 0.4 * clamp(w, 0.0, 1.0));
    g = clamp(glow + w, 0.0, 1.0) * on;
    a = g * 0.7;
  }
  // (el color, a la pantalla antes de aclararlo: al revés, lo tenue salía demasiado claro y amarilleaba sobre la arena)
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * g, a) * uFade;
}`;

/** Los materiales de una pieza —lo sólido y su resplandor—, con los mismos uniformes (el programa es uno para todas). */
export function neonMaterial(color: number): { solid: ShaderMaterial; glow: ShaderMaterial; U: NeonUniforms } {
  const U: NeonUniforms = {
    uCol: { value: new Color(color) }, uT: { value: 0 }, uSpin: { value: 0 }, uPulse: { value: 0 }, uNear: { value: 0 }, uLeft: { value: 1 }, uOff: { value: 0 }, uBreak: { value: 0 },
    uFwd: { value: new Vector3(0, 0, -8) }, uG: { value: new Vector3(0, -20, 0) }, uPress: { value: 0 }, uFade: { value: 1 }, uWave: { value: 0 },
    uInk: { value: 1 }, uSun: COMIC.fig.sun, uShade: COMIC.fig.shadow, uSunDir: COMIC.fig.dir,
  };
  // (color ya multiplicado por su transparencia: en un mismo dibujo, lo que tapa —el tubo, las caras— y lo que solo suma luz)
  const make = (depthWrite: boolean): ShaderMaterial => new ShaderMaterial({ uniforms: U as unknown as ShaderMaterial['uniforms'], vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite, toneMapped: false, side: FrontSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  return { solid: make(true), glow: make(false), U };
}

/** El acero de la base del pulsador (con su color en cada punto). */
let STEEL: MeshStandardMaterial | null = null;
const steel = (): MeshStandardMaterial => (STEEL ??= new MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.42 }));

/** Junta mallas, cada una con su color (lineal). */
function painted(list: [BufferGeometry, number][]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new Color();
  for (const [geo, hex] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal;
    c.set(hex);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.computeBoundingSphere();
  return g;
}
/** Varias mallas en una. */
function join(list: BufferGeometry[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  for (const geo of list) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return g;
}
/** Una pieza de torno de cantos vivos: cada tramo del perfil ([radio, alto]), por separado. */
function lathe(profile: [number, number][], seg: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let i = 0; i + 1 < profile.length; i++) out.push(new LatheGeometry([new Vector2(...profile[i]), new Vector2(...profile[i + 1])], seg));
  return out;
}

const noInk = <T extends Mesh | Sprite>(m: T): T => {
  m.userData.noInk = true;
  return m;
};

// ---------------------------------------------------------------- el aro

let RING: [BufferGeometry, BufferGeometry] | null = null;
/** Radio del centro del tubo y su grosor (el hueco del aro mide 1). */
const TUBE = { r: 1.14, t: 0.085, z: 0.04, n: 16 };
/** Los tonos del acero (ver el sombreador): el canal, las patas de las grapas, su puente y los tornillos. */
const TONE = { rail: 0.1, leg: 0.4, clamp: 0.6, bolt: 0.9 };
function ringGeo(): [BufferGeometry, BufferGeometry] {
  if (RING) return RING;
  const S = new Light(), G = new Light();
  G.add(new PlaneGeometry(3.9, 3.9).translate(0, 0, -0.02), K.flat);
  G.add(new PlaneGeometry(2, 2), K.burst);
  // el soporte: un canal en el que va el tubo, abierto hacia ti, y las grapas que lo sujetan
  const rail: BufferGeometry[] = lathe([[1.03, 0.03], [1.03, -0.1], [1.06, -0.13], [1.24, -0.13], [1.27, -0.1], [1.27, 0.03], [1.235, 0.03], [1.235, -0.04], [1.065, -0.04], [1.065, 0.03], [1.03, 0.03]], 40);
  S.inked(join(rail).rotateX(Math.PI / 2), K.steel, undefined, TONE.rail);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU, put = (w: number, h: number, d: number, r: number, z: number, t: number): void => {
      S.inked(new BoxGeometry(w, h, d).translate(r, 0, z).rotateZ(a), K.steel, undefined, t);
    };
    put(0.27, 0.085, 0.03, 1.15, 0.145, TONE.clamp);
    put(0.03, 0.085, 0.17, 1.03, 0.07, TONE.leg);
    put(0.03, 0.085, 0.17, 1.27, 0.07, TONE.leg);
    S.add(new CylinderGeometry(0.022, 0.022, 0.03, 6).rotateX(Math.PI / 2).translate(1.235, 0, 0.165).rotateZ(a), K.steel, undefined, TONE.bolt);
  }
  for (let i = 0; i < TUBE.n; i++) {
    const a = (i / TUBE.n) * TAU, m = a + Math.PI / TUBE.n;
    S.add(new TorusGeometry(TUBE.r, TUBE.t, 8, 5, TAU / TUBE.n).rotateZ(a).translate(0, 0, TUBE.z), K.tube, new Vector3(Math.cos(m) * TUBE.r, Math.sin(m) * TUBE.r, TUBE.z));
    // (los trozos del soporte, cada uno con su curva)
    S.add(new TorusGeometry(1.15, 0.11, 4, 2, (TAU / TUBE.n) * 0.92).rotateZ(a).translate(0, 0, -0.05), K.frag, new Vector3(Math.cos(m) * 1.15, Math.sin(m) * 1.15, -0.05));
  }
  // las flechas: la punta hacia el hueco y un lomo por el medio
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, s = 1.15, T = [0, -0.13 * s, 0], N = [0, 0.03 * s, 0.05], A = [-0.12 * s, 0.09 * s, 0], B = [0.12 * s, 0.09 * s, 0];
    // (de cara a ti: el hueco se ve desde +Z)
    S.add(facets([...T, ...N, ...A, ...T, ...B, ...N]).translate(0, 1.5, 0.02).rotateZ(a - Math.PI / 2), K.chev, new Vector3(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.02));
  }
  return (RING = [S.build(), G.build()]);
}

/** El aro de neón de la cabeza (el hueco mide 1: el juego lo escala al suyo). */
export interface TouchRingParts {
  grp: Group;
  /** Lo sólido y su resplandor. */
  solid: Mesh;
  glow: Mesh;
  U: NeonUniforms;
}
export function createTouchRing(color = 0x3cf0c6): TouchRingParts {
  return { ...neonPair('touch-ring', ringGeo(), color) };
}
// las dos mallas de una pieza, en su grupo
function neonPair(name: string, geo: [BufferGeometry, BufferGeometry], color: number): TouchRingParts {
  const grp = new Group(), M = neonMaterial(color), solid = noInk(new Mesh(geo[0], M.solid)), glow = noInk(new Mesh(geo[1], M.glow));
  grp.name = name;
  grp.add(solid, glow);
  return { grp, solid, glow, U: M.U };
}

// ---------------------------------------------------------------- el diamante

let GEM: [BufferGeometry, BufferGeometry] | null = null;
function gemGeo(): [BufferGeometry, BufferGeometry] {
  if (GEM) return GEM;
  const S = new Light(), G = new Light(), N = 8, all: number[] = [];
  G.add(new PlaneGeometry(4.4, 4.4), K.face);
  G.add(new PlaneGeometry(2, 2), K.burst);
  // la talla, por anillos (radio y alto): la mesa, la corona, el filetín y el pabellón; ocho gajos
  const P = (r: number, y: number, i: number, h = 0): number[] => [Math.cos(((i + h) / N) * TAU) * r, y, Math.sin(((i + h) / N) * TAU) * r];
  for (let i = 0; i < N; i++) {
    const t: number[] = [], tri = (...v: number[][]): void => {
      for (const p of v) t.push(...p);
    };
    const T = P(0.52, 0.78, i, 0.5), T1 = P(0.52, 0.78, i - 1, 0.5), C = P(0.86, 0.46, i), C1 = P(0.86, 0.46, i + 1), G = P(1, 0.1, i, 0.5), G1 = P(1, 0.1, i - 1, 0.5), B = P(1, -0.02, i, 0.5), B1 = P(1, -0.02, i - 1, 0.5), Q = P(0.56, -0.62, i), Q1 = P(0.56, -0.62, i + 1), E = [0, -1.18, 0];
    tri([0, 0.78, 0], T, T1);
    tri(T1, T, C);
    tri(T, C1, C);
    tri(C, G, G1);
    tri(C, C1, G);
    tri(G1, G, B1);
    tri(G, B, B1);
    tri(B1, B, Q);
    tri(B, Q1, Q);
    tri(Q, Q1, E);
    const a = ((i + 0.25) / N) * TAU;
    S.add(facets(t), K.gem, new Vector3(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55));
    all.push(...t);
  }
  S.ink(facets(all));
  return (GEM = [S.build(), G.build()]);
}

/** El diamante de las manos, con su resplandor y, encima, el icono de la mano que lo toca. */
export interface TouchGemParts extends TouchRingParts {
  icon: Sprite;
  iconMat: SpriteMaterial;
}
export function createTouchGem(color = 0x4aa8ff): TouchGemParts {
  const p = neonPair('touch-gem', gemGeo(), color), { icon, iconMat } = handSprite(0.23);
  p.solid.scale.set(0.09, 0.105, 0.09);
  p.glow.scale.setScalar(0.09);
  p.grp.add(icon);
  return { ...p, icon, iconMat };
}
function handSprite(y: number): { icon: Sprite; iconMat: SpriteMaterial } {
  const iconMat = new SpriteMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }), icon = noInk(new Sprite(iconMat));
  icon.scale.set(0.14, 0.14, 1);
  icon.position.y = y;
  return { icon, iconMat };
}

// ---------------------------------------------------------------- el pulsador

let PAD: [BufferGeometry, BufferGeometry] | null = null, PAD_STEEL: BufferGeometry | null = null;
function padGeo(): [BufferGeometry, BufferGeometry] {
  if (PAD) return PAD;
  const S = new Light(), G = new Light();
  G.add(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2).translate(0, 0.006, 0), K.wave);
  S.add(new LatheGeometry([new Vector2(0.124, 0.022), new Vector2(0.122, 0.046), new Vector2(0.11, 0.054), new Vector2(0.06, 0.06), new Vector2(0.0001, 0.062)], 32), K.cap);
  return (PAD = [S.build(), G.build()]);
}
function padSteel(): BufferGeometry {
  if (PAD_STEEL) return PAD_STEEL;
  const list: [BufferGeometry, number][] = [];
  const prof = lathe([[0.205, 0], [0.2, 0.022], [0.17, 0.038], [0.135, 0.038], [0.128, 0.02]], 32);
  for (let i = 0; i < prof.length; i++) list.push([prof[i], i === 1 ? 0xd8a52a : 0x3e4656]);
  for (let k = 0; k < 6; k++) list.push([new CylinderGeometry(0.009, 0.009, 0.01, 6).translate(0.153, 0.042, 0).rotateY((k / 6) * TAU), 0xaab3c0]);
  return (PAD_STEEL = painted(list));
}

/** El pulsador del suelo (Slam): la base atornillada, la tapa de luz y su onda en el suelo. */
export interface TouchPadParts extends TouchRingParts {
  icon: Sprite;
  iconMat: SpriteMaterial;
}
export function createTouchPad(color = 0x4aa8ff): TouchPadParts {
  const p = neonPair('touch-pad', padGeo(), color), { icon, iconMat } = handSprite(0.22);
  p.grp.add(new Mesh(padSteel(), steel()), icon);
  return { ...p, icon, iconMat };
}
