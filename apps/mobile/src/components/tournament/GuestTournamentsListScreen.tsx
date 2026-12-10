import {
  formatTournamentScopeLineTruncated,
  groupTournamentBrowseEntries,
  TOURNAMENT_BROWSE_SECTION_LABELS,
  TOURNAMENT_BROWSE_SECTION_ORDER,
  type TournamentBrowseEntry,
  type TournamentBrowseSectionKey,
  type TournamentSummary,
} from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, SectionList, View } from 'react-native';

import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { KeyboardAwareFormContainer } from '../ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Text } from '../ui/Text';
import { TextInput } from '../ui/TextInput';
import { TournamentDashboardCard } from '../ui/TournamentDashboardCard';
import { FIELD_ORANGE } from '../ui/fieldStyles';
import { ApiRequestError, listPublicTournaments } from '../../lib/api';

const EMPTY_PERMISSIONS = {
  canEdit: false,
  canDelete: false,
  canManageCenterPlayers: false,
} as const;

function toBrowseEntries(tournaments: TournamentSummary[]): TournamentBrowseEntry[] {
  return tournaments.map((tournament) => ({
    tournament,
    cancelled: false,
    permissions: EMPTY_PERMISSIONS,
  }));
}

function filterTournamentBrowseEntries(
  entries: readonly TournamentBrowseEntry[],
  query: string,
): TournamentBrowseEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...entries];
  }
  return entries.filter(({ tournament }) => {
    if (tournament.name.toLowerCase().includes(normalized)) {
      return true;
    }
    const scopeLine = formatTournamentScopeLineTruncated(tournament.scopeDisplay);
    return scopeLine?.toLowerCase().includes(normalized) ?? false;
  });
}

/** Guest Tournaments tab — public list, search, grouped sections. */
export function GuestTournamentsListScreen(): React.ReactElement {
  const router = useRouter();
  const [entries, setEntries] = useState<TournamentBrowseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const filteredEntries = useMemo(
    () => filterTournamentBrowseEntries(entries, search),
    [entries, search],
  );
  const sections = useMemo(() => groupTournamentBrowseEntries(filteredEntries), [filteredEntries]);
  const visibleSections = useMemo(
    () =>
      TOURNAMENT_BROWSE_SECTION_ORDER.filter(
        (key: TournamentBrowseSectionKey) => sections[key].length > 0,
      ),
    [sections],
  );
  const isEmpty = visibleSections.length === 0;
  const hasSearchQuery = search.trim().length > 0;
  const browseSections = useMemo(
    () =>
      visibleSections.map((key) => ({
        key,
        title: TOURNAMENT_BROWSE_SECTION_LABELS[key],
        data: sections[key],
      })),
    [sections, visibleSections],
  );

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    listPublicTournaments()
      .then((list) => {
        if (!cancelled) {
          setEntries(toBrowseEntries(list));
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiRequestError ? err.message : 'Could not load tournaments.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(
    useCallback(() => load(), [load]),
  );

  return (
    <>
      <ScreenHeader showBack={false} title="Tournaments" />
      <KeyboardAwareFormContainer>
      <View className="z-10 gap-3 bg-background px-4 pb-4">
        <TextInput
          placeholder="Search tournaments…"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          containerClassName="mb-0"
        />
      </View>
      {loading ? (
        <View className="flex-1 items-center justify-center py-12">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : error ? (
        <View className="px-4">
          <ErrorState message={error} onRetry={() => void load()} />
        </View>
      ) : isEmpty ? (
        <View className="px-4">
          <EmptyState
            title={hasSearchQuery ? 'No tournaments match your search.' : 'No tournaments yet.'}
          />
        </View>
      ) : (
        <SectionList
          className="flex-1"
          contentContainerClassName="px-4 pb-8"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled={false}
          sections={browseSections}
          keyExtractor={(item) => item.tournament.id}
          renderSectionHeader={({ section }) => (
            <Text
              className={`mb-3 font-sans-semibold text-sm uppercase tracking-wider text-on-surface-variant ${
                section.key === browseSections[0]?.key ? '' : 'mt-6'
              }`}
            >
              {section.title}
            </Text>
          )}
          renderItem={({ item: { tournament } }) => (
            <View className="mb-3">
              <TournamentDashboardCard
                tournament={tournament}
                onPress={() => router.push(`/tournaments/${tournament.id}`)}
              />
            </View>
          )}
        />
      )}
      </KeyboardAwareFormContainer>
    </>
  );
}
