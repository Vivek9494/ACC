import { PLAYING_XI_SIZE, type ExternalPlayerView } from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  UIManager,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../../../src/components/ui/Button';
import { KeyboardAwareFormScrollView } from '../../../src/components/ui/KeyboardAwareFormScrollView';
import { ScreenHeader } from '../../../src/components/ui/ScreenHeader';
import { TextInput } from '../../../src/components/ui/TextInput';
import { Text } from '../../../src/components/ui/Text';
import { FIELD_ORANGE } from '../../../src/components/ui/fieldStyles';
import { addOpponentPlayer, ApiRequestError, getMatch, removeOpponentPlayer } from '../../../src/lib/api';
import { useAuth } from '../../../src/lib/auth-context';
import { tournamentDetailHref } from '../../../src/lib/tournament-detail-route';
import { TOURNAMENT_DETAIL_TAB } from '../../../src/lib/tournament-detail-tabs';
import { palette } from '../../../src/theme/colors';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental != null
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function animateRosterFieldChrome(): void {
  LayoutAnimation.configureNext({
    duration: 200,
    create: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
    update: { type: LayoutAnimation.Types.easeInEaseOut },
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  });
}

/** Pre-match manual roster for an external opponent (ACC §9.5). */
export default function OpponentPlayersScreen(): React.ReactElement {
  const router = useRouter();
  const { user } = useAuth();
  const { matchId, tournamentId, fromBackfill } = useLocalSearchParams<{
    matchId: string;
    tournamentId?: string;
    fromBackfill?: string;
  }>();
  const [opponentName, setOpponentName] = useState('');
  const [players, setPlayers] = useState<ExternalPlayerView[]>([]);
  const [externalTeamLabel, setExternalTeamLabel] = useState('Opponent');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleBack(): void {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (fromBackfill === '1' && tournamentId) {
      router.replace(
        tournamentDetailHref(user, tournamentId, TOURNAMENT_DETAIL_TAB.TournamentMatches),
      );
    }
  }

  const load = useCallback(async () => {
    if (!matchId) {
      setError('Match not found.');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const match = await getMatch(matchId);
      setExternalTeamLabel(match.externalOpponentName?.trim() || 'Opponent');
      setPlayers([...match.externalPlayers].sort((a, b) => a.slot - b.slot));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load opponent players.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    void load();
  }, [load]);

  const atCapacity = players.length >= PLAYING_XI_SIZE;

  async function handleAdd(): Promise<void> {
    if (!matchId || atCapacity) {
      return;
    }
    const trimmed = opponentName.trim();
    if (!trimmed) {
      setError('Enter a player name.');
      return;
    }
    setAdding(true);
    setError(null);
    try {
      const created = await addOpponentPlayer(matchId, trimmed);
      const nextPlayers = [...players, created].sort((a, b) => a.slot - b.slot);
      if (nextPlayers.length >= PLAYING_XI_SIZE) {
        Keyboard.dismiss();
        animateRosterFieldChrome();
      }
      setPlayers(nextPlayers);
      setOpponentName('');
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not add player.');
    } finally {
      setAdding(false);
    }
  }

  function confirmRemove(player: ExternalPlayerView): void {
    Alert.alert('Remove player?', player.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          if (!matchId) {
            return;
          }
          setRemovingId(player.id);
          void removeOpponentPlayer(matchId, player.id)
            .then((updated) => {
              const next = [...updated.externalPlayers].sort((a, b) => a.slot - b.slot);
              if (players.length >= PLAYING_XI_SIZE && next.length < PLAYING_XI_SIZE) {
                animateRosterFieldChrome();
              }
              setPlayers(next);
            })
            .catch((err: unknown) => {
              setError(
                err instanceof ApiRequestError ? err.message : 'Could not remove player.',
              );
            })
            .finally(() => setRemovingId(null));
        },
      },
    ]);
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScreenHeader title="Opponent Players" onBack={handleBack} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={FIELD_ORANGE} />
        </View>
      ) : (
        <KeyboardAwareFormScrollView
          className="flex-1"
          contentContainerClassName="gap-4 px-4 py-4"
          extraBottomPadding={40}
        >
          <Text className="font-sans-semibold text-base text-on-surface">{externalTeamLabel}</Text>
          <Text className="font-sans text-sm text-on-surface-variant">
            Add up to {PLAYING_XI_SIZE} opponent player names.
          </Text>

          {error ? (
            <View className="rounded-control bg-primary-50 px-4 py-3">
              <Text className="font-sans text-sm text-primary">{error}</Text>
            </View>
          ) : null}

          {!atCapacity ? (
            <View className="gap-3">
              <TextInput
                label="Player name"
                value={opponentName}
                onChangeText={setOpponentName}
                placeholder="Enter opponent player name"
                editable={!adding}
              />
              <Button
                label="Add"
                onPress={() => void handleAdd()}
                disabled={adding}
                className="w-full"
              />
            </View>
          ) : null}

          {atCapacity ? (
            <Text
              className="text-center font-sans-semibold text-base"
              style={{ color: palette.tealText }}
            >
              ✅ Playing 11 added
            </Text>
          ) : (
            <Text className="font-sans text-sm text-on-surface-variant">
              {players.length}/{PLAYING_XI_SIZE} added
            </Text>
          )}

          {players.length > 0 ? (
            <View className="gap-2">
              {players.map((player) => (
                <View
                  key={player.id}
                  className="flex-row items-center justify-between rounded-control border border-outline-variant/30 bg-surface-container-lowest px-4 py-3"
                >
                  <Text className="min-w-0 flex-1 font-sans-semibold text-base text-on-surface">
                    {player.name}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${player.name}`}
                    disabled={removingId === player.id}
                    onPress={() => confirmRemove(player)}
                    className="ml-2 p-1 active:opacity-70"
                  >
                    <Ionicons name="close-circle" size={22} color={FIELD_ORANGE} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <Text className="py-8 text-center font-sans text-sm text-on-surface-variant">
              No opponent players added yet.
            </Text>
          )}

          {atCapacity ? (
            <Button
              label="Continue to scorecard entry"
              onPress={() => {
                if (matchId) {
                  router.replace(
                    tournamentId
                      ? `/matches/${matchId}/scorecard-only-entry?tournamentId=${encodeURIComponent(
                          tournamentId,
                        )}`
                      : `/matches/${matchId}/scorecard-only-entry`,
                  );
                }
              }}
              className="mt-4 w-full"
            />
          ) : null}
        </KeyboardAwareFormScrollView>
      )}
    </SafeAreaView>
  );
}
