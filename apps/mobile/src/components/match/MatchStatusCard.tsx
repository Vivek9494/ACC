import {
  MATCH_STATUS_DISPLAY_EMOJI,
  MATCH_STATUS_DISPLAY_LABELS,
  resolveMatchStatusDisplayKey,
  type MatchStatusDisplayKey,
  type MatchState,
} from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

const BADGE_STYLES: Record<
  MatchStatusDisplayKey,
  { backgroundColor: string; color: string }
> = {
  SCHEDULED: { backgroundColor: '#E2EBF2', color: '#01406D' },
  LIVE: { backgroundColor: '#FF7A0F', color: '#FFFFFF' },
  RAIN_INTERRUPTED: { backgroundColor: '#E3ECFD', color: '#2F5FD0' },
  DELAYED: { backgroundColor: '#FFF4D6', color: '#8A6400' },
  CANCELLED: { backgroundColor: '#FDE4E4', color: '#C0393E' },
  COMPLETED: { backgroundColor: '#DFF6F6', color: '#00858A' },
};

const CARD_SHADOW = {
  boxShadow:
    '0px 8px 24px -12px rgba(1, 64, 109, 0.14), 0px 2px 6px rgba(1, 64, 109, 0.05)',
} as const;

function formatRelativeUpdatedAt(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return null;
  }
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 45) {
    return 'just now';
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  const days = Math.round(hours / 24);
  if (days < 30) {
    return days === 1 ? '1 day ago' : `${days} days ago`;
  }
  const months = Math.round(days / 30);
  if (months < 12) {
    return months === 1 ? '1 month ago' : `${months} months ago`;
  }
  const years = Math.round(days / 365);
  return years === 1 ? '1 year ago' : `${years} years ago`;
}

export interface MatchStatusCardProps {
  state: MatchState;
  statusUpdatedAt: string | null;
  statusUpdatedByName: string | null;
  statusChangeReason: string | null;
  showUpdateButton: boolean;
  working?: boolean;
  onUpdatePress: () => void;
}

export function MatchStatusCard({
  state,
  statusUpdatedAt,
  statusUpdatedByName,
  statusChangeReason,
  showUpdateButton,
  working = false,
  onUpdatePress,
}: MatchStatusCardProps): React.ReactElement {
  const displayKey = resolveMatchStatusDisplayKey(state);
  const badge = BADGE_STYLES[displayKey];
  const relative = formatRelativeUpdatedAt(statusUpdatedAt);
  const metaParts: string[] = [];
  if (relative) {
    metaParts.push(`Last updated ${relative}`);
  }
  if (statusUpdatedByName?.trim()) {
    metaParts.push(`by ${statusUpdatedByName.trim()}`);
  }
  const metaLine = metaParts.length > 0 ? metaParts.join(' ') : null;
  const showCancelReason =
    displayKey === 'CANCELLED' && Boolean(statusChangeReason?.trim());

  return (
    <View style={[styles.card, CARD_SHADOW]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Match Status</Text>
        <View style={[styles.badge, { backgroundColor: badge.backgroundColor }]}>
          <Text style={[styles.badgeText, { color: badge.color }]} numberOfLines={1}>
            {MATCH_STATUS_DISPLAY_EMOJI[displayKey]} {MATCH_STATUS_DISPLAY_LABELS[displayKey]}
          </Text>
        </View>
      </View>

      {metaLine ? <Text style={styles.meta}>{metaLine}</Text> : null}
      {showCancelReason ? (
        <Text style={styles.reason}>Reason: {statusChangeReason!.trim()}</Text>
      ) : null}

      {showUpdateButton ? (
        <Button
          variant="secondary"
          label="Update Status"
          fullWidth
          disabled={working}
          onPress={onUpdatePress}
          className="mt-3"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    padding: 16,
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: '#01406D',
    flexShrink: 1,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '58%',
  },
  badgeText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  meta: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#4F7393',
  },
  reason: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#4F7393',
  },
});
