/**
 * Guest province preference — display filter only (not an access restriction).
 * Logged-in users use AuthUser.provinceId from their center instead.
 */

/** How the guest province was chosen. */
export type GuestProvinceSource = 'location' | 'manual';

/**
 * Saved guest preference.
 * `provinceId: null` means "All provinces".
 */
export interface GuestProvincePreference {
  provinceId: string | null;
  provinceName: string | null;
  source: GuestProvinceSource;
}

/** Minimal province row for matching reverse-geocode region → catalog. */
export interface GuestProvinceMatchCandidate {
  id: string;
  name: string;
  /** Optional ISO-style code (ON, QC, …) when the catalog exposes one. */
  code?: string | null;
}

/** Strip accents/spaces and lowercase for fuzzy name matching. */
export function normalizeProvinceLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}

/**
 * Common Canadian province/territory codes → English names.
 * Used when the provinces table has no `code` column but reverse geocode returns "ON".
 */
export const CANADA_PROVINCE_CODE_NAMES: Readonly<Record<string, string>> = {
  AB: 'Alberta',
  BC: 'British Columbia',
  MB: 'Manitoba',
  NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador',
  NS: 'Nova Scotia',
  NT: 'Northwest Territories',
  NU: 'Nunavut',
  ON: 'Ontario',
  PE: 'Prince Edward Island',
  QC: 'Quebec',
  SK: 'Saskatchewan',
  YT: 'Yukon',
};

/**
 * Match a reverse-geocode region (name or code) to an active province row.
 * 1) exact code match when candidates expose `code`
 * 2) else case-insensitive name match (ignore accents/spaces), including
 *    expanding known CA codes via {@link CANADA_PROVINCE_CODE_NAMES}
 */
export function matchGuestProvinceFromRegion(
  region: string | null | undefined,
  provinces: readonly GuestProvinceMatchCandidate[],
): GuestProvinceMatchCandidate | null {
  const raw = region?.trim() ?? '';
  if (!raw || provinces.length === 0) {
    return null;
  }

  const upper = raw.toUpperCase();
  const byCode = provinces.find(
    (p) => p.code != null && p.code.trim().toUpperCase() === upper,
  );
  if (byCode) {
    return byCode;
  }

  const normalizedRegion = normalizeProvinceLabel(raw);
  const expandedName = CANADA_PROVINCE_CODE_NAMES[upper];
  const normalizedExpanded = expandedName
    ? normalizeProvinceLabel(expandedName)
    : null;

  for (const province of provinces) {
    const normalizedName = normalizeProvinceLabel(province.name);
    if (
      normalizedName === normalizedRegion ||
      (normalizedExpanded != null && normalizedName === normalizedExpanded)
    ) {
      return province;
    }
  }
  return null;
}
