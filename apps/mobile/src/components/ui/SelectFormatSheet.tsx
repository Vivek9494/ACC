import { Ionicons } from '@expo/vector-icons';
import {
  MATCH_SCHEDULING_FORMAT_LABELS,
  MATCH_SCHEDULING_FORMAT_OPTIONS,
  type MatchSchedulingFormat,
} from '@acc/types';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  type ComponentProps,
  type ReactElement,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius } from '../../theme/radius';
import { AppBottomSheet, type AppBottomSheetHandle } from './AppBottomSheet';
import { Button } from './Button';
import { FIELD_ORANGE } from './fieldStyles';
import { Text } from './Text';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const FORMAT_ICONS = {
  ROUND_ROBIN: 'repeat',
  GROUP_STAGE_KNOCKOUT: 'git-branch-outline',
  MANUAL: 'pencil-outline',
} as const satisfies Record<MatchSchedulingFormat, IoniconName>;

const FORMAT_DESCRIPTIONS: Record<MatchSchedulingFormat, string> = {
  ROUND_ROBIN: 'Every team plays every other team',
  GROUP_STAGE_KNOCKOUT: 'Groups first, then top teams go to knockouts',
  MANUAL: 'Create each match yourself',
};

export interface SelectFormatSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface SelectFormatSheetProps {
  onCancel: () => void;
  /**
   * Called after the sheet has fully closed. Prefer selecting an option via
   * dismiss-then-callback so navigation does not stutter against the close animation.
   */
  onSelect: (format: MatchSchedulingFormat) => void;
  selecting?: boolean;
  errorMessage?: string | null;
}

/** Schedule Matches — pick Round Robin, Group Stage + Knockout, or Manual. */
export const SelectFormatSheet = forwardRef<SelectFormatSheetHandle, SelectFormatSheetProps>(
  function SelectFormatSheet(
    { onCancel, onSelect, selecting = false, errorMessage },
    ref,
  ): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);
    const pendingFormatRef = useRef<MatchSchedulingFormat | null>(null);
    const cancelledRef = useRef(false);

    useImperativeHandle(
      ref,
      () => ({
        present: () => {
          pendingFormatRef.current = null;
          cancelledRef.current = false;
          sheetRef.current?.present();
        },
        dismiss: () => {
          sheetRef.current?.dismiss();
        },
      }),
      [],
    );

    const handleDismiss = useCallback(() => {
      const format = pendingFormatRef.current;
      pendingFormatRef.current = null;
      if (format != null) {
        onSelect(format);
        return;
      }
      if (!cancelledRef.current) {
        // Swipe / backdrop / Android back
        onCancel();
      }
    }, [onCancel, onSelect]);

    const handleCancel = useCallback(() => {
      if (selecting) {
        return;
      }
      cancelledRef.current = true;
      pendingFormatRef.current = null;
      sheetRef.current?.dismiss();
      onCancel();
    }, [onCancel, selecting]);

    const handlePick = useCallback(
      (format: MatchSchedulingFormat) => {
        if (selecting) {
          return;
        }
        cancelledRef.current = false;
        pendingFormatRef.current = format;
        sheetRef.current?.dismiss();
      },
      [selecting],
    );

    return (
      <AppBottomSheet ref={sheetRef} onDismiss={handleDismiss}>
        <View style={styles.content}>
          <Text style={styles.title}>Select Format</Text>

          <View style={styles.options}>
            {MATCH_SCHEDULING_FORMAT_OPTIONS.map((format) => (
              <Pressable
                key={format}
                onPress={() => handlePick(format)}
                disabled={selecting}
                accessibilityRole="button"
                accessibilityLabel={MATCH_SCHEDULING_FORMAT_LABELS[format]}
                style={({ pressed }) => [
                  styles.optionRow,
                  pressed ? styles.optionRowPressed : null,
                  selecting ? styles.optionRowDisabled : null,
                ]}
              >
                <View style={styles.iconCircle}>
                  <Ionicons name={FORMAT_ICONS[format]} size={20} color={FIELD_ORANGE} />
                </View>
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle} numberOfLines={1}>
                    {MATCH_SCHEDULING_FORMAT_LABELS[format]}
                  </Text>
                  <View style={styles.sublineRow}>
                    <Text style={styles.optionDescription} numberOfLines={1}>
                      {FORMAT_DESCRIPTIONS[format]}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#8FA6B8" />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>

          {errorMessage ? (
            <Text className="mt-3 text-center font-sans text-sm text-primary">{errorMessage}</Text>
          ) : null}

          <Button
            variant="tertiary"
            label="Cancel"
            onPress={handleCancel}
            disabled={selecting}
            className="mt-4 w-full"
          />
        </View>
      </AppBottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: '#01406D',
    marginBottom: 16,
  },
  options: {
    gap: 12,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
  },
  optionRowPressed: {
    backgroundColor: '#FFF7F0',
    borderColor: '#FFD2AE',
    transform: [{ scale: 0.98 }],
  },
  optionRowDisabled: {
    opacity: 0.6,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFEEDF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 2,
  },
  optionTitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    color: '#01406D',
  },
  sublineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionDescription: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#4F7393',
  },
});
