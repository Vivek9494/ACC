import { Image, StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';
import { radius } from '@/theme/radius';

import { CANCELLED_MATCH_ILLUSTRATION } from '../ui/empty-state-illustrations';
import { Text } from '@acc/ui';

const ILLUSTRATION_SIZE = 64;

export interface CancelledMatchBannerProps {
  reason?: string | null;
}

/** Compact cancelled banner when play had started before cancellation. */
export function CancelledMatchBanner({
  reason,
}: CancelledMatchBannerProps): React.ReactElement {
  const trimmed = reason?.trim() ?? '';

  return (
    <View style={styles.card}>
      <Image
        source={CANCELLED_MATCH_ILLUSTRATION}
        style={styles.illustration}
        resizeMode="contain"
        accessible={false}
        accessibilityIgnoresInvertColors
      />
      <View style={styles.copy}>
        <Text style={styles.title}>Match cancelled</Text>
        {trimmed.length > 0 ? (
          <Text style={styles.reason} numberOfLines={3}>
            {trimmed}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#F5B8BA',
    backgroundColor: '#FDE4E4',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  illustration: {
    width: ILLUSTRATION_SIZE,
    height: ILLUSTRATION_SIZE,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    color: palette.navy,
  },
  reason: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: palette.navySecondary,
  },
});
