import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { describeApiError } from '@acc/api-client';
import { openAfterMenuClose } from '../../lib/open-after-menu-close';
import { colors } from '../../theme/colors';
import { TYPE } from '../../theme/typography';
import { AppBottomSheet, type AppBottomSheetHandle } from './AppBottomSheet';
import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const DIVIDER = '#DCEBEE';
const MUTED = '#4F7393';

export type ConfirmSheetVariant = Extract<
  ButtonVariant,
  'primary' | 'secondary' | 'destructive'
>;

export interface ConfirmSheetRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ConfirmSheetVariant;
  onConfirm: () => void | Promise<void>;
}

export interface ConfirmSheetProps {
  /** When set, the sheet presents. Cleared by {@link onDismiss} after close. */
  request: ConfirmSheetRequest | null;
  onDismiss: () => void;
}

/**
 * Shared confirm / delete sheet — AppBottomSheet chrome with Cancel + confirm footer.
 * Always mount at screen (or provider) level; drive open state via {@link request}.
 */
export function ConfirmSheet({ request, onDismiss }: ConfirmSheetProps): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipDismissCallbackRef = useRef(false);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) {
      return;
    }
    setError(null);
    setSaving(false);
    savingRef.current = false;
    const { cancel } = openAfterMenuClose(() => {
      sheetRef.current?.present();
    });
    return cancel;
  }, [request]);

  const closeSheet = useCallback(() => {
    if (savingRef.current) {
      return;
    }
    skipDismissCallbackRef.current = true;
    sheetRef.current?.dismiss();
    onDismiss();
  }, [onDismiss]);

  async function handleConfirm(): Promise<void> {
    if (!request || savingRef.current) {
      return;
    }
    setSaving(true);
    savingRef.current = true;
    setError(null);
    try {
      await Promise.resolve(request.onConfirm());
      skipDismissCallbackRef.current = true;
      sheetRef.current?.dismiss();
      onDismiss();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }

  const title = request?.title ?? '';
  const message = request?.message;
  const confirmLabel = request?.confirmLabel ?? 'Confirm';
  const cancelLabel = request?.cancelLabel ?? 'Cancel';
  const confirmVariant = request?.confirmVariant ?? 'primary';

  return (
    <AppBottomSheet
      ref={sheetRef}
      enablePanDownToClose={!saving}
      backdropPressBehavior={saving ? 'none' : 'close'}
      onDismiss={() => {
        if (savingRef.current) {
          // Re-present if swipe somehow closed while saving (backdrop is locked).
          sheetRef.current?.present();
          return;
        }
        if (!skipDismissCallbackRef.current) {
          onDismiss();
        }
        skipDismissCallbackRef.current = false;
      }}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <Pressable
          onPress={closeSheet}
          disabled={saving}
          hitSlop={CLOSE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Close"
          accessibilityState={{ disabled: saving }}
          style={[styles.closeButton, saving ? styles.closeDisabled : null]}
        >
          <Ionicons name="close" size={18} color={NAVY} />
        </Pressable>
      </View>

      <View style={styles.body}>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Button
          variant="tertiary"
          label={cancelLabel}
          onPress={closeSheet}
          disabled={saving}
          className="flex-1"
        />
        <Button
          variant={confirmVariant}
          label={confirmLabel}
          loading={saving}
          onPress={() => void handleConfirm()}
          className="flex-1"
        />
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DIVIDER,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: NAVY,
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
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 10,
  },
  message: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 22,
    color: MUTED,
  },
  errorText: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: colors.error,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
