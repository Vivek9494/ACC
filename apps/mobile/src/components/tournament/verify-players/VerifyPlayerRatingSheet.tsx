import { DialogHeader } from '@acc/scoring-ui';
import {
  REGISTRATION_PLAYER_TYPE_OPTIONS,
  REGISTRATION_RATING_OPTIONS,
  type RegistrationDetail,
  type RegistrationSummary,
  RegistrationPlayerType,
} from '@acc/types';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { ApiRequestError, updateRegistrationRatings } from '@acc/api-client';
import { AppBottomSheet, Button, Text, type AppBottomSheetHandle } from '@acc/ui';
import { RadioGroup } from '../../ui/RadioGroup';
import { Select, type SelectOption } from '../../ui/Select';

function ratingOptions(
  options: readonly { value: number; label: string }[],
): SelectOption[] {
  return options.map((option) => ({ value: String(option.value), label: option.label }));
}

const BATTING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);
const BOWLING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);
const FIELDING_OPTIONS = ratingOptions(REGISTRATION_RATING_OPTIONS);

export interface VerifyPlayerRatingSheetProps {
  /** Player being edited; null keeps the sheet closed. */
  row: RegistrationSummary | null;
  tournamentId: string;
  isLeatherBall: boolean;
  onClose: () => void;
  onSaved: (updated: RegistrationDetail) => void;
}

/** Bottom sheet to edit BAT/BOWL/FIELD ratings after the registration window closes (§7.5). */
export function VerifyPlayerRatingSheet({
  row,
  tournamentId,
  isLeatherBall,
  onClose,
  onSaved,
}: VerifyPlayerRatingSheetProps): React.ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const [battingRating, setBattingRating] = useState<string | null>(null);
  const [bowlingRating, setBowlingRating] = useState<string | null>(null);
  const [fieldingRating, setFieldingRating] = useState<string | null>(null);
  const [playerType, setPlayerType] = useState<RegistrationPlayerType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Never dismiss() a sheet that hasn't been presented — gorhom then ignores later present().
    if (!row) {
      return;
    }
    setBattingRating(row.battingRating === null ? null : String(row.battingRating));
    setBowlingRating(row.bowlingRating === null ? null : String(row.bowlingRating));
    setFieldingRating(row.fieldingRating === null ? null : String(row.fieldingRating));
    setPlayerType(row.playerType);
    setError(null);
    sheetRef.current?.present();
  }, [row]);

  async function submit(): Promise<void> {
    if (!row) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const updated = await updateRegistrationRatings(tournamentId, row.id, {
        battingRating: battingRating === null ? null : Number(battingRating),
        bowlingRating: bowlingRating === null ? null : Number(bowlingRating),
        fieldingRating: fieldingRating === null ? null : Number(fieldingRating),
        playerType: isLeatherBall ? playerType : null,
      });
      sheetRef.current?.dismiss();
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not save ratings.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppBottomSheet
      ref={sheetRef}
      onDismiss={onClose}
      enablePanDownToClose={!submitting}
      backdropPressBehavior={submitting ? 'none' : 'close'}
    >
      <DialogHeader
        title={row ? `${row.firstName} ${row.lastName}`.trim() : ''}
        subtitle={row?.mobileNumber}
        onClose={() => sheetRef.current?.dismiss()}
        closeDisabled={submitting}
      />
      <View className="gap-3 px-5 pb-2 pt-4">
        <Select
          label="Batting Rating"
          value={battingRating}
          options={BATTING_OPTIONS}
          onChange={setBattingRating}
        />
        <Select
          label="Bowling Rating"
          value={bowlingRating}
          options={BOWLING_OPTIONS}
          onChange={setBowlingRating}
        />
        <Select
          label="Fielding Rating"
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

        {error ? <Text className="font-sans text-sm text-error">{error}</Text> : null}

        <Button
          label="Submit"
          onPress={() => void submit()}
          loading={submitting}
          className="mt-1 w-full"
        />
      </View>
    </AppBottomSheet>
  );
}
