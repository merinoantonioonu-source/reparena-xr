/**
 * Las estelas de vapor del vuelo sobre el recorrido (pedido del usuario: «para darle sensación de velocidad, que el usuario
 * viera por delante, abajo y arriba y a los lados una muy tenue estela como de vapor blanco, como el que dejan los aviones al
 * avanzar»): hilos blancos, blandos y muy tenues, alrededor de ti (arriba, abajo y a los lados; nunca pegados a la cara), que
 * nacen lejos por delante y pasan a tu lado a la velocidad del vuelo; cuanto más deprisa vas, más se ven.
 * Van en la habitación, contigo (no bajan con el mundo). Una sola malla instanciada; nada se crea al moverlas.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial } from '@iwsdk/core';

/** Cuántas, lo cerca y lo lejos de tu eje que pasan (m: nunca a menos de `rMin` de la cabeza, como las chispas), dónde nacen
 * y por dónde se van (m por delante, −, y por detrás, +), su largo (m), lo que sube su brillo del todo (de 0 a 1: muy tenue)
 * y lo que corren respecto al vuelo (veces). */
export const VAPOR = { n: 40, rMin: 1.6, rMax: 6, z0: -55, z1: 6, lMin: 3, lMax: 9, glow: 0.08, run: 1.15, below: 3.2 } as const;

interface Puff {
  a: number;
  r: number;
  z: number;
  l: number;
  k: number;
}

/** La textura de un hilo: blando de lado y que se apaga en las dos puntas (la de delante, antes). */
function vaporTexture(): CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(32, 128);
  for (let y = 0; y < 128; y++) {
    const t = y / 127, along = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 1.2);
    for (let x = 0; x < 32; x++) {
      const d = (x - 15.5) / 15.5, a = along * Math.exp(-d * d * 4);
      const o = (y * 32 + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(255 * a);
    }
  }
  g.putImageData(img, 0, 0);
  return new CanvasTexture(cv);
}

/** Dos tiras cruzadas (una tumbada y otra de canto) a lo largo de z, de 1 m: se ven de cualquier lado. */
function crossGeometry(w: number): BufferGeometry {
  const h = w / 2;
  const pos = new Float32Array([-h, 0, -0.5, h, 0, -0.5, h, 0, 0.5, -h, 0, 0.5, 0, -h, -0.5, 0, h, -0.5, 0, h, 0.5, 0, -h, 0.5]);
  const uv = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]);
  const G = new BufferGeometry();
  G.setAttribute('position', new BufferAttribute(pos, 3));
  G.setAttribute('uv', new BufferAttribute(uv, 2));
  G.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return G;
}

export class Vapor {
  readonly mesh: InstancedMesh;
  private readonly puffs: Puff[] = [];
  private readonly m4 = new Matrix4();
  private readonly col = new Color();
  private glow = 0;

  constructor() {
    const M = new MeshBasicMaterial({ map: vaporTexture(), transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: DoubleSide });
    this.mesh = new InstancedMesh(crossGeometry(0.16), M, VAPOR.n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.noInk = true;
    this.mesh.renderOrder = 4;
    for (let i = 0; i < VAPOR.n; i++) {
      const p: Puff = { a: 0, r: 0, z: 0, l: 0, k: 0 };
      this.spawn(p);
      p.z = VAPOR.z0 + (VAPOR.z1 - VAPOR.z0) * Math.random();
      this.puffs.push(p);
      this.mesh.setColorAt(i, this.col.setScalar(0));
    }
  }

  private spawn(p: Puff): void {
    // (alrededor de tu eje: arriba, abajo y a los lados; por debajo, no más de `below` m, que ahí está el suelo)
    p.a = Math.random() * Math.PI * 2;
    p.r = VAPOR.rMin + (VAPOR.rMax - VAPOR.rMin) * Math.sqrt(Math.random());
    p.z = VAPOR.z0 + 8 * Math.random();
    p.l = VAPOR.lMin + (VAPOR.lMax - VAPOR.lMin) * Math.random();
    p.k = 0.85 + 0.3 * Math.random();
  }

  /** Un fotograma: `on` si se vuela, `v` lo que avanza el mundo (m/s), `fast` de 0 a 1 (lo deprisa que vas) y la cabeza. */
  step(dt: number, on: boolean, v: number, fast: number, hx: number, hy: number, hz: number): void {
    this.glow += ((on ? VAPOR.glow * (0.35 + 0.65 * fast) : 0) - this.glow) * Math.min(1, dt * 2);
    this.mesh.visible = this.glow > 0.004;
    if (!this.mesh.visible) return;
    const run = Math.max(1, v) * VAPOR.run;
    for (let i = 0; i < VAPOR.n; i++) {
      const p = this.puffs[i];
      p.z += run * p.k * dt;
      if (p.z - p.l / 2 > VAPOR.z1) this.spawn(p);
      const x = Math.cos(p.a) * p.r, y = Math.max(-VAPOR.below, Math.sin(p.a) * p.r * 0.75);
      this.m4.makeScale(1, 1, p.l).setPosition(hx + x, hy + y, hz + p.z);
      this.mesh.setMatrixAt(i, this.m4);
      // (nace suave entre la calima de lo lejos y se apaga al pasarte; nunca de golpe)
      const fin = Math.min(1, (p.z - VAPOR.z0) / 14), fout = Math.min(1, Math.max(0, (VAPOR.z1 - p.z) / 6));
      this.mesh.setColorAt(i, this.col.setScalar(this.glow * fin * fout));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  hide(): void {
    this.glow = 0;
    this.mesh.visible = false;
  }
}
