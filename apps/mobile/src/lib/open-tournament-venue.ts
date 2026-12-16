import { Alert, Linking, Platform } from 'react-native';

export interface OpenableVenueLocation {
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Optional saved maps deep link (opened first when present). */
  mapUrl?: string | null;
  /** Pin label for lat/lng opens (falls back to address). */
  name?: string | null;
}

/** @deprecated Use {@link OpenableVenueLocation} — tournament detail field names. */
export type TournamentVenueLocation = {
  locationAddress: string | null;
  latitude: number | null;
  longitude: number | null;
};

function hasValidCoordinates(venue: OpenableVenueLocation): boolean {
  return (
    venue.latitude != null &&
    venue.longitude != null &&
    Number.isFinite(venue.latitude) &&
    Number.isFinite(venue.longitude)
  );
}

export function venueLocationIsOpenable(venue: OpenableVenueLocation): boolean {
  return (
    Boolean(venue.mapUrl?.trim()) ||
    hasValidCoordinates(venue) ||
    Boolean(venue.address?.trim())
  );
}

/** @deprecated Use {@link venueLocationIsOpenable}. */
export function tournamentVenueIsOpenable(venue: TournamentVenueLocation): boolean {
  return venueLocationIsOpenable({
    address: venue.locationAddress,
    latitude: venue.latitude,
    longitude: venue.longitude,
  });
}

function pinLabel(venue: OpenableVenueLocation): string {
  return venue.name?.trim() || venue.address?.trim() || 'Ground';
}

export function buildGoogleMapsUrl(venue: OpenableVenueLocation): string | null {
  const address = venue.address?.trim();
  if (hasValidCoordinates(venue)) {
    const lat = venue.latitude as number;
    const lng = venue.longitude as number;
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  if (address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }
  return null;
}

export function buildAppleMapsUrl(venue: OpenableVenueLocation): string | null {
  const address = venue.address?.trim();
  if (hasValidCoordinates(venue)) {
    const lat = venue.latitude as number;
    const lng = venue.longitude as number;
    const label = encodeURIComponent(pinLabel(venue));
    return `http://maps.apple.com/?ll=${lat},${lng}&q=${label}`;
  }
  if (address) {
    return `http://maps.apple.com/?q=${encodeURIComponent(address)}`;
  }
  return null;
}

/** Android geo: intent with optional pin label. */
export function buildAndroidGeoUrl(venue: OpenableVenueLocation): string | null {
  if (!hasValidCoordinates(venue)) {
    return null;
  }
  const lat = venue.latitude as number;
  const lng = venue.longitude as number;
  const label = encodeURIComponent(pinLabel(venue));
  return `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
}

/** Opens Apple Maps (iOS) or the system maps chooser (Android) at the saved venue. */
export function buildTournamentVenueMapsUrl(venue: TournamentVenueLocation): string | null {
  const openable: OpenableVenueLocation = {
    address: venue.locationAddress,
    latitude: venue.latitude,
    longitude: venue.longitude,
  };
  if (Platform.OS === 'ios') {
    return buildAppleMapsUrl(openable);
  }
  return buildGoogleMapsUrl(openable);
}

function preferredMapsUrl(venue: OpenableVenueLocation): string | null {
  const mapUrl = venue.mapUrl?.trim();
  if (mapUrl) {
    return mapUrl;
  }
  if (hasValidCoordinates(venue)) {
    if (Platform.OS === 'ios') {
      return buildAppleMapsUrl(venue);
    }
    if (Platform.OS === 'android') {
      return buildAndroidGeoUrl(venue);
    }
    return buildGoogleMapsUrl(venue);
  }
  const address = venue.address?.trim();
  if (address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }
  return null;
}

async function tryOpenUrl(url: string): Promise<boolean> {
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      return false;
    }
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the venue in the device maps app (mapUrl → platform lat/lng → address search).
 * Falls back to the Google Maps web URL when the preferred scheme cannot open.
 */
export async function openVenueInMaps(venue: OpenableVenueLocation): Promise<void> {
  if (!venueLocationIsOpenable(venue)) {
    Alert.alert('No location', 'This match does not have a venue yet.');
    return;
  }

  const preferred = preferredMapsUrl(venue);
  if (preferred) {
    const opened = await tryOpenUrl(preferred);
    if (opened) {
      return;
    }
  }

  const fallback = buildGoogleMapsUrl(venue);
  if (fallback && fallback !== preferred) {
    const opened = await tryOpenUrl(fallback);
    if (opened) {
      return;
    }
  }

  Alert.alert('Unable to open maps', 'Could not open Maps for this venue.');
}

/** Native picker: Google Maps + Apple Maps (iOS) for a venue address or coordinates. */
export function promptOpenVenueInMaps(venue: OpenableVenueLocation): void {
  const address = venue.address?.trim() ?? 'Venue location';
  if (!venueLocationIsOpenable(venue)) {
    Alert.alert('No location', 'This match does not have a venue yet.');
    return;
  }

  const googleUrl = buildGoogleMapsUrl(venue);
  const appleUrl = Platform.OS === 'ios' ? buildAppleMapsUrl(venue) : null;

  const buttons: Array<{ text: string; onPress?: () => void; style?: 'cancel' | 'default' }> = [];

  if (googleUrl) {
    buttons.push({
      text: 'Google Maps',
      onPress: () => {
        void tryOpenUrl(googleUrl).then((opened) => {
          if (!opened) {
            Alert.alert('Unable to open maps', 'Could not open Google Maps for this venue.');
          }
        });
      },
    });
  }

  if (appleUrl) {
    buttons.push({
      text: 'Apple Maps',
      onPress: () => {
        void tryOpenUrl(appleUrl).then((opened) => {
          if (!opened) {
            Alert.alert('Unable to open maps', 'Could not open Apple Maps for this venue.');
          }
        });
      },
    });
  }

  buttons.push({ text: 'Cancel', style: 'cancel' });

  Alert.alert('Open in Maps', address, buttons);
}

/** @deprecated Use {@link openVenueInMaps} for direct open, or {@link promptOpenVenueInMaps}. */
export async function openTournamentVenueInMaps(venue: TournamentVenueLocation): Promise<void> {
  await openVenueInMaps({
    address: venue.locationAddress,
    latitude: venue.latitude,
    longitude: venue.longitude,
  });
}

export function openableVenueFromMatch(
  match: Pick<MatchDetailVenueFields, keyof MatchDetailVenueFields>,
): OpenableVenueLocation {
  return {
    address: match.groundLocation ?? null,
    latitude: match.geofenceLat ?? null,
    longitude: match.geofenceLng ?? null,
  };
}

type MatchDetailVenueFields = {
  groundLocation: string | null;
  geofenceLat: number | null;
  geofenceLng: number | null;
};
