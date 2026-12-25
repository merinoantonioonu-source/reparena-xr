// Los decorados sueltos de algunas viñetas: la línea del inchworm, el cable de la cuerda, el charco y el remolino de debajo de la barra, el
// cielo y las alas del vuelo, el golpe de los bastones y las cintas del taichí. (Los planos, con `P`: metros → píxeles.)
export const SITIOS = {
  /** Inchworm: la línea del suelo a la que hay que llegar con la cabeza. */
  linea(c, P) { c.save(); c.shadowColor = 'rgb(255,209,102)'; c.shadowBlur = 16; c.strokeStyle = 'rgb(255,224,150)'; c.lineWidth = 7; c.lineCap = 'round'; const a = P([-0.55, 0.004, 1.02]), b = P([0.55, 0.004, 1.02]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.restore(); },
  /** Arcos, abdominales: el puentecillo de tablas que cruza el río por encima de la cara. */
  puente: (K) => { const out = [], y = 0.98, X = 0.92, Z = [-0.86, 0.3]; for (let i = 0; i < 7; i++) out.push(K.C.box([0, y, Z[0] + 0.07 + i * 0.17], [X * 2.24, 0.05, 0.15], 'madera', null, 0.02)); for (const x of [-X, X]) { for (const z of Z) out.push(K.C.rod([x, -0.12, z], [x, y + 0.36, z], 0.036, 'madera')); out.push(K.C.rod([x, y - 0.055, Z[0] - 0.05], [x, y - 0.055, Z[1] + 0.05], 0.03, 'madera')); } for (const z of Z) out.push(K.C.rod([-X, y + 0.33, z], [X, y + 0.33, z], 0.02, 'pesa')); return out; },
  /** Barras, cuerda: la montaña detrás y el cable, cuesta arriba. */
  cable(c, P, K, me, w, h) {
    c.save();
    for (const [col, o, k] of [['rgba(30,104,130,0.95)', 0, 1], ['rgba(16,70,92,0.98)', 46, 0.8]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); [[0, 0.16], [0.08, 0.05], [0.17, 0.2], [0.27, 0.13], [0.38, 0.36], [0.5, 0.42], [0.62, 0.6], [0.8, 0.68], [1, 0.82]].forEach(([x, y]) => c.lineTo(x * w, y * h * k + o + (1 - k) * h * 0.3)); c.lineTo(w, h); c.fill(); }
    c.fillStyle = 'rgba(226,250,255,0.9)'; c.beginPath(); c.moveTo(0.08 * w, 0.05 * h); c.lineTo(0.125 * w, 0.125 * h); c.lineTo(0.1 * w, 0.115 * h); c.lineTo(0.075 * w, 0.15 * h); c.lineTo(0.045 * w, 0.1 * h); c.fill();
    const a = P([0, 0.62, 1.9]), b = P([0, 1.95, -1.9]); c.lineCap = 'round'; c.strokeStyle = 'rgba(4,18,30,0.9)'; c.lineWidth = 15; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.strokeStyle = 'rgb(255,190,96)'; c.lineWidth = 9; c.shadowColor = 'rgba(255,170,70,0.8)'; c.shadowBlur = 12; c.stroke(); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(120,66,14,0.8)'; c.lineWidth = 2.5; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; for (let i = 8; i < L; i += 15) { const x = a[0] + ux * i, y = a[1] + uy * i; c.beginPath(); c.moveTo(x - uy * 4 - ux * 3, y + ux * 4 - uy * 3); c.lineTo(x + uy * 4 + ux * 3, y - ux * 4 + uy * 3); c.stroke(); }
    c.restore();
  },
  charco: (c, P, K, me) => me.pool(c, P, { at: [0, 0, 0.05], r: 0.92, wob: 0.05, rgb: '140,255,120', cols: [[0, 'rgba(6,38,40,0.98)'], [0.7, 'rgba(10,66,58,0.96)'], [1, 'rgba(70,190,110,0.5)']] }),
  remolino: (c, P, K, me) => me.pool(c, P, { at: [0, 0, 0.05], r: 0.95, wob: 0.03, rgb: '255,122,46', spin: true, cols: [[0, 'rgba(0,3,8,1)'], [0.35, 'rgba(30,10,8,0.98)'], [0.8, 'rgba(120,44,14,0.85)'], [1, 'rgba(255,140,60,0.4)']] }),
  /** Travesía volando: nubes por debajo y por detrás. */
  cielo: (c, P, K, me, w, h) => me.clouds(c, w, h, [[0.12, 0.3, 0.75, 0.42], [0.86, 0.2, 0.7, 0.4], [0.2, 0.96, 1.35, 0.75], [0.78, 0.98, 1.5, 0.75], [0.5, 1.03, 1.6, 0.8]]),
  /** Las alas de luz, en plancha (desde los hombros) y de pie. */
  alas: (K) => ['L', 'R'].map((b) => { const p = K.R.X[K.ix['upperarm01.' + b]], q = b === 'L' ? 1 : -1; return K.C.wing([p[0], p[1] + 0.06, p[2]], [p[0] + q * 0.95, p[1] + 0.34, p[2] - 0.05], [0, -0.1, -1], 0.44); }),
  alasPie: (K) => ['L', 'R'].map((b) => { const p = K.R.X[K.ix['upperarm01.' + b]], q = b === 'L' ? 1 : -1; return K.C.wing([p[0] - q * 0.05, p[1] - 0.02, p[2] - 0.12], [p[0] + q * 0.92, p[1] + 0.4, p[2] - 0.32], [0, -1, -0.12], 0.62); }),
  /** Flow: la diana de la derecha, reventada en la punta del bastón. */
  golpe(c, P, K, me) { const g = K.G.R, p = P(K.add(g.p, g.thumb, 0.72)); me.flash(c, p, 54, '255,154,60', 16); c.save(); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, r = 40 + ((i * 37) % 38); c.fillStyle = i % 3 ? 'rgb(255,164,80)' : 'rgb(255,240,214)'; c.shadowColor = 'rgb(255,140,50)'; c.shadowBlur = 9; c.beginPath(); c.ellipse(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 7.5, 3.2, a, 0, 7); c.fill(); } c.restore(); },
  /** Las cintas del taichí: llegan de delante y acaban en la palma (R: la derecha, malva; L: la izquierda, amarilla). */
  cintas: (r, l) => (K) => [['R', r, 'malva'], ['L', l, 'oro']].map(([b, pts, id]) => { const g = K.G[b], q = K.add(K.add(g.p, g.palm, 0.03), g.dir, -0.01); return K.C.ribbon([...pts, [q[0], q[1], q[2]], [q[0] + (b === 'R' ? 0.05 : -0.05), q[1] - 0.05, q[2] - 0.26]], 0.15, id, [0.12, 1, 0.1]); }),
};
