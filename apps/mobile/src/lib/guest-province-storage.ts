import type { GuestProvincePreference } from '@acc/types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'acc.guestProvincePreference.v1';

export async function loadGuestProvincePreference(): Promise<GuestProvincePreference | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<GuestProvincePreference>;
    if (parsed.source !== 'location' && parsed.source !== 'manual') {
      return null;
    }
    return {
      provinceId: parsed.provinceId ?? null,
      provinceName: parsed.provinceName ?? null,
      source: parsed.source,
    };
  } catch {
    return null;
  }
}

export async function saveGuestProvincePreference(
  preference: GuestProvincePreference,
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(preference));
}
