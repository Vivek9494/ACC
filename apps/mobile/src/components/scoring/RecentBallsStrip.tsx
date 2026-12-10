import type { TimelineEntry } from '@acc/types';
import { Fragment } from 'react';
import { View } from 'react-native';

import { recentBallChipStyle } from './liveScoringKeypadTokens';
import { Text } from '../ui/Text';

const RECENT_BALLS_COUNT = 7;

export interface RecentBallsStripProps {
  timeline: TimelineEntry[];
  compact?: boolean;
  /** When false, omit the "Recent balls" caption (score header uses chips only). */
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

function OverBoundaryDivider({ compact }: { compact: boolean }): React.ReactElement {
  const height = compact ? 'h-8' : 'h-10';
  return (
    <View className={`${height} items-center justify-center px-0.5`}>
      <Text className="font-sans text-sm leading-none text-on-surface-variant/60">|</Text>
    </View>
  );
}

function RecentBallChip({
  entry,
  compact,
}: {
  entry: TimelineEntry;
  compact: boolean;
}): React.ReactElement {
  const chip = recentBallChipStyle(entry.code, entry.isWicket);
  const size = compact ? 'h-8 min-w-8' : 'h-10 min-w-10';
  const textSize =
    chip.label.length > 3 ? 'text-[9px]' : chip.label.length > 2 ? 'text-[10px]' : 'text-xs';

  return (
    <View
      className={`${size} items-center justify-center rounded-full px-1.5 ${chip.bgClass}`}
    >
      <Text className={`font-sans-bold ${textSize} ${chip.textClass}`}>{chip.label}</Text>
    </View>
  );
}

function PendingBallChip({
  label,
  failed,
  compact,
}: {
  label: string;
  failed: boolean;
  compact: boolean;
}): React.ReactElement {
  const size = compact ? 'h-8 min-w-8' : 'h-10 min-w-10';
  const textSize = label.length > 3 ? 'text-[9px]' : label.length > 2 ? 'text-[10px]' : 'text-xs';
  const tone = failed
    ? 'border-error bg-error-container'
    : 'border-primary bg-primary-50';
  const textTone = failed ? 'text-error' : 'text-primary';

  return (
    <View
      className={`${size} items-center justify-center rounded-full border border-dashed px-1.5 ${tone}`}
      accessibilityLabel={failed ? `Not saved ${label}` : `Saving ${label}`}
    >
      <Text className={`font-sans-bold ${textSize} ${textTone}`}>{label}</Text>
    </View>
  );
}

/** Last {@link RECENT_BALLS_COUNT} deliveries as color-coded chips (oldest → newest, left → right). */
export function RecentBallsStrip({
  timeline,
  compact = false,
  showLabel = true,
  pendingLabel = null,
  pendingFailed = false,
}: RecentBallsStripProps): React.ReactElement | null {
  if (timeline.length === 0 && !pendingLabel) {
    return null;
  }

  const recent = timeline.slice(-RECENT_BALLS_COUNT);

  return (
    <View className={compact ? 'gap-1' : 'gap-1.5'}>
      {showLabel ? (
        <Text className="font-sans-semibold text-caption uppercase tracking-wider text-on-surface-variant">
          Recent balls
        </Text>
      ) : null}
      <View className="flex-row flex-wrap items-center gap-1.5">
        {recent.map((entry, index) => {
          const previous = index > 0 ? recent[index - 1] : undefined;
          const showDivider = previous !== undefined && isOverBoundary(previous, entry);

          return (
            <Fragment key={entry.sequence}>
              {showDivider ? <OverBoundaryDivider compact={compact} /> : null}
              <RecentBallChip entry={entry} compact={compact} />
            </Fragment>
          );
        })}
        {pendingLabel ? (
          <PendingBallChip label={pendingLabel} failed={pendingFailed} compact={compact} />
        ) : null}
      </View>
    </View>
  );
}
