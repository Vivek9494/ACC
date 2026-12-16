import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';

import {
  openVenueInMaps,
  venueLocationIsOpenable,
  type OpenableVenueLocation,
} from '../../lib/open-tournament-venue';
import { Text } from '../ui/Text';

export type GroundLocationLinkTone = 'default' | 'onLightOrange';

export interface GroundLocationLinkProps {
  location: OpenableVenueLocation;
  /**
   * `default` → #FF7A0F on white/neutral cards.
   * `onLightOrange` → #C85A00 on light-orange / coral card surfaces.
   */
  tone?: GroundLocationLinkTone;
}

/**
 * Compact "📍 Ground Location" link for match list cards.
 * Opens the device maps app; does not bubble into a parent card Pressable.
 */
export function GroundLocationLink({
  location,
  tone = 'default',
}: GroundLocationLinkProps): React.ReactElement | null {
  if (!venueLocationIsOpenable(location)) {
    return null;
  }

  const addressForA11y =
    location.address?.trim() ||
    location.name?.trim() ||
    (location.latitude != null && location.longitude != null
      ? `${location.latitude}, ${location.longitude}`
      : 'Ground');
  const linkColor = tone === 'onLightOrange' ? palette.orangeText : palette.orange;

  return (
    <Pressable
      onPress={(event) => {
        event.stopPropagation?.();
        if (Platform.OS === 'ios') {
          void Haptics.selectionAsync().catch(() => undefined);
        }
        void openVenueInMaps(location);
      }}
      accessibilityRole="link"
      accessibilityLabel={`Open ground location: ${addressForA11y}`}
      hitSlop={4}
      style={styles.hit}
      className="active:opacity-80"
    >
      <View style={styles.row}>
        <Text style={styles.pin} accessibilityElementsHidden>
          📍
        </Text>
        <Text style={[styles.label, { color: linkColor }]} numberOfLines={1}>
          Ground Location
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pin: {
    fontSize: TYPE.body,
    lineHeight: 22,
  },
  label: {
    flexShrink: 1,
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.body,
    lineHeight: 22,
    textDecorationLine: 'underline',
  },
});
