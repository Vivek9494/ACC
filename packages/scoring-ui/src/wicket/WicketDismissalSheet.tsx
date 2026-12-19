import { BottomSheetFlatList } from '@gorhom/bottom-sheet';
import {
  APP_BOTTOM_SHEET_HANDLE_HEIGHT,
  AppBottomSheet,
  WICKET_SHEET_SNAP_TIMING,
  type AppBottomSheetHandle,
} from '@acc/ui';
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import { useWindowDimensions, type FlatListProps } from 'react-native';

import {
  useWicketDismissal,
  WicketDismissalAddPlayerDialogs,
  WicketDismissalContent,
  type WicketDismissalHandle,
  type WicketDismissalProps,
  type WicketDismissalSlots,
  type WicketDismissalSurface,
} from './WicketDismissalContent';

const SNAP_STEP1 = 0;
const SNAP_LIST = 1;
/** Provisional step-1 sheet height until onLayout locks the measured value. */
const STEP1_SNAP_FALLBACK = 420;

function SheetPickerList<T>(props: FlatListProps<T>): ReactElement {
  return <BottomSheetFlatList {...props} />;
}

export type WicketDismissalPresentationProps = WicketDismissalProps & {
  slots: WicketDismissalSlots;
};

/**
 * Multi-step wicket / dismissal bottom sheet (§12.1) — mobile presentation.
 * Fixed snap points (step-1 measured once, list = 85%); content crossfades between steps.
 */
export const WicketDismissalSheet = forwardRef<
  WicketDismissalHandle,
  WicketDismissalPresentationProps
>(function WicketDismissalSheet({ slots, ...props }, ref): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const surface = useMemo<WicketDismissalSurface>(
    () => ({
      present: () => sheetRef.current?.present(),
      dismiss: () => sheetRef.current?.dismiss(),
      snapTo: (layout) => sheetRef.current?.snapToIndex(layout === 'list' ? SNAP_LIST : SNAP_STEP1),
    }),
    [],
  );
  const wicket = useWicketDismissal(props, surface);
  useImperativeHandle(ref, () => wicket.handle, [wicket.handle]);

  const { height: windowHeight } = useWindowDimensions();
  const step1SnapLockedRef = useRef(false);
  const [step1Snap, setStep1Snap] = useState(STEP1_SNAP_FALLBACK);
  const listSnap = Math.round(windowHeight * 0.85);
  const snapPoints = useMemo(
    () => [step1Snap, listSnap] as Array<string | number>,
    [listSnap, step1Snap],
  );

  function onCompactLayout(height: number): void {
    if (wicket.step !== 'type' || step1SnapLockedRef.current) return;
    if (height < 100) return;
    step1SnapLockedRef.current = true;
    setStep1Snap(height + APP_BOTTOM_SHEET_HANDLE_HEIGHT);
  }

  return (
    <>
      <AppBottomSheet
        ref={sheetRef}
        wrapInBottomSheetView={false}
        hapticOnPresent
        snapPoints={snapPoints}
        index={SNAP_STEP1}
        animationConfigs={WICKET_SHEET_SNAP_TIMING}
        enableContentPanningGesture={!wicket.needsListLayout}
        onDismiss={wicket.handleDismissed}
      >
        <WicketDismissalContent
          wicket={wicket}
          PlayerRow={slots.PlayerRow}
          PickerList={SheetPickerList}
          typeGridColumns={2}
          fitContent={false}
          onCompactLayout={onCompactLayout}
        />
      </AppBottomSheet>
      <WicketDismissalAddPlayerDialogs wicket={wicket} slots={slots} />
    </>
  );
});
