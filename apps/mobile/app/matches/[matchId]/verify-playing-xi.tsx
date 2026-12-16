import {
  MAX_IMPACT_CANDIDATES,
  MAX_SUBSTITUTES,
  PLAYING_XI_SIZE,
  REGISTRATION_PLAYER_TYPE_LABELS,
  type SquadCandidate,
  type SquadView,
} from '@acc/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlayerAvatar } from '../../../src/components/tournament/PlayerAvatar';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { Button } from '../../../src/components/ui/Button';
import { Card } from '../../../src/components/ui/Card';
import { Text } from '../../../src/components/ui/Text';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import {
  ApiRequestError,
  getMatch,
  getSquadCandidates,
  lockPlayingXi,
} from '../../../src/lib/api';
import { showAppToast } from '../../../src/lib/app-toast';
import { useAuth } from '../../../src/lib/auth-context';
import {
  PLAYING_XI_FULL_TOAST,
  SUBSTITUTES_FULL_TOAST,
  isPlayingXiSelectionValid,
  playingXiConfirmDisabledLabel,
  playingXiOverLimitNotice,
  shakePlayingXiCounter,
} from '../../../src/lib/playing-xi-limits';
import { tournamentDetailHref } from '../../../src/lib/tournament-detail-route';
import { TOURNAMENT_DETAIL_TAB } from '../../../src/lib/tournament-detail-tabs';

type Bucket = 'XI' | 'SUB' | 'IMP';

/** Shared tab chrome for bucket rows on Verify Playing 11. */
function PlayingXiTabButton({
  active,
  label,
  onPress,
  tone = 'default',
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'complete' | 'over';
}): React.ReactElement {
  const toneClass =
    tone === 'over'
      ? 'border-[#F5B8BA] bg-[#FDE4E4]'
      : tone === 'complete' && !active
        ? 'border-[#B3E6E8] bg-[#DFF6F6]'
        : active
          ? 'border-primary'
          : 'bg-surface-container-lowest';
  const textClass =
    tone === 'over'
      ? 'text-[#C0393E]'
      : tone === 'complete' && !active
        ? 'text-[#00858A]'
        : active
          ? 'text-on-primary'
          : 'text-on-surface';
  return (
    <Button
      onPress={onPress}
      variant={active ? 'primary' : 'tertiary'}
      className={`px-4 py-2 ${toneClass}`}
      textClassName={`font-sans text-sm ${textClass}`}
      label={label}
    />
  );
}

interface TeamDraft {
  xi: string[];
  subs: string[];
  impact: string[];
  activeImpact: string | null;
}

function emptyDraft(): TeamDraft {
  return { xi: [], subs: [], impact: [], activeImpact: null };
}

function draftFromSquad(squad: SquadView | undefined): TeamDraft {
  if (!squad) {
    return emptyDraft();
  }
  const impactPlayers = squad.players.filter((player) => player.role === 'IMPACT_CANDIDATE');
  return {
    xi: squad.players.filter((player) => player.role === 'PLAYING_XI').map((player) => player.userId),
    subs: squad.players
      .filter((player) => player.role === 'SUBSTITUTE')
      .map((player) => player.userId),
    impact: impactPlayers.map((player) => player.userId),
    activeImpact: impactPlayers.find((player) => player.isActiveImpact)?.userId ?? null,
  };
}

function playerTypeLabel(candidate: SquadCandidate): string | null {
  return candidate.playerType ? REGISTRATION_PLAYER_TYPE_LABELS[candidate.playerType] : null;
}

interface TeamPickerProps {
  teamName: string;
  candidates: SquadCandidate[];
  draft: TeamDraft;
  onDraftChange: (draft: TeamDraft) => void;
  impactEnabled: boolean;
  finalized: boolean;
}

function TeamPicker({
  teamName,
  candidates,
  draft,
  onDraftChange,
  impactEnabled,
  finalized,
}: TeamPickerProps): React.ReactElement {
  const [bucket, setBucket] = useState<Bucket>('XI');
  const [error, setError] = useState<string | null>(null);
  const xiShakeX = useRef(new Animated.Value(0)).current;
  const subShakeX = useRef(new Animated.Value(0)).current;

  function roleOf(userId: string): Bucket | null {
    if (draft.xi.includes(userId)) return 'XI';
    if (draft.subs.includes(userId)) return 'SUB';
    if (draft.impact.includes(userId)) return 'IMP';
    return null;
  }

  function toggle(candidate: SquadCandidate): void {
    setError(null);
    const current = roleOf(candidate.userId);
    if (current === bucket) {
      if (bucket === 'XI') {
        onDraftChange({ ...draft, xi: draft.xi.filter((id) => id !== candidate.userId) });
      }
      if (bucket === 'SUB') {
        onDraftChange({ ...draft, subs: draft.subs.filter((id) => id !== candidate.userId) });
      }
      if (bucket === 'IMP') {
        onDraftChange({
          ...draft,
          impact: draft.impact.filter((id) => id !== candidate.userId),
          activeImpact: draft.activeImpact === candidate.userId ? null : draft.activeImpact,
        });
      }
      return;
    }
    if (bucket === 'SUB' && candidate.isSuspended) {
      setError('Suspended players cannot be named as substitutes.');
      return;
    }
    if (bucket === 'XI' && draft.xi.length >= PLAYING_XI_SIZE) {
      shakePlayingXiCounter(xiShakeX);
      showAppToast(PLAYING_XI_FULL_TOAST);
      return;
    }
    if (bucket === 'SUB' && draft.subs.length >= MAX_SUBSTITUTES) {
      shakePlayingXiCounter(subShakeX);
      showAppToast(SUBSTITUTES_FULL_TOAST);
      return;
    }
    if (bucket === 'IMP' && draft.impact.length >= MAX_IMPACT_CANDIDATES) {
      setError(`Only ${MAX_IMPACT_CANDIDATES} impact candidates allowed.`);
      return;
    }

    const next: TeamDraft = {
      xi: draft.xi.filter((id) => id !== candidate.userId),
      subs: draft.subs.filter((id) => id !== candidate.userId),
      impact: draft.impact.filter((id) => id !== candidate.userId),
      activeImpact: draft.activeImpact === candidate.userId ? null : draft.activeImpact,
    };
    if (bucket === 'XI') next.xi = [...next.xi, candidate.userId];
    if (bucket === 'SUB') next.subs = [...next.subs, candidate.userId];
    if (bucket === 'IMP') next.impact = [...next.impact, candidate.userId];
    onDraftChange(next);
  }

  const overLimitNotice = playingXiOverLimitNotice(draft.xi.length, draft.subs.length);

  const buckets: {
    key: Bucket;
    label: string;
    count: number;
    max: number;
    shakeX?: Animated.Value;
    over?: boolean;
    complete?: boolean;
  }[] = [
    {
      key: 'XI',
      label: 'Playing 11',
      count: draft.xi.length,
      max: PLAYING_XI_SIZE,
      shakeX: xiShakeX,
      over: draft.xi.length > PLAYING_XI_SIZE,
      complete: draft.xi.length === PLAYING_XI_SIZE,
    },
    {
      key: 'SUB',
      label: 'Substitutes',
      count: draft.subs.length,
      max: MAX_SUBSTITUTES,
      shakeX: subShakeX,
      over: draft.subs.length > MAX_SUBSTITUTES,
    },
    ...(impactEnabled
      ? [
          {
            key: 'IMP' as Bucket,
            label: 'Impact',
            count: draft.impact.length,
            max: MAX_IMPACT_CANDIDATES,
          },
        ]
      : []),
  ];

  return (
    <View className="flex-1">
      <View className="px-6 pt-2">
        <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
          {teamName}
        </Text>
        {finalized ? (
          <Text className="mt-1 font-sans text-sm text-primary">
            Finalized — edits require re-confirm
          </Text>
        ) : null}
        <View className="mt-4 flex-row flex-wrap gap-2">
          {buckets.map((item) => {
            const active = bucket === item.key;
            const chip = (
              <PlayingXiTabButton
                active={active}
                onPress={() => setBucket(item.key)}
                label={`${item.label} ${item.count}/${item.max}`}
                tone={item.over ? 'over' : item.complete ? 'complete' : 'default'}
              />
            );
            if (!item.shakeX) {
              return <View key={item.key}>{chip}</View>;
            }
            return (
              <Animated.View key={item.key} style={{ transform: [{ translateX: item.shakeX }] }}>
                {chip}
              </Animated.View>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerClassName="gap-3 px-6 py-4">
        {overLimitNotice ? (
          <View
            className="rounded-control border px-4 py-3"
            style={{ backgroundColor: '#FDE4E4', borderColor: '#F5B8BA' }}
          >
            <Text className="font-sans text-sm" style={{ color: '#C0393E' }}>
              {overLimitNotice}
            </Text>
          </View>
        ) : null}
        {error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : null}

        {candidates.length === 0 ? (
          <Text className="py-16 text-center font-sans text-base text-on-surface-variant">
            No players are assigned to this team yet.
          </Text>
        ) : (
          candidates.map((candidate) => {
            const role = roleOf(candidate.userId);
            const typeLabel = playerTypeLabel(candidate);
            return (
              <Card
                key={candidate.userId}
                onPress={() => toggle(candidate)}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-control border border-outline-variant"
              >
                <PlayerAvatar
                  firstName={candidate.firstName}
                  profilePhotoUrl={null}
                  shape="square"
                />
                <View className="min-w-0 flex-1 gap-0.5">
                  <View className="flex-row items-center gap-2">
                    <Text className="font-sans-bold text-base text-on-surface">
                      {candidate.firstName} {candidate.lastName}
                    </Text>
                    {candidate.isSuspended ? (
                      <View className="rounded-full bg-secondary-100 px-2 py-0.5">
                        <Text className="font-sans-medium text-caption uppercase tracking-wider text-secondary-900">
                          Suspended
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {typeLabel ? (
                    <Text className="font-sans text-sm text-on-surface-variant">{typeLabel}</Text>
                  ) : null}
                </View>

                {role === 'IMP' ? (
                  <Pressable
                    onPress={() =>
                      onDraftChange({
                        ...draft,
                        activeImpact:
                          draft.activeImpact === candidate.userId ? null : candidate.userId,
                      })
                    }
                    hitSlop={8}
                    className="px-1"
                  >
                    <Text className="text-lg text-primary">
                      {draft.activeImpact === candidate.userId ? '★' : '☆'}
                    </Text>
                  </Pressable>
                ) : null}

                <View
                  className={`h-6 w-6 items-center justify-center rounded-full border ${ role ? 'border-primary bg-primary' : 'border-outline-variant bg-surface-container-lowest' }`}
                >
                  {role ? (
                    <Text className="font-sans-medium text-caption text-on-primary">
                      {role === 'XI' ? '11' : role === 'SUB' ? 'S' : 'I'}
                    </Text>
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

/** Per-team Playing 11 verify (scorer / organizer). Bulk both-teams flow removed. */
export default function VerifyPlayingXiScreen(): React.ReactElement {
  const { matchId, teamId, teamName, backfillNext, tournamentId } = useLocalSearchParams<{
    matchId: string;
    teamId?: string;
    teamName?: string;
    /** When `opponent`, continue Admin backfill into external-player entry. */
    backfillNext?: string;
    /** Tournament to return to when back-stack is empty (Admin backfill). */
    tournamentId?: string;
  }>();
  const router = useRouter();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [impactEnabled, setImpactEnabled] = useState(false);
  const [candidates, setCandidates] = useState<SquadCandidate[]>([]);
  const [draft, setDraft] = useState<TeamDraft>(emptyDraft());
  const [finalized, setFinalized] = useState(false);

  useEffect(() => {
    if (!matchId) return;
    if (!teamId) {
      router.replace(`/matches/${matchId}`);
    }
  }, [matchId, teamId, router]);

  const load = useCallback(async () => {
    if (!matchId || !teamId) return;
    setLoading(true);
    try {
      const [match, list] = await Promise.all([
        getMatch(matchId),
        getSquadCandidates(matchId, teamId),
      ]);
      setImpactEnabled(match.impactPlayerEnabled);
      setCandidates(list);
      const squad = match.squads.find((row) => row.teamId === teamId);
      setDraft(draftFromSquad(squad));
      setFinalized(Boolean(squad?.isFinalized));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load match.');
    } finally {
      setLoading(false);
    }
  }, [matchId, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmDisabled = useMemo(() => {
    return saving || !isPlayingXiSelectionValid(draft.xi.length, draft.subs.length);
  }, [saving, draft.xi.length, draft.subs.length]);

  const confirmLabel = saving
    ? 'Confirming…'
    : (playingXiConfirmDisabledLabel(draft.xi.length, draft.subs.length) ??
      'Confirm Playing 11');

  async function confirm(): Promise<void> {
    if (!matchId || !teamId) return;
    if (!isPlayingXiSelectionValid(draft.xi.length, draft.subs.length)) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await lockPlayingXi(matchId, {
        teamId,
        playingXi: draft.xi,
        substitutes: draft.subs,
        impactCandidates: impactEnabled ? draft.impact : undefined,
        activeImpactUserId: impactEnabled ? draft.activeImpact : undefined,
      });
      if (backfillNext === 'opponent') {
        router.push(
          tournamentId
            ? `/matches/${matchId}/opponent-players?tournamentId=${encodeURIComponent(
                tournamentId,
              )}&fromBackfill=1`
            : `/matches/${matchId}/opponent-players`,
        );
        return;
      }
      router.back();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not confirm the Playing 11.');
    } finally {
      setSaving(false);
    }
  }

  function handleBack(): void {
    if (backfillNext === 'opponent' && tournamentId) {
      router.replace(
        tournamentDetailHref(user, tournamentId, TOURNAMENT_DETAIL_TAB.TournamentMatches),
      );
      return;
    }
    if (router.canGoBack()) {
      router.back();
    }
  }

  if (!teamId) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={FIELD_ORANGE} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader
        title={teamName ?? 'Team'}
        subtitle="Playing 11"
        onBack={handleBack}
      />

      {error ? (
        <View className="mx-6 mt-2 rounded-control bg-primary-50 px-4 py-3">
          <Text className="font-sans text-sm text-primary">{error}</Text>
        </View>
      ) : null}

      <View className="flex-1">
        <TeamPicker
          teamName={teamName ?? 'Team'}
          candidates={candidates}
          draft={draft}
          onDraftChange={setDraft}
          impactEnabled={impactEnabled}
          finalized={finalized}
        />
      </View>

      <View className="border-t border-outline-variant px-6 py-4">
        <Button
          disabled={confirmDisabled}
          onPress={() => void confirm()}
          variant="secondary"
          className=""
          textClassName="text-base"
          label={confirmLabel}
        />
      </View>
    </SafeAreaView>
  );
}
