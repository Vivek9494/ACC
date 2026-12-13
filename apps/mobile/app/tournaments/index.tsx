import { APP_ORG_NAME, APP_SHORT_NAME, type TournamentSummary } from '@acc/types';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, View } from 'react-native';
import { CircularAddButton } from '../../src/components/ui/CircularAddButton';
import { Text } from '../../src/components/ui/Text';
import { BallTypeIcon } from '../../src/components/ui/BallTypeIcon';
import { FIELD_ORANGE } from '../../src/components/ui/fieldStyles';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StatusPill } from '../../src/components/ui/StatusPill';
import { ApiRequestError, listTournaments } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth-context';
import { tournamentNewHref } from '../../src/lib/tournament-detail-route';
import {
  canCreateTournament,
  canCreateTournamentRole,
  NO_PROVINCE_CREATE_MESSAGE,
  shouldWarnMissingProvince,
} from '../../src/lib/can-create-tournament';
import { resolveMediaDisplayUrl } from '../../src/lib/media-url';
import { tournamentStatusPill } from '../../src/lib/tournament-display';

const TYPE_LABELS: Record<TournamentSummary['type'], string> = {
  ACC: APP_SHORT_NAME,
  APL: 'Championship League',
  CENTER: 'Center-level',
};

export default function TournamentsScreen(): React.ReactElement {
  const router = useRouter();
  const { user, isAuthReady, userFromServer, whenAuthReady } = useAuth();
  const userRef = useRef(user);
  const authReadyRef = useRef(isAuthReady);
  const userFromServerRef = useRef(userFromServer);
  userRef.current = user;
  authReadyRef.current = isAuthReady;
  userFromServerRef.current = userFromServer;
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canCreate = canCreateTournamentRole(user);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    listTournaments()
      .then((list) => {
        if (!cancelled) {
          setTournaments(list);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiRequestError ? err.message : 'Could not load tournaments.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-6 pt-6">
        <View>
          <Text className="font-sans-medium text-sm uppercase tracking-widest text-primary">
            {APP_ORG_NAME}
          </Text>
          <Text className="font-sans-bold text-3xl text-on-surface">Tournaments</Text>
        </View>
        {canCreate ? (
          <CircularAddButton
            accessibilityLabel="Add tournament"
            onPress={() => {
              void (async () => {
                if (!authReadyRef.current) {
                  await whenAuthReady();
                }
                const latest = userRef.current;
                if (
                  shouldWarnMissingProvince(latest, {
                    isAuthReady: authReadyRef.current,
                    userFromServer: userFromServerRef.current,
                  })
                ) {
                  Alert.alert('Cannot create tournament', NO_PROVINCE_CREATE_MESSAGE);
                  return;
                }
                if (!canCreateTournament(latest)) {
                  return;
                }
                router.push(tournamentNewHref(latest));
              })();
            }}
          />
        ) : null}
      </View>

      <ScrollView contentContainerClassName="px-6 py-6 gap-3">
        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator color={FIELD_ORANGE} />
          </View>
        ) : error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : tournaments.length === 0 ? (
          <View className="items-center py-16">
            <Text className="font-sans text-base text-on-surface-variant">
              No tournaments yet.
            </Text>
          </View>
        ) : (
          tournaments.map((t) => {
            const posterUri = resolveMediaDisplayUrl(t.posterUrl);
            return (
            <Pressable
              key={t.id}
              onPress={() => router.push(`/tournaments/${t.id}`)}
              className="flex-row items-center gap-3 rounded-control border border-outline-variant bg-surface-container-lowest p-3 active:opacity-80"
            >
              {posterUri ? (
                <Image
                  source={{ uri: posterUri }}
                  className="h-14 w-14 rounded-control"
                  resizeMode="cover"
                />
              ) : (
                <View className="h-14 w-14 items-center justify-center rounded-control bg-surface-container-high">
                  <Text className="font-sans-bold text-lg text-on-surface-variant">
                    {t.name.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
              <View className="flex-1 gap-1">
                <View className="flex-row items-center gap-2">
                  <BallTypeIcon ballType={t.ballType} size={20} />
                  <Text className="flex-1 font-sans-semibold text-base text-on-surface" numberOfLines={1}>
                    {t.name}
                  </Text>
                </View>
                <Text className="font-sans text-sm text-on-surface-variant">
                  {TYPE_LABELS[t.type]} • {t.year} • {t.teamCount}{' '}
                  {t.teamCount === 1 ? 'team' : 'teams'}
                </Text>
              </View>
              <StatusPill {...tournamentStatusPill(t)} />
            </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
