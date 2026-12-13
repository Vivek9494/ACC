import {
  normalizeMatchStateForBadge,
  resolveMatchStateBadge,
  type MatchState,
} from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';

import { Text } from './ui/Text';

/** Tailwind classes per match state (spec §5.2 badge on the match card). */
const STATE_STYLES: Record<MatchState, string> = {
  SCHEDULED: 'bg-stone-200',
  PLAYING_XI_LOCKED: 'bg-secondary-100',
  TOSS_COMPLETED: 'bg-secondary-100',
  LIVE: 'bg-primary',
  DELAYED: 'bg-stone-200',
  RAIN_INTERRUPTED: 'bg-stone-200',
  CANCELLED: 'bg-stone-300',
  NO_RESULT: 'bg-stone-200',
  COMPLETED: 'bg-teal',
  SCORECARD_LOCKED: 'bg-teal-100',
};

const STATE_TEXT: Record<MatchState, string> = {
  SCHEDULED: 'text-stone-700',
  PLAYING_XI_LOCKED: 'text-secondary-700',
  TOSS_COMPLETED: 'text-secondary-700',
  LIVE: 'text-text',
  DELAYED: 'text-stone-700',
  RAIN_INTERRUPTED: 'text-stone-700',
  CANCELLED: 'text-secondary-800',
  NO_RESULT: 'text-stone-700',
  COMPLETED: 'text-text',
  SCORECARD_LOCKED: 'text-text',
};

export interface MatchStateBadgeProps {
  state: MatchState;
  /**
   * White fill + orange border/text for light primary-tint cards
   * (e.g. Match Details), so the pill stays readable on #FFE6D1.
   */
  onPrimaryTint?: boolean;
}

export function MatchStateBadge({
  state,
  onPrimaryTint = false,
}: MatchStateBadgeProps): React.ReactElement {
  const displayState = normalizeMatchStateForBadge(state);
  const { label } = resolveMatchStateBadge(state);

  if (onPrimaryTint) {
    return (
      <View style={styles.onTint}>
        <Text
          variant="caption"
          className="font-sans-medium uppercase tracking-wider"
          style={styles.onTintText}
        >
          {label}
        </Text>
      </View>
    );
  }

  return (
    <View className={`self-start rounded-full px-3 py-1 ${STATE_STYLES[displayState]}`}>
      <Text
        variant="caption"
        className={`font-sans-medium uppercase tracking-wider ${STATE_TEXT[displayState]}`}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  onTint: {
    alignSelf: 'flex-start',
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: palette.orangeBorder,
  },
  onTintText: {
    color: palette.orangeText,
  },
});
