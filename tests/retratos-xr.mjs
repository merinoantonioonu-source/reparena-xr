// Los retratos de los enemigos para sus fichas del menú (public/retratos/<enemigo>.png, 192 px y sin fondo): cada uno, con su modelo, en
// un gesto suyo de amenaza y pintado con el sombreado del juego (la piel de src/style/hide.ts, la tinta y el cómic de día), para que la
// ficha enseñe lo que luego sale por la compuerta. Uso: node tests/retratos-xr.mjs [enemigo…] (desde la raíz; sin nombres, todos).
// OUT=carpeta/ los deja en otro sitio.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), esbuild = require('esbuild'), sharp = require('sharp');
const REPO = process.cwd(), OUT = process.env.OUT ?? 'public/retratos/', PX = 192, BIG = 768;

// Cada uno: su modelo, el gesto y su segundo, hacia dónde mira (yaw), qué parte de su cuerpo se ve (de abajo arriba, 0 a 1: de los que
// andan a dos patas, medio cuerpo, que la cara es lo que se reconoce) o, con `head`, su cabeza en el centro y lo que se ve alrededor
// (parte de lo que mide), y, si lleva, la imagen de sus colores
const M = (file, clip, t, yaw, from = 0, to = 1, more = {}) => ({ file, clip, t, yaw, from, to, ...more });
const LIST = {
  robot: M('robots/destructor', 'Amenaza', 0.5, 0.35, 0, 1, { head: 0.33, dy: -0.05 }),
  imp: M('imp', 'Idle_Loop', 0.5, -0.45, 0, 1, { head: 0.3, dy: -0.07, map: 'imp_color1', back: true, noInk: true }),
  thrower: M('imp', 'OverhandThrow', 0.2, 0.35, 0, 1, { head: 0.28, dy: -0.05,  map: 'imp_color2', back: true, noInk: true }),
  puglin: M('puglin', 'Idle_Loop', 0.5, 0.35, 0, 1, { head: 0.44, dy: -0.08,  map: 'puglin_color1', back: true }),
  zombie: M('zombie', 'Zombie|ZombieBite', 0.55, 0.2, 0, 1, { head: 0.16, dy: -0.035 }),
  zgreen: M('zombie_basic', 'Idle_Attack', 0.3, 0.4, 0.38, 1.04),
  zchubby: M('zombie_chubby', 'Idle_Attack', 0.3, 0.4, 0.34, 1.04),
  raptor: M('raptor', 'Armature|Velociraptor_Attack', 0.35, 0.45, 0, 1, { head: 0.23, dy: -0.02 }),
  skeleton: M('piratas/esqueleto', 'Idle', 0.3, 0.4, 0.38, 1.04),
  captain: M('piratas/capitan', 'Idle', 0.3, 0.35, 0.36, 1.04),
  sharky: M('piratas/sharky', 'Idle', 0.3, 0.5, 0.38, 1.04),
  mako: M('piratas/mako', 'Idle', 0.3, 0.5, 0.38, 1.04),
  demon: M('monstruitos/demon', 'Roar', 0.45, 0.4),
  greendemon: M('monstruitos/greendemon', 'Roar', 0.45, 0.4),
  cyclops: M('monstruitos/cyclops', 'Roar', 0.45, 0.4),
  yeti: M('monstruitos/yeti', 'Roar', 0.45, 0.4),
  skull: M('monstruitos/skull', 'Roar', 0.55, 0.05),
  alien: M('monstruitos/alien', 'Roar', 0.45, 0.4),
  alientall: M('monstruitos/alien_tall', 'Roar', 0.45, 0.4),
  crab: M('monstruitos/crab', 'Roar', 0.45, 0.4),
  mushroom: M('monstruitos/mushroom', 'Roar', 0.45, 0.4),
  bee: M('monstruitos/bee', 'Flying', 0.2, 0.45),
  bat: M('monstruitos/bat', 'Bite_Front', 0.3, 0.35, 0, 1, { wide: 1.35 }),
  cthulhu: M('monstruitos/cthulhu', 'Flying', 0.2, 0.35, 0, 1, { wide: 1.35 }),
  dragon: M('monstruitos/yellowdragon', 'Bite_Front', 0.3, 0.35, 0, 1, { wide: 1.3 }),
  skelminion: M('kaykit/esqueleto_minion', 'Taunt', 0.6, 0.4, 0.3, 1.04),
  skelwarrior: M('kaykit/esqueleto_warrior', 'Taunt', 0.6, 0.4, 0.3, 1.04),
  skelmage: M('kaykit/esqueleto_mage', 'Taunt', 0.6, 0.4, 0.3, 1.04),
};

const PAGE = `
import { AnimationMixer, Box3, MeshStandardMaterial, NoToneMapping, PerspectiveCamera, RepeatWrapping, Scene, SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { COMIC, comicScan } from '${REPO}/src/style/comic.ts';
import { HIDE_TEX } from '${REPO}/src/style/hide.ts';
import { fleshOf } from '${REPO}/src/style/flesh.ts';
const r = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: false });
r.toneMapping = NoToneMapping; r.setSize(${BIG}, ${BIG}); r.setClearColor(0, 0); document.body.appendChild(r.domElement);
const scene = new Scene(), cam = new PerspectiveCamera(24, 1, 0.05, 80), tl = new TextureLoader(), gl = new GLTFLoader(), v = new Vector3();
COMIC.fig.sun.value.setRGB(1, 1, 1); COMIC.fig.shadow.value.setRGB(0.6, 0.56, 0.86); COMIC.fig.dir.value.set(-0.45, 0.8, 0.5).normalize();
const hide = tl.loadAsync('/public/models/tex/piel.webp').then((t) => { t.wrapS = t.wrapT = RepeatWrapping; HIDE_TEX.value = t; });
window.shot = async (o) => {
  await hide;
  const g = await gl.loadAsync('/public/models/' + o.file + '.glb'), m = g.scene, box = new Box3();
  scene.add(m);
  if (o.map) { const t = await tl.loadAsync('/public/models/tex/' + o.map + '.jpg'); t.flipY = false; t.colorSpace = SRGBColorSpace; const mat = new MeshStandardMaterial({ name: 'piel:' + o.file, map: t, roughness: 0.9, metalness: 0, vertexColors: true }); m.traverse((q) => { if (q.isMesh) { q.material = mat; if (o.noInk) q.userData.noInk = true; } }); }
  m.traverse((q) => { if (q.isMesh) q.frustumCulled = false; });
  comicScan(m, () => false);
  const F = fleshOf(m);
  if (F) { F.setNear(true); if (F.small) { F.big.visible = true; F.small.visible = false; } }
  const c = g.animations.find((a) => a.name === o.clip), mix = new AnimationMixer(m);
  if (!c) throw new Error(o.file + ' sin ' + o.clip + ': ' + g.animations.map((a) => a.name).join(', '));
  mix.clipAction(c).play(); mix.update(o.t);
  m.rotation.y = (o.back ? Math.PI : 0) + o.yaw; m.updateMatrixWorld(true);
  if (F) { const e = F.data.matrixWorld.elements; e[0] = o.rage ?? 0.25; e[4] = e[5] = 0; e[6] = 0.6; }
  // (el marco: la franja de su cuerpo que se enseña, con lo que asoma en ella)
  const pts = [];
  m.traverse((q) => { if (!q.isMesh || !q.visible || q.userData.isOutline) return; for (let p = q.parent; p; p = p.parent) if (!p.visible) return; q.skeleton?.update(); const p = q.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); if (q.isSkinnedMesh) q.applyBoneTransform(i, v); pts.push(v.applyMatrix4(q.matrixWorld).clone()); } });
  for (const p of pts) box.expandByPoint(p);
  const H = box.max.y - box.min.y, y0 = box.min.y + H * o.from, y1 = box.min.y + H * o.to, cut = new Box3();
  for (const p of pts) if (p.y >= y0) cut.expandByPoint(p);
  const all = cut.max.x - cut.min.x, w = o.wide || o.from > 0 ? Math.min(all, (y1 - y0) * (o.wide ?? 1.25)) : all, S = o.head ? H * o.head : Math.max(y1 - y0, w) * 0.56, D = S / Math.tan((12 * Math.PI) / 180);
  const ce = new Vector3((cut.min.x + cut.max.x) / 2, o.from > 0 ? y1 - S : (y0 + y1) / 2, (cut.min.z + cut.max.z) / 2);
  if (o.head) { F.head.getWorldPosition(ce); ce.y += H * (o.dy ?? 0); }
  cam.position.set(ce.x, ce.y - S * 0.12, ce.z + D); cam.lookAt(ce); cam.updateMatrixWorld();
  r.render(scene, cam); r.render(scene, cam);
  const out = r.domElement.toDataURL('image/png'); scene.remove(m); return out;
};
window.ready = true;`;
// (lo de @iwsdk/core que usa el cómic es lo de three; de sus paneles, UIKit, solo mira si algo es uno)
const CORE = { name: 'core', setup(b) {
  b.onResolve({ filter: /^@iwsdk\/core$/ }, () => ({ path: 'core', namespace: 'core' }));
  b.onLoad({ filter: /.*/, namespace: 'core' }, () => ({ contents: "export * from 'three'; export const UIKit = { Component: class {} };", resolveDir: REPO }));
} };
const js = (await esbuild.build({ stdin: { contents: PAGE, resolveDir: REPO, loader: 'ts' }, bundle: true, write: false, format: 'esm', plugins: [CORE], define: { 'import.meta.env.BASE_URL': '"/"' }, logLevel: 'silent' })).outputFiles[0].text;
const MIME = { '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const srv = createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') return void s.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><body style="margin:0;background:transparent"><script type="module" src="/main.js"></script>');
  if (u === '/main.js') return void s.writeHead(200, { 'Content-Type': 'text/javascript' }).end(js);
  try { const b = await readFile(path.join(REPO, u)); s.writeHead(200, { 'Content-Type': MIME[path.extname(u)] ?? 'application/octet-stream' }).end(b); } catch { s.writeHead(404).end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 400)); });
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.waitForFunction(() => window.ready);
await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
for (const [k, o] of Object.entries(LIST)) {
  if (only.length && !only.includes(k)) continue;
  const data = await p.evaluate((q) => window.shot(q), o), png = Buffer.from(data.split(',')[1], 'base64');
  const small = await sharp(png).resize(PX, PX, { kernel: 'lanczos3' }).sharpen({ sigma: 0.6 }).png({ palette: true, quality: 90, effort: 10 }).toBuffer();
  await writeFile(path.join(OUT, `${k}.png`), small);
  console.log(k, (small.length / 1024).toFixed(1) + ' KB');
}
await b.close();
srv.close();
