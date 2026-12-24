/**
 * RepArena XR: RepArena hecho con el Immersive Web SDK de Meta (IWSDK).
 * Arranca el mundo con el proyecto (iwsdk.config.json) y registra los sistemas del juego: el de las manos justo detrás de
 * la entrada de IWSDK, y los de la partida detrás de la física (así leen las posiciones ya calculadas en cada paso).
 */
import { guardWorld } from './core/guard.js';
import { spriteRayFix } from './input/sprite-ray.js';
import { World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { EnemySystem } from './combat/enemies.js';
import { TravelSystem } from './combat/travel-system.js';
import { WaveEventSystem } from './combat/wave-event-system.js';
import { FlyerSystem } from './combat/flyers.js';
import { HatchSystem } from './combat/hatch-foes.js';
import { ArcsSystem } from './modes/arcs/arcs-system.js';
import { EnvSystem } from './env/env-system.js';
import { BarsSystem } from './modes/bars/bars-system.js';
import { TouchSystem } from './modes/touch/touch-system.js';
import { FlowSystem } from './modes/flow/flow-system.js';
import { TrekSystem } from './modes/trek/trek-system.js';
import { MapSystem } from './modes/trek/map/map-system.js';
import { VfxSystem } from './style/vfx-system.js';
import { GameSystem } from './combat/game.js';
import { GateSystem } from './combat/gates.js';
import { HandSystem } from './input/hand-system.js';
import { GloveSystem } from './input/glove-system.js';
import { DiagSystem } from './ui/diag-system.js';
import { FitTextSystem } from './ui/fit-text.js';
import { PerfStartSystem, PerfSystem } from './ui/perf-system.js';
import { ComicSystem } from './style/comic-system.js';
import { FleshSystem } from './style/flesh-system.js';
import { SoundSystem } from './audio/sound.js';
import { EchoSystem } from './ui/echo-system.js';
import { ViewSystem } from './ui/view-panels.js';
import { PrizeSystem } from './ui/prize-system.js';
import { GoalsSystem } from './ui/goals-intro.js';
import { RaMenuSystem } from './ui/ra/menu-system.js';
import { useLocalInputModels } from './input/input-models.js';
import { devInit } from './core/dev.js';
import { initSettings } from './core/settings.js';
import { pageWorld, startPage } from './page/page.js';
import { texUploadHook } from './style/tex-upload.js';

// tus ajustes (los mismos que en RepArena: se comparten) y las manos y mandos desde el propio juego, antes de crear el mundo
initSettings();
devInit(); // (las canciones de cada ejercicio, de la tabla del desarrollador)
useLocalInputModels();
startPage(); // (la página: se ve en cuanto carga, sin esperar a la escena)

World.create(document.getElementById('scene-container') as HTMLDivElement, projectOptions).then((world) => {
  texUploadHook(world.renderer, world.scene); // (los dibujos que cambian, subidos antes de pintar: src/style/tex-upload.ts)
  world.registerSystem(PerfStartSystem, { priority: -100 }); // (el medidor: cuándo empieza el fotograma)
  world.registerSystem(HandSystem, { priority: 4 });
  world.registerSystem(GateSystem, { priority: 4 });
  world.registerSystem(EnemySystem, { priority: 5 });
  world.registerSystem(FlyerSystem, { priority: 5 });
  world.registerSystem(HatchSystem, { priority: 5 });
  world.registerSystem(ArcsSystem, { priority: 5 });
  world.registerSystem(TouchSystem, { priority: 5 });
  world.registerSystem(FlowSystem, { priority: 5 });
  world.registerSystem(BarsSystem, { priority: 5 });
  world.registerSystem(TrekSystem, { priority: 5 });
  world.registerSystem(MapSystem, { priority: 5 }); // (el vuelo sobre el mapa: detrás de la Travesía, que mueve el planeador)
  world.registerSystem(EnvSystem, { priority: 7 });
  world.registerSystem(TravelSystem, { priority: 7 }); // (el portal del viaje por portales de Combate y Toques)
  world.registerSystem(WaveEventSystem, { priority: 7 }); // (los sucesos de las oleadas: meteoritos y lluvia de oro)
  world.registerSystem(GameSystem, { priority: 6 });
  world.registerSystem(FleshSystem, { priority: 6 }); // (el cuerpo vivo de los enemigos: detrás de quien los mueve y de la partida)
  world.registerSystem(VfxSystem, { priority: 7 }); // (las partículas: llamas, humo, polvo… src/style/vfx.ts)
  world.registerSystem(RaMenuSystem, { priority: 6 }); // (los menús de RepArena: opción B del usuario, PR 31)
  world.registerSystem(ViewSystem, { priority: 6 });
  world.registerSystem(EchoSystem, { priority: 7 }); // (lo que entiende el mando de los vuelos, en el suelo)
  world.registerSystem(PrizeSystem, { priority: 6 }); // (los premios que salen de los cofres)
  world.registerSystem(GoalsSystem, { priority: 6 });
  world.registerSystem(GloveSystem, { priority: 7 }); // (detrás de la partida: el mundo ya está en su sitio)
  world.registerSystem(ComicSystem, { priority: 7 });
  world.registerSystem(SoundSystem, { priority: 8 });
  world.registerSystem(FitTextSystem, { priority: 8 }); // (que las letras quepan en sus botones)
  world.registerSystem(DiagSystem, { priority: 99 }); // (el registro de diagnóstico: lo que pasó en los últimos 30 s)
  world.registerSystem(PerfSystem, { priority: 100 }); // (el medidor y el registro de tirones: después de todo)
  // (que un error en un fotograma no deje la imagen congelada para siempre: se apunta y se sigue; src/core/guard.ts)
  spriteRayFix(); // (el rayo de IWSDK no toca sprites: con él, la imagen se congelaba; src/input/sprite-ray.ts)
  guardWorld(world, { PerfStartSystem, HandSystem, GateSystem, FleshSystem, EnemySystem, FlyerSystem, HatchSystem, ArcsSystem, TouchSystem, FlowSystem, BarsSystem, TrekSystem, MapSystem, EnvSystem, GameSystem, VfxSystem, RaMenuSystem, ViewSystem, GoalsSystem, GloveSystem, ComicSystem, SoundSystem, FitTextSystem, DiagSystem, PerfSystem });
  pageWorld(world);
});
