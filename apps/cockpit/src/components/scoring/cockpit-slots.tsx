import {
  BATTING_HAND_LABELS,
  BattingStyle,
  BOWLING_TYPE_DISPLAY_LABELS,
  BOWLING_TYPE_OPTIONS,
} from '@acc/types';
import { ApiRequestError, addExternalBatsman, addExternalBowler } from '@acc/api-client';
import {
  DialogHeader,
  ModalShell,
  type AddExternalPlayerDialogProps,
  type CatchDropSlots,
  type WicketDismissalSlots,
  type WicketPlayerRowProps,
} from '@acc/scoring-ui';
import { colors } from '@acc/theme';
import { Button, Text, TextInput } from '@acc/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';

/** Wicket / catch-drop list row: avatar, name, subtitle, radio. */
function CockpitPlayerRow({
  userId,
  firstName,
  lastName,
  profilePhotoUrl,
  subtitle,
  selectable,
  selected,
  onPress,
}: WicketPlayerRowProps): ReactElement {
  const name = `${firstName} ${lastName}`.trim();
  return (
    <Pressable
      onPress={() => onPress(userId)}
      disabled={!selectable}
      accessibilityRole="button"
      accessibilityLabel={`Select ${name}`}
      aria-selected={selected}
      aria-disabled={!selectable}
      className={`flex-row items-center gap-3 rounded-control border bg-surface px-3 py-2 ${
        selected && selectable ? 'border-2 border-primary bg-primary-container' : 'border-border'
      } ${selectable ? 'active:opacity-90' : 'opacity-50'}`}
    >
      {profilePhotoUrl ? (
        <Image source={{ uri: profilePhotoUrl }} style={{ width: 36, height: 36, borderRadius: 8 }} />
      ) : (
        <View className="h-9 w-9 items-center justify-center rounded-lg bg-surface-container">
          <Text className="font-sans-bold text-sm text-on-surface">{firstName.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="font-sans-bold text-base text-on-surface">
          {name}
        </Text>
        <Text numberOfLines={1} className="font-sans text-sm text-on-surface-variant">
          {subtitle}
        </Text>
      </View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={20}
        color={selected ? colors.primary : colors.textMuted}
      />
    </Pressable>
  );
}

type AddKind = 'bowler' | 'batsman';

const ADD_COPY = {
  bowler: {
    title: 'Add New Bowler',
    nameLabel: 'Bowler Name',
    nameRequired: 'Enter the bowler name.',
    optionLabel: 'Bowling Type (optional)',
    options: BOWLING_TYPE_OPTIONS.map((value) => ({ value, label: BOWLING_TYPE_DISPLAY_LABELS[value] })),
    note: 'External opponent bowlers are match-only participants — not linked to app accounts.',
    failed: 'Could not add bowler.',
  },
  batsman: {
    title: 'Add New Batsman',
    nameLabel: 'Batsman Name',
    nameRequired: 'Enter the batsman name.',
    optionLabel: 'Batting Hand (optional)',
    options: [BattingStyle.RHB, BattingStyle.LHB].map((value) => ({
      value,
      label: BATTING_HAND_LABELS[value],
    })),
    note: 'External opponent batters are match-only participants — not linked to app accounts.',
    failed: 'Could not add batsman.',
  },
} as const;

/**
 * §9.5 name-only add for the unregistered external opponent. A standalone modal over the
 * hosted wicket / catch-drop dialog (a hosted one would replace that dialog's content).
 */
function AddExternalPlayerDialog({
  kind,
  visible,
  matchId,
  inningsId,
  onCancel,
  onAdded,
}: AddExternalPlayerDialogProps & { kind: AddKind }): ReactElement {
  const copy = ADD_COPY[kind];
  const [name, setName] = useState('');
  const [option, setOption] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset(): void {
    setName('');
    setOption(null);
    setError(null);
  }

  function handleCancel(): void {
    reset();
    onCancel();
  }

  async function handleAdd(): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(copy.nameRequired);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (kind === 'bowler') {
        await addExternalBowler(matchId, inningsId, { name: trimmed, ...(option ? { bowlingType: option } : {}) });
      } else {
        const battingStyle = ADD_COPY.batsman.options.find((o) => o.value === option)?.value;
        await addExternalBatsman(matchId, inningsId, { name: trimmed, ...(battingStyle ? { battingStyle } : {}) });
      }
      reset();
      onAdded();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : copy.failed);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalShell
      visible={visible}
      onRequestClose={handleCancel}
      onSubmit={saving ? undefined : () => void handleAdd()}
      cardStyle={{ maxWidth: 440 }}
    >
      <DialogHeader title={copy.title} onClose={handleCancel} />
      <View className="gap-4">
        <TextInput
          label={copy.nameLabel}
          placeholder="Enter full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          error={error ?? undefined}
        />
        <View className="gap-2">
          <Text className="font-sans-medium text-sm text-text-muted">{copy.optionLabel}</Text>
          <View className="flex-row flex-wrap gap-2">
            {copy.options.map((o) => {
              const selected = option === o.value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => setOption(selected ? null : o.value)}
                  accessibilityRole="button"
                  aria-selected={selected}
                  className={`rounded-control border px-3 py-2 ${
                    selected ? 'border-primary bg-primary-container' : 'border-border bg-white'
                  }`}
                >
                  <Text className="font-sans-semibold text-sm text-on-surface">{o.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Text variant="caption" className="font-sans text-on-surface-variant">
          {copy.note}
        </Text>
        <View className="flex-row gap-3">
          <Button variant="tertiary" label="Cancel" onPress={handleCancel} className="flex-1" />
          <Button label="Add" onPress={() => void handleAdd()} disabled={saving} className="flex-1" />
        </View>
      </View>
    </ModalShell>
  );
}

function AddFielderDialog(props: AddExternalPlayerDialogProps): ReactElement {
  return <AddExternalPlayerDialog kind="bowler" {...props} />;
}

function AddBatterDialog(props: AddExternalPlayerDialogProps): ReactElement {
  return <AddExternalPlayerDialog kind="batsman" {...props} />;
}

export const WICKET_SLOTS: WicketDismissalSlots = {
  PlayerRow: CockpitPlayerRow,
  AddFielderDialog,
  AddBatterDialog,
};

export const CATCH_DROP_SLOTS: CatchDropSlots = { PlayerRow: CockpitPlayerRow, AddFielderDialog };
