import { HOME_AWAY_LABELS, type HomeAway } from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';

import { COMPACT_PILL_CLASS, type StatusPillTintTone, Text } from '@acc/ui';

export interface MatchHomeAwayBadgeProps {
  homeAway: HomeAway;
  /** White fill + tint text on light primary/secondary Upcoming cards. */
  onTintTone?: StatusPillTintTone;
}

/** Ground-setup pill — same capsule as compact {@link StatusPill}, filled secondary. */
export function MatchHomeAwayBadge({
  homeAway,
  onTintTone,
}: MatchHomeAwayBadgeProps): React.ReactElement {
  if (onTintTone) {
    const textColor = onTintTone === 'secondary' ? palette.tealText : palette.orangeText;
    return (
      <View className={`self-start ${COMPACT_PILL_CLASS}`} style={styles.onTintFill}>
        <Text variant="caption" style={[styles.label, { color: textColor }]}>
          {HOME_AWAY_LABELS[homeAway]}
        </Text>
      </View>
    );
  }

  return (
    <View className={`self-start bg-secondary ${COMPACT_PILL_CLASS}`}>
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
  onTintFill: {
    backgroundColor: '#FFFFFF',
  },
});
