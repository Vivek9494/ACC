import { Ionicons } from '@expo/vector-icons';
import {
  type TournamentDetail,
  type RegistrationDetail,
  type MatchListSortPreference,
  canShowTournamentFeesTracker,
  canShowRegistrationVerificationQueue,
  BallType,
  DEFAULT_MATCH_LIST_SORT,
  TOURNAMENT_SCORER_COUNT,
  UserRole,
  formatTournamentFeeCad,
} from '@acc/types';
import { Redirect, useLocalSearchParams, usePathname, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { buildTournamentMenuActions } from '../../src/components/dashboard/buildTournamentMenuActions';
import { TournamentDetailTabBar } from '../../src/components/tournament/TournamentDetailTabBar';
import { BallTypeIcon } from '../../src/components/ui/BallTypeIcon';
import { Button } from '../../src/components/ui/Button';
import {
  TournamentDetailInfoRow,
  TournamentDetailSectionCard,
} from '../../src/components/ui/TournamentDetailSectionCard';
import { OverflowMenu } from '../../src/components/ui/OverflowMenu';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { Text } from '../../src/components/ui/Text';
import { TournamentPosterBanner } from '../../src/components/ui/TournamentPosterBanner';
import { StatusPill } from '../../src/components/ui/StatusPill';
import { TournamentVenueCardContent } from '../../src/components/ui/TournamentVenueCard';
import { FIELD_ORANGE } from '../../src/components/ui/fieldStyles';
import { ApiRequestError, getMyRegistration, getRegistrationVerificationQueue, getTournament, isSessionExpiredError } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth-context';
import { mediaUrlStorageKey } from '../../src/lib/media-url';
import {
  formatRegistrationOpensLabel,
  formatTournamentCalendarDate,
  formatTournamentDateTimeLabel,
  formatTournamentLeatherSpanLabel,
  formatTournamentMatchDay,
  sortTournamentDates,
  tournamentStatusPill,
} from '../../src/lib/tournament-display';
import { TournamentGroupsTab } from '../../src/components/tournament/TournamentGroupsTab';
import { TournamentDetailActionButtonGrid } from '../../src/components/tournament/TournamentDetailActionButtonGrid';
import { TournamentLeaderboardTab } from '../../src/components/tournament/TournamentLeaderboardTab';
import { TournamentStatsTab } from '../../src/components/tournament/TournamentStatsTab';
import { TournamentMatchesTab } from '../../src/components/tournament/TournamentMatchesTab';
import { TournamentPointsTableTab } from '../../src/components/tournament/TournamentPointsTableTab';
import { TournamentTeamsTab } from '../../src/components/tournament/TournamentTeamsTab';
import {
  buildTournamentDetailTabs,
  parseTournamentDetailTab,
  TOURNAMENT_DETAIL_TAB,
  TOURNAMENT_DETAIL_TABS,
  type TournamentDetailTab,
} from '../../src/lib/tournament-detail-tabs';
import { resolveRegistrationCta } from '../../src/lib/tournament-registration-cta';
import {
  isRoleScopedTournamentPath,
  isRootTournamentDetailPath,
  resolveRoleTabBarRoot,
  roleTournamentsListHref,
  tournamentDetailHref,
  tournamentSubpathHref,
} from '../../src/lib/tournament-detail-route';

function TournamentRegistrationFeeRows({
  tournament,
}: {
  tournament: TournamentDetail;
}): React.ReactElement | null {
  if (tournament.ballType === BallType.Leather) {
    const fullLabel = formatTournamentFeeCad(tournament.feeFullTime);
    const partLabel = formatTournamentFeeCad(tournament.feePartTime);
    if (!fullLabel && !partLabel) {
      return null;
    }
    return (
      <>
        {fullLabel ? (
          <TournamentDetailInfoRow label="Full-time Player Fees" value={fullLabel} />
        ) : null}
        {partLabel ? (
          <TournamentDetailInfoRow label="Part-time Player Fees" value={partLabel} />
        ) : null}
      </>
    );
  }

  const feeLabel = formatTournamentFeeCad(tournament.feeFullTime);
  return feeLabel ? <TournamentDetailInfoRow label="Tournament Fees" value={feeLabel} /> : null;
}

export default function TournamentDetailScreen(): React.ReactElement {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { user, status } = useAuth();

  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Authenticated 404 — cross-province or missing; show friendly empty state. */
  const [unavailable, setUnavailable] = useState(false);
  const [tab, setTab] = useState<TournamentDetailTab>('Details');
  const [myRegistration, setMyRegistration] = useState<RegistrationDetail | null>(null);
  const [registrationChecked, setRegistrationChecked] = useState(false);
  const [verifyActionCount, setVerifyActionCount] = useState(0);
  const [verifyCanManage, setVerifyCanManage] = useState(false);
  const [verifyQueueChecked, setVerifyQueueChecked] = useState(false);
  const [detailHeaderHeight, setDetailHeaderHeight] = useState(0);
  const [tabsStuck, setTabsStuck] = useState(false);
  /** Matches tab filter/sort — lifted so tab switches within this tournament keep them. */
  const [matchesTeamId, setMatchesTeamId] = useState<string | null>(null);
  const [matchesSort, setMatchesSort] = useState<MatchListSortPreference>({
    ...DEFAULT_MATCH_LIST_SORT,
  });
  const scrollRef = useRef<ScrollView>(null);

  /** Silent vs first load — must not put `tournament` in effect deps (re-fetch loop). */
  const hasLoadedRef = useRef(false);
  const loadedTournamentIdRef = useRef<string | null>(null);
  /** Keep `load` identity stable; read latest user inside the callback. */
  const userRef = useRef(user);
  userRef.current = user;

  const showVerifyPlayers =
    status === 'authenticated' &&
    tournament
      ? canShowRegistrationVerificationQueue(user, {
          ballType: tournament.ballType,
          hasRegistrationWindow: tournament.hasRegistrationWindow,
          displayStatus: tournament.displayStatus,
        })
      : false;
  const showFeesTracker =
    status === 'authenticated' && tournament ? canShowTournamentFeesTracker(user, tournament) : false;

  useEffect(() => {
    hasLoadedRef.current = false;
    loadedTournamentIdRef.current = null;
    setUnavailable(false);
    setMatchesTeamId(null);
    setMatchesSort({ ...DEFAULT_MATCH_LIST_SORT });
  }, [id]);

  const load = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true;

    if (!id) {
      // Silent refresh must not wipe a loaded detail if params briefly glitch.
      if (!silent) {
        setError('Tournament not found.');
        setUnavailable(false);
        setLoading(false);
      }
      return;
    }

    const tournamentId = Array.isArray(id) ? id[0] : id;
    if (!tournamentId) {
      if (!silent) {
        setError('Tournament not found.');
        setUnavailable(false);
        setLoading(false);
      }
      return;
    }

    // Wait for SecureStore → in-memory token hydration so Leather detail does not
    // briefly look like a guest ("Sign in to view this tournament").
    if (status === 'loading') {
      if (!silent) {
        setLoading(true);
      }
      return;
    }

    if (!silent) {
      setLoading(true);
    }
    if (!silent) {
      setError(null);
      setUnavailable(false);
    }
    const currentUser = userRef.current;
    try {
      let detail: TournamentDetail;
      try {
        detail = await getTournament(tournamentId);
      } catch (firstErr) {
        // One automatic retry for transient network / not-yet-ready races.
        const isAuthSignInPrompt =
          firstErr instanceof ApiRequestError &&
          firstErr.message === 'Sign in to view this tournament' &&
          status === 'authenticated';
        const isTransient =
          !(firstErr instanceof ApiRequestError) ||
          firstErr.status >= 500 ||
          isAuthSignInPrompt;
        if (!isTransient) {
          throw firstErr;
        }
        detail = await getTournament(tournamentId);
      }
      setUnavailable(false);
      setError(null);
      setTournament((previous) => {
        const prevKey = mediaUrlStorageKey(previous?.posterUrl);
        const nextKey = mediaUrlStorageKey(detail.posterUrl);
        if (previous?.posterUrl && detail.posterUrl && prevKey != null && prevKey === nextKey) {
          return { ...detail, posterUrl: previous.posterUrl };
        }
        return detail;
      });
      hasLoadedRef.current = true;
      loadedTournamentIdRef.current = tournamentId;

      const playerRegistrationPromise =
        status === 'authenticated'
          ? getMyRegistration(tournamentId).catch(() => null)
          : Promise.resolve(null);

      const verificationQueuePromise =
        status === 'authenticated' &&
        canShowRegistrationVerificationQueue(currentUser, {
          ballType: detail.ballType,
          hasRegistrationWindow: detail.hasRegistrationWindow,
          displayStatus: detail.displayStatus,
        })
          ? getRegistrationVerificationQueue(tournamentId).catch(() => null)
          : Promise.resolve(null);

      const [mine, verificationQueue] = await Promise.all([
        playerRegistrationPromise,
        verificationQueuePromise,
      ]);

      setMyRegistration(mine);
      setVerifyActionCount(verificationQueue?.actionCount ?? 0);
      setVerifyCanManage(verificationQueue?.canManage ?? false);
    } catch (err) {
      // Keep showing the last good detail when a background refresh fails (e.g. tab switch).
      if (silent && hasLoadedRef.current && loadedTournamentIdRef.current === tournamentId) {
        return;
      }
      setTournament(null);
      setMyRegistration(null);
      setVerifyActionCount(0);
      setVerifyCanManage(false);
      hasLoadedRef.current = false;
      loadedTournamentIdRef.current = null;
      if (isSessionExpiredError(err)) {
        setError(null);
        setUnavailable(false);
      } else if (
        err instanceof ApiRequestError &&
        err.status === 404 &&
        status === 'authenticated'
      ) {
        setUnavailable(true);
        setError(null);
      } else {
        setUnavailable(false);
        setError(err instanceof ApiRequestError ? err.message : 'Could not load tournament.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
      setRegistrationChecked(true);
      setVerifyQueueChecked(true);
    }
  }, [id, status]);

  const visibleTabs = useMemo(
    () =>
      tournament
        ? buildTournamentDetailTabs(tournament)
        : ([
            TOURNAMENT_DETAIL_TAB.Details,
            TOURNAMENT_DETAIL_TAB.TournamentMatches,
            TOURNAMENT_DETAIL_TAB.Teams,
            TOURNAMENT_DETAIL_TAB.PointsTable,
            TOURNAMENT_DETAIL_TAB.Leaderboard,
          ] as TournamentDetailTab[]),
    [tournament],
  );

  useEffect(() => {
    if (status === 'loading') {
      return;
    }
    void load();
  }, [load, status]);

  useEffect(() => {
    const raw = Array.isArray(tabParam) ? tabParam[0] : tabParam;
    if (raw) {
      setTab(parseTournamentDetailTab(raw, visibleTabs));
    }
  }, [tabParam, visibleTabs]);

  useEffect(() => {
    if (tournament && !visibleTabs.includes(tab)) {
      setTab('Details');
    }
  }, [tournament, tab, visibleTabs]);

  useFocusEffect(
    useCallback(() => {
      if (!id || status === 'loading') {
        return;
      }
      const tournamentId = Array.isArray(id) ? id[0] : id;
      const silent =
        hasLoadedRef.current && loadedTournamentIdRef.current === tournamentId;
      void load(silent ? { silent: true } : undefined);
    }, [id, load, status]),
  );

  useEffect(() => {
    const tournamentId = Array.isArray(id) ? id[0] : id;
    if (
      status === 'loading' ||
      (tab !== TOURNAMENT_DETAIL_TAB.TournamentMatches &&
        tab !== TOURNAMENT_DETAIL_TAB.Teams &&
        tab !== TOURNAMENT_DETAIL_TAB.Groups) ||
      !tournamentId ||
      !hasLoadedRef.current ||
      loadedTournamentIdRef.current !== tournamentId
    ) {
      return;
    }
    void load({ silent: true });
  }, [tab, id, load, status]);

  function selectTab(nextTab: TournamentDetailTab): void {
    setTab(nextTab);
    router.setParams({ tab: nextTab });
  }

  const registrationCta = useMemo(() => {
    if (!tournament || !registrationChecked) {
      return { kind: 'hidden' as const };
    }
    return resolveRegistrationCta({
      tournament,
      isAuthenticated: status === 'authenticated',
      userRole: user?.role,
      registrationStatus: myRegistration?.status ?? null,
      leatherRegistrationEligible: tournament.canRegisterForLeatherTournament,
      tennisRegistrationEligible: tournament.canRegisterForTennisTournament,
      formatOpensLabel: formatRegistrationOpensLabel,
    });
  }, [myRegistration?.status, registrationChecked, status, tournament, user?.role]);

  const pairedDetailActions = useMemo(() => {
    if (!tournament) {
      return [];
    }

    const gridButtonClass = 'w-full';
    const items: ReactElement[] = [];

    if (tournament.canUploadSkillVideo ?? tournament.canUploadPlayerVideo) {
      items.push(
        <Button
          key="upload-video"
          className={gridButtonClass}
          label={
            (tournament.hasSkillVideo ?? tournament.hasPlayerVideo)
              ? 'Replace Video'
              : 'Upload Video'
          }
          onPress={() => router.push(tournamentSubpathHref(user, tournament.id, 'upload-video'))}
        />,
      );
    }

    // During the manage window always show (Pending may be 0 while Verified/Declined
    // remain). VIEW_ONLY still uses actionCount (registered total) and hides at 0.
    if (showVerifyPlayers && verifyQueueChecked && (verifyCanManage || verifyActionCount > 0)) {
      items.push(
        <Button
          key="verify-players"
          className={gridButtonClass}
          label={
            verifyActionCount > 0
              ? `Verify Players (${verifyActionCount})`
              : 'Verify Players'
          }
          onPress={() =>
            router.push(tournamentSubpathHref(user, tournament.id, 'registrations/queue'))
          }
        />,
      );
    }

    if (showFeesTracker) {
      items.push(
        <Button
          key="fees-tracker"
          variant="secondary"
          className={gridButtonClass}
          label="Fees Tracker"
          onPress={() => router.push(tournamentSubpathHref(user, tournament.id, 'fees'))}
        />,
      );
    }

    if (tournament.canManageLeatherInvites) {
      items.push(
        <Button
          key="leather-invite"
          className={gridButtonClass}
          label="New Invite"
          onPress={() =>
            router.push(tournamentSubpathHref(user, tournament.id, 'leather-invites'))
          }
        />,
      );
    }

    if (tournament.canManageTournamentScorers) {
      items.push(
        <View key="assign-scorers" className="gap-1">
          <Button
            className={gridButtonClass}
            label={
              tournament.tournamentScorerCount > 0 ? 'Manage Scorers' : 'Assign Scorers'
            }
            onPress={() =>
              router.push(tournamentSubpathHref(user, tournament.id, 'assign-scorers'))
            }
          />
          {tournament.tournamentScorerCount > 0 ? (
            <Text className="text-center font-sans text-xs text-on-surface-variant">
              {tournament.tournamentScorerCount} of {TOURNAMENT_SCORER_COUNT} scorers assigned
            </Text>
          ) : null}
        </View>,
      );
    }

    if (tournament.canViewRegisteredPlayersList) {
      items.push(
        <Button
          key="registered-players"
          variant="secondary"
          className={gridButtonClass}
          label="Registered Players List"
          onPress={() =>
            router.push(tournamentSubpathHref(user, tournament.id, 'registered-players'))
          }
        />,
      );
    }

    if (tournament.canViewFavouritePlayers) {
      items.push(
        <Button
          key="favourite-players"
          className={gridButtonClass}
          label="Favourite Players"
          onPress={() =>
            router.push(tournamentSubpathHref(user, tournament.id, 'favourite-players'))
          }
        />,
      );
    }

    return items;
  }, [
    router,
    showFeesTracker,
    showVerifyPlayers,
    tournament,
    user,
    verifyActionCount,
    verifyCanManage,
    verifyQueueChecked,
  ]);

  const showRoleTabBar = isRoleScopedTournamentPath(pathname);

  const handleBack = useCallback(() => {
    if (isRoleScopedTournamentPath(pathname)) {
      const listHref = roleTournamentsListHref(user);
      if (listHref) {
        router.replace(listHref);
        return;
      }
    }
    router.back();
  }, [pathname, router, user]);

  const menuActions = useMemo(() => {
    if (!tournament?.canEdit) {
      return [];
    }
    // Detail payload exposes canEdit; server treats delete as the same EDIT_TOURNAMENT gate.
    return buildTournamentMenuActions(
      { canEdit: true, canDelete: true, canManageCenterPlayers: false },
      tournament.id,
      tournament.name,
      router,
      {
        user,
        onDeleted: () => {
          const listHref = roleTournamentsListHref(user) ?? '/tournaments';
          router.replace(listHref);
        },
      },
    );
  }, [router, tournament, user]);

  if (id && user && isRootTournamentDetailPath(pathname) && resolveRoleTabBarRoot(user)) {
    const rawTab = Array.isArray(tabParam) ? tabParam[0] : tabParam;
    const tab = rawTab ? parseTournamentDetailTab(rawTab, TOURNAMENT_DETAIL_TABS) : undefined;
    return <Redirect href={tournamentDetailHref(user, id, tab)} />;
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  if (unavailable) {
    const listHref = roleTournamentsListHref(user) ?? '/tournaments';
    return (
      <SafeAreaView className="flex-1 bg-background">
        <ScreenHeader onBack={handleBack} />
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <Text className="text-center text-4xl">🏏</Text>
          <Text className="text-center font-sans text-lg font-semibold text-on-surface">
            This tournament isn't available
          </Text>
          <Text className="text-center font-sans text-base text-on-surface-variant">
            It may belong to another province or no longer exist.
          </Text>
          <Button
            onPress={() => router.replace(listHref)}
            label="Back to Tournaments"
            className="mt-4 px-8"
          />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !tournament) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <ScreenHeader onBack={handleBack} />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center font-sans text-base text-on-surface-variant">
            {error ?? 'Tournament not found.'}
          </Text>
          <Button onPress={() => void load()} label="Retry" className="mt-4 px-8" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-1">
        <ScreenHeader onBack={handleBack} />

        <ScrollView
          ref={scrollRef}
          contentContainerClassName={showRoleTabBar ? 'pb-36' : 'pb-28'}
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={[1]}
          scrollEventThrottle={16}
          onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
            const y = event.nativeEvent.contentOffset.y;
            setTabsStuck(detailHeaderHeight > 0 && y >= detailHeaderHeight - 1);
          }}
        >
          <View
            onLayout={(event: LayoutChangeEvent) => {
              const next = event.nativeEvent.layout.height;
              setDetailHeaderHeight((prev) => (Math.abs(prev - next) < 0.5 ? prev : next));
            }}
          >
            <View className="px-4">
              <TournamentPosterBanner
                posterUrl={tournament.posterUrl}
                name={tournament.name}
                badge={<StatusPill {...tournamentStatusPill(tournament)} />}
              />
            </View>

            <View className="gap-2 px-4 pt-4">
              <View className="flex-row items-start gap-2">
                <Text
                  className="min-w-0 flex-1 font-sans-bold text-2xl text-on-surface"
                  numberOfLines={3}
                >
                  {tournament.name}
                </Text>
                <View className="mt-0.5 shrink-0 flex-row items-center gap-2">
                  <BallTypeIcon ballType={tournament.ballType} size={28} />
                  {menuActions.length > 0 ? (
                    <OverflowMenu
                      actions={menuActions}
                      accessibilityLabel="Tournament options"
                      iconColor={FIELD_ORANGE}
                    />
                  ) : null}
                </View>
              </View>
            </View>
          </View>

          <TournamentDetailTabBar
            tabs={visibleTabs}
            activeTab={tab}
            onTabPress={selectTab}
            stuck={tabsStuck}
          />

          <View className="gap-4 px-4 pt-0">
            {tab === 'Details' ? (
              <>
                {tournament.hasRegistrationWindow ? (
                  <TournamentDetailSectionCard
                    title="Registration Details"
                    icon={<Ionicons name="clipboard-outline" size={20} color={FIELD_ORANGE} />}
                  >
                    <TournamentDetailInfoRow
                      label="Open Date & Time"
                      value={formatTournamentDateTimeLabel(tournament.registrationOpenAt)}
                    />
                    <TournamentDetailInfoRow
                      label="Close Date & Time"
                      value={formatTournamentDateTimeLabel(tournament.registrationCloseAt)}
                    />
                    <TournamentRegistrationFeeRows tournament={tournament} />
                    {registrationCta.kind === 'status' ? (
                      <TournamentDetailInfoRow label="Status" value={registrationCta.label} />
                    ) : null}
                  </TournamentDetailSectionCard>
                ) : (
                  <TournamentDetailSectionCard
                    title="Registration Details"
                    icon={<Ionicons name="clipboard-outline" size={20} color={FIELD_ORANGE} />}
                  >
                    <Text className="font-sans text-base text-on-surface-variant">
                      No registration window set
                    </Text>
                    <TournamentRegistrationFeeRows tournament={tournament} />
                    {registrationCta.kind === 'status' ? (
                      <TournamentDetailInfoRow label="Status" value={registrationCta.label} />
                    ) : null}
                  </TournamentDetailSectionCard>
                )}

                {tournament.videoRequired &&
                tournament.videoUploadStartAt &&
                tournament.videoUploadEndDate ? (
                  <TournamentDetailSectionCard
                    title="Video Upload Details"
                    icon={<Ionicons name="videocam-outline" size={20} color={FIELD_ORANGE} />}
                  >
                    <TournamentDetailInfoRow
                      label="Upload Start Date & Time"
                      value={formatTournamentDateTimeLabel(tournament.videoUploadStartAt)}
                    />
                    <TournamentDetailInfoRow
                      label="Upload Close Date & Time"
                      value={formatTournamentDateTimeLabel(tournament.videoUploadEndDate)}
                    />
                  </TournamentDetailSectionCard>
                ) : null}

                <TournamentDetailSectionCard
                  title="Tournament Schedule"
                  icon={<Ionicons name="calendar-outline" size={20} color={FIELD_ORANGE} />}
                >
                  {tournament.auctionAt ? (
                    <TournamentDetailInfoRow
                      label="Auction Date"
                      value={formatTournamentCalendarDate(tournament.auctionAt)}
                    />
                  ) : null}
                  <View className="gap-1">
                    <Text className="font-sans text-sm text-on-surface-variant">
                      {tournament.ballType === BallType.Leather ? 'Tournament Span' : 'Match Days'}
                    </Text>
                    {tournament.ballType === BallType.Leather ? (
                      <Text className="font-sans-semibold text-base text-on-surface">
                        {formatTournamentLeatherSpanLabel(tournament.startAt, tournament.endAt)}
                      </Text>
                    ) : tournament.dates.length > 0 ? (
                      <View className="flex-row flex-wrap gap-2">
                        {sortTournamentDates(tournament.dates).map((date) => (
                          <View
                            key={date}
                            className="rounded-control border border-primary/20 bg-primary-50 px-3 py-1.5"
                          >
                            <Text className="font-sans-semibold text-sm text-secondary">
                              {formatTournamentMatchDay(date)}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text className="font-sans-semibold text-base text-on-surface">—</Text>
                    )}
                  </View>
                </TournamentDetailSectionCard>

                <TournamentDetailSectionCard
                  title="Venue"
                  icon={<Ionicons name="location-outline" size={20} color={FIELD_ORANGE} />}
                >
                  <TournamentVenueCardContent tournament={tournament} />
                </TournamentDetailSectionCard>

                {registrationCta.kind === 'active' ? (
                  <Button
                    onPress={() =>
                      router.push(tournamentSubpathHref(user, tournament.id, 'registrations/register'))
                    }
                    className="mt-2 w-full"
                    label={registrationCta.label}
                  />
                ) : null}
                {registrationCta.kind === 'disabled' ? (
                  <View className="mt-2 gap-1">
                    <Button
                      disabled
                      className="w-full opacity-60"
                      label={registrationCta.label}
                    />
                    <Text className="text-center font-sans text-sm text-on-surface-variant">
                      {registrationCta.reason}
                    </Text>
                  </View>
                ) : null}

                <TournamentDetailActionButtonGrid items={pairedDetailActions} />
              </>
            ) : null}

            {tab === TOURNAMENT_DETAIL_TAB.TournamentMatches && id ? (
              <TournamentMatchesTab
                tournamentId={id}
                active={tab === TOURNAMENT_DETAIL_TAB.TournamentMatches}
                teamCount={tournament.teamCount}
                ballType={tournament.ballType}
                groups={tournament.groups}
                tournamentType={tournament.type}
                canScheduleMatches={tournament.canScheduleMatches}
                canEdit={tournament.canEdit}
                matchSchedulingFormat={tournament.matchSchedulingFormat}
                hasKnockoutBracket={tournament.hasKnockoutBracket}
                canGenerateKnockout={tournament.canGenerateKnockout}
                tournamentName={tournament.name}
                endAt={tournament.endAt}
                timezone={tournament.timezone}
                displayStatus={tournament.displayStatus}
                teams={tournament.teams.map((team) => ({
                  id: team.id,
                  name: team.name,
                  logoUrl: team.logoUrl,
                }))}
                selectedTeamId={matchesTeamId}
                onSelectedTeamIdChange={setMatchesTeamId}
                sort={matchesSort}
                onSortChange={setMatchesSort}
                onScrollListToTop={() => {
                  scrollRef.current?.scrollTo({
                    y: Math.max(0, detailHeaderHeight),
                    animated: true,
                  });
                }}
                viewerRegistrationStatus={
                  registrationChecked ? (myRegistration?.status ?? null) : null
                }
              />
            ) : null}
            {tab === 'Teams' && id ? (
              <TournamentTeamsTab
                tournamentId={id}
                numberOfTeams={tournament.numberOfTeams}
                myTeamId={tournament.myTeamId}
                canCreateTeam={tournament.canEdit}
                onTeamsChanged={() => void load({ silent: true })}
                teams={tournament.teams.map((team) => ({
                  id: team.id,
                  tournamentId: tournament.id,
                  name: team.name,
                  logoUrl: team.logoUrl,
                  memberCount: team.memberCount,
                  groupId: team.groupId,
                  groupName: team.groupName,
                  hasMatches: team.hasMatches,
                }))}
              />
            ) : null}
            {tab === 'Groups' && id && tournament ? (
              <TournamentGroupsTab
                tournamentId={id}
                groups={tournament.groups}
                canManageGroups={tournament.canEdit}
                allTeams={tournament.teams.map((team) => ({
                  id: team.id,
                  tournamentId: id,
                  name: team.name,
                  logoUrl: team.logoUrl,
                  memberCount: team.memberCount,
                  groupId: team.groupId,
                  groupName: team.groupName,
                  hasMatches: team.hasMatches,
                }))}
                onGroupsChanged={() => load({ silent: true })}
              />
            ) : null}
            {tab === 'Points Table' && id && tournament ? (
              <TournamentPointsTableTab
                tournamentId={id}
                active={tab === 'Points Table'}
                matchSchedulingFormat={tournament.matchSchedulingFormat}
                groupCount={tournament.groupCount}
              />
            ) : null}
            {tab === TOURNAMENT_DETAIL_TAB.Stats && id ? (
              <TournamentStatsTab tournamentId={id} active={tab === TOURNAMENT_DETAIL_TAB.Stats} />
            ) : null}
            {tab === 'Leaderboard' && id ? (
              <TournamentLeaderboardTab tournamentId={id} active={tab === 'Leaderboard'} />
            ) : null}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
