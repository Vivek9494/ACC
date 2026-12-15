import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_MATCH_LIST_SORT,
  MatchListSortMode,
  type MatchListSortDirection,
  type MatchListSortPreference,
} from '@acc/types';
import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { palette } from '@/theme/colors';
import { TYPE } from '@/theme/typography';
import { radius } from '../../theme/radius';
import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { AccentGradientFill, PRIMARY_CHIP_GLOW } from '../ui/AccentGradientFill';
import { Text } from '../ui/Text';

export interface MatchSortSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface MatchSortSheetProps {
  value: MatchListSortPreference;
  /** True when a specific team is selected (enables By Win/Loss). */
  teamSelected: boolean;
  onChange: (next: MatchListSortPreference) => void;
}

const DATE_DIRECTION_OPTIONS: readonly {
  value: MatchListSortDirection;
  label: string;
}[] = [
  { value: 'asc', label: 'Oldest first' },
  { value: 'desc', label: 'Newest first' },
];

interface SortOptionRowProps {
  emoji: string;
  title: string;
  subtitle: string;
  selected: boolean;
  disabled?: boolean;
  disabledHint?: string;
  onPress: () => void;
  children?: ReactNode;
}

function SortOptionRow({
  emoji,
  title,
  subtitle,
  selected,
  disabled = false,
  disabledHint,
  onPress,
  children,
}: SortOptionRowProps): ReactElement {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={[
        styles.row,
        selected && !disabled && styles.rowSelected,
        disabled && styles.rowDisabled,
      ]}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${title}. ${disabled && disabledHint ? disabledHint : subtitle}`}
    >
      <Text style={styles.emoji}>{emoji}</Text>
      <View style={styles.rowMain}>
        <Text style={[styles.rowTitle, disabled && styles.textDisabled]}>{title}</Text>
        <Text style={[styles.rowSubtitle, disabled && styles.textDisabled]}>
          {disabled && disabledHint ? disabledHint : subtitle}
        </Text>
        {children}
      </View>
      {selected && !disabled ? (
        <Ionicons name="checkmark" size={20} color={palette.teal} />
      ) : null}
    </Pressable>
  );
}

/** Slide-up sort picker for the tournament Matches tab. */
export const MatchSortSheet = forwardRef<MatchSortSheetHandle, MatchSortSheetProps>(
  function MatchSortSheet({ value, teamSelected, onChange }, ref): ReactElement {
    const sheetRef = useRef<AppBottomSheetHandle>(null);

    useImperativeHandle(
      ref,
      () => ({
        present: () => sheetRef.current?.present(),
        dismiss: () => sheetRef.current?.dismiss(),
      }),
      [],
    );

    function applyAndClose(next: MatchListSortPreference): void {
      onChange(next);
      sheetRef.current?.dismiss();
    }

    return (
      <AppBottomSheet ref={sheetRef}>
        <View style={styles.content}>
          <Text style={styles.title}>Sort Matches</Text>

          <SortOptionRow
            emoji="📊"
            title="By Match Status"
            subtitle="Live, Scheduled, Completed, Cancelled"
            selected={value.mode === MatchListSortMode.ByStatus}
            onPress={() => applyAndClose({ ...DEFAULT_MATCH_LIST_SORT })}
          />

          <SortOptionRow
            emoji="📅"
            title="By Date"
            subtitle="Order by match date"
            selected={value.mode === MatchListSortMode.ByDate}
            onPress={() => {
              if (value.mode === MatchListSortMode.ByDate) {
                return;
              }
              onChange({
                mode: MatchListSortMode.ByDate,
                dateDirection: value.dateDirection,
              });
            }}
          >
            {value.mode === MatchListSortMode.ByDate ? (
              <View
                style={styles.segmentRow}
                accessibilityRole="tablist"
                accessibilityLabel="Date sort direction"
              >
                {DATE_DIRECTION_OPTIONS.map((option) => {
                  const active = value.dateDirection === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() =>
                        applyAndClose({
                          mode: MatchListSortMode.ByDate,
                          dateDirection: option.value,
                        })
                      }
                      accessibilityRole="tab"
                      accessibilityLabel={option.label}
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.segmentChip,
                        active ? PRIMARY_CHIP_GLOW : styles.segmentChipInactive,
                      ]}
                    >
                      {active ? <AccentGradientFill /> : null}
                      <Text
                        style={active ? styles.segmentLabelActive : styles.segmentLabelInactive}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </SortOptionRow>

          <SortOptionRow
            emoji="🏆"
            title="By Win/Loss"
            subtitle="Wins first, then losses"
            selected={value.mode === MatchListSortMode.ByWinLoss}
            disabled={!teamSelected}
            disabledHint="Select a team first"
            onPress={() =>
              applyAndClose({
                mode: MatchListSortMode.ByWinLoss,
                dateDirection: value.dateDirection,
              })
            }
          />
        </View>
      </AppBottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 4,
  },
  title: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: TYPE.section,
    lineHeight: 24,
    color: palette.navy,
    textAlign: 'center',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: radius,
  },
  rowSelected: {
    backgroundColor: palette.tealTint,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  emoji: {
    fontSize: 20,
    lineHeight: 24,
    marginTop: 2,
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTitle: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: palette.navy,
  },
  rowSubtitle: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: palette.navyMuted,
  },
  textDisabled: {
    color: palette.navyMuted,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  segmentChip: {
    height: 36,
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius,
  },
  segmentChipInactive: {
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
  },
  segmentLabelActive: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  segmentLabelInactive: {
    fontFamily: 'Montserrat_500Medium',
    fontSize: 13,
    lineHeight: 18,
    color: '#4F7393',
  },
});
