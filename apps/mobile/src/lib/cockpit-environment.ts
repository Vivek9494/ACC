import { Platform } from 'react-native';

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

/** The one Electron check behind both cockpit mode and the cockpit capabilities. */
function electronWindow(): AscBroadcastApi | undefined {
  return hasAscObsBridge() ? window.ascBroadcast : undefined;
}

/** Electron always uses cockpit (R3); browser/mobile still use the 1024px breakpoint. */
export function isCockpitEnvironment(isDesktop: boolean): boolean {
  return Platform.OS === 'web' && (electronWindow() != null || isDesktop);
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
