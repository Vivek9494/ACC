import { describeApiError } from '@acc/api-client';
import { colors, fonts, TYPE } from '@acc/theme';
import {
  AppBottomSheet,
  Button,
  openAfterMenuClose,
  Text,
  type AppBottomSheetHandle,
  type ButtonVariant,
} from '@acc/ui';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { DialogHeader } from '../dialog/chrome';
import { ModalShell } from '../dialog/modal';

const MUTED = '#4F7393';

export type ConfirmSheetVariant = Extract<ButtonVariant, 'primary' | 'secondary' | 'destructive'>;

export interface ConfirmSheetRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `destructive` for deletes / irreversible actions. */
  confirmVariant?: ConfirmSheetVariant;
  onConfirm: () => void | Promise<void>;
}

export interface ConfirmSheetProps {
  /** When set, the dialog presents. Cleared by {@link onDismiss} after close. */
  request: ConfirmSheetRequest | null;
  onDismiss: () => void;
}

/** Confirm state: locked while `onConfirm` runs, error shown in place on failure. */
export function useConfirmDialog({ request, onDismiss }: ConfirmSheetProps, hide: () => void) {
  const skipDismissCallbackRef = useRef(false);
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    setError(null);
    setSaving(false);
    savingRef.current = false;
  }, [request]);

  const close = useCallback(() => {
    if (savingRef.current) return;
    skipDismissCallbackRef.current = true;
    hide();
    onDismiss();
  }, [hide, onDismiss]);

  const confirm = useCallback(async (): Promise<void> => {
    if (!request || savingRef.current) return;
    setSaving(true);
    savingRef.current = true;
    setError(null);
    try {
      await Promise.resolve(request.onConfirm());
      skipDismissCallbackRef.current = true;
      hide();
      onDismiss();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }, [hide, onDismiss, request]);

  return { request, saving, error, close, confirm, savingRef, skipDismissCallbackRef };
}

export type ConfirmDialogController = ReturnType<typeof useConfirmDialog>;

export function ConfirmContent({ dialog }: { dialog: ConfirmDialogController }): ReactElement {
  const { request, saving, error } = dialog;
  return (
    <>
      <DialogHeader
        title={request?.title ?? ''}
        titleLines={2}
        onClose={dialog.close}
        closeDisabled={saving}
      />

      <View style={styles.body}>
        {request?.message ? <Text style={styles.message}>{request.message}</Text> : null}
        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Button
          variant="tertiary"
          label={request?.cancelLabel ?? 'Cancel'}
          onPress={dialog.close}
          disabled={saving}
          className="flex-1"
        />
        <Button
          variant={request?.confirmVariant ?? 'primary'}
          label={request?.confirmLabel ?? 'Confirm'}
          loading={saving}
          onPress={() => void dialog.confirm()}
          className="flex-1"
        />
      </View>
    </>
  );
}

/**
 * Shared confirm / delete sheet — AppBottomSheet chrome with Cancel + confirm footer.
 * Always mount at screen (or provider) level; drive open state via {@link ConfirmSheetProps.request}.
 */
export function ConfirmSheet(props: ConfirmSheetProps): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const hide = useCallback(() => sheetRef.current?.dismiss(), []);
  const dialog = useConfirmDialog(props, hide);
  const { request, onDismiss } = props;
  const { savingRef, skipDismissCallbackRef } = dialog;

  useEffect(() => {
    if (!request) return;
    const { cancel } = openAfterMenuClose(() => {
      sheetRef.current?.present();
    });
    return cancel;
  }, [request]);

  return (
    <AppBottomSheet
      ref={sheetRef}
      enablePanDownToClose={!dialog.saving}
      backdropPressBehavior={dialog.saving ? 'none' : 'close'}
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
      <ConfirmContent dialog={dialog} />
    </AppBottomSheet>
  );
}

/**
 * Cockpit confirm: centred modal; Esc / backdrop cancel (not while saving). Enter confirms
 * non-destructive requests; destructive ones need the red button focused.
 */
export function ConfirmModal(props: ConfirmSheetProps): ReactElement {
  const hide = useCallback(() => undefined, []);
  const dialog = useConfirmDialog(props, hide);
  return (
    <ModalShell
      visible={props.request != null}
      onRequestClose={dialog.close}
      onSubmit={
        props.request?.confirmVariant === 'destructive' ? undefined : () => void dialog.confirm()
      }
      dismissOnBackdrop={!dialog.saving}
    >
      <ConfirmContent dialog={dialog} />
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 10,
  },
  message: {
    fontFamily: fonts.rn.regular,
    fontSize: TYPE.body,
    lineHeight: 22,
    color: MUTED,
  },
  errorText: {
    fontFamily: fonts.rn.regular,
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
