/**
 * Lo que se le añade a la librería de los mapas (`3d-tiles-renderer`) para que carguen antes (`map-load.ts`): entrar una sola
 * vez por visita, la alfombra de poco detalle alrededor y el descompresor que se echa a dormir.
 */
import { Vector3 } from '@iwsdk/core';
import type { Matrix4 } from '@iwsdk/core';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { TilesRenderer } from '3d-tiles-renderer/three';
import { CesiumIonAuthPlugin } from '3d-tiles-renderer/plugins';
import { carpetError, LOAD, Visit } from './map-load.js';

const VISIT = new Visit();
/** Algo ha fallado al entrar: la próxima, desde el principio. */
export const forgetVisit = (): void => VISIT.clear();

/** El pase de Cesium, sin volver a pedirlo en la misma visita. */
export function ionPlugin(key: string, assetId: string): CesiumIonAuthPlugin {
  const P = new CesiumIonAuthPlugin({ apiToken: key, assetId, autoRefreshToken: true });
  const A = (P as unknown as { auth: { refreshToken(o?: unknown): Promise<unknown> } }).auth, ask = A.refreshToken.bind(A);
  A.refreshToken = (o) => {
    if (VISIT.fresh(key, Date.now() / 1000) && VISIT.ion) return Promise.resolve(VISIT.ion);
    return ask(o).then((j) => (VISIT.ion = j));
  };
  return P;
}

type GoogleAuth = { fetch(url: string, o?: unknown): Promise<unknown>; sessionToken: string | null };
/** El índice de Google, sin volver a pedirlo en la misma visita: con el mismo pase, las direcciones de los trozos son las
 * mismas y el navegador reconoce los que ya bajó. */
export class RootKeepPlugin {
  readonly name = 'REPARENA_ROOT';
  readonly priority = -10;
  private tiles: TilesRenderer | null = null;

  init(t: TilesRenderer): void {
    this.tiles = t;
  }
  fetchData(url: string, options?: unknown): Promise<unknown> | null {
    if (!/\/root\.json(\?|$)/.test(url)) return null;
    const G = (this.tiles as unknown as { getPluginByName(n: string): { auth: GoogleAuth } | null }).getPluginByName('GOOGLE_CLOUD_AUTH_PLUGIN');
    if (!G) return null;
    if (VISIT.root && VISIT.pass) {
      G.auth.sessionToken = VISIT.pass;
      return Promise.resolve(JSON.parse(VISIT.root));
    }
    return G.auth.fetch(url, options).then((j) => {
      if (j && typeof j === 'object' && 'root' in j && G.auth.sessionToken) {
        VISIT.root = JSON.stringify(j); // (la librería lo llena de cosas suyas: se guarda limpio)
        VISIT.pass = G.auth.sessionToken;
      }
      return j;
    });
  }
}

interface TileLike {
  geometricError: number;
  engineData: { boundingVolume: { distanceToPoint(p: Vector3): number } | null };
}
/** La alfombra: alrededor de ti, el detalle del boceto mires a donde mires. */
export class CarpetPlugin {
  readonly name = 'REPARENA_CARPET';
  on = false;
  private r = 0;
  private k = 0;
  private under = 0;
  private readonly p = new Vector3();

  /** Dónde estás (en el mundo), hasta dónde llega (m), los píxeles por unidad de tangente y tu altura (m). */
  aim(world: Vector3, group: { matrixWorld: Matrix4; worldToLocal(v: Vector3): Vector3 }, r: number, k: number, agl: number): void {
    group.worldToLocal(this.p.copy(world));
    this.r = r;
    this.k = k;
    this.under = 1.2 * Math.max(0, agl) + 60;
  }
  calculateTileViewError(tile: TileLike, target: { inView: boolean; error: number; distance: number }): boolean {
    const B = this.on ? tile.engineData?.boundingVolume : null;
    if (!B) return false;
    const d = B.distanceToPoint(this.p);
    if (d > this.r) return false;
    target.inView = true;
    target.error = carpetError(tile.geometricError, d, this.k);
    target.distance = d < this.under ? d : d + LOAD.carpetLate; // (lo de debajo de ti, lo primero: es el suelo que te sostiene; lo demás, detrás de lo que se ve)
    return true;
  }
}

/** El descompresor de los modelos de Google, que se echa a dormir sin nada que hacer: cada uno de sus trabajadores se queda
 * con la memoria del edificio más grande que ha abierto. */
export class NapDraco extends DRACOLoader {
  nap(): void {
    this.dispose();
    const T = this as unknown as { decoderPending: unknown; workerSourceURL: string };
    T.decoderPending = null; // (al siguiente trozo, se vuelve a preparar solo)
    T.workerSourceURL = '';
  }
}
