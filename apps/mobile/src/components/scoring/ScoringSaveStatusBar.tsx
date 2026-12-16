import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

export type ScoringSaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; label: string }
  | { kind: 'failed'; label: string; message: string };

/** Show “Syncing…” only after the write has been pending this long. */
const SYNCING_HINT_DELAY_MS = 2_500;

const FAIL_FILL = '#FDE4E4';
const FAIL_BORDER = '#F5B8BA';
const FAIL_TEXT = '#C0393E';
const SYNCING_TEXT = '#8FA6B8';

export function ScoringSaveStatusBar({
  status,
  onRetry,
  onDiscard,
  className,
}: {
  status: ScoringSaveStatus;
  onRetry: () => void;
  onDiscard: () => void;
  /** Optional layout classes when the banner is visible (e.g. cockpit margins). */
  className?: string;
}): ReactElement | null {
  const [showSyncingHint, setShowSyncingHint] = useState(false);

  useEffect(() => {
    if (status.kind !== 'saving') {
      setShowSyncingHint(false);
      return;
    }
    setShowSyncingHint(false);
    const timer = setTimeout(() => {
      setShowSyncingHint(true);
    }, SYNCING_HINT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status]);

  if (status.kind === 'idle') {
    return null;
  }

  if (status.kind === 'saving') {
    if (!showSyncingHint) {
      return null;
    }
    return (
      <View
        className={className}
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
      >
        <Text className="font-sans text-caption" style={{ color: SYNCING_TEXT }}>
          Syncing…
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onRetry}
      accessibilityRole="button"
      accessibilityLabel="Couldn't save the last ball. Tap to retry."
      accessibilityHint="Long press to discard"
      onLongPress={onDiscard}
      className={className}
      style={styles.failBanner}
    >
      <RNText style={styles.failText}>{"Couldn't save the last ball. Retrying…"}</RNText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  failBanner: {
    borderRadius: radius,
    backgroundColor: FAIL_FILL,
    borderWidth: 1,
    borderColor: FAIL_BORDER,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  failText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
    color: FAIL_TEXT,
  },
});
