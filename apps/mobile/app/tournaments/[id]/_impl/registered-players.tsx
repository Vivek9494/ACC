import { MaterialIcons } from '@expo/vector-icons';
import {
  BallType,
  canViewRegisteredPlayersStatusTabs,
  isRegisteredPlayersConfirmedOnlyViewer,
  compareVerifiedPlayersForSkillFilter,
  RegistrationStatus,
  VerifiedPlayerSkillFilter,
  type RegistrationSummary,
  type VerifiedRegisteredPlayerRow,
} from '@acc/types';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LeatherRegisteredPlayerListCard } from '../../../../src/components/tournament/LeatherRegisteredPlayerListCard';
import { RegisteredPlayerListCard } from '../../../../src/components/tournament/RegisteredPlayerListCard';
import { RegisteredPlayerRegistrationDetailsModal } from '../../../../src/components/tournament/RegisteredPlayerRegistrationDetailsModal';
import {
  RegisteredPlayerDetailsSheet,
  type RegisteredPlayerDetailsSheetHandle,
} from '../../../../src/components/tournament/RegisteredPlayerDetailsSheet';
import {
  RegisteredPlayerFiltersSheet,
  type RegisteredPlayerFiltersSheetHandle,
} from '../../../../src/components/tournament/RegisteredPlayerFiltersSheet';
import { SkillVideoPlayerModal } from '../../../../src/components/tournament/SkillVideoPlayerModal';
import {
  compareByRanking,
  DEFAULT_REGISTERED_PLAYER_FILTERS,
  RANK_BASIS,
  RankingSort,
  registeredPlayerFiltersAreDefault,
  type RegisteredPlayerSheetFilters,
} from '../../../../src/components/tournament/registered-player-filters';
import { Button, TextInput, Text, FIELD_MUTED, FIELD_ORANGE } from '@acc/ui';
import { CircularAddButton } from '../../../../src/components/ui/CircularAddButton';
import { ScreenHeader } from '../../../../src/components/ui/ScreenHeader';
import { KeyboardAwareFormContainer } from '../../../../src/components/ui/KeyboardAwareFormScrollView';
import { NavyPillTabBar } from '../../../../src/components/ui/NavyPillTabBar';
import { useSkillVideoPlayback } from '../../../../src/hooks/useSkillVideoPlayback';
import {
  ApiRequestError,
  getTournament,
  listLeatherRegisteredPlayers,
  listVerifiedRegisteredPlayers,
  setRegistrationFavourite,
} from '@acc/api-client';
import { showAppToast } from '../../../../src/lib/app-toast';
import { useAuth } from '../../../../src/lib/auth-context';
import {
  REGISTERED_PLAYERS_ORIGIN,
  takeRegisteredPlayerAdded,
} from '../../../../src/lib/registered-player-added';
import { tournamentSubpathHref } from '../../../../src/lib/tournament-detail-route';

type TennisStatusTab = 'waitlist' | 'confirmed' | 'declined';

const TENNIS_STATUS_TABS: readonly {
  value: TennisStatusTab;
  label: string;
}[] = [
  { value: 'waitlist', label: 'Waitlist' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'declined', label: 'Declined' },
];

const STATUS_TAB_LABELS: Record<RegistrationStatus, string> = {
  [RegistrationStatus.InWaitlist]: 'Waitlist',
  [RegistrationStatus.Confirmed]: 'Confirmed',
  [RegistrationStatus.Declined]: 'Declined',
};

const STATUS_TAB_BY_REGISTRATION_STATUS: Record<RegistrationStatus, TennisStatusTab> = {
  [RegistrationStatus.InWaitlist]: 'waitlist',
  [RegistrationStatus.Confirmed]: 'confirmed',
  [RegistrationStatus.Declined]: 'declined',
};

function matchesPlayerSearch(
  firstName: string,
  lastName: string,
  centerName: string,
  query: string,
): boolean {
  if (!query) {
    return true;
  }
  const name = `${firstName} ${lastName}`.toLowerCase();
  const center = centerName.toLowerCase();
  return name.includes(query) || center.includes(query);
}

/** Registered players — tennis (post-open) or leather (ACC squad-building). */
export default function VerifiedRegisteredPlayersScreen(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { id: tournamentId } = useLocalSearchParams<{ id: string }>();
  const [isLeather, setIsLeather] = useState(false);
  const [waitlist, setWaitlist] = useState<VerifiedRegisteredPlayerRow[]>([]);
  const [confirmed, setConfirmed] = useState<VerifiedRegisteredPlayerRow[]>([]);
  const [declined, setDeclined] = useState<VerifiedRegisteredPlayerRow[]>([]);
  const [leatherPlayers, setLeatherPlayers] = useState<RegistrationSummary[]>([]);
  const [registeredCount, setRegisteredCount] = useState(0);
  const [statusTab, setStatusTab] = useState<TennisStatusTab>(() =>
    canViewRegisteredPlayersStatusTabs(user) ? 'waitlist' : 'confirmed',
  );
  const [canFavourite, setCanFavourite] = useState(false);
  const [canLateRegister, setCanLateRegister] = useState(false);
  const [search, setSearch] = useState('');
  const [sheetFilters, setSheetFilters] = useState<RegisteredPlayerSheetFilters>(
    DEFAULT_REGISTERED_PLAYER_FILTERS,
  );
  const filtersSheetRef = useRef<RegisteredPlayerFiltersSheetHandle>(null);
  const detailsSheetRef = useRef<RegisteredPlayerDetailsSheetHandle>(null);
  const [detailsUserId, setDetailsUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingFavouriteUserId, setPendingFavouriteUserId] = useState<string | null>(null);
  const [detailsPlayer, setDetailsPlayer] = useState<RegistrationSummary | null>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const skillVideo = useSkillVideoPlayback(tournamentId);

  const showStatusTabs =
    canViewRegisteredPlayersStatusTabs(user) &&
    (tournamentId == null ||
      !isRegisteredPlayersConfirmedOnlyViewer(user, tournamentId));
  const filtersActive = !registeredPlayerFiltersAreDefault(sheetFilters);

  const registeredCenters = useMemo(() => {
    const byId = new Map<string, string>();
    for (const player of [...waitlist, ...confirmed, ...declined]) {
      if (player.centerId && player.centerName) {
        byId.set(player.centerId, player.centerName);
      }
    }
    return [...byId]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [waitlist, confirmed, declined]);

  const load = useCallback(async () => {
    if (!tournamentId) {
      setError('Tournament not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const tournament = await getTournament(tournamentId);
      const leather = tournament.ballType === BallType.Leather;
      setIsLeather(leather);

      if (leather) {
        const data = await listLeatherRegisteredPlayers(tournamentId);
        setLeatherPlayers(data.players);
        setRegisteredCount(data.totalCount);
        setWaitlist([]);
        setConfirmed([]);
        setDeclined([]);
        setCanFavourite(false);
        setCanLateRegister(data.canLateRegister);
      } else {
        const data = await listVerifiedRegisteredPlayers(tournamentId);
        setWaitlist(data.waitlist);
        setConfirmed(data.confirmed);
        setDeclined(data.declined);
        setLeatherPlayers([]);
        setRegisteredCount(
          data.waitlist.length + data.confirmed.length + data.declined.length,
        );
        setCanFavourite(data.canFavourite);
        setCanLateRegister(data.canLateRegister);
      }
      setError(null);
    } catch (err) {
      setWaitlist([]);
      setConfirmed([]);
      setDeclined([]);
      setLeatherPlayers([]);
      setRegisteredCount(0);
      setCanFavourite(false);
      setCanLateRegister(false);
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'You do not have permission to view registered players.',
      );
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      const added = tournamentId ? takeRegisteredPlayerAdded(tournamentId) : null;
      if (!added) {
        return;
      }
      if (showStatusTabs) {
        setStatusTab(STATUS_TAB_BY_REGISTRATION_STATUS[added.status]);
      }
      showAppToast(`${added.playerName} added`);
    }, [tournamentId, showStatusTabs]),
  );

  const tennisTabOptions = useMemo(
    () =>
      TENNIS_STATUS_TABS.map((tab) => {
        const count =
          tab.value === 'waitlist'
            ? waitlist.length
            : tab.value === 'confirmed'
              ? confirmed.length
              : declined.length;
        return {
          value: tab.value,
          label: tab.label,
          count,
        };
      }),
    [waitlist.length, confirmed.length, declined.length],
  );

  const activeTennisPlayers = useMemo(() => {
    if (!showStatusTabs || statusTab === 'confirmed') {
      return confirmed;
    }
    if (statusTab === 'waitlist') {
      return waitlist;
    }
    if (statusTab === 'declined') {
      return declined;
    }
    return confirmed;
  }, [showStatusTabs, statusTab, waitlist, confirmed, declined]);

  const filteredTennis = useMemo(() => {
    const q = search.trim().toLowerCase();
    const { centerId, basis, sort } = sheetFilters;
    const rows = activeTennisPlayers.filter(
      (player) =>
        (!centerId || player.centerId === centerId) &&
        matchesPlayerSearch(player.firstName, player.lastName, player.centerName, q),
    );

    if (sort !== RankingSort.Default) {
      return rows.sort((a, b) => compareByRanking(a, b, basis, sort));
    }
    if (!showStatusTabs || statusTab === 'confirmed') {
      return rows.sort((a, b) =>
        compareVerifiedPlayersForSkillFilter(a, b, VerifiedPlayerSkillFilter.All),
      );
    }
    return rows;
  }, [activeTennisPlayers, search, sheetFilters, showStatusTabs, statusTab]);

  const detailsPlayerRow = useMemo(
    () => activeTennisPlayers.find((player) => player.userId === detailsUserId) ?? null,
    [activeTennisPlayers, detailsUserId],
  );

  const filteredLeather = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return leatherPlayers;
    }
    return leatherPlayers.filter((player) =>
      matchesPlayerSearch(player.firstName, player.lastName, player.centerName, q),
    );
  }, [search, leatherPlayers]);

  function resetFilters(): void {
    setSheetFilters(DEFAULT_REGISTERED_PLAYER_FILTERS);
  }

  async function toggleFavourite(player: VerifiedRegisteredPlayerRow): Promise<void> {
    if (!tournamentId || !canFavourite || (showStatusTabs && statusTab !== 'confirmed')) {
      return;
    }
    const next = !player.isFavourited;
    setPendingFavouriteUserId(player.userId);
    setConfirmed((current) =>
      current.map((row) =>
        row.userId === player.userId ? { ...row, isFavourited: next } : row,
      ),
    );
    try {
      await setRegistrationFavourite(tournamentId, player.userId, next);
    } catch (err) {
      setConfirmed((current) =>
        current.map((row) =>
          row.userId === player.userId ? { ...row, isFavourited: player.isFavourited } : row,
        ),
      );
      Alert.alert(
        'Could not update favourite',
        err instanceof ApiRequestError ? err.message : 'Please try again.',
      );
    } finally {
      setPendingFavouriteUserId(null);
    }
  }

  function openPlayerStats(player: VerifiedRegisteredPlayerRow): void {
    if (!tournamentId) {
      return;
    }
    router.push(
      tournamentSubpathHref(user, tournamentId, 'player-stats/[userId]', {
        userId: player.userId,
      }),
    );
  }

  function openDetails(player: VerifiedRegisteredPlayerRow): void {
    setDetailsUserId(player.userId);
    detailsSheetRef.current?.present();
  }

  function openRegistrationDetails(player: RegistrationSummary): void {
    setDetailsPlayer(player);
    setDetailsVisible(true);
  }

  function closeRegistrationDetails(): void {
    setDetailsVisible(false);
    setDetailsPlayer(null);
  }

  function openLateRegister(): void {
    if (!tournamentId) {
      return;
    }
    router.push(
      tournamentSubpathHref(user, tournamentId, 'registrations/late-register', {
        from: REGISTERED_PLAYERS_ORIGIN,
      }),
    );
  }

  const emptyMessage =
    search.trim().length > 0
      ? 'No players match your search.'
      : isLeather
        ? 'No registered players yet.'
        : statusTab === 'waitlist'
          ? 'No players in the waitlist.'
          : statusTab === 'declined'
            ? 'No declined players.'
            : 'No confirmed players.';

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <ScreenHeader
        title={
          loading ? 'Registered Players' : `Registered Players (${registeredCount})`
        }
        onBack={() => router.back()}
      />
      <View className="flex-row items-center gap-3 px-4 pb-2">
        <View className="min-w-0 flex-1">
          <TextInput
            placeholder="Search by name or center…"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            containerClassName="mb-0"
            rightAccessory={
              !isLeather && !loading && !error ? (
                <Pressable
                  onPress={() => filtersSheetRef.current?.present()}
                  accessibilityRole="button"
                  accessibilityLabel={
                    filtersActive ? 'Filter players, filters active' : 'Filter players'
                  }
                  hitSlop={8}
                  className="h-9 w-9 items-center justify-center active:opacity-70"
                >
                  <MaterialIcons
                    name="filter-list"
                    size={22}
                    color={filtersActive ? FIELD_ORANGE : FIELD_MUTED}
                  />
                  {filtersActive ? (
                    <View
                      className="absolute right-1 top-1 h-2 w-2 rounded-full"
                      style={{ backgroundColor: FIELD_ORANGE }}
                    />
                  ) : null}
                </Pressable>
              ) : undefined
            }
          />
        </View>
        {canLateRegister ? (
          <CircularAddButton
            shape="square"
            accessibilityLabel="Add player"
            onPress={openLateRegister}
          />
        ) : null}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : null}

      {!loading && error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center font-sans text-base text-primary">{error}</Text>
        </View>
      ) : null}

      {!loading && !error ? (
        <KeyboardAwareFormContainer>
          {!isLeather && showStatusTabs ? (
            <View className="px-4 pb-2">
              <NavyPillTabBar
                options={tennisTabOptions}
                value={statusTab}
                onChange={setStatusTab}
                accessibilityLabel="Registration status"
              />
            </View>
          ) : null}
          {isLeather ? (
            <FlatList
              className="flex-1"
              contentContainerClassName="gap-4 px-4 pb-10"
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              data={filteredLeather}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <LeatherRegisteredPlayerListCard
                  player={item}
                  onPress={() => openRegistrationDetails(item)}
                />
              )}
              ListEmptyComponent={
                <Text className="py-16 text-center font-sans text-base text-on-surface-variant">
                  {emptyMessage}
                </Text>
              }
            />
          ) : (
            <FlatList
              className="flex-1"
              contentContainerClassName="gap-4 px-4 pb-10"
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              data={filteredTennis}
              extraData={pendingFavouriteUserId}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <RegisteredPlayerListCard
                  player={item}
                  highlightRatings={
                    sheetFilters.sort === RankingSort.Default
                      ? undefined
                      : RANK_BASIS[sheetFilters.basis].ratings
                  }
                  onPress={() => openDetails(item)}
                  accessibilityLabel={`View ${item.firstName} ${item.lastName}'s registration details`}
                  favouritePending={pendingFavouriteUserId === item.userId}
                  onToggleFavourite={
                    canFavourite && statusTab === 'confirmed'
                      ? () => void toggleFavourite(item)
                      : undefined
                  }
                  onViewVideo={() => skillVideo.openVideo(item)}
                />
              )}
              ListEmptyComponent={
                sheetFilters.centerId ? (
                  <View className="items-center gap-4 py-16">
                    <Text className="text-center font-sans text-base text-on-surface-variant">
                      No players match these filters
                    </Text>
                    <Button label="Reset filters" variant="tertiary" onPress={resetFilters} />
                  </View>
                ) : (
                  <Text className="py-16 text-center font-sans text-base text-on-surface-variant">
                    {emptyMessage}
                  </Text>
                )
              }
            />
          )}
        </KeyboardAwareFormContainer>
      ) : null}

      {!isLeather ? (
        <RegisteredPlayerDetailsSheet
          ref={detailsSheetRef}
          player={detailsPlayerRow}
          statusLabel={detailsPlayerRow ? STATUS_TAB_LABELS[detailsPlayerRow.status] : ''}
          onViewProfile={() => {
            if (detailsPlayerRow) openPlayerStats(detailsPlayerRow);
          }}
          favouritePending={pendingFavouriteUserId === detailsPlayerRow?.userId}
          onToggleFavourite={
            detailsPlayerRow && canFavourite && statusTab === 'confirmed'
              ? () => void toggleFavourite(detailsPlayerRow)
              : undefined
          }
          onViewVideo={detailsPlayerRow ? () => skillVideo.openVideo(detailsPlayerRow) : undefined}
        />
      ) : null}

      {!isLeather ? (
        <RegisteredPlayerFiltersSheet
          ref={filtersSheetRef}
          applied={sheetFilters}
          centers={registeredCenters}
          onApply={setSheetFilters}
        />
      ) : null}

      {!isLeather ? (
        <SkillVideoPlayerModal
          visible={skillVideo.visible}
          playerName={skillVideo.playerName}
          playback={skillVideo.playback}
          loading={skillVideo.loading}
          error={skillVideo.error}
          onRetry={skillVideo.retry}
          onClose={skillVideo.closeVideo}
        />
      ) : null}

      <RegisteredPlayerRegistrationDetailsModal
        visible={detailsVisible}
        player={detailsPlayer}
        onClose={closeRegistrationDetails}
      />
    </SafeAreaView>
  );
}
