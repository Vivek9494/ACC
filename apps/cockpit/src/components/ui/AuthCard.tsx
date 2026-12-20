import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';

import { hasAscObsBridge } from '../../lib/asc-broadcast-bridge';
import { KeyboardAwareFormScrollView } from './KeyboardAwareFormScrollView';

/** Centred auth card; inside ASC Broadcast it sits on the shell's `.match-view` background. */
export function AuthCard({ children }: { children: ReactNode }): ReactElement {
  return (
    <View className={`flex-1 ${hasAscObsBridge() ? 'bg-[#f7f2eb]' : 'bg-background'}`}>
      <KeyboardAwareFormScrollView contentContainerClassName="flex-grow items-center justify-center px-4 py-8">
        <View
          className="w-full max-w-[420px] rounded-control border border-[#e0d5cb] bg-white px-7 pb-7 pt-8"
          style={{ boxShadow: '0 18px 40px rgba(28, 20, 16, 0.08)' }}
        >
          {children}
        </View>
      </KeyboardAwareFormScrollView>
    </View>
  );
}
