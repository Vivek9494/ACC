import { HOME_AWAY_LABELS, type HomeAway } from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';

import type { StatusPillTintTone } from '../ui/StatusPill';
import { Text } from '../ui/Text';

export interface MatchHomeAwayBadgeProps {
  homeAway: HomeAway;
  /** White fill + tint text on light primary/secondary Upcoming cards. */
  onTintTone?: StatusPillTintTone;
}

/** Ground-setup pill — same capsule shape as match-date chip, filled secondary. */
export function MatchHomeAwayBadge({
  homeAway,
  onTintTone,
}: MatchHomeAwayBadgeProps): React.ReactElement {
  if (onTintTone) {
    const textColor =
      onTintTone === 'secondary' ? palette.tealText : palette.orangeText;
    return (
      <View style={styles.onTint}>
        <Text variant="caption" style={[styles.label, { color: textColor }]}>
          {HOME_AWAY_LABELS[homeAway]}
        </Text>
      </View>
    );
  }

  return (
    <View className="self-start rounded-full bg-secondary px-2.5 py-1">
      <Text variant="caption" className="text-text-inverse" style={styles.label}>
        {HOME_AWAY_LABELS[homeAway]}
      </Text>
    </View>
  );
}

export function MatchHomeAwayBadgeOrNull({
  homeAway,
  onTintTone,
}: {
  homeAway?: HomeAway | null;
  onTintTone?: StatusPillTintTone;
}): React.ReactElement | null {
  if (!homeAway) {
    return null;
  }
  return <MatchHomeAwayBadge homeAway={homeAway} onTintTone={onTintTone} />;
}

const styles = StyleSheet.create({
  label: {
    fontFamily: 'Montserrat_600SemiBold',
  },
  onTint: {
    alignSelf: 'flex-start',
    borderRadius: 9999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
  },
});
