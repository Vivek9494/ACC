import {
  BallType,
  MatchCardDisplayState,
  type BallType as BallTypeValue,
  filterMyMatchesByBallType,
  filterMyMatchesByTournament,
  myMatchTournamentOptionsForBallType,
  type MyMatchListItem,
} from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
} from 'react-native';

import { ApiRequestError, getMyMatches } from '@acc/api-client';
import { useAuth } from '../../lib/auth-context';
import { canCreateTournamentRole } from '../../lib/can-create-tournament';
import { subscribeMatchDataInvalidation } from '../../lib/match-data-invalidation';
import { roleTournamentsListHref } from '../../lib/tournament-detail-route';
import { EmptyState, FIELD_ORANGE } from '@acc/ui';
import { EMPTY_MATCHES_ILLUSTRATION } from '../ui/empty-state-illustrations';
import { ErrorState } from '../ui/ErrorState';
import { ScreenHeader } from '../ui/ScreenHeader';
import { Select } from '../ui/Select';
import { MyMatchCard } from './MyMatchCard';
import { MyMatchesBallTypeTabs } from './MyMatchesBallTypeTabs';

/** Shared My Matches list — fixtures where the user is in the posted Playing 11. */
export function MyMatchesScreen(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const loadedRef = useRef(false);
  const requestIdRef = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [ballTypes, setBallTypes] = useState<BallTypeValue[]>([]);
  const [matches, setMatches] = useState<Awaited<ReturnType<typeof getMyMatches>>['matches']>([]);
  const [tournaments, setTournaments] = useState<
    Awaited<ReturnType<typeof getMyMatches>>['tournaments']
  >([]);
  const [activeBallType, setActiveBallType] = useState<BallTypeValue>(BallType.Leather);
  const [tournamentFilter, setTournamentFilter] = useState<string | null>(null);

  const canBrowseTournaments = canCreateTournamentRole(user);
  const tournamentsHref = roleTournamentsListHref(user);

  const load = useCallback(async (options?: { refresh?: boolean; silent?: boolean }) => {
    const requestId = ++requestIdRef.current;

    if (options?.refresh) {
      setRefreshing(true);
    } else if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getMyMatches();
      if (requestIdRef.current !== requestId) {
        return;
      }
      setBallTypes(data.ballTypes);
      setMatches(data.matches);
      setTournaments(data.tournaments);
      setActiveBallType((prev) => {
        if (data.ballTypes.includes(prev)) {
          return prev;
        }
        return data.ballTypes[0] ?? BallType.Leather;
      });
    } catch (err) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setError(err instanceof ApiRequestError ? err.message : 'Could not load your matches.');
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
        setRefreshing(false);
        loadedRef.current = true;
        setLoaded(true);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load({ silent: loadedRef.current });
      return () => {
        setRefreshing(false);
      };
    }, [load]),
  );

  useEffect(() => subscribeMatchDataInvalidation(() => void load({ silent: true })), [load]);

  const showBallTypeTabs = ballTypes.length > 1;

  const tournamentOptions = useMemo(() => {
    const scoped = myMatchTournamentOptionsForBallType(tournaments, activeBallType);
    return [
      { value: 'all', label: 'All Tournaments' },
      ...scoped.map((tournament) => ({ value: tournament.id, label: tournament.name })),
    ];
  }, [tournaments, activeBallType]);

  const visibleMatches = useMemo(() => {
    const byBall = filterMyMatchesByBallType(matches, activeBallType);
    return filterMyMatchesByTournament(byBall, tournamentFilter);
  }, [matches, activeBallType, tournamentFilter]);

  useEffect(() => {
    setTournamentFilter(null);
  }, [activeBallType]);

  function openMatchDetail(matchId: string): void {
    router.push(`/matches/${matchId}`);
  }

  function openMatchLive(matchId: string): void {
    router.push(`/matches/${matchId}/live`);
  }

  function openMatchScorecard(matchId: string): void {
    router.push(`/matches/${matchId}/scorecard`);
  }

  function openMatch(match: MyMatchListItem): void {
    if (match.displayState === MatchCardDisplayState.Live) {
      openMatchLive(match.id);
      return;
    }
    if (
      match.displayState === MatchCardDisplayState.Completed ||
      match.displayState === MatchCardDisplayState.Cancelled
    ) {
      openMatchScorecard(match.id);
      return;
    }
    openMatchDetail(match.id);
  }

  function browseTournaments(): void {
    if (tournamentsHref) {
      router.push(tournamentsHref);
    }
  }

  if (loading && !loaded) {
    return (
      <View className="flex-1 bg-background">
        <ScreenHeader showBack={false} title="My Matches" titlePlacement="inline" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      </View>
    );
  }

  const showBrowseButton = canBrowseTournaments && tournamentsHref != null;

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader showBack={false} title="My Matches" titlePlacement="inline" />
      <View className="gap-4 px-4 pt-2">
        {matches.length > 0 || showBallTypeTabs ? (
          <View className="flex-row items-center justify-end gap-3">
            {matches.length > 0 ? (
              <Select
                placeholder="All Tournaments"
                value={tournamentFilter ?? 'all'}
                options={tournamentOptions}
                onChange={(value) => setTournamentFilter(value === 'all' ? null : value)}
                containerClassName="min-w-0 flex-1"
              />
            ) : null}
            {showBallTypeTabs ? (
              <View className="h-[52px] shrink-0 justify-center">
                <MyMatchesBallTypeTabs
                  ballTypes={ballTypes}
                  selected={activeBallType}
                  onSelect={setActiveBallType}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {error ? (
          <ErrorState message={error} onRetry={() => void load({ refresh: true })} />
        ) : null}
      </View>
      <FlatList
        className="flex-1"
        contentContainerClassName="gap-3 px-4 pb-8 pt-3"
        data={visibleMatches}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <MyMatchCard
            match={item}
            onPress={() => openMatch(item)}
            onWatchLivePress={() => openMatchLive(item.id)}
            onScorecardPress={() => openMatchScorecard(item.id)}
          />
        )}
        ListEmptyComponent={
          matches.length === 0 ? (
            <EmptyState
              image={EMPTY_MATCHES_ILLUSTRATION}
              title="No matches yet"
              description="Matches from your tournaments will appear here once they're scheduled."
              actionLabel={showBrowseButton ? 'Browse Tournaments' : undefined}
              onAction={showBrowseButton ? browseTournaments : undefined}
              actionVariant="secondary"
            />
          ) : (
            <EmptyState
              image={EMPTY_MATCHES_ILLUSTRATION}
              title="No matches in this filter"
              description="Try another tournament or ball type."
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load({ refresh: true })}
            tintColor={FIELD_ORANGE}
          />
        }
      />
    </View>
  );
}
