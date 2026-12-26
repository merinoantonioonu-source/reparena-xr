/**
 * El catálogo de recursos (lo evalúan por separado el juego y el editor: determinista y sin efectos).
 */
import { AssetType, defineAssets } from '@iwsdk/core';
import { createArenaFloor, createPlayerPad } from './scene-assets/arena.scene-asset.js';
import { createGate } from './scene-assets/gate.scene-asset.js';
import { createHatch } from './scene-assets/hatch.scene-asset.js';
import { createArc } from './scene-assets/arc.scene-asset.js';
import { createBubble, createDipBars, createDoorBar } from './scene-assets/bars.scene-asset.js';
import { createTouchGem, createTouchPad, createTouchRing } from './scene-assets/touch.scene-asset.js';
import { createLaser, createMace, createOrb, createWalls } from './scene-assets/arc-extras.scene-asset.js';
import { createComicClouds } from './scene-assets/comic-sky.scene-asset.js';
import { createComicValley } from './scene-assets/comic-valley.scene-asset.js';
import { SOUNDS } from './audio/catalog.js';
import { defFiles, ownFiles } from './audio/picks.js';

const publicAssetUrl = (filePath: string): string => `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/u, '')}`;
const uikitml = (fileName: string, name: string) => ({ url: publicAssetUrl(`ui/${fileName}`), type: AssetType.UIKitML, name });
const glb = (fileName: string, name: string) => ({ url: publicAssetUrl(`models/${fileName}`), type: AssetType.GLTF, name, priority: 'critical' as const });
// los enemigos que no son los de siempre: los carga IWSDK después de arrancar, sin hacer esperar al menú
const foe = (fileName: string, name: string) => ({ url: publicAssetUrl(`models/${fileName}`), type: AssetType.GLTF, name, priority: 'background' as const });
// los sonidos (tuyos o de serie, ver src/audio/catalog.ts): los carga IWSDK (SoundSystem los va pidiendo antes de que hagan falta: warmList)
const sounds: Record<string, { url: string; type: AssetType; name: string; priority: 'lazy' }> = {};
for (const n of Object.keys(SOUNDS)) {
  // (también el de serie que tapa uno tuyo: se puede elegir en la página)
  for (const set of [ownFiles(n), defFiles(n)]) set.forEach(({ id, url }, k) => (sounds[id] = { url, type: AssetType.Audio, name: `Sonido «${n}»${k ? ` (${k + 1})` : ''}`, priority: 'lazy' }));
}

export default defineAssets({
  'arena-floor': createArenaFloor(),
  'player-pad': createPlayerPad(),
  gate: createGate(),
  hatch: createHatch(),
  arc: createArc().grp,
  'arc-hurdle': createArc(0.14, 2.55, 0, true).grp,
  'arc-laser': createLaser().grp,
  'arc-walls': createWalls().grp,
  'arc-mace': createMace(2.4, 2).grp,
  'arc-orb': createOrb().grp,
  'door-bar': createDoorBar().grp,
  'dip-bars': createDipBars().grp,
  bubble: createBubble().grp,
  'touch-ring': createTouchRing().grp,
  'touch-gem': createTouchGem().grp,
  'touch-pad': createTouchPad().grp,
  'comic-clouds': createComicClouds(),
  'comic-valley': createComicValley(),
  'zombie-basic': glb('zombie_basic.glb', 'Zombi verde'),
  'zombie-chubby': glb('zombie_chubby.glb', 'Zombi gordo'),
  'foe-zombie': foe('zombie.glb', 'Zombi'),
  // la piel de los enemigos esculpidos: poros, escamas y fibras, una para todos (src/style/hide.ts)
  'foe-hide': { url: publicAssetUrl('models/tex/piel.webp'), type: AssetType.Texture, name: 'La piel de los enemigos (poros, escamas y fibras)', priority: 'background' as const },
  'foe-raptor': foe('raptor.glb', 'Velociraptor'),
  'foe-skeleton': foe('piratas/esqueleto.glb', 'Esqueleto pirata'),
  'foe-captain': foe('piratas/capitan.glb', 'Capitán Barbarroja'),
  'foe-sharky': foe('piratas/sharky.glb', 'Tiburón'),
  'foe-mako': foe('piratas/mako.glb', 'Tiburón gris'),
  'pirate-arms': foe('piratas/armas.glb', 'Las armas que lanzan los robots de Arcos: el sable, la espada y el ancla'),
  'foe-demon': foe('monstruitos/demon.glb', 'Demonio'),
  'foe-greendemon': foe('monstruitos/greendemon.glb', 'Demonio verde'),
  'foe-cyclops': foe('monstruitos/cyclops.glb', 'Cíclope'),
  'foe-yeti': foe('monstruitos/yeti.glb', 'Yeti'),
  'foe-skull': foe('monstruitos/skull.glb', 'Calavera'),
  'foe-alien': foe('monstruitos/alien.glb', 'Alien'),
  'foe-alientall': foe('monstruitos/alien_tall.glb', 'Alien alto'),
  // los de las trampillas (Cute Animated Monsters): el cangrejo y la seta (la calavera, la de las compuertas)
  'foe-crab': foe('monstruitos/crab.glb', 'Cangrejo'),
  'foe-mushroom': foe('monstruitos/mushroom.glb', 'Seta'),
  // los voladores (Cute Animated Monsters)
  'foe-bee': foe('monstruitos/bee.glb', 'Abeja'),
  tentacle: foe('tentaculo.glb', 'Tentáculo del charco'),
  'foe-bat': foe('monstruitos/bat.glb', 'Murciélago'),
  'foe-cthulhu': foe('monstruitos/cthulhu.glb', 'Cthulhu'),
  'foe-dragon': foe('monstruitos/yellowdragon.glb', 'Dragón'),
  'foe-oriental': foe('monstruitos/oriental.glb', 'Dragón oriental (modelado aquí: tests/enemigos/oriental.mjs)'),
  // el diablillo y el puglin (Bestiary), con las animaciones de la biblioteca (Universal Animation Library) y tres colores
  'foe-imp': foe('imp.glb', 'Diablillo'),
  // los esqueletos de KayKit (CC0): salen del suelo
  'foe-skelminion': foe('kaykit/esqueleto_minion.glb', 'Esqueleto esbirro'),
  'foe-skelwarrior': foe('kaykit/esqueleto_warrior.glb', 'Esqueleto guerrero'),
  'foe-skelmage': foe('kaykit/esqueleto_mage.glb', 'Esqueleto mago'),
  'foe-puglin': foe('puglin.glb', 'Puglin'),
  // los robots, modelados aquí (tests/enemigos/robots.mjs), con sus gestos de máquina
  'foe-segador': foe('robots/segador.glb', 'El Segador'),
  'foe-destructor': foe('robots/destructor.glb', 'El Destructor (también lanza las cuchillas de Arcos)'),
  'foe-coloso': foe('robots/coloso.glb', 'El Coloso (el titán)'),
  ...Object.fromEntries(['imp', 'puglin'].flatMap((k) => [1, 2, 3].map((v) => [`foe-${k}-color${v}`, { url: publicAssetUrl(`models/tex/${k}_color${v}.jpg`), type: AssetType.Texture, name: `${k === 'imp' ? 'Diablillo' : 'Puglin'}: color ${v}`, priority: 'background' as const }]))),
  'board-panel': uikitml('board.uikitml', 'Marcador'),
  'warn-floor': uikitml('warn.uikitml', 'Aviso en el suelo'),
  'charge-floor': uikitml('charge.uikitml', 'Carga en el suelo'),
  'wave-intro': uikitml('wave.uikitml', 'Panel entre oleadas'),
  'trophy-card': uikitml('trophy.uikitml', 'Logro en grande (trofeo dorado)'),
  'center-card': uikitml('center.uikitml', 'Aviso del centro de la vista (calibración, ¡prepárate!)'),
  'toast-card': uikitml('toast.uikitml', 'Aviso breve en la vista'),
  // la isla pirata (Pirate Kit): de momento, solo su cofre (el del descanso de Combate)
  'island-kit': foe('island.glb', 'Isla pirata (Pirate Kit)'),
  // el cementerio (KayKit Halloween Bits, CC0)
  'cemetery-kit': foe('kaykit/cementerio.glb', 'Cementerio (KayKit Halloween Bits)'),
  // el claro del bosque de día (Stylized Nature MegaKit, de Quaternius, CC0) y sus texturas
  'nature-kit': foe('nature.glb', 'Bosque de día (Stylized Nature MegaKit)'),
  // la cabeza fantasma de los abdominales (el cuerpo de MakeHuman, CC0; la hace tests/cabeza-glb.mjs)
  'ghost-head': foe('cabeza.glb', 'Cabeza fantasma de los abdominales (MakeHuman)'),
  // las frutas de todo el juego (esculpidas aquí: tests/frutas-glb.mjs), una por nodo de primer nivel, y la textura de su piel
  'food-kit': foe('frutas.glb', 'Las frutas'),
  'fruit-detail': { url: publicAssetUrl('models/tex/fruta.webp'), type: AssetType.Texture, name: 'La piel de las frutas (hoyuelos, puntos y nubes)', priority: 'background' as const },
  ...Object.fromEntries(['bark_tree.jpg', 'bark_dead.jpg', 'leaves_tree.png', 'leaves_pine.png', 'leaves_bush.png', 'leaves.png', 'flowers.png', 'grass.png', 'mushrooms.jpg', 'rocks.jpg'].map((f) => [`nature-${f.replace(/\.\w+$/u, '')}`, { url: publicAssetUrl(`models/tex/nature/${f}`), type: AssetType.Texture, name: `Bosque: ${f}`, priority: 'background' as const }])),
  ...sounds,
});
