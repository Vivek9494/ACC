import type { ParticipationPollCardView } from '@acc/types';
import { View } from 'react-native';

import { MatchPollCardSurface } from './MatchPollCardSurface';
import { ParticipationPollSection } from './ParticipationPollSection';
import { ViewPollBadge } from './ViewPollBadge';
import { Text } from '../ui/Text';

const META_ON_CORAL = 'rgba(255, 255, 255, 0.85)';

export interface ParticipationPollCardProps {
  poll: ParticipationPollCardView;
  onPollUpdated: () => void;
}

/** Leather-ball "Are you playing?" dashboard card (§9.7). */
export function ParticipationPollCard({
  poll,
  onPollUpdated,
}: ParticipationPollCardProps): React.ReactElement {
  return (
    <MatchPollCardSurface>
      <View className="gap-1">
        <Text
          className="font-sans-semibold text-xs uppercase tracking-wider"
          style={{ color: META_ON_CORAL }}
        >
          {poll.tournamentName}
        </Text>
        <View className="flex-row items-center gap-2">
          <Text className="font-sans text-sm" accessibilityElementsHidden>
            📅
          </Text>
          <Text
            className="font-sans-semibold text-sm"
            style={{ color: META_ON_CORAL }}
          >
            {poll.dateTimeLine}
          </Text>
        </View>
        {poll.venue ? (
          <View className="flex-row items-start gap-2">
            <Text className="font-sans text-sm" accessibilityElementsHidden>
              📍
            </Text>
            <Text
              className="min-w-0 flex-1 font-sans-semibold text-sm"
              style={{ color: META_ON_CORAL }}
            >
              {poll.venue}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="flex-row items-center gap-3">
        <Text
          className="min-w-0 flex-1 font-sans-bold text-card-title text-white"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {poll.matchTitle}
        </Text>
        <ViewPollBadge pollId={poll.pollId} />
      </View>

      <ParticipationPollSection poll={poll} onPollUpdated={onPollUpdated} />
    </MatchPollCardSurface>
  );
}
