import type { ProvinceSummary } from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
  type BottomSheetModal as BottomSheetModalType,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius } from '../../theme/radius';
import { Text } from '../ui/Text';

export interface GuestProvincePickerSheetProps {
  visible: boolean;
  provinces: readonly ProvinceSummary[];
  selectedProvinceId: string | null | undefined;
  message?: string | null;
  onSelect: (province: ProvinceSummary | null) => void;
  onUseCurrentLocation: () => void;
  onDismiss: () => void;
}

/** Guest province picker — All provinces + catalog + re-detect row. */
export function GuestProvincePickerSheet({
  visible,
  provinces,
  selectedProvinceId,
  message,
  onSelect,
  onUseCurrentLocation,
  onDismiss,
}: GuestProvincePickerSheetProps): ReactElement {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModalType>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (visible) {
      setQuery('');
      sheetRef.current?.present();
    } else {
      sheetRef.current?.dismiss();
    }
  }, [visible]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [...provinces];
    }
    return provinces.filter((p) => p.name.toLowerCase().includes(q));
  }, [provinces, query]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.4}
        pressBehavior="close"
      />
    ),
    [],
  );

  const allSelected = selectedProvinceId == null;

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={['55%']}
      enablePanDownToClose
      onDismiss={onDismiss}
      backdropComponent={renderBackdrop}
      handleIndicatorStyle={styles.handle}
      backgroundStyle={styles.sheet}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
    >
      <BottomSheetScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Select Province</Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Pressable
          onPress={onUseCurrentLocation}
          accessibilityRole="button"
          accessibilityLabel="Use my current location"
          style={styles.locationRow}
          className="active:opacity-80"
        >
          <Text style={styles.locationLabel}>📍 Use my current location</Text>
        </Pressable>

        <BottomSheetTextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search provinces…"
          placeholderTextColor="#8FA6B8"
          style={styles.search}
          autoCorrect={false}
          autoCapitalize="none"
        />

        <ProvinceRow
          label="All provinces"
          selected={allSelected}
          onPress={() => onSelect(null)}
        />
        {filtered.map((province) => (
          <ProvinceRow
            key={province.id}
            label={province.name}
            selected={selectedProvinceId === province.id}
            onPress={() => onSelect(province)}
          />
        ))}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

function ProvinceRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}): ReactElement {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={styles.row}
      className="active:bg-press"
    >
      <Text style={[styles.rowLabel, selected ? styles.rowLabelSelected : null]}>{label}</Text>
      {selected ? <Ionicons name="checkmark" size={22} color="#00858A" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: radius,
    borderTopRightRadius: radius,
  },
  handle: {
    backgroundColor: '#C5D0DA',
    width: 40,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Montserrat_700Bold',
    color: '#01406D',
    marginBottom: 4,
  },
  message: {
    fontSize: 14,
    fontFamily: 'Montserrat_400Regular',
    color: '#5B6B7A',
    marginBottom: 8,
  },
  locationRow: {
    paddingVertical: 12,
  },
  locationLabel: {
    fontSize: 15,
    fontFamily: 'Montserrat_600SemiBold',
    color: '#00858A',
  },
  search: {
    height: 44,
    borderRadius: radius,
    backgroundColor: '#F3F6F9',
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: 'Montserrat_400Regular',
    color: '#01406D',
    marginBottom: 8,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  rowLabel: {
    fontSize: 16,
    fontFamily: 'Montserrat_400Regular',
    color: '#01406D',
  },
  rowLabelSelected: {
    fontFamily: 'Montserrat_600SemiBold',
    color: '#00858A',
  },
});
