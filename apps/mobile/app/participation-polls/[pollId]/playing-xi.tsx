import { useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlayingXiSelectionScreen } from '../../../src/components/dashboard/PlayingXiSelectionScreen';

export default function PlayingXiSelectionRoute(): React.ReactElement | null {
  const { pollId, edit } = useLocalSearchParams<{ pollId: string; edit?: string }>();
  if (!pollId) {
    return null;
  }
  const editMode = edit === '1' || edit === 'true';
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <PlayingXiSelectionScreen pollId={pollId} editMode={editMode} />
    </SafeAreaView>
  );
}
