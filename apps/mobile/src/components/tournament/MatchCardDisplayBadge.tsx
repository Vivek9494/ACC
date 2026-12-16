import {
  MatchStateBadgeStyle,
  resolveMatchStateBadge,
  type MatchState,
} from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme/radius';
import { TYPE } from '@/theme/typography';

import { StatusPill } from '../ui/StatusPill';
import { Text } from '../ui/Text';

/**
 * Match list centre column width — caption badges stay within this so team
 * columns never shift when the label wraps to two lines.
 */
export const MATCH_CARD_CENTER_COL_WIDTH = 92;

/** Inactive/cancelled — taupe grey, distinct from primary orange statuses. */
const CANCELLED_BADGE = {
  container: 'bg-stone-300',
  text: 'text-stone-800',
} as const;

const BADGE_CLASS: Record<
  Exclude<MatchStateBadgeStyle, typeof MatchStateBadgeStyle.Live>,
  { container: string; text: string; uppercase: boolean }
> = {
  [MatchStateBadgeStyle.Muted]: {
    container: 'bg-surface-container-high',
    text: 'text-on-surface-variant',
    uppercase: false,
  },
  [MatchStateBadgeStyle.Completed]: {
    container: 'bg-secondary-100',
    text: 'text-secondary-700',
    uppercase: false,
  },
  [MatchStateBadgeStyle.Cancelled]: {
    ...CANCELLED_BADGE,
    uppercase: false,
  },
  [MatchStateBadgeStyle.Paused]: {
    container: 'bg-secondary-container',
    text: 'text-secondary',
    uppercase: false,
  },
  [MatchStateBadgeStyle.Delayed]: {
    container: 'bg-primary-container',
    text: 'text-on-primary-container',
    uppercase: false,
  },
  [MatchStateBadgeStyle.PreLive]: {
    container: 'bg-surface-container-high',
    text: 'text-on-surface-variant',
    uppercase: false,
  },
};

function BadgeLabel({
  label,
  compact,
  className,
}: {
  label: string;
  compact: boolean;
  className: string;
}): React.ReactElement {
  const fontSize = compact ? TYPE.caption : TYPE.body;
  return (
    <Text
      className={`font-sans-semibold ${className}`}
      numberOfLines={2}
      style={{
        fontSize,
        lineHeight: Math.round(fontSize * 1.2),
        textAlign: 'center',
      }}
    >
      {label}
    </Text>
  );
}

function BadgeShell({
  compact,
  className,
  children,
}: {
  compact: boolean;
  className: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <View
      className={className}
      style={[styles.shell, compact ? styles.shellCompact : styles.shellDefault]}
    >
      {children}
    </View>
  );
}

export function MatchCardDisplayBadge({
  state,
  variant = 'default',
  size = 'default',
}: {
  state: MatchState | string;
  /** Tournament Matches tab — primary orange for every status except Cancelled. */
  variant?: 'default' | 'tournamentPrimary';
  /** `caption` — compact pill for the match-card center column. */
  size?: 'default' | 'caption';
}): React.ReactElement {
  const { label, style } = resolveMatchStateBadge(state);
  const compact = size === 'caption';

  if (style === MatchStateBadgeStyle.Cancelled) {
    return (
      <BadgeShell compact={compact} className={CANCELLED_BADGE.container}>
        <BadgeLabel label={label} compact={compact} className={CANCELLED_BADGE.text} />
      </BadgeShell>
    );
  }

  if (variant === 'tournamentPrimary') {
    return (
      <BadgeShell compact={compact} className="bg-primary">
        <BadgeLabel label={label} compact={compact} className="text-text-inverse" />
      </BadgeShell>
    );
  }

  if (style === MatchStateBadgeStyle.Live) {
    return <StatusPill variant="live" label={label} />;
  }

  const classes = BADGE_CLASS[style];

  return (
    <BadgeShell compact={compact} className={classes.container}>
      <BadgeLabel
        label={label}
        compact={compact}
        className={`${classes.text}${classes.uppercase ? ' uppercase' : ''}`}
      />
    </BadgeShell>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderRadius: radius,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shellCompact: {
    alignSelf: 'center',
    maxWidth: MATCH_CARD_CENTER_COL_WIDTH,
  },
  shellDefault: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
});
