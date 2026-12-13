import {
  matchGuestProvinceFromRegion,
  type GuestProvinceMatchCandidate,
  type GuestProvincePreference,
} from '@acc/types';
import * as Location from 'expo-location';

const DETECT_TIMEOUT_MS = 5_000;

export type DetectGuestProvinceResult =
  | { ok: true; preference: GuestProvincePreference }
  | { ok: false; reason: 'permission' | 'unavailable' | 'unmatched' | 'timeout' };

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), ms);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/**
 * Foreground coarse location → on-device reverse geocode → match province catalog.
 * Never sends coordinates to the API.
 */
export async function detectGuestProvinceFromLocation(
  provinces: readonly GuestProvinceMatchCandidate[],
): Promise<DetectGuestProvinceResult> {
  try {
    return await withTimeout(detectInner(provinces), DETECT_TIMEOUT_MS);
  } catch {
    return { ok: false, reason: 'timeout' };
  }
}

async function detectInner(
  provinces: readonly GuestProvinceMatchCandidate[],
): Promise<DetectGuestProvinceResult> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    return { ok: false, reason: 'permission' };
  }

  let position: Location.LocationObject;
  try {
    position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });
  } catch {
    return { ok: false, reason: 'unavailable' };
  }

  let places: Location.LocationGeocodedAddress[];
  try {
    places = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
  } catch {
    return { ok: false, reason: 'unavailable' };
  }

  const region = places[0]?.region ?? places[0]?.subregion ?? null;
  const matched = matchGuestProvinceFromRegion(region, provinces);
  if (!matched) {
    return { ok: false, reason: 'unmatched' };
  }

  return {
    ok: true,
    preference: {
      provinceId: matched.id,
      provinceName: matched.name,
      source: 'location',
    },
  };
}
