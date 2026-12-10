import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { Text } from '../../../src/components/ui/Text';

export default function CenterSevakMessagesScreen(): React.ReactElement {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader showBack={false} title="Messages" />
      <Text className="px-4 font-sans text-sm text-on-surface-variant">Coming soon.</Text>
    </SafeAreaView>
  );
}
