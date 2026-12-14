import { HOME_AWAY_LABELS, type HomeAway } from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { Text } from '../ui/Text';

export interface MatchHomeAwayBadgeProps {
  homeAway: HomeAway;
}

/** Ground-setup pill — same capsule shape as match-date chip, filled secondary. */
export function MatchHomeAwayBadge({ homeAway }: MatchHomeAwayBadgeProps): React.ReactElement {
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
}: {
  homeAway?: HomeAway | null;
}): React.ReactElement | null {
  if (!homeAway) {
    return null;
  }
  return <MatchHomeAwayBadge homeAway={homeAway} />;
}

const styles = StyleSheet.create({
  label: {
    fontFamily: 'Montserrat_600SemiBold',
  },
});
