import { type BroadcastHistoryEntry } from '@acc/types';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AnnouncementCard } from '../ui/AnnouncementCard';
import { Text } from '../ui/Text';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { ApiRequestError, listBroadcastHistory } from '@acc/api-client';

export interface BroadcastHistoryListProps {
  refreshKey?: number;
}

/**
 * View-only broadcast history — newest first, below the post form.
 * Renders as a column (not FlatList) so it can sit inside KeyboardAwareFormScrollView.
 */
export function BroadcastHistoryList({ refreshKey = 0 }: BroadcastHistoryListProps): React.ReactElement {
  const [entries, setEntries] = useState<BroadcastHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await listBroadcastHistory());
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load broadcast history.');
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  if (loading) {
    return (
      <View className="items-center justify-center px-4 py-8">
        <ActivityIndicator color={FIELD_ORANGE} />
      </View>
    );
  }

  if (error) {
    return (
      <View className="px-4 py-6">
        <Text className="font-sans text-sm text-primary">{error}</Text>
      </View>
    );
  }

  return (
    <View className="gap-4 overflow-visible px-4 pb-8 pt-4">
      <Text className="font-sans-bold text-xs uppercase tracking-wider text-on-surface-variant">
        Past broadcasts
      </Text>
      {entries.length === 0 ? (
        <Text className="py-8 font-sans text-sm text-on-surface-variant">
          No broadcasts posted yet.
        </Text>
      ) : (
        entries.map((entry) => (
          <AnnouncementCard
            key={entry.id}
            title={entry.postedByName}
            text={entry.text}
            imageUrl={entry.imageUrl}
            status={entry.status}
          />
        ))
      )}
    </View>
  );
}
