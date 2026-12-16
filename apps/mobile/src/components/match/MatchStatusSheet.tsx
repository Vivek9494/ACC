import {
  MATCH_STATUS_DISPLAY_EMOJI,
  type ManualMatchStatusOption,
  type ManualMatchStatusTarget,
  MatchState,
} from '@acc/types';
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
import { openConfirmSheet } from '../ui/ConfirmSheetProvider';
import { Text } from '../ui/Text';
import { TextInput } from '../ui/TextInput';
import { radius } from '../../theme/radius';

export interface MatchStatusSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface MatchStatusSheetProps {
  options: ManualMatchStatusOption[];
  working?: boolean;
  onSubmit: (input: {
    status: ManualMatchStatusTarget;
    reason?: string;
  }) => Promise<void>;
  onDismiss?: () => void;
}

export const MatchStatusSheet = forwardRef<MatchStatusSheetHandle, MatchStatusSheetProps>(
  function MatchStatusSheet(
    { options, working = false, onSubmit, onDismiss },
    ref,
  ): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
    const [expandedCancel, setExpandedCancel] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [sheetError, setSheetError] = useState<string | null>(null);

    const resetLocal = useCallback(() => {
      setExpandedCancel(false);
      setCancelReason('');
      setSheetError(null);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          resetLocal();
          sheetRef.current?.present();
        },
        dismiss: () => {
          sheetRef.current?.dismiss();
        },
      }),
      [resetLocal],
    );

    const handleDismiss = useCallback(() => {
      resetLocal();
      onDismiss?.();
    }, [onDismiss, resetLocal]);

    const applyStatus = useCallback(
      async (status: ManualMatchStatusTarget, reason?: string) => {
        setSheetError(null);
        try {
          await onSubmit({ status, reason });
          sheetRef.current?.dismiss();
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Could not update match status.';
          setSheetError(message);
        }
      },
      [onSubmit],
    );

    const handleOptionPress = useCallback(
      (option: ManualMatchStatusOption) => {
        if (working) {
          return;
        }
        if (option.status === MatchState.Cancelled) {
          setExpandedCancel(true);
          setSheetError(null);
          return;
        }
        void applyStatus(option.status);
      },
      [applyStatus, working],
    );

    const handleCancelMatch = useCallback(() => {
      const trimmed = cancelReason.trim();
      if (trimmed.length < 5) {
        setSheetError('Please enter a reason for cancelling.');
        return;
      }
      openConfirmSheet({
        title: 'Cancel this match?',
        message: "This can't be undone.",
        cancelLabel: 'Keep Match',
        confirmLabel: 'Cancel Match',
        confirmVariant: 'destructive',
        onConfirm: async () => {
          setSheetError(null);
          await onSubmit({ status: MatchState.Cancelled, reason: trimmed });
          sheetRef.current?.dismiss();
        },
      });
    }, [cancelReason, onSubmit]);

    return (
      <AppBottomSheet ref={sheetRef} onDismiss={handleDismiss}>
        <View style={styles.content}>
          <Text style={styles.title}>Update Status</Text>

          {sheetError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{sheetError}</Text>
            </View>
          ) : null}

          <View style={styles.options}>
            {options.map((option) => {
              const isCancel = option.status === MatchState.Cancelled;
              const label =
                option.resumeLive
                  ? `${MATCH_STATUS_DISPLAY_EMOJI[option.displayKey]} ${option.label} (Resume match)`
                  : `${MATCH_STATUS_DISPLAY_EMOJI[option.displayKey]} ${option.label}`;

              return (
                <View key={option.status}>
                  <Pressable
                    onPress={() => handleOptionPress(option)}
                    disabled={working}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    style={({ pressed }) => [
                      styles.optionRow,
                      pressed ? styles.optionRowPressed : null,
                      working ? styles.optionRowDisabled : null,
                      isCancel && expandedCancel ? styles.optionRowExpanded : null,
                    ]}
                  >
                    <View style={styles.optionText}>
                      <Text style={styles.optionTitle} numberOfLines={1}>
                        {label}
                      </Text>
                      <Text style={styles.optionDescription} numberOfLines={2}>
                        {option.description}
                      </Text>
                    </View>
                  </Pressable>

                  {isCancel && expandedCancel ? (
                    <View style={styles.cancelExpand}>
                      <TextInput
                        label="Reason"
                        value={cancelReason}
                        onChangeText={setCancelReason}
                        placeholder="Why is this match cancelled?"
                        editable={!working}
                        multiline
                      />
                      <Button
                        variant="destructive"
                        label="Cancel Match"
                        fullWidth
                        loading={working}
                        disabled={working}
                        onPress={handleCancelMatch}
                        className="mt-3"
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </AppBottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: '#01406D',
  },
  errorBox: {
    backgroundColor: '#FDE4E4',
    borderColor: '#F5B8BA',
    borderWidth: 1,
    borderRadius: radius,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorText: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: '#C0393E',
  },
  options: {
    gap: 10,
  },
  optionRow: {
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  optionRowPressed: {
    backgroundColor: '#F5FAFB',
  },
  optionRowDisabled: {
    opacity: 0.55,
  },
  optionRowExpanded: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
  },
  optionText: {
    gap: 4,
  },
  optionTitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
    color: '#01406D',
  },
  optionDescription: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#4F7393',
  },
  cancelExpand: {
    borderWidth: 1,
    borderColor: '#DCEBEE',
    borderTopWidth: 0,
    borderBottomLeftRadius: radius,
    borderBottomRightRadius: radius,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
    backgroundColor: '#FFFFFF',
  },
});
