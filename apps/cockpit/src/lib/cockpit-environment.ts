import { hasAscObsBridge } from './asc-broadcast-bridge';
import { canCaptureBoundaryClips } from '../components/scoring/cockpit/boundary-clip-capture';
import type { AscBroadcastApi, AscObsBridge } from '../types/asc-broadcast';

/** What the cockpit host can do beyond a plain desktop browser. */
export type CockpitCapabilities = {
  /** OBS bridge (ASC Broadcast only). */
  obs: AscObsBridge | undefined;
  /** Broadcast overlay controls (theme menu, start over / new match). */
  overlays: boolean;
  /** Auto boundary clips via OBS replay buffer. */
  clips: boolean;
  /** Electron window API (return to Match-ID entry, logout). */
  nativeWindow: AscBroadcastApi | undefined;
};

/** The one Electron check: ASC Broadcast's BrowserView preload is present. */
function electronWindow(): AscBroadcastApi | undefined {
  return hasAscObsBridge() ? window.ascBroadcast : undefined;
}

export function getCockpitCapabilities(): CockpitCapabilities {
  const nativeWindow = electronWindow();
  return {
    obs: nativeWindow?.obs,
    overlays: nativeWindow != null,
    clips: canCaptureBoundaryClips(),
    nativeWindow,
  };
}

/** Where every "home" exit lands: Match-ID entry in ASC Broadcast (D3), the match list in a browser. */
export function cockpitHomeRoute(): '/broadcast-home' | '/matches' {
  return electronWindow() ? '/broadcast-home' : '/matches';
}
