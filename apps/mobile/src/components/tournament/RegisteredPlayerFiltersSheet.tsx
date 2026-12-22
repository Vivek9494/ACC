import { Ionicons } from '@expo/vector-icons';
import { DialogHeader } from '@acc/scoring-ui';
import {
  AppBottomSheet,
  Button,
  labelClassName,
  Text,
  type AppBottomSheetHandle,
} from '@acc/ui';
import { forwardRef, useImperativeHandle, useRef, useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';

import { palette } from '@/theme/colors';
import { PillTabBar } from '../ui/PillTabBar';
import { Select, type SelectOption } from '../ui/Select';
import {
  DEFAULT_REGISTERED_PLAYER_FILTERS,
  RANK_BASIS,
  RANK_BASIS_ORDER,
  rankBasisRatingsLabel,
  RankingSort,
  type RankBasis,
  type RegisteredPlayerSheetFilters,
} from './registered-player-filters';

const ALL_CENTERS_VALUE = '__all__';

const SORT_OPTIONS: readonly { value: RankingSort; label: string; hint: string }[] = [
  { value: RankingSort.Default, label: 'Default', hint: 'Current order' },
  { value: RankingSort.TopFirst, label: 'Top ranking first', hint: 'Highest → lowest' },
  { value: RankingSort.LowestFirst, label: 'Lowest ranking first', hint: 'Lowest → highest' },
];

const BASIS_OPTIONS = RANK_BASIS_ORDER.map((basis) => ({
  value: basis,
  label: RANK_BASIS[basis].label,
}));

export interface RegisteredPlayerFiltersSheetHandle {
  present: () => void;
}

export interface RegisteredPlayerFiltersSheetProps {
  applied: RegisteredPlayerSheetFilters;
  centers: readonly { id: string; name: string }[];
  onApply: (filters: RegisteredPlayerSheetFilters) => void;
}

/** Draft until Apply; ✕ / swipe / backdrop discard the draft. */
export const RegisteredPlayerFiltersSheet = forwardRef<
  RegisteredPlayerFiltersSheetHandle,
  RegisteredPlayerFiltersSheetProps
>(function RegisteredPlayerFiltersSheet({ applied, centers, onApply }, ref): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const [draft, setDraft] = useState(applied);

  useImperativeHandle(
    ref,
    () => ({
      present: () => {
        setDraft(applied);
        sheetRef.current?.present();
      },
    }),
    [applied],
  );

  const centerOptions: SelectOption[] = [
    { value: ALL_CENTERS_VALUE, label: 'All Centers' },
    ...centers.map((center) => ({ value: center.id, label: center.name })),
  ];

  function close(): void {
    sheetRef.current?.dismiss();
  }

  function apply(): void {
    onApply(draft);
    close();
  }

  return (
    <AppBottomSheet ref={sheetRef}>
      <DialogHeader title="Filter Players" onClose={close} />
      <View className="gap-5 px-5 pb-2 pt-4">
        <Select
          label="Center"
          value={draft.centerId ?? ALL_CENTERS_VALUE}
          options={centerOptions}
          onChange={(value) =>
            setDraft((current) => ({
              ...current,
              centerId: value === ALL_CENTERS_VALUE ? null : value,
            }))
          }
          containerClassName="mb-0"
        />

        <View>
          <Text className={labelClassName()}>Rank by</Text>
          <PillTabBar
            options={BASIS_OPTIONS}
            value={draft.basis}
            onChange={(basis: RankBasis) =>
              setDraft((current) => ({
                ...current,
                basis,
                sort: current.sort === RankingSort.Default ? RankingSort.TopFirst : current.sort,
              }))
            }
            layout="scroll"
            accessibilityLabel="Rank by"
          />
        </View>

        <View>
          <Text className={labelClassName()}>
            Sort by ranking ({rankBasisRatingsLabel(draft.basis)})
          </Text>
          <View accessibilityRole="radiogroup" className="gap-2">
            {SORT_OPTIONS.map((option) => {
              const selected = draft.sort === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setDraft((current) => ({ ...current, sort: option.value }))}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${option.label}. ${option.hint}`}
                  className={`min-h-[48px] flex-row items-center gap-3 rounded-control border bg-white px-4 py-2 active:opacity-80 ${
                    selected ? 'border-[#01B4BA]' : 'border-[#DCEBEE]'
                  }`}
                >
                  <View className="min-w-0 flex-1">
                    <Text className="font-sans-semibold text-body text-primary">
                      {option.label}
                    </Text>
                    <Text className="font-sans text-sm text-text-muted">{option.hint}</Text>
                  </View>
                  {selected ? <Ionicons name="checkmark" size={20} color={palette.teal} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="flex-row gap-3 pt-1">
          <Button
            variant="tertiary"
            label="Reset"
            onPress={() => setDraft(DEFAULT_REGISTERED_PLAYER_FILTERS)}
            className="flex-1"
          />
          <Button label="Apply" onPress={apply} className="flex-1" />
        </View>
      </View>
    </AppBottomSheet>
  );
});
