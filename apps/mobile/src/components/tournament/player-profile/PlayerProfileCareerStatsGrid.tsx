import type { PlayerProfileCareerStats } from '@acc/types';
import {
  formatPlayerProfileAverage,
  formatPlayerProfileInteger,
  formatPlayerProfileStrikeRate,
} from '@acc/types';
import { View } from 'react-native';

import { CARD_ELEVATION_STYLE, Text } from '@acc/ui';

interface StatCardProps {
  label: string;
  value: string;
  subline?: string | null;
  valueClassName?: string;
  elevated?: boolean;
  children?: React.ReactNode;
}

function StatCard({
  label,
  value,
  subline,
  valueClassName = 'text-on-surface',
  elevated = false,
  children,
}: StatCardProps): React.ReactElement {
  return (
    <View
      className="rounded-control border border-outline-variant/30 bg-surface-container-lowest p-4"
      style={elevated ? CARD_ELEVATION_STYLE : undefined}
    >
      <Text className="font-sans-semibold text-xs uppercase tracking-wider text-on-surface-variant">
        {label}
      </Text>
      <Text className={`mt-2 font-sans-bold text-2xl ${valueClassName}`}>{value}</Text>
      {subline ? (
        <Text className="mt-1 font-sans text-xs text-on-surface-variant">{subline}</Text>
      ) : null}
      {children}
    </View>
  );
}

export interface PlayerProfileCareerStatsGridProps {
  career: PlayerProfileCareerStats;
  showStumpingsCard: boolean;
  /** Apply the standard card shadow (My Stats tab). */
  elevated?: boolean;
}

/** Two-column career stat cards matching the player profile design. */
export function PlayerProfileCareerStatsGrid({
  career,
  showStumpingsCard,
  elevated = false,
}: PlayerProfileCareerStatsGridProps): React.ReactElement {
  return (
    <View className="flex-row flex-wrap gap-3">
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Matches"
          value={formatPlayerProfileInteger(career.matches)}
          valueClassName="text-primary"
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Runs"
          value={formatPlayerProfileInteger(career.runs)}
          valueClassName="text-primary"
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Average"
          value={formatPlayerProfileAverage(career.average)}
        />
      </View>
      <View className="w-[48%]">
        <View
          className="rounded-control border border-outline-variant/30 bg-surface-container-lowest p-4"
          style={elevated ? CARD_ELEVATION_STYLE : undefined}
        >
          <Text className="font-sans-semibold text-xs uppercase tracking-wider text-on-surface-variant">
            Highest Score
          </Text>
          <View className="mt-2 flex-row flex-wrap items-baseline gap-2">
            <Text className="font-sans-bold text-2xl text-on-surface">
              {career.highestScore ?? '–'}
            </Text>
            {career.highestScoreOpponent ? (
              <Text className="font-sans text-xs text-on-surface-variant">
                vs {career.highestScoreOpponent}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Strike Rate"
          value={formatPlayerProfileStrikeRate(career.strikeRate)}
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Wickets"
          value={formatPlayerProfileInteger(career.wickets)}
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Best Figures"
          value={career.bestBowling ?? '–'}
          subline={career.bestBowlingContext}
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Catches"
          value={formatPlayerProfileInteger(career.catches)}
        />
      </View>
      {showStumpingsCard ? (
        <View className="w-[48%]">
          <StatCard
            elevated={elevated}
            label="Total Stumpings"
            value={formatPlayerProfileInteger(career.stumpings)}
          />
        </View>
      ) : null}
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Sixes"
          value={formatPlayerProfileInteger(career.sixes)}
        />
      </View>
      <View className="w-[48%]">
        <StatCard
          elevated={elevated}
          label="Total Fours"
          value={formatPlayerProfileInteger(career.fours)}
        />
      </View>
    </View>
  );
}
