import { radius } from '@acc/theme';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  type FlatListProps,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  useWicketDismissal,
  WicketDismissalAddPlayerDialogs,
  WicketDismissalContent,
  type WicketDismissalHandle,
  type WicketDismissalSurface,
} from './WicketDismissalContent';
import type { WicketDismissalPresentationProps } from './WicketDismissalSheet';

const MODAL_LIST_MAX_HEIGHT = 680;
const MODAL_CARD_PAD_TOP = 16;
const MODAL_HEIGHT_MS = 200;
const NAVY = '#01406D';

function ModalPickerList<T>(props: FlatListProps<T>): ReactElement {
  return <FlatList {...props} />;
}

/**
 * Centred wicket dialog (cockpit): compact 4-column How-out grid, card height
 * fixed for list steps and measured for compact ones, tweened between steps.
 */
export const WicketDismissalModal = forwardRef<
  WicketDismissalHandle,
  WicketDismissalPresentationProps
>(function WicketDismissalModal({ slots, ...props }, ref): ReactElement {
  const [visible, setVisible] = useState(false);
  const onDismissedRef = useRef<() => void>(() => undefined);
  const surface = useMemo<WicketDismissalSurface>(
    () => ({
      present: () => setVisible(true),
      dismiss: () => {
        setVisible(false);
        onDismissedRef.current();
      },
      // The modal sizes itself per step; there are no snap points.
      snapTo: () => undefined,
    }),
    [],
  );
  const wicket = useWicketDismissal(props, surface);
  useLayoutEffect(() => {
    onDismissedRef.current = wicket.handleDismissed;
  }, [wicket.handleDismissed]);
  useImperativeHandle(ref, () => wicket.handle, [wicket.handle]);

  const { height: windowHeight } = useWindowDimensions();
  const listHeight = Math.min(Math.round(windowHeight * 0.8), MODAL_LIST_MAX_HEIGHT);
  /** Compact-step height, tagged with the content version it was measured for. */
  const [measured, setMeasured] = useState<{ version: number; height: number } | null>(null);
  const height = useSharedValue(0);
  const heightStyle = useAnimatedStyle(() => (height.value > 0 ? { height: height.value } : {}));

  // A measurement from an earlier step is stale: hold the current height until the new step lays out.
  const target = wicket.needsListLayout
    ? listHeight
    : measured != null && measured.version === wicket.contentVersion
      ? measured.height + MODAL_CARD_PAD_TOP
      : 0;

  useEffect(() => {
    if (!visible) {
      // Next open starts at its natural size instead of tweening from the last step.
      height.value = 0;
      setMeasured(null);
      return;
    }
    if (target === 0) return;
    // withTiming starts from the current (possibly mid-tween) value.
    height.value =
      height.value === 0
        ? target
        : withTiming(target, { duration: MODAL_HEIGHT_MS, easing: Easing.out(Easing.cubic) });
  }, [height, target, visible]);

  const fill = wicket.needsListLayout ? styles.fill : null;
  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => surface.dismiss()}
      >
        <Pressable style={styles.backdrop} onPress={() => surface.dismiss()}>
          <Animated.View style={[styles.card, heightStyle]}>
            <Pressable style={fill} onPress={(event) => event.stopPropagation()}>
              <WicketDismissalContent
                wicket={wicket}
                PlayerRow={slots.PlayerRow}
                PickerList={ModalPickerList}
                typeGridColumns={4}
                fitContent
                onCompactLayout={(h, version) => setMeasured({ version, height: h })}
              />
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
      <WicketDismissalAddPlayerDialogs wicket={wicket} slots={slots} />
    </>
  );
});

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(1, 64, 109, 0.35)',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    overflow: 'hidden',
    paddingTop: MODAL_CARD_PAD_TOP,
    borderRadius: radius,
    backgroundColor: '#FFFFFF',
    shadowColor: NAVY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
});
