import {
  BROADCAST_ENTRY_NOT_ASSIGNED_MESSAGE,
  BroadcastEntryAccess,
  BroadcastEntryMatchStatus,
  broadcastEntryMatchLabelParts,
  type BroadcastEntryAccess as BroadcastEntryAccessValue,
  type BroadcastEntryMatch,
} from '@acc/types';
import { ApiRequestError, getBroadcastEntryMatches, getBroadcastEntryTournaments } from '@acc/api-client';
import { colors } from '@acc/theme';
import { Button, Card, EmptyState, StatusPill, Text } from '@acc/ui';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { CockpitHeader } from '../../src/components/ui/CockpitHeader';
import { useAuth } from '../../src/lib/auth-context';
import { confirmActionAlert } from '../../src/lib/confirm-action-alert';

type ScorableMatch = BroadcastEntryMatch & { tournamentName: string };

type ListState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; access: BroadcastEntryAccessValue; matches: ScorableMatch[] };

/** Same scope as ASC Broadcast's picker: Live + upcoming matches in the tournaments this user may score. */
async function loadScorableMatches(): Promise<Extract<ListState, { kind: 'ready' }>> {
  const { access, tournaments } = await getBroadcastEntryTournaments();
  const perTournament = await Promise.all(
    tournaments.map(async (t) =>
      (await getBroadcastEntryMatches(t.id)).map((m) => ({ ...m, tournamentName: t.name })),
    ),
  );
  // Each list is already Live-first then soonest; keep that order across tournaments.
  const live = perTournament.flat().filter((m) => m.status === BroadcastEntryMatchStatus.Live);
  const upcoming = perTournament.flat().filter((m) => m.status !== BroadcastEntryMatchStatus.Live);
  const byStart = (a: ScorableMatch, b: ScorableMatch): number =>
    (a.startTime ?? a.matchDate ?? '').localeCompare(b.startTime ?? b.matchDate ?? '');
  return { kind: 'ready', access, matches: [...live.sort(byStart), ...upcoming.sort(byStart)] };
}

/** Browser home (not ASC Broadcast): the matches the signed-in user can score. */
export default function MatchesScreen(): React.ReactElement {
  const router = useRouter();
  const { signOut } = useAuth();
  const [state, setState] = useState<ListState>({ kind: 'loading' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      setState(await loadScorableMatches());
    } catch (err) {
      setState({
        kind: 'error',
        message: err instanceof ApiRequestError ? err.message : 'Could not load matches.',
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function onLogout(): void {
    confirmActionAlert({
      title: 'Log out?',
      message: 'The next scorer will need to sign in.',
      confirmLabel: 'Log Out',
      confirmVariant: 'destructive',
      onConfirm: signOut,
    });
  }

  let body: React.ReactNode;
  if (state.kind === 'loading') {
    body = <ActivityIndicator color={colors.primary} className="mt-16" />;
  } else if (state.kind === 'error') {
    body = (
      <EmptyState
        title="Couldn’t load matches"
        description={state.message}
        actionLabel="Retry"
        onAction={() => void load()}
      />
    );
  } else if (state.matches.length === 0) {
    body = (
      <EmptyState
        title="No matches to score"
        description={
          state.access === BroadcastEntryAccess.All
            ? 'There are no Live or upcoming matches right now.'
            : BROADCAST_ENTRY_NOT_ASSIGNED_MESSAGE
        }
        actionLabel="Refresh"
        onAction={() => void load()}
      />
    );
  } else {
    body = (
      <View className="gap-3">
        {state.matches.map((match) => {
          const { teamAName, teamBName, dateLabel, statusLabel } = broadcastEntryMatchLabelParts(match);
          const live = match.status === BroadcastEntryMatchStatus.Live;
          return (
            <Card
              key={match.id}
              onPress={() => router.push(`/matches/${match.id}/score`)}
              accessibilityRole="link"
              accessibilityLabel={`Score ${teamAName} vs ${teamBName}, ${dateLabel}, ${statusLabel}`}
              className="flex-row items-center gap-4 px-5 py-4"
            >
              <View className="min-w-0 flex-1 gap-1">
                <Text variant="cardTitle" numberOfLines={1} className="font-sans-bold text-on-surface">
                  {teamAName} vs {teamBName}
                </Text>
                <Text variant="secondary" numberOfLines={1} className="font-sans text-text-muted">
                  {match.tournamentName} · {dateLabel}
                </Text>
              </View>
              <StatusPill variant={live ? 'live' : 'upcoming'} label={statusLabel} />
            </Card>
          );
        })}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <CockpitHeader
        title="Matches you can score"
        trailing={<Button variant="tertiary" label="Log out" onPress={onLogout} />}
      />
      <ScrollView contentContainerClassName="w-full max-w-[880px] self-center px-4 pb-10 pt-4">
        {body}
      </ScrollView>
    </View>
  );
}
