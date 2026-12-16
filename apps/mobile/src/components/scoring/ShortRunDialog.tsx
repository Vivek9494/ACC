import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';

/** Physical runs completed before short-run deduction (1–6). */
export const SHORT_RUN_ATTEMPTED: readonly (readonly number[])[] = [
  [1, 2, 3],
  [4, 5, 6],
] as const;

const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const OPTION_BORDER = '#DCEBEE';
const SUBTITLE_MUTED = '#4F7393';
const SELECT_HOLD_MS = 120;

export interface ShortRunSelection {
  /** Crossings completed before the umpire deducted short run(s). */
  runsRun: number;
  /** How many of those crossings were short. */
  runsShort: number;
}

export interface ShortRunDialogHandle {
  present: () => void;
  dismiss: () => void;
}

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
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}): ReactElement {
  const labelColor = selected ? '#FFFFFF' : NAVY;
  const tall = Boolean(detail);

  return (
    <Button
      variant={selected ? 'primary' : 'tertiary'}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ selected }}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      className={tall ? 'min-w-[30%] flex-1' : 'flex-1'}
      style={[
        tall ? styles.optionButtonTall : styles.optionButton,
        !selected ? styles.optionButtonIdle : null,
      ]}
    >
      <View style={styles.optionLabelWrap}>
        <Text
          style={{
            zIndex: 1,
            fontFamily: 'Montserrat_600SemiBold',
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
              fontFamily: 'Montserrat_400Regular',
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
    </Button>
  );
}

/**
 * Short-run scorer input (Laws): enter physical runs run, then how many were
 * short. Credited = runsRun − runsShort; strike follows runsRun.
 */
export const ShortRunDialog = forwardRef<ShortRunDialogHandle, ShortRunDialogProps>(
  function ShortRunDialog({ onOpen, onCancel, onConfirm }, ref): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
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

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          skipCancelOnDismissRef.current = false;
          resetLocal();
          onOpen?.();
          sheetRef.current?.present();
        },
        dismiss: () => {
          skipCancelOnDismissRef.current = true;
          resetLocal();
          sheetRef.current?.dismiss();
        },
      }),
      [onOpen, resetLocal],
    );

    const handleClose = useCallback(() => {
      skipCancelOnDismissRef.current = true;
      resetLocal();
      sheetRef.current?.dismiss();
      onCancel();
    }, [onCancel, resetLocal]);

    const handleDismiss = useCallback(() => {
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
          sheetRef.current?.dismiss();
        }, SELECT_HOLD_MS);
      },
      [clearAdvanceTimer, runsRun],
    );

    const shortOptions =
      runsRun == null ? [] : Array.from({ length: runsRun }, (_, i) => i + 1);

    const subtitle =
      runsRun == null
        ? 'How many runs were completed before the short was signalled?'
        : `Ran ${runsRun}. How many were short? (Credits ${runsRun} minus shorts; strike follows ${runsRun}.)`;

    return (
      <AppBottomSheet
        ref={sheetRef}
        hapticOnPresent
        enableContentPanningGesture={false}
        onDismiss={handleDismiss}
      >
        <View style={styles.header}>
          <View style={styles.headerTitles}>
            <Text
              style={{
                fontFamily: 'Montserrat_700Bold',
                fontSize: 18,
                lineHeight: 24,
                color: NAVY,
                textAlign: 'left',
              }}
              numberOfLines={1}
            >
              Short Run
            </Text>
            <Text
              style={{
                marginTop: 2,
                fontFamily: 'Montserrat_400Regular',
                fontSize: 14,
                lineHeight: 18,
                color: SUBTITLE_MUTED,
                textAlign: 'left',
              }}
              numberOfLines={2}
            >
              {subtitle}
            </Text>
          </View>
          <Pressable
            onPress={handleClose}
            hitSlop={CLOSE_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.closeButton}
          >
            <Ionicons name="close" size={18} color={NAVY} />
          </Pressable>
        </View>

        <View style={styles.body}>
          {runsRun == null ? (
            <View style={styles.grid}>
              {SHORT_RUN_ATTEMPTED.map((row) => (
                <View key={row.join(',')} style={styles.gridRow}>
                  {row.map((value) => (
                    <OptionButton
                      key={value}
                      label={String(value)}
                      selected={selected === value}
                      onPress={() => pickRunsRun(value)}
                    />
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.grid}>
              <View style={[styles.gridRow, styles.gridRowWrap]}>
                {shortOptions.map((short) => (
                  <OptionButton
                    key={short}
                    label={`${short} short`}
                    detail={`credit ${runsRun - short}`}
                    selected={selected === short}
                    onPress={() => pickRunsShort(short)}
                  />
                ))}
              </View>
              <Button
                label="Back"
                variant="tertiary"
                onPress={() => {
                  clearAdvanceTimer();
                  pendingConfirmRef.current = null;
                  setSelected(null);
                  setRunsRun(null);
                }}
                className="w-full"
                style={styles.backButton}
              />
            </View>
          )}
        </View>
      </AppBottomSheet>
    );
  },
);

const styles = StyleSheet.create({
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
  closeButton: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  optionButtonIdle: {
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
  },
  optionLabelWrap: {
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    borderRadius: radius,
  },
});
