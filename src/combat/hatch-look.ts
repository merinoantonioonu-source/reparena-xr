/**
 * Lo que se ve en el suelo de la batalla diminuta, aparte de los bichos (src/combat/hatch-foes.ts): el **golpe de cada flexión** —un frente
 * que corre por el suelo desde debajo de tu cara, con sus grietas, que se encienden y se apagan— y las **estrellitas** de los que ha
 * tumbado. Todo con uniformes e instancias: nada se crea en plena ronda.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from '@iwsdk/core';
import { NOISE_GLSL } from '../scene-assets/lib/noise.js';
import { warmKeep } from '../style/warm.js';
import { lightMat } from './inch-look.js';

/** Lo que tarda en borrarse el golpe (s). */
const LAST = 1.15;

/** Una grieta: una tira quebrada desde `a` (rad) y `r` (0, el centro; 1, hasta donde llega), con sus ramas. Cada punta lleva dónde está
 * (x, z, de 0 a 1), hacia qué lado se ensancha y cuánto (m), a qué distancia del centro (para encenderse cuando pasa el frente) y de qué
 * lado es (−1 o 1). */
function crack(out: number[], a: number, r: number, end: number, w: number, depth: number, R: () => number): void {
  let x = Math.cos(a) * r, z = Math.sin(a) * r, dir = a, px = 0, pz = 0, pw = 0, first = true;
  const r0 = r;
  while (r < end) {
    dir = a + (R() - 0.5) * 1.5 * (0.6 + 0.4 * R());
    const st = 0.045 + 0.075 * R(), nx = -Math.sin(dir), nz = Math.cos(dir), k = Math.max(0, 1 - (r - r0) / (end - r0)), hw = w * (0.25 + 0.75 * k) * (0.7 + 0.6 * R());
    if (first) {
      px = nx;
      pz = nz;
      pw = w * 0.4;
      first = false;
    }
    const x1 = x + Math.cos(dir) * st, z1 = z + Math.sin(dir) * st, r1 = Math.hypot(x1, z1), e = r1 >= end ? 0.05 : 1;
    const P = (X: number, Z: number, Nx: number, Nz: number, W: number, side: number, D: number): void => void out.push(X, Z, D, Nx * W * side, Nz * W * side, side);
    P(x, z, px, pz, pw, -1, r);
    P(x, z, px, pz, pw, 1, r);
    P(x1, z1, nx, nz, hw * e, 1, r1);
    P(x, z, px, pz, pw, -1, r);
    P(x1, z1, nx, nz, hw * e, 1, r1);
    P(x1, z1, nx, nz, hw * e, -1, r1);
    if (depth > 0 && R() < 0.34 && r1 < end * 0.8) crack(out, Math.atan2(z1, x1) + (R() < 0.5 ? -1 : 1) * (0.5 + 0.5 * R()) * 0.5, r1, r1 + (end - r1) * (0.35 + 0.4 * R()), hw * 0.62, depth - 1, R);
    x = x1;
    z = z1;
    r = r1;
    px = nx;
    pz = nz;
    pw = hw;
  }
}

/** El golpe de la flexión en el suelo: el frente que corre, el polvo que levanta y las grietas que deja. Un solo dibujo (y solo donde se ve:
 * en plancha el suelo llena la vista). */
export class TremorRing {
  readonly mesh: Mesh;
  private readonly U = { uT: { value: LAST }, uR: { value: 0.7 }, uCol: { value: new Color(0xffe0a6) }, uDust: { value: new Color(0xcdb592) } };

  constructor() {
    const d: number[] = []; // (por vértice: x, z, dónde | lo que se ensancha, x y z, y su lado | qué es: 0, grieta; 1, frente; 2, polvo)
    const R = ((n) => () => (n = (n * 16807) % 2147483647) / 2147483647)(20261);
    const c: number[] = [];
    for (let i = 0, a = 0.3; i < 9; i++, a += (2 * Math.PI) / 9) crack(c, a + (R() - 0.5) * 0.5, 0.05 + 0.05 * R(), 0.55 + 0.42 * R(), 0.0066, 2, R);
    for (let i = 0; i < c.length; i += 6) d.push(c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 4], c[i + 5], 0);
    // el frente, en tres franjas (su estela, su filo y lo que se apaga por delante), y el polvo, una falda baja que se levanta de él
    const N = 72, rows: [number, number, number, number][] = [[-0.15, 0, 0, 1], [-0.022, 0, 0.6, 1], [-0.004, 0, 1, 1], [0.014, 0, 0, 1]], wall: [number, number, number, number][] = [[-0.008, 0, 1, 2], [-0.05, 1, 0, 2]];
    for (const L of [rows, wall]) for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i < N; i++) {
      const A = (i / N) * 2 * Math.PI, B = ((i + 1) / N) * 2 * Math.PI, V = (a: number, q: [number, number, number, number]): void => void d.push(Math.cos(a), Math.sin(a), a, q[0], q[1], q[2], q[3]);
      V(A, L[j]);
      V(B, L[j]);
      V(B, L[j + 1]);
      V(A, L[j]);
      V(B, L[j + 1]);
      V(A, L[j + 1]);
    }
    const g = new BufferGeometry(), n = d.length / 7, pos = new Float32Array(n * 3), off = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos.set(d.slice(i * 7, i * 7 + 3), i * 3);
      off.set(d.slice(i * 7 + 3, i * 7 + 7), i * 4);
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aOff', new BufferAttribute(off, 4));
    this.mesh = new Mesh(g, lightMat(this.U, /* glsl */ `
      attribute vec4 aOff;
      uniform float uT, uR;
      varying vec4 vE; varying vec2 vP;
      void main() {
        float run = 1.0 - pow(1.0 - clamp(uT / 0.38, 0.0, 1.0), 2.4), f = mix(0.07, uR, run);
        vec3 p;
        if (aOff.w < 0.5) {
          p = vec3(position.x * uR + aOff.x * 2.6, 0.0, position.y * uR + aOff.y * 2.6);
          vE = vec4(aOff.z, position.z * uR, f, 0.0);
        } else {
          float a = position.z, wob = 0.045 * sin(a * 5.0 + 1.3) + 0.03 * sin(a * 11.0 + 4.0) + 0.018 * sin(a * 23.0);
          float r = max(0.0, f * (1.0 + wob) + aOff.x * (0.4 + 0.6 * run));
          p = vec3(position.x * r, aOff.y * (0.018 + 0.05 * run), position.y * r);
          vE = vec4(aOff.z, r, f, aOff.w);
        }
        vP = p.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`, /* glsl */ `
      uniform float uT, uR; uniform vec3 uCol, uDust;
      varying vec4 vE; varying vec2 vP;
      ${NOISE_GLSL}
      void main() {
        vec3 c; float a, k;
        if (vE.w < 0.5) {
          // la grieta: una raja oscura con la luz dentro, que se enciende al pasar el frente (con su resplandor) y se apaga
          float e = abs(vE.x), lit = smoothstep(vE.z + 0.01, vE.z - 0.05, vE.y), hot = 1.0 - smoothstep(0.1, 0.55, uT - vE.y * 0.12);
          float core = smoothstep(0.46, 0.38, e), lava = hot * smoothstep(0.36 * hot + 0.02, 0.0, e), glow = pow(1.0 - e, 1.6) * hot * 0.5, gone = 1.0 - smoothstep(0.62, ${LAST.toFixed(2)}, uT + vE.y * 0.25);
          c = mix(vec3(0.03, 0.022, 0.018), uCol * (1.0 + 0.6 * lava), max(lava, 1.0 - core));
          a = lit * gone * max(core * 0.86, glow);
          k = mix(0.35, 0.92, core);
        } else {
          float life = 1.0 - smoothstep(0.24, 0.52, uT);
          if (vE.w < 1.5) {
            a = vE.x * vE.x * life * mix(0.3 + 0.7 * nz(vP * 30.0), 1.0, smoothstep(0.55, 0.9, vE.x));
            c = uCol;
            k = 0.5;
          } else {
            a = vE.x * (0.25 + 0.75 * nz(vec2(atan(vP.y, vP.x) * 16.0, vE.x * 2.0 - uT * 6.0))) * life * 0.7;
            c = mix(uDust, uCol, 0.25 * vE.x);
            k = 0.95;
          }
        }`, DoubleSide));
    this.mesh.name = 'flexion-golpe';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = -1;
    this.mesh.visible = false;
    warmKeep(this.mesh.clone());
  }

  /** Empieza en `at` (en el mundo), con alcance `reach` (m); `dust`, el color del polvo de ese suelo. */
  start(at: Vector3, reach: number, color: number, dust: number): void {
    this.mesh.position.set(at.x, 0.009, at.z);
    this.mesh.rotation.y = Math.random() * 6.28; // (las grietas, cada vez por otro lado)
    this.U.uT.value = 0;
    this.U.uR.value = reach;
    this.U.uCol.value.setHex(color);
    this.U.uDust.value.setHex(dust);
    this.mesh.visible = true;
  }
  step(dt: number): void {
    if (!this.mesh.visible) return;
    this.U.uT.value += dt;
    if (this.U.uT.value >= LAST) this.mesh.visible = false;
  }
}

/** Las estrellas que caben y las que le dan vueltas a cada uno. */
const STARS = 40, EACH = 4;

/** Las estrellitas que dan vueltas sobre los tumbados. */
export class StunStars {
  readonly mesh: InstancedMesh;
  private n = 0;
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor() {
    // una estrella de cinco puntas con relieve: dos pirámides, clara por el medio
    const pos: number[] = [], col: number[] = [], rim = (i: number): [number, number, number] => {
      const a = (i / 10) * 2 * Math.PI + Math.PI / 2, r = i % 2 ? 0.45 : 1;
      return [Math.cos(a) * r, Math.sin(a) * r, 0];
    }, C = [new Color(0xfff6c4), new Color(0xffc21f), new Color(0xe88a0c)];
    for (const z of [0.34, -0.34]) for (let i = 0; i < 10; i++) {
      const a = rim(i), b = rim(i + 1), v = z > 0 ? [[0, 0, z], a, b] : [[0, 0, z], b, a];
      for (const q of v) pos.push(...q);
      for (const c of [C[0], i % 2 ? C[1] : C[2], i % 2 ? C[1] : C[2]]) col.push(c.r, c.g, c.b);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    const mk = (n: number): InstancedMesh => {
      const im = new InstancedMesh(g, mat, n);
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.frustumCulled = false;
      im.userData.noInk = true;
      im.name = 'estrellitas';
      return im;
    }, mat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.mesh = mk(STARS);
    this.mesh.count = 0;
    this.mesh.visible = false;
    warmKeep(mk(1));
  }

  /** Uno mareado: su coronilla en (x, y, z), su tamaño y cuánto se ven (0 a 1). */
  put(x: number, y: number, z: number, s: number, t: number, k: number): void {
    for (let i = 0; i < EACH && this.n < STARS; i++) {
      const a = t * 5.2 + (i / EACH) * 2 * Math.PI, r = 0.072 * s;
      this.p.set(x + Math.cos(a) * r, y + 0.012 * s * Math.sin(a * 2 + 1), z + Math.sin(a) * r);
      this.q.setFromAxisAngle(this.up, -a * 1.7);
      this.mesh.setMatrixAt(this.n++, this.m.compose(this.p, this.q, this.s.setScalar(0.0145 * Math.sqrt(s) * k)));
    }
  }
  /** Las de este fotograma (y las olvida). */
  flush(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) this.mesh.instanceMatrix.needsUpdate = true;
    this.n = 0;
  }
}
