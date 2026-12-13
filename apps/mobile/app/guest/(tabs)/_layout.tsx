import { Slot } from 'expo-router';
import { View } from 'react-native';

import { GuestProvinceHost } from '../../../src/components/guest/GuestProvinceHost';

export default function GuestTabsLayout(): React.ReactElement {
  return (
    <View className="flex-1 bg-background">
      <Slot />
      <GuestProvinceHost />
    </View>
  );
}
