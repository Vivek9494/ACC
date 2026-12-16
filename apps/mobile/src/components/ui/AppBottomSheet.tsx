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
import { Easing, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';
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

/** One-shot height change for the wicket sheet (step 1 ↔ 85%). */
export const WICKET_SHEET_SNAP_TIMING = {
  duration: 260,
  easing: Easing.out(Easing.cubic),
} as const;

export interface AppBottomSheetHandle {
  present: () => void;
  dismiss: () => void;
  snapToIndex: (index: number) => void;
}

export interface AppBottomSheetProps {
  children: ReactNode;
  onDismiss?: () => void;
  /** Fired when the sheet index changes (−1 = closed). */
  onChange?: (index: number) => void;
  /** Fraction of window height for `maxDynamicContentSize`. Default 0.9. */
  maxDynamicContentSizeFraction?: number;
  /**
   * Fixed snap points (e.g. `['85%']`). When set, dynamic sizing is off and the
   * sheet opens at index 0.
   */
  snapPoints?: Array<string | number>;
  /** Initial snap index when presenting. Default 0. */
  index?: number;
  footerComponent?: (props: BottomSheetFooterProps) => ReactElement | null;
  /** Light haptic when the sheet opens (iOS). Default true. */
  hapticOnPresent?: boolean;
  /** When false, dragging content doesn't move the sheet (handle still does). Default true. */
  enableContentPanningGesture?: boolean;
  /** When false, the handle cannot dismiss by swipe. Default true. */
  enablePanDownToClose?: boolean;
  /** Backdrop tap behavior. Default `close`. Use `none` while a confirm is saving. */
  backdropPressBehavior?: 'none' | 'close' | 'collapse';
  /**
   * When false, children are passed straight to BottomSheetModal (caller must
   * supply BottomSheetView / BottomSheetScrollView). Default true wraps in
   * BottomSheetView — do not nest a BottomSheetScrollView inside that wrapper
   * or enableDynamicSizing often measures height 0.
   */
  wrapInBottomSheetView?: boolean;
  /** Override open/snap animation. Default spring. */
  animationConfigs?: WithSpringConfig | WithTimingConfig;
  /** Keyboard avoidance for sheets with text inputs. */
  keyboardBehavior?: 'interactive' | 'extend' | 'fillParent';
  keyboardBlurBehavior?: 'none' | 'restore';
  android_keyboardInputMode?: 'adjustResize' | 'adjustPan';
}

/** Total drag-handle height (paddingTop 8 + bar 5 + paddingBottom 4). */
export const APP_BOTTOM_SHEET_HANDLE_HEIGHT = 17;

/** Drag handle — 36×5 #DCEBEE, 8px from top. */
export function AppBottomSheetDragHandle(): ReactElement {
  return (
    <View style={styles.handleWrap}>
      <View style={styles.handle} />
    </View>
  );
}

/** Navy #01406D @ 35% backdrop — tap closes by default. */
export function renderAppBottomSheetBackdrop(
  props: BottomSheetBackdropProps,
  pressBehavior: 'none' | 'close' | 'collapse' = 'close',
): ReactElement {
  return (
    <BottomSheetBackdrop
      {...props}
      appearsOnIndex={0}
      disappearsOnIndex={-1}
      opacity={0.35}
      pressBehavior={pressBehavior}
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
      onChange,
      maxDynamicContentSizeFraction = 0.9,
      snapPoints: snapPointsProp,
      index = 0,
      footerComponent,
      hapticOnPresent = true,
      enableContentPanningGesture = true,
      enablePanDownToClose = true,
      backdropPressBehavior = 'close',
      wrapInBottomSheetView = true,
      animationConfigs = APP_BOTTOM_SHEET_OPEN_SPRING,
      keyboardBehavior,
      keyboardBlurBehavior,
      android_keyboardInputMode,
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
    const useSnapPoints = Boolean(snapPointsProp && snapPointsProp.length > 0);
    const snapPoints = useMemo(
      () => (useSnapPoints ? snapPointsProp : undefined),
      [snapPointsProp, useSnapPoints],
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

    const snapToIndex = useCallback((nextIndex: number) => {
      sheetRef.current?.snapToIndex(nextIndex);
    }, []);

    useImperativeHandle(ref, () => ({ present, dismiss, snapToIndex }), [
      dismiss,
      present,
      snapToIndex,
    ]);

    const backdropComponent = useCallback(
      (props: BottomSheetBackdropProps) =>
        renderAppBottomSheetBackdrop(props, backdropPressBehavior),
      [backdropPressBehavior],
    );

    return (
      <BottomSheetModal
        ref={sheetRef}
        enableDynamicSizing={!useSnapPoints}
        maxDynamicContentSize={useSnapPoints ? undefined : maxDynamicContentSize}
        snapPoints={snapPoints}
        index={index}
        enablePanDownToClose={enablePanDownToClose}
        enableContentPanningGesture={enableContentPanningGesture}
        backdropComponent={backdropComponent}
        footerComponent={footerComponent}
        onDismiss={onDismiss}
        onChange={onChange}
        handleComponent={AppBottomSheetDragHandle}
        backgroundStyle={styles.sheetBg}
        style={styles.sheetShadow}
        animationConfigs={animationConfigs}
        bottomInset={0}
        keyboardBehavior={keyboardBehavior}
        keyboardBlurBehavior={keyboardBlurBehavior}
        android_keyboardInputMode={android_keyboardInputMode}
      >
        {wrapInBottomSheetView ? (
          <BottomSheetView style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
            {children}
          </BottomSheetView>
        ) : (
          children
        )}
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
