import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors } from '@/theme/colors';

import { Text } from '../ui/Text';
import { RecentBallsStrip } from './RecentBallsStrip';
import {
  SCORING_KEYPAD_FOUR_BG,
  SCORING_KEYPAD_FOUR_TEXT,
  SCORING_KEYPAD_GREY_TEXT,
  SCORING_KEYPAD_SIX_BG,
  SCORING_KEYPAD_SIX_TEXT,
  SCORING_KEYPAD_WICKET_BG,
  SCORING_KEYPAD_WICKET_TEXT,
} from './liveScoringKeypadTokens';
import type { TimelineEntry } from '@acc/types';
import { radius } from '../../theme/radius';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const GREY_BG = 'bg-surface';
const GREY_TEXT = SCORING_KEYPAD_GREY_TEXT;
const KEY_GAP = 6;
const SHORT_SCREEN_MAX_HEIGHT = 750;
const KEY_HEIGHT_DEFAULT = 42;
const KEY_HEIGHT_SHORT = 38;
const ICON_SIZE = 16;
const ICON_LABEL_SIZE = 13;

interface KeySpec {
  id: string;
  label: string;
  className?: string;
  textClassName?: string;
  icon?: IoniconName;
  iconColor?: string;
  onPress?: () => void;
  spacer?: boolean;
}

export interface LiveScoringKeypadProps {
  disabled: boolean;
  /** Saving — ignore presses but keep full opacity so the keypad does not look dead. */
  busy?: boolean;
  compact?: boolean;
  /** Innings delivery log — drives the recent-balls strip above the keypad. */
  timeline?: TimelineEntry[];
  pendingLabel?: string | null;
  pendingFailed?: boolean;
  onRuns: (runs: number, isBoundary: boolean) => void;
  onWicket: () => void;
  onWide: () => void;
  onNoBall: () => void;
  onLegBye: () => void;
  onBye: () => void;
  onBonus: () => void;
  onUndo: () => void;
  onMore: () => void;
  onCatchDrop: () => void;
}

function Key({
  spec,
  disabled,
  busy,
  keyHeight,
  compact,
}: {
  spec: KeySpec;
  disabled: boolean;
  busy: boolean;
  keyHeight: number;
  compact: boolean;
}): React.ReactElement {
  if (spec.spacer) {
    return <View style={{ height: keyHeight, flex: 1 }} />;
  }

  const className = spec.className ?? GREY_BG;
  const textClassName = spec.textClassName ?? GREY_TEXT;
  const numberSize = compact ? 'text-xl' : 'text-2xl';
  const notReady = disabled && !busy;

  return (
    <Pressable
      disabled={disabled || busy || !spec.onPress}
      onPress={spec.onPress}
      className={`flex-1 items-center justify-center active:opacity-80 ${notReady ? 'disabled:opacity-40' : ''} ${className}`}
      style={{ height: keyHeight, borderRadius: radius }}
    >
      {spec.icon ? (
        <View style={styles.iconLabel}>
          <Ionicons name={spec.icon} size={ICON_SIZE} color={spec.iconColor ?? colors.text} />
          <Text
            className={`font-sans-semibold ${textClassName}`}
            style={{ fontSize: ICON_LABEL_SIZE, lineHeight: ICON_LABEL_SIZE + 2 }}
          >
            {spec.label}
          </Text>
        </View>
      ) : (
        <Text className={`font-sans-bold ${numberSize} ${textClassName}`}>{spec.label}</Text>
      )}
    </Pressable>
  );
}

function KeyRow({
  keys,
  disabled,
  busy,
  keyHeight,
  compact,
}: {
  keys: KeySpec[];
  disabled: boolean;
  busy: boolean;
  keyHeight: number;
  compact: boolean;
}): React.ReactElement {
  return (
    <View style={styles.keyRow}>
      {keys.map((spec) => (
        <Key
          key={spec.id}
          spec={spec}
          disabled={disabled}
          busy={busy}
          keyHeight={keyHeight}
          compact={compact}
        />
      ))}
    </View>
  );
}

/** Live Scoring Assistant — 3-column grid with design-specific button colors. */
export function LiveScoringKeypad({
  disabled,
  busy = false,
  compact = false,
  timeline = [],
  pendingLabel = null,
  pendingFailed = false,
  onRuns,
  onWicket,
  onWide,
  onNoBall,
  onLegBye,
  onBye,
  onBonus,
  onUndo,
  onMore,
  onCatchDrop,
}: LiveScoringKeypadProps): React.ReactElement {
  const { height: windowHeight } = useWindowDimensions();
  const keyHeight =
    compact && windowHeight < SHORT_SCREEN_MAX_HEIGHT
      ? KEY_HEIGHT_SHORT
      : compact
        ? KEY_HEIGHT_DEFAULT
        : 72;

  const rows: KeySpec[][] = [
    [
      { id: 'run-0', label: '0', onPress: () => onRuns(0, false) },
      { id: 'run-1', label: '1', onPress: () => onRuns(1, false) },
      { id: 'run-2', label: '2', onPress: () => onRuns(2, false) },
    ],
    [
      { id: 'run-3', label: '3', onPress: () => onRuns(3, false) },
      {
        id: 'run-4',
        label: '4',
        onPress: () => onRuns(4, true),
        className: SCORING_KEYPAD_FOUR_BG,
        textClassName: SCORING_KEYPAD_FOUR_TEXT,
      },
      {
        id: 'run-6',
        label: '6',
        onPress: () => onRuns(6, true),
        className: SCORING_KEYPAD_SIX_BG,
        textClassName: SCORING_KEYPAD_SIX_TEXT,
      },
    ],
    [
      {
        id: 'wicket',
        label: 'W',
        onPress: onWicket,
        className: SCORING_KEYPAD_WICKET_BG,
        textClassName: `font-sans-bold ${SCORING_KEYPAD_WICKET_TEXT}`,
      },
      { id: 'wide', label: 'Wd', onPress: onWide },
      { id: 'no-ball', label: 'Nb', onPress: onNoBall },
    ],
    [
      { id: 'leg-bye', label: 'Lb', onPress: onLegBye },
      { id: 'bye', label: 'B', onPress: onBye },
      {
        id: 'bonus',
        label: 'Bonus',
        onPress: onBonus,
        icon: 'add-circle-outline',
        iconColor: colors.text,
      },
    ],
    [
      {
        id: 'more',
        label: 'More',
        onPress: onMore,
        icon: 'ellipsis-horizontal',
        iconColor: colors.text,
      },
      {
        id: 'catch-drop',
        label: 'Catch-Drop',
        onPress: onCatchDrop,
        icon: 'hand-left-outline',
        iconColor: colors.text,
      },
      {
        id: 'undo',
        label: 'Undo',
        onPress: onUndo,
        icon: 'arrow-undo-outline',
        iconColor: colors.text,
      },
    ],
  ];

  return (
    <View style={styles.root}>
      <RecentBallsStrip
        timeline={timeline}
        compact={compact}
        pendingLabel={pendingLabel}
        pendingFailed={pendingFailed}
      />

      <View style={styles.keypad}>
        {rows.map((keys) => (
          <KeyRow
            key={keys.map((spec) => spec.id).join('-')}
            keys={keys}
            disabled={disabled}
            busy={busy}
            keyHeight={keyHeight}
            compact={compact}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: KEY_GAP,
  },
  keypad: {
    gap: KEY_GAP,
  },
  keyRow: {
    flexDirection: 'row',
    gap: KEY_GAP,
  },
  iconLabel: {
    alignItems: 'center',
    gap: 2,
  },
});
