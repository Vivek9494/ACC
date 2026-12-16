import type { TimelineEntry } from '@acc/types';
import { Fragment, useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { recentBallChipStyle } from './liveScoringKeypadTokens';
import { Text } from '../ui/Text';

const RECENT_BALLS_COUNT = 7;
const CHIP_SIZE = 36;
const CHIP_GAP = 8;
const CHIP_PAD_H = 10;
const CHIP_RADIUS = 18;
const CHIP_LABEL_COLOR = '#01406D';

export interface RecentBallsStripProps {
  timeline: TimelineEntry[];
  compact?: boolean;
  /**
   * Kept for call-site compatibility. The strip is chips-only — no caption.
   */
  showLabel?: boolean;
  /** In-flight or failed write — shown as the newest chip, not yet on the timeline. */
  pendingLabel?: string | null;
  pendingFailed?: boolean;
}

/** True when adjacent deliveries belong to different overs (legal-over boundary). */
function isOverBoundary(previous: TimelineEntry, next: TimelineEntry): boolean {
  return (
    previous.overNumber !== null &&
    next.overNumber !== null &&
    previous.overNumber !== next.overNumber
  );
}

function OverBoundaryDivider(): React.ReactElement {
  return (
    <View style={styles.divider}>
      <Text className="font-sans text-sm leading-none text-on-surface-variant/60">|</Text>
    </View>
  );
}

function RecentBallChip({ entry }: { entry: TimelineEntry }): React.ReactElement {
  const chip = recentBallChipStyle(entry.code, entry.isWicket);

  return (
    <View className={`items-center justify-center ${chip.bgClass}`} style={styles.chip}>
      <Text style={styles.chipLabel} numberOfLines={1}>
        {chip.label}
      </Text>
    </View>
  );
}

function PendingBallChip({
  label,
  failed,
}: {
  label: string;
  failed: boolean;
}): React.ReactElement {
  const tone = failed
    ? 'border-error bg-error-container'
    : 'border-primary bg-primary-50';

  return (
    <View
      className={`items-center justify-center border border-dashed ${tone}`}
      style={styles.chip}
      accessibilityLabel={failed ? `Not saved ${label}` : `Saving ${label}`}
    >
      <Text style={styles.chipLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Last {@link RECENT_BALLS_COUNT} deliveries as color-coded chips (oldest → newest, left → right). */
export function RecentBallsStrip({
  timeline,
  pendingLabel = null,
  pendingFailed = false,
}: RecentBallsStripProps): React.ReactElement | null {
  const scrollRef = useRef<ScrollView>(null);
  const recent = timeline.slice(-RECENT_BALLS_COUNT);
  const empty = timeline.length === 0 && !pendingLabel;

  useEffect(() => {
    if (empty) {
      return;
    }
    const id = requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
    return () => cancelAnimationFrame(id);
  }, [empty, timeline.length, pendingLabel]);

  if (empty) {
    return null;
  }

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipsRow}
      style={styles.chipsScroll}
      onContentSizeChange={() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }}
    >
      {recent.map((entry, index) => {
        const previous = index > 0 ? recent[index - 1] : undefined;
        const showDivider = previous !== undefined && isOverBoundary(previous, entry);

        return (
          <Fragment key={entry.sequence}>
            {showDivider ? <OverBoundaryDivider /> : null}
            <RecentBallChip entry={entry} />
          </Fragment>
        );
      })}
      {pendingLabel ? (
        <PendingBallChip label={pendingLabel} failed={pendingFailed} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipsScroll: {
    width: '100%',
    flexGrow: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CHIP_GAP,
    paddingRight: 2,
  },
  chip: {
    height: CHIP_SIZE,
    minWidth: CHIP_SIZE,
    paddingHorizontal: CHIP_PAD_H,
    borderRadius: CHIP_RADIUS,
  },
  chipLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 13,
    lineHeight: 16,
    color: CHIP_LABEL_COLOR,
    textAlign: 'center',
  },
  divider: {
    height: CHIP_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
});
