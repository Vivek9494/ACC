import { useEffect, useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const DEFAULT_LINE_HEIGHT = 22;

function resolveLineHeight(style?: StyleProp<TextStyle>): number {
  const flat = StyleSheet.flatten(style);
  const lh = flat?.lineHeight;
  return typeof lh === 'number' && lh > 0 ? lh : DEFAULT_LINE_HEIGHT;
}

export interface MarqueeTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  /**
   * Extra styles on the outer clip shell. Pass `{ flex: 1, minWidth: 0 }`
   * when the marquee sits in a horizontal row and must claim remaining width.
   */
  containerStyle?: StyleProp<ViewStyle>;
  align?: 'left' | 'center' | 'right';
  /** Scroll speed in px/s when overflowing. */
  speed?: number;
  /** Pause at start and end before scrolling / resetting. */
  pauseMs?: number;
}

/**
 * Horizontal marquee for labels that may exceed their column.
 * Measures natural text width inside a very wide offscreen box so the
 * column never squeezes the probe. Outer shell is layout-neutral (no flex /
 * alignSelf) — height-bounded to the text lineHeight with overflow clipped.
 * Callers pass {@link containerStyle}: `{ flex: 1, minWidth: 0 }` in a row,
 * or `{ alignSelf: 'stretch' }` when stacked in a column.
 */
export function MarqueeText({
  text,
  style,
  containerStyle,
  align = 'center',
  speed = 30,
  pauseMs = 1500,
}: MarqueeTextProps): React.ReactElement {
  const [containerW, setContainerW] = useState(0);
  const [textW, setTextW] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const x = useSharedValue(0);
  const lineHeight = useMemo(() => resolveLineHeight(style), [style]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      sub.remove();
    };
  }, []);

  // Reset probe when the string changes.
  useEffect(() => {
    setTextW(0);
  }, [text]);

  const overflow = containerW > 0 && textW > containerW + 1;

  useEffect(() => {
    cancelAnimation(x);
    x.value = 0;
    if (!overflow || reduceMotion) {
      return;
    }
    const distance = textW - containerW;
    // Start at translateX 0 (first letter fully visible), pause, then scroll.
    x.value = withRepeat(
      withSequence(
        withDelay(
          pauseMs,
          withTiming(-distance, {
            duration: (distance / speed) * 1000,
            easing: Easing.linear,
          }),
        ),
        withDelay(pauseMs, withTiming(0, { duration: 300 })),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(x);
    };
  }, [overflow, reduceMotion, textW, containerW, speed, pauseMs, x]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <View
      style={[styles.shell, { height: lineHeight }, containerStyle]}
      onLayout={(e) => setContainerW(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={text}
    >
      {/* Hidden measurer: very wide box so the text is never squeezed */}
      <View pointerEvents="none" style={styles.measureBox}>
        <Text
          style={[style, styles.measureText]}
          onLayout={(e) => setTextW(Math.ceil(e.nativeEvent.layout.width))}
        >
          {text}
        </Text>
      </View>

      {overflow && !reduceMotion ? (
        <Animated.Text
          style={[
            style,
            styles.scrollText,
            { width: textW + 2, lineHeight, textAlign: 'left' },
            animStyle,
          ]}
          numberOfLines={1}
        >
          {text}
        </Animated.Text>
      ) : (
        <Text
          style={[style, { textAlign: align, lineHeight }]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {text}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  measureBox: {
    position: 'absolute',
    opacity: 0,
    width: 10000,
    flexDirection: 'row',
  },
  measureText: {
    alignSelf: 'flex-start',
  },
  scrollText: {
    flexShrink: 0,
  },
});
