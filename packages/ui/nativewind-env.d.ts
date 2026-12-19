/// <reference types="nativewind/types" />
/// <reference types="react-native-css-interop/types" />

import 'react-native';

// react-native-web style the apps get from `expo/types`; packages don't depend on expo.
declare module 'react-native' {
  interface ViewStyle {
    backgroundImage?: string;
  }
}
