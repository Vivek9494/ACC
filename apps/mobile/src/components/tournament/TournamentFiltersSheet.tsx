import { BallType, type BallType as BallTypeValue, type CenterSummary, type ProvinceSummary } from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
  type BottomSheetModal as BottomSheetModalType,
} from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../ui/Text';
import { radius } from '../../theme/radius';
import {
  ALL_FILTER_VALUE,
  EMPTY_TOURNAMENT_LIST_FILTERS,
  filterTournamentBrowseEntries,
  tournamentListFilterHasValues,
  type TournamentListFilters,
} from './tournament-list-filters';
import type { TournamentBrowseEntry } from '@acc/types';

export interface TournamentFiltersSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface TournamentFiltersSheetProps {
  appliedFilters: TournamentListFilters;
  onApply: (filters: TournamentListFilters) => void;
  provinces: ProvinceSummary[];
  centers: CenterSummary[];
  years: number[];
  entries: readonly TournamentBrowseEntry[];
  searchQuery: string;
  /** ADMIN only — non-admins are locked to their home province. */
  showProvinceFilter?: boolean;
  geoLoading?: boolean;
  geoError?: string | null;
  onRetryGeo?: () => void;
}

type PickerKind = 'province' | 'center';

const OPEN_SPRING = {
  damping: 80,
  overshootClamping: true,
  restDisplacementThreshold: 0.1,
  restSpeedThreshold: 0.1,
  stiffness: 500,
} as const;

/**
 * Tournament browse filters — draft until Apply; discard on any other dismiss.
 */
export const TournamentFiltersSheet = forwardRef<
  TournamentFiltersSheetHandle,
  TournamentFiltersSheetProps
>(function TournamentFiltersSheet(
  {
    appliedFilters,
    onApply,
    provinces,
    centers,
    years,
    entries,
    searchQuery,
    showProvinceFilter = true,
    geoLoading = false,
    geoError = null,
    onRetryGeo,
  },
  ref,
): ReactElement {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = useRef<BottomSheetModalType>(null);
  const pickerRef = useRef<BottomSheetModalType>(null);
  const appliedRef = useRef(appliedFilters);
  const applyingRef = useRef(false);
  appliedRef.current = appliedFilters;

  const [draft, setDraft] = useState<TournamentListFilters>(appliedFilters);
  const [pickerKind, setPickerKind] = useState<PickerKind | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  const maxDynamicContentSize = Math.round(windowHeight * 0.85);

  const presentWithApplied = useCallback(() => {
    setDraft(appliedRef.current);
    setPickerKind(null);
    setPickerQuery('');
    sheetRef.current?.present();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      present: presentWithApplied,
      dismiss: () => {
        pickerRef.current?.dismiss();
        sheetRef.current?.dismiss();
      },
    }),
    [presentWithApplied],
  );

  const draftHasValues = tournamentListFilterHasValues(draft);

  const draftForCount = useMemo(
    () => (showProvinceFilter ? draft : { ...draft, provinceId: null }),
    [draft, showProvinceFilter],
  );

  const resultCount = useMemo(
    () => filterTournamentBrowseEntries(entries, searchQuery, draftForCount).length,
    [draftForCount, entries, searchQuery],
  );

  const provinceLabel = useMemo(() => {
    if (!draft.provinceId) {
      return null;
    }
    return provinces.find((p) => p.id === draft.provinceId)?.name ?? 'Province';
  }, [draft.provinceId, provinces]);

  const centerLabel = useMemo(() => {
    if (!draft.centerId) {
      return null;
    }
    return centers.find((c) => c.id === draft.centerId)?.name ?? 'Center';
  }, [centers, draft.centerId]);

  const centerOptions = useMemo(() => {
    if (!showProvinceFilter) {
      // Parent already scoped centers to the user's province.
      return centers;
    }
    if (!draft.provinceId) {
      return [] as CenterSummary[];
    }
    return centers.filter((c) => c.provinceId === draft.provinceId);
  }, [centers, draft.provinceId, showProvinceFilter]);

  const pickerOptions = useMemo(() => {
    if (pickerKind === 'province') {
      const q = pickerQuery.trim().toLowerCase();
      const rows = provinces.filter((p) => !q || p.name.toLowerCase().includes(q));
      return [
        { value: ALL_FILTER_VALUE, label: 'All provinces' },
        ...rows.map((p) => ({ value: p.id, label: p.name })),
      ];
    }
    if (pickerKind === 'center') {
      const q = pickerQuery.trim().toLowerCase();
      const rows = centerOptions.filter((c) => !q || c.name.toLowerCase().includes(q));
      return [
        { value: ALL_FILTER_VALUE, label: 'All centers' },
        ...rows.map((c) => ({ value: c.id, label: c.name })),
      ];
    }
    return [];
  }, [centerOptions, pickerKind, pickerQuery, provinces]);

  const selectedPickerValue =
    pickerKind === 'province'
      ? (draft.provinceId ?? ALL_FILTER_VALUE)
      : pickerKind === 'center'
        ? (draft.centerId ?? ALL_FILTER_VALUE)
        : ALL_FILTER_VALUE;

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.35}
        pressBehavior="close"
        style={[props.style, styles.backdrop]}
      />
    ),
    [],
  );

  const handleDismissFilters = useCallback(() => {
    if (!applyingRef.current) {
      setDraft(appliedRef.current);
    }
    applyingRef.current = false;
    setPickerKind(null);
    setPickerQuery('');
  }, []);

  const handleResetHeader = useCallback(() => {
    setDraft(EMPTY_TOURNAMENT_LIST_FILTERS);
  }, []);

  const handleClearFooter = useCallback(() => {
    setDraft(EMPTY_TOURNAMENT_LIST_FILTERS);
  }, []);

  const handleApply = useCallback(() => {
    applyingRef.current = true;
    const next = showProvinceFilter ? draft : { ...draft, provinceId: null };
    onApply(next);
    appliedRef.current = next;
    pickerRef.current?.dismiss();
    sheetRef.current?.dismiss();
  }, [draft, onApply, showProvinceFilter]);

  const openPicker = useCallback((kind: PickerKind) => {
    if (kind === 'center' && showProvinceFilter && !draft.provinceId) {
      return;
    }
    setPickerKind(kind);
    setPickerQuery('');
    pickerRef.current?.present();
  }, [draft.provinceId, showProvinceFilter]);

  const selectPickerValue = useCallback(
    (value: string) => {
      if (pickerKind === 'province') {
        const nextProvinceId = value === ALL_FILTER_VALUE ? null : value;
        setDraft((current) => ({
          ...current,
          provinceId: nextProvinceId,
          centerId: null,
        }));
      } else if (pickerKind === 'center') {
        setDraft((current) => ({
          ...current,
          centerId: value === ALL_FILTER_VALUE ? null : value,
        }));
      }
      pickerRef.current?.dismiss();
    },
    [pickerKind],
  );

  const setYear = useCallback((year: number | null) => {
    setDraft((current) => ({ ...current, year }));
  }, []);

  const setBallType = useCallback((ballType: BallTypeValue | null) => {
    setDraft((current) => ({ ...current, ballType }));
  }, []);

  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={insets.bottom}>
        <View style={styles.footer}>
          <Pressable
            onPress={handleClearFooter}
            accessibilityRole="button"
            accessibilityLabel="Clear filters"
            style={styles.clearBtn}
          >
            <Text style={styles.clearBtnLabel}>Clear</Text>
          </Pressable>
          <Pressable
            onPress={handleApply}
            accessibilityRole="button"
            accessibilityLabel={
              resultCount === 0 ? 'Show results' : `Show ${resultCount} results`
            }
            style={styles.applyBtn}
          >
            <Text style={styles.applyBtnLabel}>
              {resultCount === 0 ? 'Show results' : `Show ${resultCount} results`}
            </Text>
          </Pressable>
        </View>
      </BottomSheetFooter>
    ),
    [handleApply, handleClearFooter, insets.bottom, resultCount],
  );

  const yearChips = useMemo(() => {
    const chips: { value: number | null; label: string }[] = [{ value: null, label: 'All' }];
    for (const year of years) {
      chips.push({ value: year, label: String(year) });
    }
    return chips;
  }, [years]);

  const yearChipRow =
    years.length > 6 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {yearChips.map((chip) => {
          const selected = draft.year === chip.value;
          return (
            <Pressable
              key={chip.label}
              onPress={() => setYear(chip.value)}
              style={[styles.chip, selected ? styles.chipSelected : styles.chipIdle]}
            >
              <Text style={[styles.chipLabel, selected ? styles.chipLabelSelected : null]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    ) : (
      <View style={[styles.chipRow, styles.chipRowWrap]}>
        {yearChips.map((chip) => {
          const selected = draft.year === chip.value;
          return (
            <Pressable
              key={chip.label}
              onPress={() => setYear(chip.value)}
              style={[styles.chip, selected ? styles.chipSelected : styles.chipIdle]}
            >
              <Text style={[styles.chipLabel, selected ? styles.chipLabelSelected : null]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );

  return (
    <>
      <BottomSheetModal
        ref={sheetRef}
        enableDynamicSizing
        maxDynamicContentSize={maxDynamicContentSize}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        footerComponent={renderFooter}
        onDismiss={handleDismissFilters}
        handleComponent={SheetHandle}
        backgroundStyle={styles.sheetBg}
        style={styles.sheetShadow}
        animationConfigs={OPEN_SPRING}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
      >
        <BottomSheetScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 88 + Math.max(insets.bottom, 0) },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Filters</Text>
            <View style={styles.headerActions}>
              {draftHasValues ? (
                <Pressable
                  onPress={handleResetHeader}
                  accessibilityRole="button"
                  accessibilityLabel="Reset filters"
                  hitSlop={8}
                >
                  <Text style={styles.resetLabel}>Reset</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => sheetRef.current?.dismiss()}
                accessibilityRole="button"
                accessibilityLabel="Close filters"
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color="#01406D" />
              </Pressable>
            </View>
          </View>
          <View style={styles.headerDivider} />

          {showProvinceFilter ? (
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Province</Text>
              <Pressable
                onPress={() => openPicker('province')}
                accessibilityRole="button"
                accessibilityLabel="Select province"
                style={styles.selectRow}
              >
                <Text
                  style={[styles.selectValue, provinceLabel ? null : styles.selectPlaceholder]}
                  numberOfLines={1}
                >
                  {provinceLabel ?? 'All provinces'}
                </Text>
                <Ionicons name="chevron-forward" size={20} color="#8FA6B8" />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.group}>
            <Text style={styles.groupLabel}>Center</Text>
            <Pressable
              onPress={() => openPicker('center')}
              disabled={showProvinceFilter && !draft.provinceId}
              accessibilityRole="button"
              accessibilityLabel="Select center"
              accessibilityState={{ disabled: showProvinceFilter && !draft.provinceId }}
              style={[
                styles.selectRow,
                showProvinceFilter && !draft.provinceId ? styles.selectRowDisabled : null,
              ]}
            >
              <Text
                style={[
                  styles.selectValue,
                  centerLabel ? null : styles.selectPlaceholder,
                  showProvinceFilter && !draft.provinceId ? styles.selectDisabledText : null,
                ]}
                numberOfLines={1}
              >
                {showProvinceFilter && !draft.provinceId
                  ? 'Select a province first'
                  : (centerLabel ?? 'All centers')}
              </Text>
              <Ionicons name="chevron-forward" size={20} color="#8FA6B8" />
            </Pressable>
          </View>

          {geoError ? (
            <View style={styles.geoErrorRow}>
              <Text style={styles.geoErrorText}>{geoError}</Text>
              {onRetryGeo ? (
                <Pressable onPress={onRetryGeo} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.geoRetry}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {geoLoading ? <Text style={styles.geoLoading}>Loading provinces…</Text> : null}

          <View style={styles.group}>
            <Text style={styles.groupLabel}>Year</Text>
            {yearChipRow}
          </View>

          <View style={styles.group}>
            <Text style={styles.groupLabel}>Ball Type</Text>
            <View style={[styles.chipRow, styles.chipRowWrap]}>
              {(
                [
                  { value: null, label: 'All' },
                  { value: BallType.Tennis, label: 'Tennis Ball' },
                  { value: BallType.Leather, label: 'Leather Ball' },
                ] as const
              ).map((chip) => {
                const selected = draft.ballType === chip.value;
                return (
                  <Pressable
                    key={chip.label}
                    onPress={() => setBallType(chip.value)}
                    style={[styles.chip, selected ? styles.chipSelected : styles.chipIdle]}
                  >
                    <Text style={[styles.chipLabel, selected ? styles.chipLabelSelected : null]}>
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={pickerRef}
        // Sit higher than content-sized; filters sheet stays dynamic below.
        snapPoints={['55%']}
        enableDynamicSizing={false}
        enablePanDownToClose
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleComponent={SheetHandle}
        backgroundStyle={styles.sheetBg}
        style={styles.sheetShadow}
        animationConfigs={OPEN_SPRING}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        onDismiss={() => {
          setPickerKind(null);
          setPickerQuery('');
        }}
      >
        <View style={styles.pickerHeader}>
          <Text style={styles.headerTitle}>
            {pickerKind === 'center' ? 'Select Center' : 'Select Province'}
          </Text>
          <Pressable
            onPress={() => pickerRef.current?.dismiss()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color="#01406D" />
          </Pressable>
        </View>
        <View style={styles.headerDivider} />
        <View style={styles.pickerSearchWrap}>
          <BottomSheetTextInput
            value={pickerQuery}
            onChangeText={setPickerQuery}
            placeholder={pickerKind === 'center' ? 'Search centers…' : 'Search provinces…'}
            placeholderTextColor="#8FA6B8"
            style={styles.pickerSearch}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
        </View>
        <BottomSheetScrollView
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom, 16),
          }}
          keyboardShouldPersistTaps="handled"
        >
          {pickerOptions.map((option, index) => {
            const selected = option.value === selectedPickerValue;
            return (
              <Pressable
                key={option.value}
                onPress={() => selectPickerValue(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[
                  styles.pickerRow,
                  index < pickerOptions.length - 1 ? styles.pickerRowBorder : null,
                ]}
              >
                <Text
                  style={[styles.pickerRowLabel, selected ? styles.pickerRowLabelSelected : null]}
                  numberOfLines={1}
                >
                  {option.label}
                </Text>
                {selected ? <Ionicons name="checkmark" size={22} color="#01B4BA" /> : null}
              </Pressable>
            );
          })}
        </BottomSheetScrollView>
      </BottomSheetModal>
    </>
  );
});

function SheetHandle(): ReactElement {
  return (
    <View style={styles.handleWrap}>
      <View style={styles.handle} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: '#01406D',
  },
  sheetBg: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
  },
  sheetShadow: {
    shadowColor: '#01406D',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 12,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 9999,
    backgroundColor: '#DCEBEE',
  },
  content: {
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
  },
  headerTitle: {
    fontFamily: 'Montserrat_700Bold',
    fontSize: 20,
    lineHeight: 26,
    color: '#01406D',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resetLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 15,
    lineHeight: 20,
    color: '#01B4BA',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 9999,
    backgroundColor: '#E2EBF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#DCEBEE',
    marginBottom: 4,
  },
  group: {
    marginTop: 20,
  },
  groupLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    lineHeight: 18,
    color: '#4F7393',
    marginBottom: 8,
  },
  selectRow: {
    height: 52,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectRowDisabled: {
    opacity: 0.6,
  },
  selectValue: {
    flex: 1,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
    lineHeight: 22,
    color: '#01406D',
  },
  selectPlaceholder: {
    color: '#8FA6B8',
  },
  selectDisabledText: {
    color: '#8FA6B8',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipRowWrap: {
    flexWrap: 'wrap',
  },
  chip: {
    height: 36,
    borderRadius: radius,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipIdle: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEBEE',
  },
  chipSelected: {
    backgroundColor: '#01B4BA',
    borderWidth: 0,
  },
  chipLabel: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    lineHeight: 18,
    color: '#4F7393',
  },
  chipLabelSelected: {
    color: '#FFFFFF',
    fontFamily: 'Montserrat_600SemiBold',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#DCEBEE',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    flexDirection: 'row',
    gap: 12,
  },
  clearBtn: {
    flex: 1,
    height: 54,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    color: '#01406D',
  },
  applyBtn: {
    flex: 1,
    height: 54,
    borderRadius: radius,
    backgroundColor: '#FF7A0F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: {
    opacity: 0.45,
  },
  applyBtnLabel: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 16,
    color: '#FFFFFF',
  },
  geoErrorRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  geoErrorText: {
    flex: 1,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 14,
    color: '#E5484D',
  },
  geoRetry: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 14,
    color: '#FF7A0F',
  },
  geoLoading: {
    marginTop: 8,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    color: '#4F7393',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  pickerSearchWrap: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  pickerSearch: {
    height: 52,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
    color: '#01406D',
  },
  pickerRow: {
    minHeight: 52,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pickerRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#DCEBEE',
  },
  pickerRowLabel: {
    flex: 1,
    fontFamily: 'Montserrat_400Regular',
    fontSize: 16,
    lineHeight: 22,
    color: '#01406D',
    paddingVertical: 14,
  },
  pickerRowLabelSelected: {
    color: '#01B4BA',
    fontFamily: 'Montserrat_600SemiBold',
  },
});
