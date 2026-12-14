import { Ionicons } from '@expo/vector-icons';
import {
  formatLeaderboardAverage,
  formatLeaderboardStrikeRate,
  type BattingLeaderboardEntry,
} from '@acc/types';
import { View } from 'react-native';

import { colors, palette } from '@/theme/colors';

import { Text } from '../ui/Text';
import {
  LEADERBOARD_TOP_RANK_ACCENT,
  LeaderboardTopRankSurface,
} from './LeaderboardTopRankSurface';
import { PlayerAvatar } from './PlayerAvatar';

export interface BattingLeaderboardCardProps {
  entry: BattingLeaderboardEntry;
}

/** One ranked batting row on the tournament leaderboard tab. */
export function BattingLeaderboardCard({ entry }: BattingLeaderboardCardProps): React.ReactElement {
  const isTopRank = entry.rank === 1;
  const displayName = `${entry.firstName} ${entry.lastName}`.trim();

  const body = (
    <>
      <View className="absolute right-2 top-2">
        <View
          className={`flex-row items-center gap-1 rounded-full px-3 py-1 ${
            isTopRank ? 'bg-primary-container' : 'bg-surface-container-high'
          }`}
        >
          {!isTopRank ? (
            <Ionicons
              name="medal-outline"
              size={14}
              color={colors.textMuted}
              accessibilityElementsHidden
            />
          ) : null}
          <Text
            className="font-sans-semibold text-xs"
            style={{
              color: isTopRank ? LEADERBOARD_TOP_RANK_ACCENT : palette.navySecondary,
            }}
          >
            #{entry.rank}
          </Text>
        </View>
      </View>

      <View className="mb-4 flex-row items-center gap-3 pr-16">
        <PlayerAvatar
          firstName={entry.firstName}
          profilePhotoUrl={entry.profilePhotoUrl}
          size="md"
          highlighted={isTopRank}
        />
        <View className="min-w-0 flex-1">
          <Text
            className="font-sans-bold text-base"
            style={{ color: palette.navy }}
            numberOfLines={1}
          >
            {displayName}
          </Text>
          <Text
            className="font-sans text-sm"
            style={{ color: palette.navySecondary }}
            numberOfLines={1}
          >
            {entry.teamName}
          </Text>
        </View>
        <View className="items-end">
          <Text
            className="font-sans-bold text-2xl"
            style={{ color: isTopRank ? palette.navy : colors.primary }}
          >
            {entry.runs}
          </Text>
          <Text
            className="font-sans text-xs uppercase tracking-wide"
            style={{ color: palette.navySecondary }}
          >
            Runs
          </Text>
        </View>
      </View>

      <View className="flex-row border-t border-surface-container pt-3">
        <StatCell label="M" value={String(entry.matches)} />
        <StatCell label="R" value={String(entry.runs)} />
        <StatCell label="30s" value={String(entry.thirties)} />
        <StatCell label="50s" value={String(entry.fifties)} />
        <StatCell label="Avg" value={formatLeaderboardAverage(entry.average)} highlight={!isTopRank} />
        <StatCell label="SR" value={formatLeaderboardStrikeRate(entry.strikeRate)} />
      </View>
    </>
  );

  if (isTopRank) {
    return <LeaderboardTopRankSurface>{body}</LeaderboardTopRankSurface>;
  }

  return (
    <View className="relative overflow-hidden rounded-control border border-outline-variant bg-surface p-4">
      {body}
    </View>
  );
}

function StatCell({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}): React.ReactElement {
  return (
    <View className="flex-1">
      <Text className="font-sans text-xs" style={{ color: palette.navySecondary }}>
        {label}
      </Text>
      <Text
        className="font-sans-bold text-base"
        style={{ color: highlight ? colors.primary : palette.navy }}
      >
        {value}
      </Text>
    </View>
  );
}
