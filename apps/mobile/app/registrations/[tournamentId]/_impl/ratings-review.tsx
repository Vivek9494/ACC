import {
  BallType,
  canManageRegistrationVerification,
  REGISTRATION_PLAYER_TYPE_OPTIONS,
  REGISTRATION_RATING_OPTIONS,
  RegistrationPlayerType,
  type RegistrationSummary,
  type TournamentDetail,
} from '@acc/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../../../src/components/ui/ScreenHeader';
import { Button } from '../../../../src/components/ui/Button';
import { EmptyState } from '../../../../src/components/ui/EmptyState';
import { FIELD_ORANGE, INPUT_SHADOW_STYLE } from '../../../../src/components/ui/fieldStyles';
import { RadioGroup } from '../../../../src/components/ui/RadioGroup';
import { Select, type SelectOption } from '../../../../src/components/ui/Select';
import { Text } from '../../../../src/components/ui/Text';
import {
  ApiRequestError,
  getTournament,
  listRegistrations,
  updateRegistrationRatings,
} from '@acc/api-client';
import { tournamentIdFromParams } from '../../../../src/lib/tournament-route-params';

function ratingOptions(
  options: readonly { value: number; label: string }[],
): SelectOption[] {
  return options.map((option) => ({ value: String(option.value), label: option.label }));
}

const BATTING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);
const BOWLING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);
const FIELDING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);

function RatingsReviewRow({
  row,
  tournamentId,
  isLeatherBall,
  onSaved,
}: {
  row: RegistrationSummary;
  tournamentId: string;
  isLeatherBall: boolean;
  onSaved: () => void;
}): React.ReactElement {
  const [battingRating, setBattingRating] = useState<string | null>(
    row.battingRating === null ? null : String(row.battingRating),
  );
  const [bowlingRating, setBowlingRating] = useState<string | null>(
    row.bowlingRating === null ? null : String(row.bowlingRating),
  );
  const [fieldingRating, setFieldingRating] = useState<string | null>(
    row.fieldingRating === null ? null : String(row.fieldingRating),
  );
  const [playerType, setPlayerType] = useState<RegistrationPlayerType | null>(row.playerType);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(): Promise<void> {
    setSaving(true);
    setError(null);
    try {
      await updateRegistrationRatings(tournamentId, row.id, {
        battingRating: battingRating === null ? null : Number(battingRating),
        bowlingRating: bowlingRating === null ? null : Number(bowlingRating),
        fieldingRating: fieldingRating === null ? null : Number(fieldingRating),
        playerType: isLeatherBall ? playerType : null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not save ratings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View
      className="gap-4 rounded-control border border-outline-variant bg-surface p-4"
      style={INPUT_SHADOW_STYLE}
    >
      <View>
        <Text className="font-sans-bold text-base text-on-surface">
          {row.firstName} {row.lastName}
        </Text>
        <Text className="font-sans text-sm text-on-surface-variant">{row.centerName}</Text>
      </View>

      <View className="gap-3">
        <Select
          label="Batting rating"
          value={battingRating}
          options={BATTING_OPTIONS}
          onChange={setBattingRating}
        />
        <Select
          label="Bowling rating"
          value={bowlingRating}
          options={BOWLING_OPTIONS}
          onChange={setBowlingRating}
        />
        <Select
          label="Fielding rating"
          value={fieldingRating}
          options={FIELDING_OPTIONS}
          onChange={setFieldingRating}
        />
        {isLeatherBall ? (
          <RadioGroup
            label="Player Type"
            value={playerType}
            onChange={setPlayerType}
            options={REGISTRATION_PLAYER_TYPE_OPTIONS.map((option) => ({
              value: option.value,
              label: option.label,
            }))}
          />
        ) : null}
      </View>

      {error ? <Text className="font-sans text-sm text-primary">{error}</Text> : null}

      <Button
        label={saving ? 'Saving…' : 'Save ratings'}
        onPress={() => void save()}
        disabled={saving}
        className="w-full"
      />
    </View>
  );
}

export default function RegistrationRatingsReviewScreen(): React.ReactElement {
  const routeParams = useLocalSearchParams<{ id?: string; tournamentId?: string }>();
  const tournamentId = tournamentIdFromParams(routeParams);
  const router = useRouter();

  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [rows, setRows] = useState<RegistrationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tournamentId) {
      return;
    }
    setLoading(true);
    try {
      const [tournamentDetail, registrations] = await Promise.all([
        getTournament(tournamentId),
        listRegistrations(tournamentId),
      ]);
      setTournament(tournamentDetail);
      setRows(registrations);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not load registrations.');
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = tournament ? canManageRegistrationVerification(tournament) : false;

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
        title="Adjust player ratings"
        subtitle={tournament?.name}
        onBack={() => router.back()}
      />
      <ScrollView contentContainerClassName="gap-4 px-4 py-4">
        {!canManage ? (
          <View className="rounded-control bg-surface-container-high px-4 py-3">
            <Text className="font-sans text-sm text-on-surface-variant">
              Ratings can be adjusted from registration open until the verification deadline.
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : null}

        {canManage
          ? rows.map((row) => (
              <RatingsReviewRow
                key={row.id}
                row={row}
                tournamentId={tournamentId ?? ''}
                isLeatherBall={tournament?.ballType === BallType.Leather}
                onSaved={() => void load()}
              />
            ))
          : null}

        {/* Managers only — never replaces a non-empty list (rows render above). */}
        {canManage && rows.length === 0 ? (
          <EmptyState size="compact" title="No registrations yet for this tournament." />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
