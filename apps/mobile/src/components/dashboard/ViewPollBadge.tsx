import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { TOURNAMENT_DETAILS_ACTIVE_SURFACE } from '../tournament/TournamentDetailTabBar';
import { radius } from '../../theme/radius';
import { Text } from '../ui/Text';

export interface ViewPollBadgeProps {
  pollId: string;
}

/** Compact "View Poll" pill on Match Poll / upcoming match cards. */
export function ViewPollBadge({ pollId }: ViewPollBadgeProps): React.ReactElement {
  const router = useRouter();

  return (
    <Pressable
      onPress={() => router.push(`/participation-polls/${pollId}/results` as Href)}
      accessibilityRole="button"
      accessibilityLabel="View Poll"
      hitSlop={8}
      style={({ pressed }) => [styles.pressable, pressed ? styles.pressed : null]}
    >
      <View style={styles.badge}>
        <Text style={styles.label}>View Poll</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flexShrink: 0,
    zIndex: 1,
  },
  pressed: {
    opacity: 0.88,
  },
  badge: {
    backgroundColor: '#F5FEFE',
    borderRadius: radius,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  label: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    color: TOURNAMENT_DETAILS_ACTIVE_SURFACE.accent,
  },
});
