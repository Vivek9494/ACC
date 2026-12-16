import {
  MAX_IMPACT_CANDIDATES,
  MAX_SUBSTITUTES,
  PLAYING_XI_SIZE,
  REGISTRATION_PLAYER_TYPE_LABELS,
  type SquadCandidate,
} from '@acc/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, View } from 'react-native';
import { PlayerAvatar } from '../../../src/components/tournament/PlayerAvatar';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { Button } from '../../../src/components/ui/Button';
import { Card } from '../../../src/components/ui/Card';
import {
  EMPTY_PLAYERS_SMALL_ILLUSTRATION,
  EmptyState,
} from '../../../src/components/ui/EmptyState';
import { Text } from '../../../src/components/ui/Text';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiRequestError, getMatch, getSquadCandidates, lockPlayingXi } from '../../../src/lib/api';
import { showAppToast } from '../../../src/lib/app-toast';
import {
  PLAYING_XI_FULL_TOAST,
  SUBSTITUTES_FULL_TOAST,
  isPlayingXiSelectionValid,
  playingXiConfirmDisabledLabel,
  playingXiOverLimitNotice,
  shakePlayingXiCounter,
} from '../../../src/lib/playing-xi-limits';

type Bucket = 'XI' | 'SUB' | 'IMP';

function playerTypeLabel(candidate: SquadCandidate): string | null {
  return candidate.playerType ? REGISTRATION_PLAYER_TYPE_LABELS[candidate.playerType] : null;
}

export default function PlayingXiScreen(): React.ReactElement {
  const { matchId, teamId, teamName } = useLocalSearchParams<{
    matchId: string;
    teamId: string;
    teamName?: string;
  }>();
  const router = useRouter();

  const [candidates, setCandidates] = useState<SquadCandidate[]>([]);
  const [impactEnabled, setImpactEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [isFinalized, setIsFinalized] = useState(false);

  const [bucket, setBucket] = useState<Bucket>('XI');
  const [xi, setXi] = useState<string[]>([]);
  const [subs, setSubs] = useState<string[]>([]);
  const [impact, setImpact] = useState<string[]>([]);
  const [activeImpact, setActiveImpact] = useState<string | null>(null);
  const xiShakeX = useRef(new Animated.Value(0)).current;
  const subShakeX = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    if (!matchId || !teamId) return;
    setLoading(true);
    try {
      const [list, match] = await Promise.all([getSquadCandidates(matchId, teamId), getMatch(matchId)]);
      setCandidates(list);
      setImpactEnabled(match.impactPlayerEnabled);
      // Pre-fill from any existing locked squad for this team.
      const existing = match.squads.find((s) => s.teamId === teamId);
      if (existing) {
        setXi(existing.players.filter((p) => p.role === 'PLAYING_XI').map((p) => p.userId));
        setSubs(existing.players.filter((p) => p.role === 'SUBSTITUTE').map((p) => p.userId));
        const imp = existing.players.filter((p) => p.role === 'IMPACT_CANDIDATE');
        setImpact(imp.map((p) => p.userId));
        setActiveImpact(imp.find((p) => p.isActiveImpact)?.userId ?? null);
        setIsFinalized(existing.isFinalized);
      } else {
        setIsFinalized(false);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load players.');
    } finally {
      setLoading(false);
    }
  }, [matchId, teamId]);

  useEffect(() => {
    void load();
  }, [load]);

  function roleOf(userId: string): Bucket | null {
    if (xi.includes(userId)) return 'XI';
    if (subs.includes(userId)) return 'SUB';
    if (impact.includes(userId)) return 'IMP';
    return null;
  }

  function toggle(c: SquadCandidate): void {
    setError(null);
    const current = roleOf(c.userId);
    // Tapping a player already in the active bucket removes them.
    if (current === bucket) {
      if (bucket === 'XI') setXi((v) => v.filter((id) => id !== c.userId));
      if (bucket === 'SUB') setSubs((v) => v.filter((id) => id !== c.userId));
      if (bucket === 'IMP') {
        setImpact((v) => v.filter((id) => id !== c.userId));
        setActiveImpact((a) => (a === c.userId ? null : a));
      }
      return;
    }
    // §9.7: suspended players cannot be substitutes.
    if (bucket === 'SUB' && c.isSuspended) {
      setError('Suspended players cannot be named as substitutes.');
      return;
    }
    if (bucket === 'XI' && xi.length >= PLAYING_XI_SIZE) {
      shakePlayingXiCounter(xiShakeX);
      showAppToast(PLAYING_XI_FULL_TOAST);
      return;
    }
    if (bucket === 'SUB' && subs.length >= MAX_SUBSTITUTES) {
      shakePlayingXiCounter(subShakeX);
      showAppToast(SUBSTITUTES_FULL_TOAST);
      return;
    }
    if (bucket === 'IMP' && impact.length >= MAX_IMPACT_CANDIDATES) {
      setError(`Only ${MAX_IMPACT_CANDIDATES} impact candidates allowed.`);
      return;
    }
    // Remove from any other bucket first (a player holds one role).
    setXi((v) => v.filter((id) => id !== c.userId));
    setSubs((v) => v.filter((id) => id !== c.userId));
    setImpact((v) => v.filter((id) => id !== c.userId));
    if (bucket === 'XI') setXi((v) => [...v, c.userId]);
    if (bucket === 'SUB') setSubs((v) => [...v, c.userId]);
    if (bucket === 'IMP') setImpact((v) => [...v, c.userId]);
  }

  async function submit(): Promise<void> {
    if (!matchId || !teamId) return;
    if (!isPlayingXiSelectionValid(xi.length, subs.length)) {
      return;
    }
    setSaving(true);
    try {
      await lockPlayingXi(matchId, {
        teamId,
        playingXi: xi,
        substitutes: subs,
        impactCandidates: impactEnabled ? impact : undefined,
        activeImpactUserId: impactEnabled ? activeImpact : undefined,
      });
      router.back();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not lock the Playing 11.');
    } finally {
      setSaving(false);
    }
  }

  const overLimitNotice = playingXiOverLimitNotice(xi.length, subs.length);
  const canConfirm = isPlayingXiSelectionValid(xi.length, subs.length) && !saving;
  const confirmLabel = saving
    ? 'Confirming…'
    : (playingXiConfirmDisabledLabel(xi.length, subs.length) ??
      `Confirm Playing 11 (${xi.length}/${PLAYING_XI_SIZE})`);

  const buckets: {
    key: Bucket;
    label: string;
    count: number;
    max: number;
    shakeX?: Animated.Value;
    over?: boolean;
    complete?: boolean;
  }[] = useMemo(
    () => [
      {
        key: 'XI',
        label: 'Playing 11',
        count: xi.length,
        max: PLAYING_XI_SIZE,
        shakeX: xiShakeX,
        over: xi.length > PLAYING_XI_SIZE,
        complete: xi.length === PLAYING_XI_SIZE,
      },
      {
        key: 'SUB',
        label: 'Substitutes',
        count: subs.length,
        max: MAX_SUBSTITUTES,
        shakeX: subShakeX,
        over: subs.length > MAX_SUBSTITUTES,
      },
      ...(impactEnabled
        ? [
            {
              key: 'IMP' as Bucket,
              label: 'Impact',
              count: impact.length,
              max: MAX_IMPACT_CANDIDATES,
            },
          ]
        : []),
    ],
    [impact.length, impactEnabled, subShakeX, subs.length, xi.length, xiShakeX],
  );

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
        subtitle={isFinalized ? 'Edit Playing 11' : 'Playing 11'}
        onBack={() => router.back()}
      />
      <View className="px-6 pt-2">
        {isFinalized ? (
          <Text className="font-sans text-sm text-primary">
            Finalized — you can still edit before the match goes live.
          </Text>
        ) : null}
        <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
          Selecting Team
        </Text>

        {/* Bucket selector with live counts */}
        <View className="mt-4 flex-row flex-wrap gap-2">
          {buckets.map((b) => {
            const active = bucket === b.key;
            const chip = (
              <Button
                onPress={() => setBucket(b.key)}
                variant={active ? 'primary' : 'tertiary'}
                className={`px-4 py-2 ${
                  b.over
                    ? 'border-[#F5B8BA] bg-[#FDE4E4]'
                    : b.complete && !active
                      ? 'border-[#B3E6E8] bg-[#DFF6F6]'
                      : active
                        ? 'border-primary'
                        : 'bg-surface-container-lowest'
                }`}
                textClassName={`font-sans text-sm ${
                  b.over
                    ? 'text-[#C0393E]'
                    : b.complete && !active
                      ? 'text-[#00858A]'
                      : active
                        ? 'text-on-primary'
                        : 'text-on-surface'
                }`}
                label={`${b.label} ${b.count}/${b.max}`}
              />
            );
            if (!b.shakeX) {
              return <View key={b.key}>{chip}</View>;
            }
            return (
              <Animated.View key={b.key} style={{ transform: [{ translateX: b.shakeX }] }}>
                {chip}
              </Animated.View>
            );
          })}
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName={
          candidates.length === 0
            ? 'flex-grow justify-center px-6 py-4'
            : 'gap-3 px-6 py-4'
        }
      >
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
          <EmptyState
            size="compact"
            image={EMPTY_PLAYERS_SMALL_ILLUSTRATION}
            title={
              bucket === 'SUB'
                ? 'No substitutes yet'
                : bucket === 'IMP'
                  ? 'No impact players yet'
                  : 'No players selected'
            }
            description={
              bucket === 'SUB'
                ? 'Substitutes are optional.'
                : bucket === 'IMP'
                  ? 'Impact candidates are optional.'
                  : 'No players are assigned to this team yet.'
            }
            padForTabBar={false}
          />
        ) : (
          candidates.map((c) => {
            const role = roleOf(c.userId);
            return (
              <Card
                key={c.userId}
                onPress={() => toggle(c)}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-control border border-outline-variant"
              >
                <PlayerAvatar
                  firstName={c.firstName}
                  profilePhotoUrl={null}
                  shape="square"
                />
                <View className="min-w-0 flex-1 gap-0.5">
                  <View className="flex-row items-center gap-2">
                    <Text className="font-sans-bold text-base text-on-surface">
                      {c.firstName} {c.lastName}
                    </Text>
                    {c.isSuspended ? (
                      <View className="rounded-full bg-secondary-100 px-2 py-0.5">
                        <Text className="font-sans-medium text-caption uppercase tracking-wider text-secondary-900">
                          Suspended
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="font-sans text-sm text-on-surface-variant">
                    {playerTypeLabel(c) ?? ''}
                  </Text>
                </View>

                {/* Active-impact star toggle (only for impact candidates). */}
                {role === 'IMP' ? (
                  <Pressable
                    onPress={() => setActiveImpact((a) => (a === c.userId ? null : c.userId))}
                    hitSlop={8}
                    className="px-1"
                  >
                    <Text className="text-lg text-primary">
                      {activeImpact === c.userId ? '★' : '☆'}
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

      <View className="border-t border-outline-variant px-6 py-4">
        <Button
          disabled={!canConfirm}
          onPress={() => void submit()}
          variant="secondary"
          className=""
          textClassName="text-base"
          label={confirmLabel}
        />
      </View>
    </SafeAreaView>
  );
}
