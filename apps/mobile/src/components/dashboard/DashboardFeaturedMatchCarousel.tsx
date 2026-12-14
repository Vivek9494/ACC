import { useCallback, useMemo, useState } from 'react';
import {
  Dimensions,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  View,
} from 'react-native';

import type { DashboardFeaturedMatchEntry } from '../../lib/dashboard-featured-match';
import {
  MatchSummaryCard,
  type MatchSummarySurfaceTint,
} from '../ui/MatchSummaryCard';

/** Screen-edge inset for Upcoming tinted cards (cardWidth = width − 32; same as Tournament cards). */
const UPCOMING_SIDE_INSET = 16;
/** Gap between Upcoming tinted cards. */
const UPCOMING_CARD_GAP = 16;
/** Cancels DashboardScaffold `px-4` so carousel padding is relative to the screen. */
const SCAFFOLD_HORIZONTAL_PAD = 16;

export interface DashboardFeaturedMatchCarouselProps {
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

/** Horizontal featured-match carousel — snap list for Upcoming (no page clip); paging for Live. */
export function DashboardFeaturedMatchCarousel({
  entries,
  onPress,
  alternateSurfaces = false,
}: DashboardFeaturedMatchCarouselProps): React.ReactElement {
  const [livePageWidth, setLivePageWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const upcomingCardWidth = useMemo(
    () => Dimensions.get('window').width - UPCOMING_SIDE_INSET * 2,
    [],
  );
  const upcomingSnapInterval = upcomingCardWidth + UPCOMING_CARD_GAP;

  const updateUpcomingIndex = useCallback(
    (offsetX: number) => {
      const nextIndex = Math.round(offsetX / upcomingSnapInterval);
      const clampedIndex = Math.max(0, Math.min(nextIndex, entries.length - 1));
      setActiveIndex(clampedIndex);
    },
    [entries.length, upcomingSnapInterval],
  );

  const updateLiveIndex = useCallback(
    (offsetX: number) => {
      if (livePageWidth <= 0) {
        return;
      }
      const nextIndex = Math.round(offsetX / livePageWidth);
      const clampedIndex = Math.max(0, Math.min(nextIndex, entries.length - 1));
      setActiveIndex(clampedIndex);
    },
    [entries.length, livePageWidth],
  );

  const onMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = event.nativeEvent.contentOffset.x;
      if (alternateSurfaces) {
        updateUpcomingIndex(offsetX);
      } else {
        updateLiveIndex(offsetX);
      }
    },
    [alternateSurfaces, updateLiveIndex, updateUpcomingIndex],
  );

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!alternateSurfaces) {
        return;
      }
      updateUpcomingIndex(event.nativeEvent.contentOffset.x);
    },
    [alternateSurfaces, updateUpcomingIndex],
  );

  if (alternateSurfaces) {
    return (
      <View style={styles.upcomingRoot}>
        <FlatList
          data={entries}
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(entry) => entry.matchId}
          pagingEnabled={false}
          decelerationRate="fast"
          snapToInterval={upcomingSnapInterval}
          snapToAlignment="start"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={onMomentumScrollEnd}
          contentContainerStyle={styles.upcomingContent}
          getItemLayout={(_, index) => ({
            length: upcomingSnapInterval,
            offset: upcomingSnapInterval * index,
            index,
          })}
          renderItem={({ item, index }) => (
            <View
              style={{
                width: upcomingCardWidth,
                // Keep gap on every item so snap interval matches getItemLayout.
                marginRight: UPCOMING_CARD_GAP,
              }}
            >
              <MatchSummaryCard
                {...item.card}
                surfaceTint={surfaceTintForIndex(index, true)}
                onPress={() => onPress(item.matchId)}
              />
            </View>
          )}
        />

        <View
          className={`flex-row items-center justify-center ${
            entries.length >= 8 ? 'gap-1' : 'gap-2'
          }`}
          style={styles.dots}
        >
          {entries.map((entry, index) => (
            <View
              key={entry.matchId}
              accessibilityLabel={`Match ${index + 1} of ${entries.length}`}
              className={`rounded-full ${
                entries.length >= 8 ? 'h-1.5 w-1.5' : 'h-2 w-2'
              } ${index === activeIndex ? 'bg-primary' : 'bg-outline-variant'}`}
            />
          ))}
        </View>
      </View>
    );
  }

  return (
    <View
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;
        if (width > 0 && width !== livePageWidth) {
          setLivePageWidth(width);
        }
      }}
    >
      <FlatList
        data={entries}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(entry) => entry.matchId}
        scrollEnabled={livePageWidth > 0}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={
          livePageWidth > 0
            ? (_, index) => ({
                length: livePageWidth,
                offset: livePageWidth * index,
                index,
              })
            : undefined
        }
        renderItem={({ item }) => (
          <View style={livePageWidth > 0 ? { width: livePageWidth } : undefined}>
            <MatchSummaryCard {...item.card} onPress={() => onPress(item.matchId)} />
          </View>
        )}
      />

      <View
        className={`mt-3 flex-row items-center justify-center ${
          entries.length >= 8 ? 'gap-1' : 'gap-2'
        }`}
      >
        {entries.map((entry, index) => (
          <View
            key={entry.matchId}
            accessibilityLabel={`Match ${index + 1} of ${entries.length}`}
            className={`rounded-full ${
              entries.length >= 8 ? 'h-1.5 w-1.5' : 'h-2 w-2'
            } ${index === activeIndex ? 'bg-primary' : 'bg-outline-variant'}`}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  upcomingRoot: {
    // Break out of DashboardScaffold `px-4` so side insets are screen-relative.
    marginHorizontal: -SCAFFOLD_HORIZONTAL_PAD,
  },
  upcomingContent: {
    paddingHorizontal: UPCOMING_SIDE_INSET,
  },
  dots: {
    marginTop: 12,
  },
});
