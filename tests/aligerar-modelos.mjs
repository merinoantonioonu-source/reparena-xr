// Aligera los modelos de los kits (island.glb y nature.glb) para que las Quest 3 vayan sobradas:
//  1. los troncos de nature.glb, con muchos menos triángulos (se apartan del original 1 cm como mucho: no se nota ni de cerca) y sin los
//     colores por vértice, que nadie usa. Se escribe el propio nature.glb, una sola vez (lleva la marca `asset.extras.aligerado`).
//  2. la versión de lejos de lo que más pesa (tablas, rocas, palmeras y troncos): solo sus triángulos, sobre los mismos vértices, en
//     src/env/far-models.ts (se aparta 2 o 3 cm: a 20 m, un par de píxeles).
//   node tests/aligerar-modelos.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as S } from 'meshoptimizer';

await S.ready;
const DIR = 'public/models/', FLAGS = ['ErrorAbsolute', 'Prune', 'Permissive'];
/** Lo que se aparta el tronco de siempre (m). */
const TRUNKS = { CommonTree_3: 0.01, CommonTree_4: 0.01, CommonTree_5: 0.01, Pine_2: 0.01, Pine_4: 0.01, Pine_5: 0.01, DeadTree_1: 0.012, DeadTree_2: 0.012 };
/** Lo que se aparta la versión de lejos (m), de cada kit. */
const FAR = {
  nature: { CommonTree_3: 0.03, CommonTree_4: 0.03, CommonTree_5: 0.03, Pine_2: 0.03, Pine_4: 0.03, Pine_5: 0.03, DeadTree_1: 0.035, DeadTree_2: 0.035, Rock_Medium_1: 0.03, Rock_Medium_2: 0.03, Rock_Medium_3: 0.03 },
  island: { Dock: 0.02, Dock_Broken: 0.02, Dock_Pole: 0.02, Cliff1: 0.03, Cliff3: 0.035, Cliff4: 0.035, PalmTree_1: 0.03, PalmTree_2: 0.03, PalmTree_3: 0.03, Rock_1: 0.015, Rock_2: 0.015, Rock_3: 0.015, Rock_4: 0.015, Rock_5: 0.015 },
};
const COMP = { 5126: [4, Float32Array], 5123: [2, Uint16Array], 5125: [4, Uint32Array], 5121: [1, Uint8Array] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function read(path) {
  const b = readFileSync(path), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString()), o = 20 + jl;
  return { json, bin: b.subarray(o + 8, o + 8 + b.readUInt32LE(o)) };
}
function acc(G, i) {
  const a = G.json.accessors[i], v = G.json.bufferViews[a.bufferView], n = SIZE[a.type], [cs, T] = COMP[a.componentType];
  const st = v.byteStride || cs * n, off = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * n), dv = new DataView(G.bin.buffer, G.bin.byteOffset);
  const get = { 5126: 'getFloat32', 5123: 'getUint16', 5125: 'getUint32', 5121: 'getUint8' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](off + k * st + c * cs, true);
  return out;
}
/** Las piezas (primitivas) de un modelo, en el orden en que las lee el juego, con su escala. */
function parts(G, name) {
  const visit = (i, sc) => {
    const n = G.json.nodes[i], s = n.scale ? sc * n.scale[0] : n.matrix ? sc * Math.hypot(...n.matrix.slice(0, 3)) : sc, out = [];
    if (n.mesh !== undefined) for (const p of G.json.meshes[n.mesh].primitives) out.push([p, s]);
    for (const c of n.children || []) out.push(...visit(c, s));
    return out;
  };
  const root = G.json.scenes[G.json.scene || 0].nodes.find((i) => G.json.nodes[i].name === name);
  if (root === undefined) throw new Error(`no está ${name}`);
  return visit(root, 1);
}
const simplify = (I, P, err) => S.simplify(new Uint32Array(I), P, 3, 0, err, FLAGS)[0];

// ------------------------------------------------------------ 1. los troncos de nature.glb
const nat = read(DIR + 'nature.glb');
if (!nat.json.asset.extras?.aligerado) {
  const chunks = [], views = [], accs = [], done = new Map();
  let at = 0;
  const push = (arr, type, target) => {
    const pad = (4 - (at % 4)) % 4;
    if (pad) chunks.push(Buffer.alloc(pad));
    at += pad;
    views.push({ buffer: 0, byteOffset: at, byteLength: arr.byteLength, target });
    chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength));
    at += arr.byteLength;
    const n = SIZE[type], a = { bufferView: views.length - 1, componentType: arr instanceof Float32Array ? 5126 : arr instanceof Uint16Array ? 5123 : 5125, count: arr.length / n, type };
    if (type === 'VEC3') {
      a.min = [Infinity, Infinity, Infinity];
      a.max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < arr.length; i++) (a.min[i % 3] = Math.min(a.min[i % 3], arr[i])), (a.max[i % 3] = Math.max(a.max[i % 3], arr[i]));
    }
    accs.push(a);
    return accs.length - 1;
  };
  const err = new Map();
  for (const [n, e] of Object.entries(TRUNKS)) for (const [p, s] of parts(nat, n)) if (/^Bark/.test(nat.json.materials[p.material].name)) err.set(p, e / s);
  let before = 0, after = 0;
  for (const m of nat.json.meshes)
    for (const p of m.primitives) {
      const A = {};
      for (const k of ['POSITION', 'NORMAL', 'TEXCOORD_0']) if (p.attributes[k] !== undefined) A[k] = acc(nat, p.attributes[k]);
      let I = acc(nat, p.indices);
      before += I.length / 3;
      if (err.has(p)) {
        I = simplify(I, A.POSITION, err.get(p));
        // (los vértices que quedan, en el orden en que se usan)
        const map = new Map();
        for (const v of I) if (!map.has(v)) map.set(v, map.size);
        for (const [k, arr] of Object.entries(A)) {
          const n = k === 'TEXCOORD_0' ? 2 : 3, out = new Float32Array(map.size * n);
          for (const [v, w] of map) for (let c = 0; c < n; c++) out[w * n + c] = arr[v * n + c];
          A[k] = out;
        }
        I = I.map((v) => map.get(v));
      }
      after += I.length / 3;
      p.attributes = {};
      for (const [k, arr] of Object.entries(A)) p.attributes[k] = push(arr, k === 'TEXCOORD_0' ? 'VEC2' : 'VEC3', 34962);
      const verts = A.POSITION.length / 3;
      p.indices = push(verts < 65536 ? new Uint16Array(I) : new Uint32Array(I), 'SCALAR', 34963);
      done.set(p, true);
    }
  const j = nat.json;
  j.bufferViews = views;
  j.accessors = accs;
  j.asset.extras = { ...j.asset.extras, aligerado: 'troncos a 1 cm (tests/aligerar-modelos.mjs)' };
  const bin = Buffer.concat(chunks), binPad = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  j.buffers = [{ byteLength: binPad.length }];
  let js = Buffer.from(JSON.stringify(j));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + js.length + 8 + binPad.length, 8);
  jh.writeUInt32LE(js.length, 0);
  jh.write('JSON', 4);
  bh.writeUInt32LE(binPad.length, 0);
  bh.write('BIN\0', 4);
  writeFileSync(DIR + 'nature.glb', Buffer.concat([head, jh, js, bh, binPad]));
  console.log(`nature.glb: de ${before} a ${after} triángulos, ${((28 + js.length + binPad.length) / 1e6).toFixed(2)} MB`);
} else console.log('nature.glb ya está aligerado');

// ------------------------------------------------------------ 2. la versión de lejos
let ts = '';
for (const [kit, list] of Object.entries(FAR)) {
  const G = read(DIR + kit + '.glb');
  ts += `  ${kit}: {\n`;
  for (const [n, e] of Object.entries(list)) {
    const rows = parts(G, n).map(([p, s]) => {
      const leaf = /^(Leaves|Grass|Flowers|Plants)/.test(G.json.materials[p.material].name), I = acc(G, p.indices);
      if (leaf) return "''"; // (las hojas, tal cual: son láminas sueltas)
      const out = simplify(I, acc(G, p.attributes.POSITION), e / s);
      console.log(`${kit} ${n}: de ${I.length / 3} a ${out.length / 3}`);
      const u = new Uint16Array(out);
      return `'${Buffer.from(u.buffer, u.byteOffset, u.byteLength).toString('base64')}'`;
    });
    ts += `    ${n}: [${rows.join(', ')}],\n`;
  }
  ts += '  },\n';
}
writeFileSync(
  'src/env/far-models.ts',
  `/**
 * La versión de lejos de lo que más pesa de los kits (tablas, rocas, palmeras y troncos): de cada modelo, los triángulos de cada una de
 * sus piezas, sobre los mismos vértices (Uint16 en base64; '' = tal cual). Lo hace \`node tests/aligerar-modelos.mjs\`: no se toca a mano.
 * Lo usa \`kitParts\` (scenery.ts): \`Part.far\`.
 */
export const FAR_MODELS: Record<string, Record<string, string[]>> = {
${ts}};
`,
);
