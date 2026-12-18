import type { TournamentAggregateStats } from '@acc/types';
import { formatPlayerProfileInteger } from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius } from '@/theme/radius';

import { FIELD_ORANGE } from '../ui/fieldStyles';
import { Text } from '../ui/Text';
import {
  assignStatCardPalettes,
  statCardGlowStyle,
  type StatCardPalette,
} from './statCardPalette';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** Matches Ionicons size={22} so emoji and glyph icons share one vertical rhythm. */
const AGGREGATE_ICON_SIZE = 22;

interface AggregateStatCardConfig {
  key: keyof TournamentAggregateStats;
  label: string;
  /** Ionicons glyph (most cards). */
  icon?: IoniconName;
  /**
   * Emoji when no Ionicons cricket glyph exists.
   * Same 🎯 as web-admin Most Wickets / bowling leader cards (🏏 is used elsewhere for cricket/general).
   */
  emoji?: string;
}

const STAT_CARDS: AggregateStatCardConfig[] = [
  { key: 'totalRuns', label: 'Total Runs', icon: 'trending-up-outline' },
  { key: 'totalWickets', label: 'Total Wickets', emoji: '🎯' },
  { key: 'sixes', label: 'Sixes', icon: 'flash-outline' },
  { key: 'fours', label: 'Fours', icon: 'grid-outline' },
  { key: 'fifties', label: '50s', icon: 'ribbon-outline' },
  { key: 'hundreds', label: '100s', icon: 'trophy-outline' },
  { key: 'fifers', label: 'Fifers', icon: 'medal-outline' },
];

function AggregateStatCard({
  label,
  value,
  icon,
  emoji,
  palette,
}: {
  label: string;
  value: string;
  icon?: IoniconName;
  emoji?: string;
  palette: StatCardPalette;
}): React.ReactElement {
  const titleColor = withAlpha(palette.text, 0.8);

  return (
    <View style={[styles.glowOuter, statCardGlowStyle(palette)]}>
      <LinearGradient
        colors={[...palette.fill]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.cardInner, { borderColor: palette.border }]}
      >
        {emoji ? (
          <Text
            accessibilityLabel={label}
            style={{
              fontSize: AGGREGATE_ICON_SIZE,
              lineHeight: AGGREGATE_ICON_SIZE,
              height: AGGREGATE_ICON_SIZE,
            }}
          >
            {emoji}
          </Text>
        ) : (
          <Ionicons name={icon!} size={AGGREGATE_ICON_SIZE} color={FIELD_ORANGE} />
        )}
        <Text
          className="mt-2 font-sans-medium text-[13px] uppercase tracking-wider"
          style={{ color: titleColor }}
        >
          {label}
        </Text>
        <Text className="mt-1 font-sans-bold text-2xl" style={{ color: palette.text }}>
          {value}
        </Text>
      </LinearGradient>
    </View>
  );
}

function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) {
    return hex;
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface TournamentStatsAggregateGridProps {
  aggregates: TournamentAggregateStats;
}

/** Two-column tournament aggregate stat cards with fixed pastel gradients. */
export function TournamentStatsAggregateGrid({
  aggregates,
}: TournamentStatsAggregateGridProps): React.ReactElement {
  const palettes = useMemo(
    () => assignStatCardPalettes(STAT_CARDS.map((card) => card.key)),
    [],
  );

  return (
    <View className="flex-row flex-wrap gap-3" style={styles.grid}>
      {STAT_CARDS.map((card, index) => (
        <View key={card.key} className="w-[48%]" style={styles.cell}>
          <AggregateStatCard
            label={card.label}
            value={formatPlayerProfileInteger(aggregates[card.key])}
            icon={card.icon}
            emoji={card.emoji}
            palette={palettes[index] ?? palettes[0]!}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    overflow: 'visible',
  },
  cell: {
    overflow: 'visible',
  },
  glowOuter: {
    borderRadius: radius,
    backgroundColor: 'transparent',
  },
  cardInner: {
    borderRadius: radius,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 16,
  },
});
