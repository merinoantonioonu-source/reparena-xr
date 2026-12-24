/**
 * El desierto de alrededor de la fortaleza (RepArena, src/38_comic.js: comicWorldBuild), con cada cosa donde estaba (el mismo
 * azar, semilla 23), pero de verdad (pedido del usuario: «mejora el realismo de los escenarios de Arcos»; las mesetas eran
 * conos lisos apilados de colores de golosina, las rocas flotaban en el aire y las columnas, tubos): mesetas de arenisca con su
 * talud de derrubios, paredes de contrafuertes y grietas, repisas y remate de roca dura; ruinas de columnas estriadas de
 * tambores, con su basa, las rotas con los trozos en el suelo; arcos de dovelas; un arco de roca natural y chimeneas de hadas
 * donde estaban las rocas que flotaban (nada flota); y dos sierras al fondo que se pierden en la calima.
 *  - Todo lo de cerca, una sola malla de caras planas: el sombreado de cómic la corta en luz y sombra y le pone su contorno
 *    (ComicSystem). Las capas de la roca, los churretes y la arena posada en las repisas los dibuja su sombreador.
 *  - Lo pequeño, con su sombra de contacto en la arena (otra malla).
 * Origen en el centro de la arena, a ras de suelo. Determinista (el editor y el juego sacan lo mismo).
 */
import { BufferAttribute, BufferGeometry, BoxGeometry, Color, CylinderGeometry, DoubleSide, Euler, Group, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { mulberry } from './arena.scene-asset.js';
import { duneH } from '../env/desert.js';
import { NOISE_GLSL } from './lib/noise.js';
import { asLand } from '../style/daylight.js';

const TAU = Math.PI * 2;

// las piezas, juntas en una sola malla con su color en cada vértice (como el Kit de RepArena) y si es roca viva (1: con capas,
// churretes y arena en las repisas) o piedra labrada (0)
class Kit {
  readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly rock: number[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();
  private readonly one = new Vector3(1, 1, 1);
  /** Una pieza de una geometría, de un color; `sh`, lo que se oscurece por abajo (0 a 1). */
  add(geo: BufferGeometry, hex: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, rock = 0): void {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Color(hex);
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.one);
    g.applyMatrix4(this.m);
    for (let i = 0; i < p.count; i++) this.vert(p.getX(i), p.getY(i), p.getZ(i), c, 1, rock);
  }
  private vert(x: number, y: number, z: number, c: Color, k: number, rock: number): void {
    this.pos.push(x, y, z);
    this.col.push(c.r * k, c.g * k, c.b * k);
    this.rock.push(rock);
  }
  /** Una superficie de anillos apilados: cada uno, sus puntos (x, y, z), su color y, por punto, cuánto se oscurece (`flip`: con
   * los anillos hacia el otro lado, para que la cara de fuera sea la que se ve). */
  loft(rows: { p: number[][]; c: Color; k: number[] }[], rock: number, flip = false): void {
    for (let i = 0; i < rows.length - 1; i++) {
      const A = rows[flip ? i + 1 : i], B = rows[flip ? i : i + 1], n = A.p.length;
      for (let j = 0; j < n; j++) {
        const h = (j + 1) % n, quad: [typeof A, number][] = [[A, j], [B, j], [A, h], [A, h], [B, j], [B, h]];
        for (const [R, t] of quad) this.vert(R.p[t][0], R.p[t][1], R.p[t][2], R.c, R.k[t], rock);
      }
    }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('aRock', new BufferAttribute(new Float32Array(this.rock), 1));
    g.computeVertexNormals();
    return g;
  }
}

const cyl = (rt: number, rb: number, h: number, seg: number): BufferGeometry => new CylinderGeometry(rt, rb, h, seg);
// los colores de cada clase de meseta: tres capas de pared, la repisa y el remate (arenisca coral, la malva del desierto
// pintado y la dorada)
const BANDS = [
  ['#d28069', '#e4a884', '#bf6a59', '#ecc3a0', '#f2d8b6'],
  ['#b08d9d', '#c9abb3', '#997a8c', '#d8c0c2', '#e8d8d6'],
  ['#d89a6c', '#e8be90', '#c7845c', '#eecca0', '#f6e0bc'],
];
const SAND = new Color('#ebc7a1');
const STONE = ['#ead8b6', '#e0caa2', '#d3ba90'];

/** Una meseta: `floors`, sus pisos (alto, radio de abajo y de arriba); sale de un talud de derrubios y acaba en su remate. */
function butte(k: Kit, x: number, z: number, ry: number, floors: { h: number; r0: number; r1: number }[], P: string[], seed: number): void {
  const R = mulberry(seed), N = 18, f: number[] = [], pal = P.map((c) => new Color(c));
  // los contrafuertes y las grietas que los separan (uno sí, uno no), y la planta, algo alargada
  for (let j = 0; j < N; j++) f.push((j % 2 ? -0.085 - 0.075 * R() : 0.03 + 0.07 * R()) * (R() < 0.2 ? 0.35 : 1));
  const el = 0.1 + 0.16 * R(), eph = R() * TAU;
  const ring = (y: number, r: number, amp: number, c: Color, tone: number, jit = 0): { p: number[][]; c: Color; k: number[] } => {
    const p: number[][] = [], kk: number[] = [];
    for (let j = 0; j < N; j++) {
      const a = ry + (j / N) * TAU, q = r * (1 + f[j] * amp + el * 0.5 * Math.cos(2 * a + eph) + jit * (R() - 0.5));
      p.push([x + Math.cos(a) * q, y + jit * 0.8 * (R() - 0.5), z + Math.sin(a) * q]);
      kk.push(tone * (1 - (j % 2 ? 0.2 : -0.03) * amp)); // (el fondo de las grietas, más oscuro)
    }
    return { p, c, k: kk };
  };
  const F0 = floors[0], tH = Math.min(F0.h * 0.5, 0.9 + F0.r0 * 0.22), mixC = (a: Color, b: Color, t: number): Color => a.clone().lerp(b, t);
  // el talud: de la arena a la pared, cada vez más empinado
  const rows = [ring(-0.35, F0.r0 * 1.62, 0.3, SAND, 1), ring(0.16 * tH, F0.r0 * 1.4, 0.5, mixC(SAND, pal[0], 0.25), 1, 0.05), ring(0.5 * tH, F0.r0 * 1.17, 0.7, mixC(SAND, pal[0], 0.55), 0.97, 0.05), ring(tH, F0.r0 * 1.0, 0.9, pal[0], 0.9)];
  let y = 0;
  floors.forEach((F, i) => {
    const c = pal[i % 3], y0 = i ? y : tH;
    if (i) rows.push(ring(y, F.r0, 1, pal[3], 0.96), ring(y + 0.02, F.r0 * 0.995, 1, c, 0.86));
    rows.push(ring(y0 + (y + F.h - y0) * 0.45, F.r0 + (F.r1 - F.r0) * 0.55, 1.25, c, 1, 0.02), ring(y + F.h * 0.86, F.r1 * 1.015, 1.1, c, 1.02), ring(y + F.h * 0.88, F.r1 * 1.05, 0.95, pal[3], 1), ring(y + F.h, F.r1 * 1.03, 0.9, pal[3], 1.03));
    y += F.h;
  });
  // el remate: una losa de roca dura que sobresale, y su cara de arriba
  const r = floors[floors.length - 1].r1 * 0.95;
  rows.push(ring(y + 0.02, r * 0.97, 0.8, pal[2], 0.8), ring(y + 0.25, r * 1.03, 0.8, pal[4], 0.98), ring(y + 0.75, r, 0.7, pal[4], 1.04), ring(y + 0.95, r * 0.55, 0.5, pal[4], 1.05), ring(y + 1.0, 0.01, 0, pal[4], 1.05));
  k.loft(rows, 1);
}

/** Una columna: su plinto medio enterrado, la basa y el fuste estriado de tambores (con juntas); entera, con su capitel; rota,
 * con la cima partida en diagonal y los trozos en la arena. */
function column(k: Kit, x: number, z: number, h: number, rx: number, ry: number, rz: number, cap: boolean, R: () => number): void {
  const y0 = duneH(x, z), out = Math.atan2(z, x);
  k.add(new BoxGeometry(1.3, 0.42, 1.3), STONE[2], x, y0 + 0.06, z, 0, ry, 0);
  k.add(cyl(0.56, 0.62, 0.16, 16), STONE[1], x, y0 + 0.35, z, 0, ry, 0);
  const N = 16, drums = Math.max(2, Math.round((h - 0.4) / 0.85)), dh = (h - 0.4) / drums, tone = STONE.map((c) => new Color(c));
  const at = (y: number, r: number, spin: number, cut: number, cd: number): number[][] => {
    const p: number[][] = [];
    for (let j = 0; j < N; j++) {
      const a = spin + (j / N) * TAU, q = r * (j % 2 ? 0.915 : 1), yy = y + cut * Math.cos(a - cd) * r;
      // (toda la columna, vencida un poco hacia un lado)
      p.push([x + Math.cos(a) * q + rz * -yy, y0 + yy, z + Math.sin(a) * q + rx * yy]);
    }
    return p;
  };
  const kk = (t: number): number[] => Array.from({ length: N }, (_, j) => t * (j % 2 ? 0.84 : 1));
  for (let d = 0; d < drums; d++) {
    const b = 0.42 + d * dh, last = d === drums - 1, r = 0.47 - 0.05 * (d / drums), spin = ry + (R() - 0.5) * 0.12, c = tone[Math.floor(R() * 2)], cut = last && !cap ? 0.35 + 0.4 * R() : 0, cd = R() * TAU;
    k.loft([
      { p: at(b, r * 0.93, spin, 0, 0), c, k: kk(0.6) },
      { p: at(b + 0.035, r, spin, 0, 0), c, k: kk(0.95) },
      { p: at(b + dh - 0.035, r * 0.985, spin, cut, cd), c, k: kk(1) },
      { p: at(b + dh, r * 0.92, spin, cut, cd), c, k: kk(0.7) },
      ...(last ? [{ p: at(b + dh, 0.01, spin, cut, cd), c, k: kk(cut ? 1.02 : 0.7) }] : []), // (la cara de arriba, solo donde se ve)
    ], 0);
  }
  const tx = x - rz * h, tz = z + rx * h;
  if (cap) {
    k.add(cyl(0.6, 0.42, 0.24, 16), STONE[0], tx, y0 + h + 0.14, tz, rx, ry, rz);
    k.add(new BoxGeometry(1.2, 0.24, 1.2), STONE[1], tx, y0 + h + 0.38, tz, rx, ry, rz);
    return;
  }
  // un tambor y un par de cascotes, caídos hacia fuera y medio hundidos
  const a = out + (R() - 0.5) * 1.1, d = 1.5 + R() * 0.6, fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d;
  k.add(cyl(0.43, 0.45, 0.8, 14), STONE[0], fx, duneH(fx, fz) + 0.3, fz, Math.PI / 2, 0, a + 0.8);
  for (let i = 0; i < 3; i++) {
    const b = out + (R() - 0.5) * 2.2, e = 1.0 + R() * 1.4, s = 0.16 + R() * 0.2, cx = x + Math.cos(b) * e, cz = z + Math.sin(b) * e;
    k.add(new BoxGeometry(s * 1.4, s, s * 1.1), STONE[i % 3], cx, duneH(cx, cz) + s * 0.3, cz, R() * 0.6, R() * 3, R() * 0.5);
  }
}

/** Un arco de piedra: dos pilares de sillares y su medio punto de dovelas; `gap`, las que faltan (caídas al pie). */
function arch(k: Kit, a: number, r: number, gap: number, R: () => number): void {
  const x = Math.cos(a) * r, z = Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a), yaw = -a + Math.PI / 2, y0 = duneH(x, z), top = 2.72;
  for (const s of [-1, 1]) {
    const px = x + tx * s * 1.5, pz = z + tz * s * 1.5;
    k.add(new BoxGeometry(1.12, 0.36, 1.25), STONE[2], px, y0 + 0.08, pz, 0, yaw, 0);
    for (let i = 0; i < 4; i++) k.add(new BoxGeometry(0.9 + 0.05 * R(), 0.57, 1.02 + 0.05 * R()), STONE[i % 2], px + (R() - 0.5) * 0.04, y0 + 0.26 + 0.29 + i * 0.585, pz + (R() - 0.5) * 0.04, 0, yaw + (R() - 0.5) * 0.03, 0);
    k.add(new BoxGeometry(1.1, 0.16, 1.18), STONE[0], px, y0 + top - 0.04, pz, 0, yaw, 0); // la imposta
  }
  const V = 9, ink = STONE.map((c) => new Color(c));
  for (let i = 0; i < V; i++) {
    const g0 = (i / V) * Math.PI + 0.012, g1 = ((i + 1) / V) * Math.PI - 0.012;
    if (i >= V - 1 - gap && i < V - 1) {
      // (caída: a su pie, tumbada en la arena)
      const d = 0.6 + R() * 1.2, e = (R() - 0.5) * 2.4, fx = x + tx * e + Math.cos(a) * d, fz = z + tz * e + Math.sin(a) * d;
      k.add(new BoxGeometry(0.62, 0.5, 0.95), STONE[i % 2], fx, duneH(fx, fz) + 0.14, fz, R() * 0.5, R() * 3, R() * 0.4);
      continue;
    }
    // la dovela: una cuña entre dos radios, de 0,95 a 1 m de fondo (la clave, algo más alta)
    const ro = i === (V - 1) / 2 ? 1.98 : 1.82, dp = 0.5, P = (g: number, q: number, w: number): number[] => {
      const u = Math.cos(g) * q, y = y0 + top + 0.04 + Math.sin(g) * q;
      return [x + tx * u + Math.cos(a) * w, y, z + tz * u + Math.sin(a) * w];
    };
    const ringAt = (w: number, s: number): number[][] => [P(g0 + s, 1.05 + s, w), P(g1 - s, 1.05 + s, w), P(g1 - s, ro - s, w), P(g0 + s, ro - s, w)];
    const c = ink[i % 2], one = [1, 1, 1, 1];
    k.loft([{ p: ringAt(-dp, 0.5).map(() => P((g0 + g1) / 2, (1.05 + ro) / 2, -dp)), c, k: one }, { p: ringAt(-dp, 0.02), c, k: one }, { p: ringAt(dp, 0.02), c, k: one }, { p: ringAt(dp, 0.5).map(() => P((g0 + g1) / 2, (1.05 + ro) / 2, dp)), c, k: one }], 0, true);
  }
}

/** Una chimenea de hadas: un cuello de arenisca comido por el viento con una roca dura en equilibrio encima. */
function hoodoo(k: Kit, x: number, z: number, s: number, h: number, P: string[], R: () => number, N = 12): void {
  const y0 = duneH(x, z), pal = P.map((c) => new Color(c)), lean = (R() - 0.5) * 0.12;
  const prof: [number, number, Color][] = [[-0.3, 1.55, SAND], [0.08, 1.2, pal[0]], [0.26, 0.92, pal[1]], [0.42, 0.98, pal[2]], [0.55, 0.76, pal[1]], [0.68, 0.64, pal[0]], [0.735, 0.7, pal[2]], [0.765, 1.0, pal[3]], [0.85, 1.14, pal[4]], [0.93, 0.98, pal[4]], [0.985, 0.55, pal[4]], [1, 0.02, pal[4]]];
  k.loft(prof.map(([t, r, c]) => {
    const y = t < 0 ? y0 + t : y0 + t * h, p: number[][] = [], kk: number[] = [];
    for (let j = 0; j < N; j++) {
      const a = (j / N) * TAU, q = r * s * (1 + (R() - 0.5) * 0.24 + 0.12 * Math.cos(2 * a + lean * 40) + (j % 2 ? -0.05 : 0.04));
      p.push([x + Math.cos(a) * q + lean * t * h, y + (R() - 0.5) * 0.05 * h * (t > 0.7 && t < 1 ? 1 : 0.4), z + Math.sin(a) * q]);
      kk.push(0.94 + 0.12 * R());
    }
    return { p, c, k: kk };
  }), 1);
}

/** Un arco natural, tallado por el viento en una aleta de roca (como los de los desiertos de arenisca): `w`, lo que abre. */
function rockArch(k: Kit, a: number, r: number, w: number, h: number, P: string[], R: () => number): void {
  const x = Math.cos(a) * r, z = Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a), N = 9, S = 16, pal = P.map((c) => new Color(c)), rows: { p: number[][]; c: Color; k: number[] }[] = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, g = Math.PI * t, side = Math.cos(g), up = Math.pow(Math.sin(g), 0.72), cx = side * w * (0.5 + 0.08 * (1 - up)), cy = up * h - 0.4;
    // (gruesa en los pies y delgada en lo alto, más por un lado que por otro)
    const th = (0.34 - 0.17 * up + 0.05 * side + 0.05 * (R() - 0.5)) * w * 0.62, nx = side / w, ny = Math.max(0.0001, up) / h, nl = Math.hypot(nx, ny), p: number[][] = [], kk: number[] = [];
    for (let j = 0; j < N; j++) {
      const b = (j / N) * TAU, q = th * (1 + (R() - 0.5) * 0.24), o = Math.cos(b) * q, d = Math.sin(b) * q * 0.8, u = cx + (nx / nl) * o, y = cy + (ny / nl) * o;
      p.push([x + tx * u + Math.cos(a) * d, y, z + tz * u + Math.sin(a) * d]);
      kk.push(0.92 + 0.14 * R());
    }
    rows.push({ p, c: pal[Math.floor(2.99 * Math.abs(Math.sin(i * 1.7)))], k: kk });
  }
  k.loft(rows, 1, true);
}

/** El material de la roca y la piedra: caras planas con el color de cada vértice y, dibujado encima, lo de la roca viva. */
function rockMaterial(): MeshStandardMaterial {
  const m = asLand(new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 }));
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute float aRock;\nvarying float vRk;\nvarying vec3 vRp, vRn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRk = aRock;\n  vRp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vRn = normal;');
    sh.fragmentShader = `#define COMIC_MATE\nvarying float vRk;\nvarying vec3 vRp, vRn;\n${NOISE_GLSL}` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    float ny = normalize(vRn).y, wall = 1.0 - smoothstep(0.35, 0.75, abs(ny)), hh = vRp.x * 0.83 + vRp.z * 0.57, far = 1.0 - smoothstep(20.0, 75.0, length(vRp.xz));
    if (vRk > 0.5) {
      // las capas de la arenisca: finas y casi tumbadas, algo onduladas, unas claras y otras rojizas
      float w = vRp.y + 1.3 * nz(vRp.xz * 0.09) + 0.35 * nz(vec2(hh * 0.5, vRp.y * 0.3)), a = nz1(w * 1.15), b = nz1(w * 3.7 + 40.0), t = nz1(w * 9.0 + 90.0);
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.84, 0.74, 0.73), vec3(1.1, 1.08, 1.02), a) * (0.9 + 0.2 * b) * (1.0 + 0.14 * (t - 0.5) * far), wall);
      // los churretes oscuros que baja la lluvia por las paredes
      float st = smoothstep(0.56, 0.86, nz(vec2(hh * 1.5, vRp.y * 0.11 + 5.0))) * (0.6 + 0.4 * nz(vec2(hh * 6.0, vRp.y * 0.2)));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.62, 0.64), st * wall * 0.75);
      // la arena posada en las repisas y en el talud
      float flat_ = smoothstep(0.45, 0.85, ny + (nz(vRp.xz * 0.7) - 0.5) * 0.35);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.57, 0.36), flat_ * 0.6);
    } else {
      // la piedra labrada: gastada, a manchas, y con la arena subida por el pie
      diffuseColor.rgb *= 0.86 + 0.24 * nz(vec2(hh * 3.0, vRp.y * 3.0)) + 0.08 * (nz(vec2(hh * 11.0, vRp.y * 11.0)) - 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.57, 0.36), 0.7 * (1.0 - smoothstep(0.12, 0.6 + 0.5 * nz(vec2(hh * 2.0, 3.0)), vRp.y)));
    }
  }`);
  };
  m.customProgramCacheKey = () => 'desert-rock';
  return m;
}

/** Las sombras de contacto: manchas suaves en la arena bajo cada cosa pequeña (x, z, medio ancho, medio fondo). */
function shades(list: [number, number, number, number][]): Mesh {
  const pos: number[] = [], uv: number[] = [];
  for (const [x, z, w, d] of list) {
    const y = duneH(x, z) + 0.035, c = (a: number, b: number): void => {
      const px = x + a * w, pz = z + b * d;
      pos.push(px, Math.max(y, duneH(px, pz) + 0.035), pz);
      uv.push(a, b);
    };
    c(-1, -1); c(-1, 1); c(1, 1);
    c(-1, -1); c(1, 1); c(1, -1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const m = new Mesh(g, new ShaderMaterial({
    vertexShader: 'varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vQ; void main() { float d = length(vQ); gl_FragColor = vec4(0.24, 0.13, 0.11, 0.62 * pow(max(0.0, 1.0 - d), 1.25)); }',
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false, toneMapped: false,
  }));
  m.name = 'valley-shades';
  m.renderOrder = -1;
  m.userData.noInk = true;
  return m;
}

/** Una sierra del fondo, a `r` m: la silueta de picos y, por delante, sus laderas, las que dan al sol claras y las otras en
 * sombra; por abajo se pierde en la calima. Sin luz ni niebla (un fondo pintado). */
function sierra(r: number, N: number, lo: number, hi: number, lit: string, dark: string, haze: string, hz: number, R: () => number, out: { pos: number[]; col: number[] }, line?: number[]): void {
  const pk: number[] = [], C = { lit: new Color(lit), dark: new Color(dark), haze: new Color(haze) }, c = new Color();
  const h1 = Array.from({ length: 9 }, () => R());
  for (let i = 0; i < N; i++) {
    // (macizos grandes, y picos encima)
    const g = (i / N) * 9, a = Math.floor(g), f = g - a, big = h1[a % 9] + (h1[(a + 1) % 9] - h1[a % 9]) * f * f * (3 - 2 * f);
    pk.push(lo + (hi - lo) * (0.25 + 0.75 * big) * (i % 2 ? 0.62 + 0.2 * R() : 0.8 + 0.3 * R()));
  }
  const P = (i: number, y: number): [number, number, number] => {
    const a = (i / N) * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const v = (p: [number, number, number], base: Color): void => {
    c.copy(base).lerp(C.haze, Math.max(0, Math.min(1, 1 - (p[1] - 1) / hz)));
    out.pos.push(...p);
    out.col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i < N; i++) {
    const h = pk[i], n = pk[(i + 1) % N], A = P(i, -2), B = P(i + 1, -2), T = P(i, h), U = P(i + 1, n);
    // un pliegue a media ladera parte cada cara en dos: la que mira al sol y la otra
    const mid = P(i + 0.5 + (R() - 0.5) * 0.35, Math.min(h, n) * (0.35 + 0.3 * R())), up = n > h, L1 = up ? C.dark : C.lit, L2 = up ? C.lit : C.dark;
    v(T, L1); v(A, L1); v(mid, L1);
    v(U, L2); v(mid, L2); v(B, L2);
    v(T, L1); v(mid, L1); v(U, L1);
    v(A, L2); v(B, L2); v(mid, L2);
    if (line) line.push(...T, ...U);
  }
}

/** El valle entero (ver arriba). */
export function createComicValley(): Group {
  const root = new Group();
  root.name = 'comic-valley';
  const R = mulberry(23), D = mulberry(907), k = new Kit(), sh: [number, number, number, number][] = [];
  // mesetas: tres o cuatro pisos que se estrechan (con el mismo azar que RepArena; los detalles, con otro)
  const taken: [number, number, number][] = [];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU + R() * 0.3, r = 30 + R() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r, P = BANDS[i % 3], floors = 3 + (R() < 0.4 ? 1 : 0), F: { h: number; r0: number; r1: number }[] = [];
    let rad = 4 + R() * 5;
    const ry = R() * TAU;
    taken.push([x, z, rad * 1.65]);
    for (let f = 0; f < floors; f++) {
      const h = 2.5 + R() * 4.5, rt = rad * (0.78 + R() * 0.1);
      F.push({ h, r0: rad, r1: rt });
      rad = rt * (0.92 - R() * 0.1);
    }
    butte(k, x, z, ry, F, P, 700 + i);
  }
  // ruinas: columnas, unas con su capitel y otras rotas
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.35 + R() * 0.25, r = 13 + R() * 7, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.6 + R() * 3.2;
    const rx = (R() - 0.5) * 0.12, ry = R() * 3, rz = (R() - 0.5) * 0.12, cap = R() < 0.5; // (en el orden de RepArena: mismo azar)
    if (cap) R();
    R();
    column(k, x, z, h, rx, ry, rz, cap, D);
    sh.push([x, z, 1.5, 1.5]);
  }
  // dos arcos de piedra: uno entero y otro medio caído
  for (const [a, gap] of [[2.2, 4], [4.1, 0]]) {
    arch(k, a, 17, gap, D);
    for (const s of [-1, 1]) sh.push([Math.cos(a) * 17 - Math.sin(a) * s * 1.5, Math.sin(a) * 17 + Math.cos(a) * s * 1.5, 1.4, 1.4]);
  }
  // donde estaban las rocas que flotaban: chimeneas de hadas, apoyadas en la arena (nada flota); y un arco natural
  for (let i = 0; i < 5; i++) {
    const a = R() * TAU, r = 38 + R() * 22;
    let q = Math.min(52, r);
    const y = R() * 12, s = 2.5 + R() * 3, P = BANDS[(i + 1) % 3];
    R();
    R();
    // (fuera de las mesetas: un paso más cerca o más lejos)
    for (let t = 0; t < 12 && taken.some((m) => Math.hypot(Math.cos(a) * q - m[0], Math.sin(a) * q - m[1]) < m[2] + 2.5); t++) q = 26 + ((q - 26 + 5) % 28);
    for (let j = 0; j < 3; j++) {
      const b = D() * TAU, d = j ? 2.5 + 2.5 * D() : 0, g = j ? 0.45 + 0.3 * D() : 1;
      hoodoo(k, Math.cos(a) * q + Math.cos(b) * d, Math.sin(a) * q + Math.sin(b) * d, s * 0.42 * g, (6.5 + y * 0.45) * g, P, D, j ? 8 : 12);
    }
  }
  rockArch(k, -0.53, 33, 11, 11.5, BANDS[0], D);
  const land = new Mesh(k.build(), rockMaterial());
  land.name = 'valley-land';
  root.add(land, shades(sh));
  // dos sierras al fondo: la lejana, casi del color de la calima; la de delante, más oscura y con su borde de tinta
  const far = { pos: [] as number[], col: [] as number[] }, line: number[] = [];
  sierra(150, 72, 20, 46, '#cdbbe0', '#bca9d6', '#e3d3e4', 26, D, far);
  sierra(118, 96, 8, 25, '#c3a3c9', '#a083b8', '#dcc6dc', 13, D, far, line);
  const mg = new BufferGeometry();
  mg.setAttribute('position', new BufferAttribute(new Float32Array(far.pos), 3));
  mg.setAttribute('color', new BufferAttribute(new Float32Array(far.col), 3));
  const mountains = new Mesh(mg, new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide, toneMapped: false }));
  mountains.name = 'valley-mountains';
  const lg = new BufferGeometry();
  lg.setAttribute('position', new BufferAttribute(new Float32Array(line), 3));
  const ridge = new LineSegments(lg, new LineBasicMaterial({ color: 0x4c3560, fog: false }));
  ridge.name = 'valley-ridge';
  root.add(mountains, ridge);
  return root;
}
