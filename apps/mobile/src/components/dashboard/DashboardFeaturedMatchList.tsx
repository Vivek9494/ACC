import { View } from 'react-native';

import type { DashboardFeaturedMatchEntry } from '../../lib/dashboard-featured-match';
import {
  MatchSummaryCard,
  type MatchSummarySurfaceTint,
} from '../ui/MatchSummaryCard';
import { DashboardFeaturedMatchCarousel } from './DashboardFeaturedMatchCarousel';

/** Carousel when 2+ matches; single card when exactly one. */
const DASHBOARD_MATCH_CAROUSEL_MIN_COUNT = 2;

export interface DashboardFeaturedMatchListProps {
  entries: DashboardFeaturedMatchEntry[];
  onPress: (matchId: string) => void;
  /** Alternate light primary / light secondary surfaces by list index (Upcoming). */
  alternateSurfaces?: boolean;
}

function surfaceTintForIndex(
  index: number,
  enabled: boolean,
): MatchSummarySurfaceTint | undefined {
  if (!enabled) {
    return undefined;
  }
  return index % 2 === 0 ? 'primary' : 'secondary';
}

/** Featured match list for a dashboard section (Live or Upcoming). */
export function DashboardFeaturedMatchList({
  entries,
  onPress,
  alternateSurfaces = false,
}: DashboardFeaturedMatchListProps): React.ReactElement | null {
  if (entries.length === 0) {
    return null;
  }

  if (entries.length >= DASHBOARD_MATCH_CAROUSEL_MIN_COUNT) {
    return (
      <DashboardFeaturedMatchCarousel
        entries={entries}
        onPress={onPress}
        alternateSurfaces={alternateSurfaces}
      />
    );
  }

  const entry = entries[0]!;
  return (
    <View>
      <MatchSummaryCard
        {...entry.card}
        surfaceTint={surfaceTintForIndex(0, alternateSurfaces)}
        onPress={() => onPress(entry.matchId)}
      />
    </View>
  );
}
