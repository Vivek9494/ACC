import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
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
  type ReactElement,
  type ReactNode,
} from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius } from '../../theme/radius';

/** ~300ms open spring — shared with tournament filter sheet. */
export const APP_BOTTOM_SHEET_OPEN_SPRING = {
  damping: 80,
  overshootClamping: true,
  restDisplacementThreshold: 0.1,
  restSpeedThreshold: 0.1,
  stiffness: 500,
} as const;

/** Slightly snappier close (~250ms). */
export const APP_BOTTOM_SHEET_CLOSE_SPRING = {
  damping: 90,
  overshootClamping: true,
  restDisplacementThreshold: 0.1,
  restSpeedThreshold: 0.1,
  stiffness: 650,
} as const;

export interface AppBottomSheetHandle {
  present: () => void;
  dismiss: () => void;
}

export interface AppBottomSheetProps {
  children: ReactNode;
  onDismiss?: () => void;
  /** Fraction of window height for `maxDynamicContentSize`. Default 0.9. */
  maxDynamicContentSizeFraction?: number;
  footerComponent?: (props: BottomSheetFooterProps) => ReactElement | null;
  /** Light haptic when the sheet opens (iOS). Default true. */
  hapticOnPresent?: boolean;
}

/** Drag handle — 36×5 #DCEBEE, 8px from top. */
export function AppBottomSheetDragHandle(): ReactElement {
  return (
    <View style={styles.handleWrap}>
      <View style={styles.handle} />
    </View>
  );
}

/** Navy #01406D @ 35% backdrop — tap closes. */
export function renderAppBottomSheetBackdrop(
  props: BottomSheetBackdropProps,
): ReactElement {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={0.35}
      pressBehavior="close"
      style={[props.style, styles.backdrop]}
    />
  );
}

/**
 * Shared @gorhom/bottom-sheet modal — white sheet, dynamic height, navy backdrop.
 * Used by Select Format and tournament filters (shared handle / backdrop / spring).
 */
export const AppBottomSheet = forwardRef<AppBottomSheetHandle, AppBottomSheetProps>(
  function AppBottomSheet(
    {
      children,
      onDismiss,
      maxDynamicContentSizeFraction = 0.9,
      footerComponent,
      hapticOnPresent = true,
    },
    ref,
  ): ReactElement {
    const sheetRef = useRef<BottomSheetModalType>(null);
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const maxDynamicContentSize = useMemo(
      () => Math.round(windowHeight * maxDynamicContentSizeFraction),
      [maxDynamicContentSizeFraction, windowHeight],
    );

    const present = useCallback(() => {
      sheetRef.current?.present();
      if (hapticOnPresent) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      }
    }, [hapticOnPresent]);

    const dismiss = useCallback(() => {
      sheetRef.current?.dismiss();
    }, []);

    useImperativeHandle(ref, () => ({ present, dismiss }), [dismiss, present]);

    return (
      <BottomSheetModal
        ref={sheetRef}
        enableDynamicSizing
        maxDynamicContentSize={maxDynamicContentSize}
        enablePanDownToClose
        backdropComponent={renderAppBottomSheetBackdrop}
        footerComponent={footerComponent}
        onDismiss={onDismiss}
        handleComponent={AppBottomSheetDragHandle}
        backgroundStyle={styles.sheetBg}
        style={styles.sheetShadow}
        animationConfigs={APP_BOTTOM_SHEET_OPEN_SPRING}
        bottomInset={0}
      >
        <BottomSheetView style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
          {children}
        </BottomSheetView>
      </BottomSheetModal>
    );
  },
);

export const appBottomSheetStyles = StyleSheet.create({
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
});

const styles = appBottomSheetStyles;
