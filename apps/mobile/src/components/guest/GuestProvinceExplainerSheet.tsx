import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
  type BottomSheetModal as BottomSheetModalType,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius } from '../../theme/radius';
import { Text } from '../ui/Text';

export interface GuestProvinceExplainerSheetProps {
  visible: boolean;
  onUseLocation: () => void;
  onChooseProvince: () => void;
  onDismiss: () => void;
}

/**
 * Pre-permission explainer — white sheet, top radius 15, handle bar.
 */
export function GuestProvinceExplainerSheet({
  visible,
  onUseLocation,
  onChooseProvince,
  onDismiss,
}: GuestProvinceExplainerSheetProps): ReactElement {
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModalType>(null);

  useEffect(() => {
    if (visible) {
      sheetRef.current?.present();
    } else {
      sheetRef.current?.dismiss();
    }
  }, [visible]);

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

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={['42%']}
      enablePanDownToClose
      onDismiss={onDismiss}
      backdropComponent={renderBackdrop}
      handleIndicatorStyle={styles.handle}
      backgroundStyle={styles.sheet}
    >
      <BottomSheetView style={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={styles.emoji}>📍</Text>
        <Text style={styles.title}>Find tournaments near you</Text>
        <Text style={styles.body}>
          We use your approximate location once to show tournaments in your province. We don't store
          your location.
        </Text>
        <Pressable
          onPress={onUseLocation}
          accessibilityRole="button"
          accessibilityLabel="Use my location"
          style={styles.primaryBtn}
          className="active:opacity-90"
        >
          <Text style={styles.primaryLabel}>Use my location</Text>
        </Pressable>
        <Pressable
          onPress={onChooseProvince}
          accessibilityRole="button"
          accessibilityLabel="Choose province instead"
          style={styles.textBtn}
          className="active:opacity-70"
        >
          <Text style={styles.textBtnLabel}>Choose province instead</Text>
        </Pressable>
      </BottomSheetView>
    </BottomSheetModal>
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
    paddingTop: 8,
    gap: 12,
  },
  emoji: {
    fontSize: 28,
    textAlign: 'center',
  },
  title: {
    fontSize: 20,
    fontFamily: 'Montserrat_700Bold',
    color: '#01406D',
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    fontFamily: 'Montserrat_400Regular',
    color: '#5B6B7A',
    textAlign: 'center',
    lineHeight: 22,
  },
  primaryBtn: {
    marginTop: 8,
    height: 48,
    borderRadius: radius,
    backgroundColor: '#01406D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Montserrat_700Bold',
  },
  textBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBtnLabel: {
    color: '#00858A',
    fontSize: 16,
    fontFamily: 'Montserrat_600SemiBold',
  },
});
