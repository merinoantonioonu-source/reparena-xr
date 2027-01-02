// Las cortinillas de cada ejercicio y las fichas del menú (public/cortinillas/*.webp y public/cortinillas/fichas/*.webp): la misma figura
// en los momentos clave de cada ejercicio, con sus aparatos, los músculos que trabajan y los enemigos del juego, en el estilo «Modelo 2»
// (el holograma). Sin letras: las escribe el juego (src/ui/cortinilla.ts). Uso, desde la raíz:
//   node tests/cortinillas-xr.mjs [combat-squat…]      (sin nombres, todas)
//   VISTA=carpeta/ node tests/cortinillas-xr.mjs …     (no toca public/: deja ahí, en PNG, cómo se ven con sus textos)
// La figura (tests/cortinillas/atleta.bin) se hizo con tests/cortinillas/cuerpo.mjs.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), esbuild = require('esbuild'), sharp = require('sharp');
const REPO = path.resolve(import.meta.dirname, '..'), OUT = path.join(REPO, 'public/cortinillas'), VISTA = process.env.VISTA;

const PAGE = `
import { LAMINAS } from '${REPO}/tests/cortinillas/laminas.mjs';
import { Pintor } from '${REPO}/tests/cortinillas/pintor.mjs';
import { cortDraw, cortFacts, CORT_W, CORT_H } from '${REPO}/src/ui/cortinilla.ts';
import { cortOf, TOUCH_MOVES } from '${REPO}/src/ui/cortinilla-textos.ts';
import { loadCanvasFonts } from '${REPO}/src/ui/canvas-kit.ts';
import { EX_DRAWN, EX_NAMES, MODE_COL, MODE_EX, MODE_NAMES } from '${REPO}/src/core/catalog.ts';
const P = new Pintor(await (await fetch('/atleta.raw')).arrayBuffer()), sheets = new Map();
await loadCanvasFonts();
window.names = Object.keys(LAMINAS);
window.exs = Object.entries(MODE_EX).flatMap(([m, l]) => [...l, ...(EX_DRAWN[m] ?? [])].map((e) => m + '-' + e));
const sheet = async (n) => { if (!sheets.has(n)) sheets.set(n, await P.sheet(n, LAMINAS[n], n.split('-')[0])); return sheets.get(n); };
window.sheet = async (n) => (await sheet(n)).toDataURL('image/png');
window.ficha = async (n) => (await P.ficha(LAMINAS[n], n.split('-')[0])).toDataURL('image/png');
window.warn = () => P.warn.splice(0);
// como se ve en el juego, con unos ajustes de muestra
const VAR = { 'bars-row-cuerda': { barRope: true }, 'bars-row-parapente': { barPara: 'sky' }, 'bars-hang-remolino': { hangPit: 'vortex' }, 'trek-pushup-vuelo': { trekFly: true }, 'trek-pie-vuelo': { standFly: true }, 'touch-combo-suelo': { comboBase: 'floor' }, 'touch-combo+': { comboMoves: ['lunge', 'reach'] }, 'touch-combo-suelo+': { comboBase: 'floor', comboMoves: ['push'] }, 'touch-abs+': { exercise: 'combo', comboBase: 'abs', comboMoves: ['side', 'knee', 'twist'] } };
window.vistas = (n) => [n, n + '+'].filter((v, i) => !i || VAR[v]); // (los de movimientos a elegir, con otros)
window.vista = async (v) => {
  const n = v.replace('+', ''), [mode, e0] = n.split('-'), exercise = VAR[v]?.exercise ?? (e0 === 'pie' ? 'squat' : e0), k = document.createElement('canvas'); k.width = CORT_W; k.height = CORT_H;
  const cort = cortOf({ mode, exercise, fire: 'hands', splHold: 3, supHold: 2, hangPit: 'pool', barRope: false, barPara: '', trekAuto: false, trekFly: false, flap: false, standFly: false, comboBase: 'stand', comboMoves: TOUCH_MOVES[(VAR[v] ?? {}).comboBase ?? 'stand'].moves.map((m) => m[0]).filter((m) => m !== 'lunge'), comboSeq: true, absMoves: ['crunch', 'twist', 'knee'], flowLegs: true, ...VAR[v] });
  const c = k.getContext('2d'), fill = c.fillText.bind(c); c.fillText = (t, x, y) => { const z = parseFloat(/([\\d.]+)px/.exec(c.font)[1]); if (z < 30) P.warn.push('«' + t + '», a ' + z + ' px'); fill(t, x, y); };
  cortDraw(c, CORT_W, CORT_H, await sheet(n), { cort, name: EX_NAMES[exercise] ?? exercise, mode: MODE_NAMES[mode], col: MODE_COL[mode], rank: 'Cabo', facts: cortFacts({ free: exercise === 'flowtai' ? 'Sin oleadas' : n === 'trek-pie-vuelo' ? 'Vuelo libre' : '', parts: mode === 'trek' ? 'Tramos' : 'Oleadas', waves: 5, toFail: mode === 'arcs', unit: mode === 'flow' ? '' : mode === 'trek' || n === 'bars-row-cuerda' ? 'Metros' : exercise === 'hang' ? 'Segundos' : n === 'bars-row-parapente' ? 'Remos' : 'Repeticiones', need: (i) => (mode === 'trek' ? 47 + 9 * i : exercise === 'hang' ? 20 + 5 * i : 10 + 2 * i), lives: mode === 'trek' || mode === 'flow' ? null : 20 }), mark: exercise === 'flowtai' ? '' : exercise === 'hang' ? '75 s' : mode === 'flow' ? '148.834' : '33.170' });
  return k.toDataURL('image/png');
};
window.ready = 1;`;
const js = (await esbuild.build({ stdin: { contents: PAGE, resolveDir: REPO, loader: 'ts' }, bundle: true, write: false, format: 'esm', alias: { '@iwsdk/core': 'three' }, define: { 'import.meta.env.BASE_URL': '"/public/"' }, logLevel: 'silent', absWorkingDir: REPO })).outputFiles[0].text;
const raw = gunzipSync(await readFile(path.join(REPO, 'tests/cortinillas/atleta.bin'))), MIME = { '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf' };
const srv = createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') return void s.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><link rel="icon" href="data:,"><script type="module" src="/main.js"></script>');
  if (u === '/main.js') return void s.writeHead(200, { 'Content-Type': 'text/javascript' }).end(js);
  if (u === '/atleta.raw') return void s.writeHead(200).end(raw);
  try { const b = await readFile(path.join(REPO, u)); s.writeHead(200, { 'Content-Type': MIME[path.extname(u)] ?? 'application/octet-stream' }).end(b); } catch { s.writeHead(404).end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.message, (e.stack ?? '').slice(0, 500)));
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 400)); });
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.waitForFunction(() => window.ready, null, { timeout: 90000 });
const only = process.argv.slice(2), pick = (l) => l.filter((n) => !only.length || only.includes(n)), names = pick(await p.evaluate(() => window.names)), exs = pick(await p.evaluate(() => window.exs)), png = async (f, n) => Buffer.from((await p.evaluate(([f, n]) => window[f](n), [f, n])).split(',')[1], 'base64');
if (only.length && !names.length) console.log('no hay ninguna con ese nombre');
await mkdir(VISTA ?? path.join(OUT, 'fichas'), { recursive: true });
let total = 0;
for (const n of names) {
  if (VISTA) for (const v of await p.evaluate((n) => window.vistas(n), n)) await writeFile(path.join(VISTA, v + '.png'), await png('vista', v));
  else { const w = await sharp(await png('sheet', n)).webp({ quality: 84, effort: 6 }).toBuffer(); total += w.length; await writeFile(path.join(OUT, n + '.webp'), w); console.log(n, (w.length / 1024).toFixed(0) + ' KB'); }
  if (VISTA && exs.includes(n)) await writeFile(path.join(VISTA, 'ficha-' + n + '.png'), await png('ficha', n));
  if (!VISTA && exs.includes(n)) { const w = await sharp(await png('ficha', n)).webp({ quality: 82, effort: 6 }).toBuffer(); total += w.length; await writeFile(path.join(OUT, 'fichas', n + '.webp'), w); }
  for (const w of await p.evaluate(() => window.warn())) console.log('  !', n, w);
}
if (!VISTA) console.log('total', (total / 1048576).toFixed(2) + ' MB');
await b.close();
srv.close();
