// La versión de lejos de los modelos de los kits (src/env/far-models.ts, hecha por tests/aligerar-modelos.mjs): sus triángulos van sobre
// los vértices de los modelos de verdad. Si alguien cambia un .glb sin rehacerla, aquí se ve (saldrían árboles deshechos a lo lejos).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAR_MODELS } from '../../src/env/far-models.js';

interface Gltf { scene?: number; scenes: { nodes: number[] }[]; nodes: { name?: string; mesh?: number; children?: number[] }[]; meshes: { primitives: { attributes: { POSITION: number }; indices?: number }[] }[]; accessors: { count: number }[] }
const read = (f: string): Gltf => {
  const b = readFileSync(`public/models/${f}.glb`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
};
/** Las piezas de un modelo, en el orden en que las lee el juego: sus vértices y sus triángulos. */
function parts(G: Gltf, name: string): { verts: number; tris: number }[] {
  const out: { verts: number; tris: number }[] = [], visit = (i: number): void => {
    const n = G.nodes[i];
    if (n.mesh !== undefined) for (const p of G.meshes[n.mesh].primitives) out.push({ verts: G.accessors[p.attributes.POSITION].count, tris: G.accessors[p.indices ?? p.attributes.POSITION].count / 3 });
    n.children?.forEach(visit);
  };
  const root = G.scenes[G.scene ?? 0].nodes.find((i) => G.nodes[i].name === name);
  expect(root, `«${name}» está en su kit`).toBeDefined();
  visit(root!);
  return out;
}

for (const kit of Object.keys(FAR_MODELS))
  describe(`los modelos de lejos de ${kit}.glb`, () => {
    const G = read(kit);
    for (const [name, list] of Object.entries(FAR_MODELS[kit]))
      it(name, () => {
        const P = parts(G, name);
        expect(list.length).toBe(P.length);
        let near = 0, far = 0;
        list.forEach((b64, i) => {
          near += P[i].tris;
          if (!b64) return void (far += P[i].tris);
          const b = Buffer.from(b64, 'base64'), idx = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
          expect(idx.length % 3).toBe(0);
          expect(Math.max(...idx)).toBeLessThan(P[i].verts);
          far += idx.length / 3;
        });
        // (de lejos, menos: para eso está; en los árboles, solo el tronco: la copa va entera)
        expect(far).toBeLessThan(0.95 * near);
        expect(far).toBeGreaterThan(0);
      });
  });
