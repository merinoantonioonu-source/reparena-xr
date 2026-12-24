// Leer y escribir los GLB de los enemigos (sin más herramientas que Node): sus mallas con esqueleto, sus huesos y su textura. Lo que no
// se toca (animaciones, imágenes, nodos) pasa tal cual al archivo nuevo.
import { execFileSync } from 'node:child_process';

const CT = { 5120: [1, 'Int8'], 5121: [1, 'Uint8'], 5122: [2, 'Int16'], 5123: [2, 'Uint16'], 5125: [4, 'Uint32'], 5126: [4, 'Float32'] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const MAX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** El archivo tal como estaba en un commit (los originales de Quaternius y KayKit: el juego lleva ya los esculpidos). */
export const original = (commit, path) => execFileSync('git', ['show', `${commit}:${path}`], { maxBuffer: 1 << 28 });

export function readGlb(buf) {
  const n = buf.readUInt32LE(12), j = JSON.parse(buf.subarray(20, 20 + n)), at = 20 + n;
  return { j, bin: buf.subarray(at + 8, at + 8 + buf.readUInt32LE(at)) };
}

/** Los números de un accesor (con los normalizados, ya entre 0 y 1). */
export function acc(G, i) {
  const a = G.j.accessors[i], k = NC[a.type], [sz, T] = CT[a.componentType], out = new Float64Array(a.count * k);
  if (a.bufferView === undefined) return out;
  const v = G.j.bufferViews[a.bufferView], st = v.byteStride || sz * k, o0 = (v.byteOffset || 0) + (a.byteOffset || 0);
  const dv = new DataView(G.bin.buffer, G.bin.byteOffset, G.bin.byteLength), get = dv[`get${T}`].bind(dv), m = a.normalized ? MAX[a.componentType] : 1;
  for (let e = 0; e < a.count; e++) for (let c = 0; c < k; c++) out[e * k + c] = get(o0 + e * st + c * sz, true) / m;
  return out;
}

/** La imagen de color de un modelo (la primera), en bytes RGB. */
export async function image(G, sharp, i = 0) {
  const im = G.j.images?.[i];
  if (!im) return null;
  const v = G.j.bufferViews[im.bufferView], raw = G.bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  const r = await sharp(raw).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { d: r.data, w: r.info.width, h: r.info.height, raw };
}

// ---------------------------------------------------------------- matrices (por columnas, como en glTF)
export const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
export const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export function trs(m) {
  const t = [m[12], m[13], m[14]], s = [0, 1, 2].map((c) => Math.hypot(m[c * 4], m[c * 4 + 1], m[c * 4 + 2]));
  const r = [0, 1, 2].map((c) => [0, 1, 2].map((q) => m[c * 4 + q] / s[c])); // (r[columna][fila])
  const [m00, m10, m20] = r[0], [m01, m11, m21] = r[1], [m02, m12, m22] = r[2], w = m00 + m11 + m22;
  let q;
  if (w > 0) {
    const k = 0.5 / Math.sqrt(w + 1);
    q = [(m21 - m12) * k, (m02 - m20) * k, (m10 - m01) * k, 0.25 / k];
  } else if (m00 > m11 && m00 > m22) {
    const k = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = [0.25 * k, (m01 + m10) / k, (m02 + m20) / k, (m21 - m12) / k];
  } else if (m11 > m22) {
    const k = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = [(m01 + m10) / k, 0.25 * k, (m12 + m21) / k, (m02 - m20) / k];
  } else {
    const k = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = [(m02 + m20) / k, (m12 + m21) / k, 0.25 * k, (m10 - m01) / k];
  }
  return { translation: t, rotation: q, scale: s };
}

/** Un archivo nuevo a partir de otro: `take` copia un accesor o una imagen de antes; `put` mete datos nuevos. */
export class Out {
  constructor(G) {
    this.G = G;
    this.j = structuredClone(G.j);
    this.j.accessors = [];
    this.j.bufferViews = [];
    this.parts = [];
    this.len = 0;
    this.seen = new Map();
  }
  view(bytes, target) {
    const pad = (4 - (this.len % 4)) % 4;
    if (pad) {
      this.parts.push(Buffer.alloc(pad));
      this.len += pad;
    }
    this.j.bufferViews.push({ buffer: 0, byteOffset: this.len, byteLength: bytes.byteLength, ...(target ? { target } : {}) });
    this.parts.push(Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength));
    this.len += bytes.byteLength;
    return this.j.bufferViews.length - 1;
  }
  take(i) {
    if (this.seen.has(i)) return this.seen.get(i);
    const a = this.G.j.accessors[i], v = this.G.j.bufferViews[a.bufferView], sz = CT[a.componentType][0] * NC[a.type], st = v.byteStride || sz, o0 = (v.byteOffset || 0) + (a.byteOffset || 0);
    const b = Buffer.alloc(sz * a.count);
    for (let e = 0; e < a.count; e++) this.G.bin.copy(b, e * sz, o0 + e * st, o0 + e * st + sz);
    const { byteOffset, sparse, ...rest } = a;
    this.j.accessors.push({ ...rest, bufferView: this.view(b) });
    this.seen.set(i, this.j.accessors.length - 1);
    return this.j.accessors.length - 1;
  }
  /** Datos nuevos: type (VEC3…), componentType y si van normalizados (se redondean aquí). */
  put(data, type, componentType, normalized = false, target = 34962) {
    const k = NC[type], [sz, T] = CT[componentType], n = data.length / k, row = Math.ceil((sz * k) / 4) * 4, b = Buffer.alloc(row * n), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), set = dv[`set${T}`].bind(dv), m = normalized ? MAX[componentType] : 1;
    for (let e = 0; e < n; e++) for (let c = 0; c < k; c++) set(e * row + c * sz, normalized ? Math.round(Math.max(componentType === 5121 || componentType === 5123 ? 0 : -1, Math.min(1, data[e * k + c])) * m) : data[e * k + c], true);
    const v = this.view(b, target);
    if (target === 34962 && row !== sz * k) this.j.bufferViews[v].byteStride = row;
    const a = { bufferView: v, componentType, count: n, type, ...(normalized ? { normalized: true } : {}) };
    if (type === 'VEC3' && componentType === 5126 && target === 34962) {
      a.min = [0, 1, 2].map((c) => Math.min(...every(data, 3, c)));
      a.max = [0, 1, 2].map((c) => Math.max(...every(data, 3, c)));
    }
    this.j.accessors.push(a);
    return this.j.accessors.length - 1;
  }
  index(I, n) {
    const big = n > 65535, arr = big ? Uint32Array.from(I) : Uint16Array.from(I);
    this.j.accessors.push({ bufferView: this.view(arr, 34963), componentType: big ? 5125 : 5123, count: arr.length, type: 'SCALAR' });
    return this.j.accessors.length - 1;
  }
  bytes() {
    const bin = Buffer.concat([...this.parts, Buffer.alloc((4 - (this.len % 4)) % 4)]);
    this.j.buffers = [{ byteLength: bin.length }];
    let js = Buffer.from(JSON.stringify(this.j));
    js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
    const h = Buffer.alloc(20);
    h.write('glTF', 0);
    h.writeUInt32LE(2, 4);
    h.writeUInt32LE(28 + js.length + bin.length, 8);
    h.writeUInt32LE(js.length, 12);
    h.write('JSON', 16);
    const b = Buffer.alloc(8);
    b.writeUInt32LE(bin.length, 0);
    b.write('BIN\0', 4);
    return Buffer.concat([h, js, b, bin]);
  }
}
const every = (d, k, c) => {
  const o = [];
  for (let i = c; i < d.length; i += k) o.push(d[i]);
  return o;
};
