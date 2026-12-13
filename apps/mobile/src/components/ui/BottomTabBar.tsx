import { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  Text as RNText,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius } from '../../theme/radius';

type IoniconName = string;
type MaterialCommunityIconName = string;

export type BottomTabItem =
  | {
      key: string;
      label: string;
      icon: IoniconName;
      iconLibrary?: 'ionicons';
    }
  | {
      key: string;
      label: string;
      icon: MaterialCommunityIconName;
      iconLibrary: 'material-community';
    };

export interface BottomTabBarProps {
  tabs: BottomTabItem[];
  activeKey: string;
  onTabPress: (key: string) => void;
}

const TAB_EMOJI: Record<string, string> = {
  Home: '🏠',
  Stats: '📊',
  Users: '👥',
  Geography: '🗺️',
};

/** Rasterized from the stored SVGs so original colours render without a native SVG module. */
const TAB_IMAGE: Record<string, ImageSourcePropType> = {
  Tournaments: require('../../../assets/icons/tab-tournaments.png') as number,
  Matches: require('../../../assets/icons/tab-matches.png') as number,
};

const EMOJI_FONT = Platform.select({
  ios: 'Apple Color Emoji',
  android: 'Noto Color Emoji',
  default: undefined,
});

function TabItem({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}): React.ReactElement {
  const resting = active ? 1.1 : 1;
  const scale = useRef(new Animated.Value(resting)).current;

  useEffect(() => {
    scale.setValue(resting);
  }, [resting, scale]);

  function animateTo(value: number): void {
    Animated.timing(scale, {
      toValue: value,
      duration: 150,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(0.9)}
      onPressOut={() => animateTo(resting)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: active ? 10 : 6,
          paddingHorizontal: active ? 18 : 14,
          borderRadius: radius,
          backgroundColor: active ? '#FFEEDF' : 'transparent',
          maxWidth: '100%',
          minWidth: active ? 56 : undefined,
          minHeight: active ? 52 : undefined,
        }}
      >
        <Animated.View
          style={{
            width: 28,
            height: 28,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale }],
          }}
        >
          {TAB_IMAGE[label] ? (
            <Image
              source={TAB_IMAGE[label]}
              resizeMode="contain"
              style={{ width: 24, height: 24, margin: 0, padding: 0 }}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <RNText
              allowFontScaling={false}
              style={{
                width: 28,
                fontSize: 24,
                lineHeight: 28,
                fontFamily: EMOJI_FONT,
                textAlign: 'center',
              }}
            >
              {TAB_EMOJI[label] ?? '•'}
            </RNText>
          )}
        </Animated.View>
      </View>
    </Pressable>
  );
}

/** Top padding above the tab icon row. */
export const BOTTOM_TAB_BAR_PADDING_TOP = 8;
/** Active tab pill row height (`minHeight` on the peach chip). */
export const BOTTOM_TAB_BAR_ROW_HEIGHT = 52;
/** Minimum bottom padding when the safe-area inset is 0 (e.g. iPhone SE). */
export const BOTTOM_TAB_BAR_PADDING_BOTTOM_MIN = 8;

/** Total bottom tab bar height for the current safe-area inset. */
export function useBottomTabBarHeight(): number {
  const insets = useSafeAreaInsets();
  return (
    BOTTOM_TAB_BAR_PADDING_TOP +
    BOTTOM_TAB_BAR_ROW_HEIGHT +
    Math.max(insets.bottom, BOTTOM_TAB_BAR_PADDING_BOTTOM_MIN)
  );
}

/**
 * Shared bottom tab bar. Icons only, with a light peach pill behind the active tab.
 */
export function BottomTabBar({
  tabs,
  activeKey,
  onTabPress,
}: BottomTabBarProps): React.ReactElement {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#DCEBEE',
        paddingTop: BOTTOM_TAB_BAR_PADDING_TOP,
        paddingBottom: Math.max(insets.bottom, BOTTOM_TAB_BAR_PADDING_BOTTOM_MIN),
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {tabs.map((tab) => (
          <TabItem
            key={tab.key}
            label={tab.label}
            active={tab.key === activeKey}
            onPress={() => onTabPress(tab.key)}
          />
        ))}
      </View>
    </View>
  );
}
