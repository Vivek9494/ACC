import {
  buildMatchPlayingXiFinalizationStatus,
  BallType,
  canManageAdminUsers,
  canManageMatchStatus,
  canShowUpdateMatchStatusButton,
  canViewMatchTeamLogistics,
  canViewMatchScorerAssignCard,
  filterManualMatchStatusOptionsForUser,
  getManualMatchStatusOptions,
  isExternalOpponentMatch,
  isCaptainOrViceOfMatchTeam,
  isMatchStatusOrganizer,
  isMatchTeamMember,
  MATCH_STATUS_DISPLAY_LABELS,
  MatchSchedulingFormat,
  MatchState,
  canViewMatchPlayersPunchTimeButton,
  PLAYING_XI_SIZE,
  resolveMatchStatusDisplayKey,
  ScoringMode,
  shouldShowScorerCard,
  UserRole,
  type ManualMatchStatusTarget,
  type MatchDetail,
  type MatchSquadRole,
  type SquadPlayerView,
} from '@acc/types';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, ScrollView, View } from 'react-native';
import { Button, Text, FIELD_ORANGE } from '@acc/ui';
import { OverflowMenu } from '../../../src/components/ui/OverflowMenu';
import { SegmentedTabs } from '../../../src/components/ui/SegmentedTabs';
import { Select } from '../../../src/components/ui/Select';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { MomCardSurface } from '../../../src/components/ui/MomCardSurface';
import {
  HIGHLIGHT_CARD_SHELL_STYLE,
} from '../../../src/theme/surfaces';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MatchDetailsSection } from '../../../src/components/match/MatchDetailsSection';
import { MatchManOfMatchBlock } from '../../../src/components/match/MatchManOfMatchBlock';
import { MatchStatusCard } from '../../../src/components/match/MatchStatusCard';
import {
  MatchStatusSheet,
  type MatchStatusSheetHandle,
} from '../../../src/components/match/MatchStatusSheet';
import { MatchTennisScorerSection } from '../../../src/components/match/MatchTennisScorerSection';
import { Playing11ConfirmRow } from '../../../src/components/match/Playing11ConfirmRow';
import {
  ApiRequestError,
  assignScorer,
  getMatch,
  getPlayingXiConfirmFromPoll,
  getTournament,
  revokeScorer,
  updateManualMatchStatus,
} from '@acc/api-client';
import { useAuth } from '../../../src/lib/auth-context';
import { buildMatchMenuActions } from '../../../src/lib/build-match-menu-actions';
import { canManageUpcomingMatchSchedule } from '../../../src/lib/can-schedule-matches';
import { invalidateMatchData } from '../../../src/lib/match-data-invalidation';
import { useMatchScreenNavigation } from '../../../src/lib/match-screen-navigation';
import { canLockPlayingXiForTeam, canVerifyPlayingXiForMatch } from '../../../src/lib/team-lead-access';
import type { Href } from 'expo-router';

/** Post-match states where the scorecard result screen is the primary view. */
const POST_MATCH: MatchState[] = ['COMPLETED', 'NO_RESULT', 'SCORECARD_LOCKED'];
const LOCKABLE: MatchState[] = ['SCHEDULED', 'PLAYING_XI_LOCKED', 'TOSS_COMPLETED', 'DELAYED'];

const ROLE_LABELS: Record<MatchSquadRole, string> = {
  PLAYING_XI: 'Playing 11',
  SUBSTITUTE: 'Substitute',
  IMPACT_CANDIDATE: 'Impact',
};

/** Squad display order: Playing 11 first, Impact next, Substitutes last. */
const ROLE_DISPLAY_ORDER: Record<MatchSquadRole, number> = {
  PLAYING_XI: 0,
  IMPACT_CANDIDATE: 1,
  SUBSTITUTE: 2,
};

/** Playing 11 before substitutes, preserving original order within a role. */
function orderSquadPlayers(players: SquadPlayerView[]): SquadPlayerView[] {
  return players
    .map((player, index) => ({ player, index }))
    .sort((a, b) => {
      const roleDelta = ROLE_DISPLAY_ORDER[a.player.role] - ROLE_DISPLAY_ORDER[b.player.role];
      return roleDelta !== 0 ? roleDelta : a.index - b.index;
    })
    .map(({ player }) => player);
}

export default function MatchDetailScreen(): React.ReactElement {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { goToMatchScreen, backFromMatchScreen } = useMatchScreenNavigation();
  const router = useRouter();
  const { user } = useAuth();

  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [assignScorerUserId, setAssignScorerUserId] = useState<string | null>(null);
  const [xiTab, setXiTab] = useState<string | null>(null);
  const statusSheetRef = useRef<MatchStatusSheetHandle>(null);
  const xiListFade = useRef(new Animated.Value(1)).current;

  const load = useCallback(async () => {
    if (!matchId) return;
    try {
      setMatch(await getMatch(matchId));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load match.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const isAssignedScorer = useMemo(() => {
    if (!match || !user) {
      return false;
    }
    return match.activeScorers.some((scorer) => scorer.userId === user.id);
  }, [match, user]);

  const showUpdateMatchStatus = useMemo(() => {
    if (!match) {
      return false;
    }
    return canShowUpdateMatchStatusButton({
      state: match.state,
      user,
      tournamentCreatedByUserId: match.tournamentCreatedByUserId,
      isAssignedScorer,
      match,
    });
  }, [isAssignedScorer, match, user]);

  const tournamentId = match?.tournamentId;
  const userId = user?.id;
  const [viewerTeam, setViewerTeam] = useState<{ tournamentId: string; teamId: string | null } | null>(
    null,
  );
  useEffect(() => {
    if (!tournamentId || !userId) {
      return;
    }
    let cancelled = false;
    getTournament(tournamentId).then(
      (tournament) => {
        if (!cancelled) {
          setViewerTeam({ tournamentId, teamId: tournament.myTeamId });
        }
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [tournamentId, userId]);

  const showTeamLogistics =
    match != null &&
    canViewMatchTeamLogistics(user, {
      isOrganizer: isMatchStatusOrganizer(user, match.tournamentCreatedByUserId),
      isMatchTeamMember: isMatchTeamMember(
        user,
        viewerTeam?.tournamentId === match.tournamentId ? viewerTeam.teamId : null,
        match,
      ),
    });

  const showMatchStatusCard =
    match != null &&
    canManageMatchStatus(user, match.tournamentCreatedByUserId, isAssignedScorer, match);

  const statusSheetOptions = useMemo(() => {
    if (!match) {
      return [];
    }
    return filterManualMatchStatusOptionsForUser(
      getManualMatchStatusOptions(match.state),
      user,
      match.tournamentCreatedByUserId,
      isAssignedScorer,
      match,
    );
  }, [isAssignedScorer, match, user]);

  const EXTERNAL_XI_TAB = '__external__';
  const xiTabOptions = useMemo(() => {
    if (!match) {
      return [] as { value: string; label: string }[];
    }
    const externalOpponent = isExternalOpponentMatch(match);
    return [
      ...match.squads.map((squad) => ({
        value: squad.teamId,
        label: squad.teamName,
      })),
      ...(externalOpponent && match.externalPlayers.length > 0
        ? [
            {
              value: EXTERNAL_XI_TAB,
              label: match.externalOpponentName ?? 'Opponent',
            },
          ]
        : []),
    ];
  }, [match]);

  const activeXiTab =
    xiTab != null && xiTabOptions.some((tab) => tab.value === xiTab)
      ? xiTab
      : (xiTabOptions[0]?.value ?? null);

  useEffect(() => {
    if (activeXiTab == null) {
      return;
    }
    xiListFade.setValue(0);
    Animated.timing(xiListFade, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [activeXiTab, xiListFade]);

  async function run(action: () => Promise<MatchDetail>): Promise<void> {
    setWorking(true);
    try {
      setMatch(await action());
      setError(null);
      invalidateMatchData();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Action failed.');
    } finally {
      setWorking(false);
    }
  }

  async function handleManualStatusUpdate(input: {
    status: ManualMatchStatusTarget;
    reason?: string;
  }): Promise<void> {
    setWorking(true);
    try {
      const updated = await updateManualMatchStatus(match!.id, {
        status: input.status,
        reason: input.reason,
      });
      setMatch(updated);
      setError(null);
      invalidateMatchData();
      const label = MATCH_STATUS_DISPLAY_LABELS[resolveMatchStatusDisplayKey(updated.state)];
      if (input.status === MatchState.Live) {
        Alert.alert('Match resumed');
      } else {
        Alert.alert('Match status updated', `Match status updated to ${label}`);
      }
    } catch (err) {
      throw new Error(err instanceof ApiRequestError ? err.message : 'Could not update match status.');
    } finally {
      setWorking(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  if (error && !match) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top']}>
        <ScreenHeader />
        <View className="flex-1 justify-center px-6">
          <Text className="font-sans text-base text-on-surface-variant">{error}</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!match) return <View />;

  const currentMatch = match;
  const state = currentMatch.state;
  const systemTeams: { id: string; name: string; logoUrl: string | null }[] = [];
  if (match.homeTeamId) {
    systemTeams.push({
      id: match.homeTeamId,
      name: match.homeTeamName ?? 'Home',
      logoUrl: match.homeTeamLogoUrl ?? null,
    });
  }
  if (match.awayTeamId) {
    systemTeams.push({
      id: match.awayTeamId,
      name: match.awayTeamName ?? 'Away',
      logoUrl: match.awayTeamLogoUrl ?? null,
    });
  }

  const scorerCanVerify = canVerifyPlayingXiForMatch(user, match);
  const externalOpponent = isExternalOpponentMatch(match);
  const xiFinalization = buildMatchPlayingXiFinalizationStatus({
    homeTeamId: match.homeTeamId,
    awayTeamId: match.awayTeamId,
    homeTeamName: match.homeTeamName ?? 'Home',
    awayTeamName: match.awayTeamName ?? match.externalOpponentName ?? 'Away',
    squads: match.squads,
    externalOpponentPlayerCount: externalOpponent ? match.externalPlayers.length : undefined,
  });
  const selectablePlayingXiTeams = systemTeams.filter(
    (team) =>
      canLockPlayingXiForTeam(user, match.tournamentId, team.id) ||
      scorerCanVerify,
  );

  const lockedUserIds = new Set(match.squads.flatMap((s) => s.players.map((p) => p.userId)));
  const activeScorerIds = new Set(match.activeScorers.map((s) => s.userId));
  const candidates: SquadPlayerView[] = match.squads.flatMap((s) =>
    s.players.filter((p) => p.role === 'PLAYING_XI' || p.role === 'SUBSTITUTE'),
  );
  const assignScorerOptions = (() => {
    const seen = new Set<string>();
    return candidates
      .filter((player) => !activeScorerIds.has(player.userId))
      .filter((player) => {
        if (seen.has(player.userId)) return false;
        seen.add(player.userId);
        return true;
      })
      .map((player) => ({
        value: player.userId,
        label: `${player.firstName} ${player.lastName}`,
      }));
  })();

  const scoreViewAction = (() => {
    if (state === 'LIVE' || state === 'RAIN_INTERRUPTED') {
      return { label: 'View Live Score', screen: 'live' as const };
    }
    if (POST_MATCH.includes(state)) {
      return { label: 'Scorecard', screen: 'scorecard' as const };
    }
    return null;
  })();

  const canContinueScoring =
    isAssignedScorer &&
    (state === 'LIVE' || state === 'RAIN_INTERRUPTED') &&
    match.scoringMode !== ScoringMode.ScorecardOnly;

  const canEnterScorecardOnly =
    user?.role === UserRole.Admin &&
    match.scoringMode === ScoringMode.ScorecardOnly &&
    state !== MatchState.ScorecardLocked &&
    state !== MatchState.Completed;

  const showPunchTime = canViewMatchPlayersPunchTimeButton(user, match);
  const showScorerCard =
    shouldShowScorerCard(match.state) && canViewMatchScorerAssignCard(user, match);
  const primaryActionCount =
    (scoreViewAction ? 1 : 0) +
    (canContinueScoring ? 1 : 0) +
    (canEnterScorecardOnly ? 1 : 0);
  const punchAndScoreSideBySide = primaryActionCount === 2;

  function resolvePlayingXiRoute(team: { id: string; name: string }): string {
    if (
      scorerCanVerify &&
      !canLockPlayingXiForTeam(user, currentMatch.tournamentId, team.id)
    ) {
      return `/matches/${currentMatch.id}/verify-playing-xi?teamId=${team.id}&teamName=${encodeURIComponent(team.name)}`;
    }
    return `/matches/${currentMatch.id}/playing-xi?teamId=${team.id}&teamName=${encodeURIComponent(team.name)}`;
  }

  async function openPlayingXiForTeam(team: { id: string; name: string }): Promise<void> {
    if (currentMatch.ballType === BallType.Leather) {
      try {
        setWorking(true);
        const view = await getPlayingXiConfirmFromPoll(currentMatch.id, team.id);
        const confirmed = view.isFinalized || view.savedPlayingXiIds.length > 0;
        router.push(
          (confirmed
            ? `/participation-polls/${view.pollId}/confirmed-players`
            : `/participation-polls/${view.pollId}/playing-xi`) as Href,
        );
      } catch (err) {
        Alert.alert(
          'Playing 11',
          err instanceof ApiRequestError ? err.message : 'Could not open Playing 11.',
        );
      } finally {
        setWorking(false);
      }
      return;
    }
    router.push(resolvePlayingXiRoute(team) as Href);
  }

  const selectedSquad =
    activeXiTab && activeXiTab !== EXTERNAL_XI_TAB
      ? (match.squads.find((squad) => squad.teamId === activeXiTab) ?? null)
      : null;
  const showExternalXiList = activeXiTab === EXTERNAL_XI_TAB;

  const matchMenuActions = buildMatchMenuActions(
    match,
    match.tournamentId,
    MatchSchedulingFormat.Manual,
    router,
    {
      canManage: canManageUpcomingMatchSchedule(user),
      canCaptainManageScheduled: isCaptainOrViceOfMatchTeam(user, match),
      user,
      onDeleted: () => {
        invalidateMatchData();
        router.back();
      },
    },
  );

  const matchTitle = `${match.homeTeamName ?? 'TBD'} vs ${
    match.awayTeamName ?? match.externalOpponentName ?? 'TBD'
  }`;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        onBack={() => backFromMatchScreen(match.tournamentId)}
        title={matchTitle}
        subtitle={match.matchCode ?? undefined}
        titleNumberOfLines={2}
        titleTrailing={
          matchMenuActions.length > 0 ? (
            <OverflowMenu
              actions={matchMenuActions}
              iconColor={FIELD_ORANGE}
              triggerVariant="plain"
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerClassName="gap-4 px-4 pb-6 pt-2">
        <MatchDetailsSection
          match={match}
          showMatchId={user != null && canManageAdminUsers(user.role)}
          showTeamLogistics={showTeamLogistics}
        />

        {error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : null}

        {scoreViewAction || canContinueScoring || canEnterScorecardOnly ? (
          <View className={punchAndScoreSideBySide ? 'flex-row flex-wrap gap-3' : 'gap-3'}>
            {canEnterScorecardOnly ? (
              <Button
                onPress={() =>
                  router.push(
                    `/matches/${match.id}/scorecard-only-entry?tournamentId=${encodeURIComponent(
                      match.tournamentId,
                    )}`,
                  )
                }
                className={punchAndScoreSideBySide ? ' min-w-0 flex-1' : ''}
                label="Enter scorecard"
              />
            ) : null}
            {canContinueScoring ? (
              <Button
                onPress={() => router.push(`/matches/${match.id}/score`)}
                className={punchAndScoreSideBySide ? ' min-w-0 flex-1' : ''}
                label="Continue Scoring"
              />
            ) : null}
            {scoreViewAction ? (
              <Button
                onPress={() => goToMatchScreen(match.id, scoreViewAction.screen)}
                variant="secondary"
                className={punchAndScoreSideBySide ? ' min-w-0 flex-1' : ''}
                label={scoreViewAction.label}
              />
            ) : null}
          </View>
        ) : null}

        {(state === 'COMPLETED' || state === 'SCORECARD_LOCKED') ? (
          <MatchManOfMatchBlock
            matchId={match.id}
            match={match}
            actionStyle="inline"
            showAwardedCard={false}
          />
        ) : null}

        {/* Playing 11 lock (§9.7) — same MoM Home card surface */}
        {LOCKABLE.includes(state) && (selectablePlayingXiTeams.length > 0 || externalOpponent) ? (
          <MomCardSurface contentClassName="gap-4" flushTop>
            <View className="gap-1">
              <Text className="font-sans-bold text-lg text-white">Playing 11</Text>
              <Text className="font-sans-semibold text-sm text-white/90">
                {externalOpponent
                  ? `Confirm your team's 11 starters and add ${PLAYING_XI_SIZE} opponent player names before the match goes live.`
                  : 'Confirm exactly 11 starters per team (substitutes optional) before the match goes live.'}
              </Text>
            </View>
            {selectablePlayingXiTeams.length > 0 || (externalOpponent && scorerCanVerify) ? (
              <View style={{ gap: 10 }}>
                {selectablePlayingXiTeams.map((t) => {
                  const squad = match.squads.find((s) => s.teamId === t.id);
                  const finalized = Boolean(squad?.isFinalized);
                  return (
                    <Playing11ConfirmRow
                      key={t.id}
                      teamName={t.name}
                      logoUrl={t.logoUrl}
                      confirmed={finalized}
                      onPress={() => void openPlayingXiForTeam(t)}
                    />
                  );
                })}
                {externalOpponent && scorerCanVerify ? (
                  <Playing11ConfirmRow
                    teamName={match.externalOpponentName?.trim() || 'Opponent'}
                    confirmed={xiFinalization.awayTeamFinalized}
                    confirmedStatusLabel="Opponent Players confirmed"
                    unconfirmedStatusLabel={`Add Opponent Team Players (${match.externalPlayers.length}/${PLAYING_XI_SIZE})`}
                    onPress={() => router.push(`/matches/${match.id}/opponent-players`)}
                  />
                ) : null}
              </View>
            ) : null}
          </MomCardSurface>
        ) : null}

        {/* Locked squads — tabbed Playing 11 per team (§9.7) */}
        {xiTabOptions.length > 0 && activeXiTab ? (
          <View className="gap-3 p-4" style={[HIGHLIGHT_CARD_SHELL_STYLE, { marginTop: 12 }]}>
            <SegmentedTabs
              options={xiTabOptions}
              value={activeXiTab}
              onChange={setXiTab}
              accessibilityLabel="Playing XI team"
            />
            <Animated.View style={{ opacity: xiListFade }}>
              {selectedSquad ? (
                <View>
                  {orderSquadPlayers(selectedSquad.players).map((p) => (
                    <View
                      key={p.userId}
                      className="flex-row items-center justify-between gap-2 py-2"
                    >
                      <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1.5">
                        <Text className="font-sans text-base text-on-surface">
                          {p.firstName} {p.lastName}
                          {p.isActiveImpact ? ' ★' : ''}
                        </Text>
                        {p.isCaptain ? (
                          <View className="rounded-full bg-white px-2 py-0.5">
                            <Text className="font-sans-semibold text-caption text-on-primary-container">
                              C
                            </Text>
                          </View>
                        ) : null}
                        {p.isWicketKeeper ? (
                          <View className="rounded-full bg-white px-2 py-0.5">
                            <Text className="font-sans-semibold text-caption text-on-primary-container">
                              WK
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text className="shrink-0 font-sans-medium text-caption uppercase tracking-wider text-on-surface-variant">
                        {ROLE_LABELS[p.role]}
                      </Text>
                    </View>
                  ))}
                  {selectedSquad.penaltyServing.map((p) => (
                    <View
                      key={`penalty-${p.userId}`}
                      className="flex-row items-center justify-between gap-2 py-2"
                    >
                      <Text className="min-w-0 flex-1 font-sans text-base text-on-surface">
                        {p.firstName} {p.lastName}
                      </Text>
                      <Text className="shrink-0 font-sans-medium text-caption uppercase tracking-wider text-on-surface-variant">
                        Penalty Serving
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {showExternalXiList ? (
                <View>
                  {[...match.externalPlayers]
                    .sort((a, b) => a.slot - b.slot)
                    .map((player) => (
                      <View key={player.id} className="py-2">
                        <Text className="font-sans text-base text-on-surface">{player.name}</Text>
                      </View>
                    ))}
                </View>
              ) : null}
            </Animated.View>
          </View>
        ) : null}

        {showPunchTime ? (
          <View className="mb-3">
            <Button
              onPress={() => router.push(`/matches/${match.id}/punch-time`)}
              variant="primary"
              label="Punch Time"
            />
          </View>
        ) : null}

        {/* Scorer assignment (§11.1) — Cap/VC/CM/Admin only; hidden when Completed / Cancelled */}
        {showScorerCard ? (
          match.tennisScorer ? (
            <MatchTennisScorerSection
              matchId={match.id}
              tournamentId={match.tournamentId}
              tennisScorer={match.tennisScorer}
              working={working}
              onAssign={async (userId) => {
                await run(() => assignScorer(match.id, { userId }));
              }}
              onScorerSwapped={() => void load()}
            />
          ) : lockedUserIds.size > 0 ? (
            <View className="gap-3 rounded-control border border-outline-variant bg-surface-container-lowest p-4">
              <Text className="font-sans-bold text-lg text-primary">Scorer</Text>
              {match.activeScorers.length > 0 ? (
                match.activeScorers.map((s) => (
                  <View key={s.userId} className="flex-row items-center justify-between">
                    <Text className="font-sans-semibold text-sm text-on-surface">
                      {s.firstName} {s.lastName}
                    </Text>
                    <Button
                      disabled={working}
                      onPress={() => void run(() => revokeScorer(match.id, s.userId))}
                      variant="destructive"
                      className="px-3 py-1"
                      textClassName="font-sans text-caption"
                      label="Revoke"
                    />
                  </View>
                ))
              ) : (
                <Text className="font-sans text-sm text-on-surface-variant">
                  No scorer assigned. Choose a squad player below.
                </Text>
              )}
              {assignScorerOptions.length > 0 ? (
                <Select
                  label="Assign Scorer"
                  placeholder="Select player"
                  value={assignScorerUserId}
                  options={assignScorerOptions}
                  onChange={setAssignScorerUserId}
                />
              ) : null}
              {assignScorerUserId ? (
                <Button
                  disabled={working}
                  onPress={() =>
                    void run(async () => {
                      const updated = await assignScorer(match.id, { userId: assignScorerUserId });
                      setAssignScorerUserId(null);
                      return updated;
                    })
                  }
                  className=""
                  label="Grant Scorer"
                />
              ) : null}
            </View>
          ) : null
        ) : null}

        {showMatchStatusCard ? (
          <MatchStatusCard
            state={match.state}
            statusUpdatedAt={match.statusUpdatedAt}
            statusUpdatedByName={match.statusUpdatedByName}
            statusChangeReason={match.statusChangeReason}
            showUpdateButton={showUpdateMatchStatus}
            working={working}
            onUpdatePress={() => statusSheetRef.current?.present()}
          />
        ) : null}
      </ScrollView>

      <MatchStatusSheet
        ref={statusSheetRef}
        options={statusSheetOptions}
        working={working}
        onSubmit={handleManualStatusUpdate}
      />
    </SafeAreaView>
  );
}
