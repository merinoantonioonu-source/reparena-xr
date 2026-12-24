// La pintura de los monstruitos traía brochazos y manchas en forma de triángulo: se queda en sus colores lisos (cada zona, el suyo).
// Lo fino lo ponen la escultura, el tinte de cada sitio (pinta.mjs) y el sombreador (src/style/hide.ts).
const lab = (r, g, b) => {
  const f = (x) => ((x /= 255), x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4), R = f(r), G = f(g), B = f(b), h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = h(0.2126 * R + 0.7152 * G + 0.0722 * B), z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
export async function flatten(sharp, img, { k = 18, near = 15 } = {}) {
  const { data } = await sharp(img.raw).removeAlpha().median(9).raw().toBuffer({ resolveWithObject: true }), n = img.w * img.h, L = new Float32Array(n * 3), id = new Uint8Array(n);
  for (let i = 0; i < n; i++) L.set(lab(data[3 * i], data[3 * i + 1], data[3 * i + 2]), 3 * i);
  // (los colores que hay: se busca el más lejano a los ya elegidos y se afinan)
  let C = [[L[0], L[1], L[2]]];
  while (C.length < k) {
    let far = 0, at = 0;
    for (let i = 0; i < n; i += 37) {
      const d = Math.min(...C.map((c) => (c[0] - L[3 * i]) ** 2 + (c[1] - L[3 * i + 1]) ** 2 + (c[2] - L[3 * i + 2]) ** 2));
      if (d > far) far = d, at = i;
    }
    C.push([L[3 * at], L[3 * at + 1], L[3 * at + 2]]);
  }
  const nearest = (i) => {
    let b = 0, bd = Infinity;
    for (let c = 0; c < C.length; c++) {
      const d = (C[c][0] - L[3 * i]) ** 2 + (C[c][1] - L[3 * i + 1]) ** 2 + (C[c][2] - L[3 * i + 2]) ** 2;
      if (d < bd) bd = d, b = c;
    }
    return b;
  };
  let N = [];
  for (let it = 0; it < 7; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i += 5) {
      const c = S[nearest(i)];
      c[0] += L[3 * i], c[1] += L[3 * i + 1], c[2] += L[3 * i + 2], c[3]++;
    }
    C = C.map((c, q) => (S[q][3] ? [S[q][0] / S[q][3], S[q][1] / S[q][3], S[q][2] / S[q][3]] : c));
    N = S.map((s) => s[3]);
  }
  // (los que se parecen, uno solo)
  const to = C.map((_, i) => i);
  for (;;) {
    let best = near * near, a = -1, b = -1;
    for (let i = 0; i < C.length; i++) if (to[i] === i) for (let j = i + 1; j < C.length; j++) if (to[j] === j) {
      const d = 0.45 * (C[i][0] - C[j][0]) ** 2 + (C[i][1] - C[j][1]) ** 2 + (C[i][2] - C[j][2]) ** 2;
      if (d < best) best = d, a = i, b = j;
    }
    if (a < 0) break;
    const w = N[a] + N[b] || 1;
    C[a] = C[a].map((x, q) => (x * N[a] + C[b][q] * N[b]) / w);
    N[a] = w;
    to.forEach((t, i) => t === b && (to[i] = a));
  }
  const S = C.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const c = (id[i] = to[nearest(i)]), s = S[c];
    s[0] += data[3 * i], s[1] += data[3 * i + 1], s[2] += data[3 * i + 2], s[3]++;
  }
  const out = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) out[3 * i + q] = S[id[i]][q] / S[id[i]][3];
  const pal = S.filter((s) => s[3] > 0).map((s) => s.slice(0, 3).map((x) => Math.round(x / s[3])));
  return { d: await sharp(out, { raw: { width: img.w, height: img.h, channels: 3 } }).median(7).raw().toBuffer(), w: img.w, h: img.h, pal };
}
