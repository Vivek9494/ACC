import { Ionicons } from '@expo/vector-icons';
import { fonts, radius, TYPE } from '@acc/theme';
import { Text } from '@acc/ui';
import type { ReactElement } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

export const NAVY = '#01406D';
export const CLOSE_FILL = '#E2EBF2';
export const OPTION_BORDER = '#DCEBEE';
export const SUBTITLE_MUTED = '#4F7393';
export const SELECT_HOLD_MS = 120;
const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);

/** Imperative handle every scoring dialog exposes (sheet or modal). */
export interface DialogHandle {
  present: () => void;
  dismiss: () => void;
}

/** Show / hide for one presentation. A modal calls its close callback synchronously from `hide`. */
export interface DialogSurface {
  show: () => void;
  hide: () => void;
}

/** Title row (+ optional muted subtitle) with the round ✕ — shared by every scoring dialog. */
export function DialogHeader({
  title,
  subtitle,
  titleLines = 1,
  subtitleLines = 2,
  onClose,
  closeDisabled = false,
  titleStyle,
}: {
  title: string;
  subtitle?: string;
  titleLines?: number;
  subtitleLines?: number;
  onClose: () => void;
  closeDisabled?: boolean;
  titleStyle?: StyleProp<TextStyle>;
}): ReactElement {
  return (
    <View style={styles.header}>
      <View style={styles.headerTitles}>
        <Text style={[styles.title, titleStyle]} numberOfLines={titleLines}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Pressable
        onPress={onClose}
        disabled={closeDisabled}
        hitSlop={CLOSE_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel="Close"
        accessibilityState={closeDisabled ? { disabled: true } : undefined}
        style={[styles.closeButton, closeDisabled ? styles.closeDisabled : null]}
      >
        <Ionicons name="close" size={18} color={NAVY} />
      </Pressable>
    </View>
  );
}

/** Cockpit modal grid button: 36px, 14px semibold label (white + border idle, orange gradient selected). */
export const COMPACT_OPTION_STYLE: ViewStyle = {
  flex: 1,
  height: 36,
  minHeight: 36,
  maxHeight: 36,
  borderRadius: radius,
  paddingHorizontal: 8,
};

export const COMPACT_OPTION_LABEL: TextStyle = {
  fontFamily: fonts.rn.semibold,
  fontSize: TYPE.secondary,
  lineHeight: 18,
};

export const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: OPTION_BORDER,
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.rn.bold,
    fontSize: 18,
    lineHeight: 24,
    color: NAVY,
    textAlign: 'left',
  },
  subtitle: {
    marginTop: 2,
    fontFamily: fonts.rn.regular,
    fontSize: 14,
    lineHeight: 18,
    color: SUBTITLE_MUTED,
    textAlign: 'left',
  },
  closeButton: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeDisabled: {
    opacity: 0.45,
  },
  /** Faint navy shadow for unselected tertiary tiles (CSS-like 0 4px 12px -8px). */
  optionIdle: {
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
});
