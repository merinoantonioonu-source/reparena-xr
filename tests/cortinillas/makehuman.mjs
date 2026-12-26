// Los datos de MakeHuman (CC0), tal como vienen en el paquete ara3d-data de npm: el cuerpo, sus formas y sus articulaciones. Los usan la
// figura de las cortinillas (cuerpo.mjs) y la cabeza fantasma de los abdominales (tests/cabeza-glb.mjs). En decímetros, mirando a +z.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';

const T = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array, Float32Array, Uint32Array, Uint16Array, Uint8Array };

/** `dir`: la carpeta `assets` del paquete. */
export function human(dir) {
  const pack = (file) => {
    const b = gunzipSync(readFileSync(path.join(dir, file))), n = b.readUInt32LE(4), h = JSON.parse(b.subarray(8, 8 + n).toString()), o = {};
    for (const a of h.arrays) {
      const K = T[a.type], at = 8 + n + a.offset;
      o[a.name] = new K(new Uint8Array(b.subarray(at, at + a.length * K.BYTES_PER_ELEMENT)).buffer);
    }
    return { meta: h.meta, a: o };
  };
  const base = pack('base.pack'), tg = pack('targets.pack');
  /** Suma una de sus formas al cuerpo (los índices y los desplazamientos van en diferencias). */
  const morph = (P, name, w) => {
    const [s, c, k] = tg.meta.targets[name], d = [0, 0, 0];
    let v = 0;
    for (let i = s; i < s + c; i++) {
      v += tg.a.idx[i];
      ['x', 'y', 'z'].forEach((q, j) => {
        const e = tg.a[q + 'lo'][i] | (tg.a[q + 'hi'][i] << 8);
        d[j] += e > 32767 ? e - 65536 : e;
        P[v * 3 + j] += d[j] * k * w;
      });
    }
  };
  const quads = (a) => Array.from({ length: a.faceVerts.length / 4 }, (_, f) => [...a.faceVerts.subarray(f * 4, f * 4 + (a.faceSizes ? a.faceSizes[f] : 4))]);
  /** Los sitios de una pieza que va puesta sobre el cuerpo (ropa, cejas, ojos…), con las medidas de `P`. */
  const fit = (P, px) => {
    const { refs, weights, offsets } = px.a, sc = px.meta.scale.map(([a, b, l], j) => Math.abs(P[a * 3 + j] - P[b * 3 + j]) / l);
    return Array.from({ length: refs.length / 3 }, (_, i) => [0, 1, 2].map((j) => offsets[i * 3 + j] * sc[j] + [0, 1, 2].reduce((s, k) => s + P[refs[i * 3 + k] * 3 + j] * weights[i * 3 + k], 0)));
  };
  return {
    base, tg, pack, morph, quads, fit,
    /** El cuerpo tal como viene (una copia: las formas se suman encima). */
    body: () => Float32Array.from(base.a.positions),
    /** Las caras de la piel (lo de más allá de `SKIN` son ayudas para vestirlo). */
    faces: () => quads(base.a).filter((q) => q.every((v) => v < SKIN)),
    joint: (n, P) => {
      const l = base.meta.joints[n], o = [0, 0, 0];
      for (const v of l) for (let j = 0; j < 3; j++) o[j] += P[v * 3 + j] / l.length;
      return o;
    },
    /** Los sitios de unas cejas puestas (para saber por dónde van). */
    brows: (P, k = '001') => fit(P, pack(`proxies/eyebrows_eyebrow${k}.pack`)),
    /** El radio de los ojos (medio alto de los globos puestos). */
    eyeRadius: (P) => {
      const y = fit(P, pack('proxies/eyes_high-poly.pack')).map((p) => p[1]);
      return (Math.max(...y) - Math.min(...y)) / 2;
    },
  };
}
/** Los vértices de la piel van delante; los demás son las ayudas de MakeHuman. */
export const SKIN = 13380;
