import { fonts, radius } from '@acc/theme';
import { AppBottomSheet, Button, Text } from '@acc/ui';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { StyleSheet, View } from 'react-native';

import {
  COMPACT_OPTION_LABEL,
  COMPACT_OPTION_STYLE,
  DialogHeader,
  NAVY,
  SELECT_HOLD_MS,
  SUBTITLE_MUTED,
  styles as chrome,
  type DialogHandle,
  type DialogSurface,
} from '../dialog/chrome';
import { HostedModal, useModalSurface } from '../dialog/modal';
import { useSheetSurface } from '../dialog/sheet';

/** Physical runs completed before short-run deduction (1–6). */
export const SHORT_RUN_ATTEMPTED: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 5, 6],
] as const;

export interface ShortRunSelection {
  /** Crossings completed before the umpire deducted short run(s). */
  runsRun: number;
  /** How many of those crossings were short. */
  runsShort: number;
}

export type ShortRunDialogHandle = DialogHandle;

export interface ShortRunDialogProps {
  onOpen?: () => void;
  onCancel: () => void;
  onConfirm: (selection: ShortRunSelection) => void;
}

function OptionButton({
  label,
  detail,
  selected,
  onPress,
  compact,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  compact: boolean;
}): ReactElement {
  const labelColor = selected ? '#FFFFFF' : NAVY;
  const tall = Boolean(detail) && !compact;

  return (
    <Button
      variant={selected ? 'primary' : 'tertiary'}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      aria-selected={selected}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      className={detail ? 'min-w-[30%] flex-1' : 'flex-1'}
      style={
        compact
          ? COMPACT_OPTION_STYLE
          : [
              tall ? styles.optionButtonTall : styles.optionButton,
              !selected ? chrome.optionIdle : null,
            ]
      }
    >
      {compact ? (
        <Text
          style={[COMPACT_OPTION_LABEL, { zIndex: 1, color: labelColor, textAlign: 'center' }]}
          numberOfLines={1}
        >
          {detail ? `${label} · ${detail}` : label}
        </Text>
      ) : (
        <View style={styles.optionLabelWrap}>
          <Text
            style={{
              zIndex: 1,
              fontFamily: fonts.rn.semibold,
              fontSize: 15,
              lineHeight: 20,
              color: labelColor,
              textAlign: 'center',
            }}
            numberOfLines={1}
          >
            {label}
          </Text>
          {detail ? (
            <Text
              style={{
                zIndex: 1,
                marginTop: 2,
                fontFamily: fonts.rn.regular,
                fontSize: 12,
                lineHeight: 16,
                color: selected ? '#FFFFFF' : SUBTITLE_MUTED,
                textAlign: 'center',
              }}
              numberOfLines={1}
            >
              {detail}
            </Text>
          ) : null}
        </View>
      )}
    </Button>
  );
}

/** Two-step short-run state: runs run, then how many short (flash, then record on close). */
export function useShortRunDialog(
  { onOpen, onCancel, onConfirm }: ShortRunDialogProps,
  surface: DialogSurface,
) {
  const skipCancelOnDismissRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingConfirmRef = useRef<ShortRunSelection | null>(null);

  const [runsRun, setRunsRun] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current != null) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const resetLocal = useCallback(() => {
    clearAdvanceTimer();
    pendingConfirmRef.current = null;
    setRunsRun(null);
    setSelected(null);
  }, [clearAdvanceTimer]);

  const handle = useMemo<DialogHandle>(
    () => ({
      present: () => {
        skipCancelOnDismissRef.current = false;
        resetLocal();
        onOpen?.();
        surface.show();
      },
      dismiss: () => {
        skipCancelOnDismissRef.current = true;
        resetLocal();
        surface.hide();
      },
    }),
    [onOpen, resetLocal, surface],
  );

  const handleClose = useCallback(() => {
    skipCancelOnDismissRef.current = true;
    resetLocal();
    surface.hide();
    onCancel();
  }, [onCancel, resetLocal, surface]);

  const handleDismissed = useCallback(() => {
    clearAdvanceTimer();
    const pending = pendingConfirmRef.current;
    pendingConfirmRef.current = null;
    setRunsRun(null);
    setSelected(null);
    if (pending != null) {
      onConfirm(pending);
      return;
    }
    if (!skipCancelOnDismissRef.current) {
      onCancel();
    }
    skipCancelOnDismissRef.current = false;
  }, [clearAdvanceTimer, onCancel, onConfirm]);

  const pickRunsRun = useCallback(
    (value: number) => {
      clearAdvanceTimer();
      setSelected(value);
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        setSelected(null);
        setRunsRun(value);
      }, SELECT_HOLD_MS);
    },
    [clearAdvanceTimer],
  );

  const pickRunsShort = useCallback(
    (runsShort: number) => {
      if (runsRun == null) return;
      clearAdvanceTimer();
      setSelected(runsShort);
      pendingConfirmRef.current = { runsRun, runsShort };
      advanceTimerRef.current = setTimeout(() => {
        advanceTimerRef.current = null;
        surface.hide();
      }, SELECT_HOLD_MS);
    },
    [clearAdvanceTimer, runsRun, surface],
  );

  const back = useCallback(() => {
    clearAdvanceTimer();
    pendingConfirmRef.current = null;
    setSelected(null);
    setRunsRun(null);
  }, [clearAdvanceTimer]);

  return {
    handle,
    handleClose,
    handleDismissed,
    pickRunsRun,
    pickRunsShort,
    back,
    runsRun,
    selected,
  };
}

export type ShortRunDialogController = ReturnType<typeof useShortRunDialog>;

export function ShortRunContent({
  dialog,
  compact,
}: {
  dialog: ShortRunDialogController;
  compact: boolean;
}): ReactElement {
  const { runsRun, selected } = dialog;
  const shortOptions = runsRun == null ? [] : Array.from({ length: runsRun }, (_, i) => i + 1);
  const subtitle =
    runsRun == null
      ? 'Runs completed (including the short one)?'
      : `Runs completed: ${runsRun}. How many were short? Runs credited = ${runsRun} minus shorts; strike follows ${runsRun}.`;
  const gridStyle = compact ? styles.gridCompact : styles.grid;
  const rowStyle = compact ? styles.gridRowCompact : styles.gridRow;

  return (
    <>
      <DialogHeader title="Short Run" subtitle={subtitle} onClose={dialog.handleClose} />

      <View style={styles.body}>
        {runsRun == null ? (
          <View style={gridStyle}>
            {SHORT_RUN_ATTEMPTED.map((row) => (
              <View key={row.join(',')} style={rowStyle}>
                {row.map((value) => (
                  <OptionButton
                    key={value}
                    label={String(value)}
                    selected={selected === value}
                    compact={compact}
                    onPress={() => dialog.pickRunsRun(value)}
                  />
                ))}
              </View>
            ))}
          </View>
        ) : (
          <View style={gridStyle}>
            <View style={[rowStyle, styles.gridRowWrap]}>
              {shortOptions.map((short) => (
                <OptionButton
                  key={short}
                  label={`${short} short`}
                  detail={`credited ${runsRun - short}`}
                  selected={selected === short}
                  compact={compact}
                  onPress={() => dialog.pickRunsShort(short)}
                />
              ))}
            </View>
            <Button
              label="Back"
              variant="tertiary"
              onPress={dialog.back}
              className="w-full"
              style={compact ? [COMPACT_OPTION_STYLE, styles.backCompact] : styles.backButton}
            />
          </View>
        )}
      </View>
    </>
  );
}

/**
 * Short-run scorer input (Laws): enter physical runs run, then how many were
 * short. Credited = runsRun − runsShort; strike follows runsRun.
 */
export const ShortRunSheet = forwardRef<ShortRunDialogHandle, ShortRunDialogProps>(
  function ShortRunSheet(props, ref): ReactElement {
    const { sheetRef, surface } = useSheetSurface();
    const dialog = useShortRunDialog(props, surface);
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    return (
      <AppBottomSheet
        ref={sheetRef}
        hapticOnPresent
        enableContentPanningGesture={false}
        onDismiss={dialog.handleDismissed}
      >
        <ShortRunContent dialog={dialog} compact={false} />
      </AppBottomSheet>
    );
  },
);

export const ShortRunModal = forwardRef<ShortRunDialogHandle, ShortRunDialogProps>(
  function ShortRunModal(props, ref): ReactElement {
    const { open, surface, onHiddenRef } = useModalSurface();
    const dialog = useShortRunDialog(props, surface);
    useLayoutEffect(() => {
      onHiddenRef.current = dialog.handleDismissed;
    });
    useImperativeHandle(ref, () => dialog.handle, [dialog.handle]);
    return (
      <HostedModal
        open={open}
        onRequestClose={dialog.handleClose}
        focusKey={dialog.runsRun == null ? 'runs-run' : 'runs-short'}
        content={<ShortRunContent dialog={dialog} compact />}
      />
    );
  },
);

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  grid: {
    gap: 16,
    overflow: 'visible',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'visible',
  },
  gridCompact: {
    gap: 10,
  },
  gridRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  gridRowWrap: {
    flexWrap: 'wrap',
  },
  optionButton: {
    flex: 1,
    height: 44,
    minHeight: 44,
    maxHeight: 44,
    borderRadius: radius,
  },
  optionButtonTall: {
    flex: 1,
    minHeight: 56,
    paddingVertical: 8,
    borderRadius: radius,
  },
  optionLabelWrap: {
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    borderRadius: radius,
  },
  backCompact: {
    flex: 0,
    alignSelf: 'stretch',
  },
});
