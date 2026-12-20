import { PREVIOUS_OVER_BOWLER_HINT, type BowlerPickerPlayerRow } from '@acc/types';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Button, Text, FIELD_ORANGE } from '@acc/ui';
import { ApiRequestError, getBowlerPicker } from '@acc/api-client';
import { HostedModal } from '@acc/scoring-ui';

const SMALL_CARD = { maxWidth: 384, paddingTop: 0, paddingBottom: 0 };
export const MEDIUM_CARD = { maxWidth: 448, paddingTop: 0, paddingBottom: 0 };

export interface EndOverConfirmDialogProps {
  visible: boolean;
  onNo: () => void;
  onYes: () => void;
}

/** Dialog 1 — confirm ending the over after the 6th ball is already saved. */
export function EndOverConfirmDialog({
  visible,
  onNo,
  onYes,
}: EndOverConfirmDialogProps): React.ReactElement {
  return (
    <HostedModal
      open={visible}
      onRequestClose={onNo}
      onSubmit={onYes}
      cardStyle={SMALL_CARD}
      content={
        <>
          <View className="border-b border-outline-variant px-4 py-3">
            <Text className="font-sans-bold text-lg text-on-surface">
              Are you sure you want to end this over?
            </Text>
          </View>
          <View className="gap-3 p-4">
            <View className="flex-row gap-2">
              <Button label="No" variant="tertiary" onPress={onNo} className="flex-1" />
              <Button label="Yes" onPress={onYes} className="flex-1" />
            </View>
          </View>
        </>
      }
    />
  );
}

function playerLabel(row: BowlerPickerPlayerRow): string {
  return `${row.firstName} ${row.lastName}`.trim() || 'Player';
}

function rowSubtitle(row: BowlerPickerPlayerRow, disabledReason: string | null): string {
  if (disabledReason) return disabledReason;
  if (row.ineligibilityHint) return row.ineligibilityHint;
  const parts: string[] = [];
  if (row.bowlingTypeLabel) parts.push(row.bowlingTypeLabel);
  if (row.figuresOmRw) parts.push(row.figuresOmRw);
  return parts.join(' · ') || '—';
}

export interface ConfirmNextBowlerDialogProps {
  visible: boolean;
  matchId: string;
  inningsId: string;
  /** Over number about to start (N). */
  upcomingOver: number;
  /** Bowler who finished the previous over (or is being replaced mid-over) — disabled. */
  previousOverBowlerId: string | null;
  /** Subtitle on the disabled bowler's row. */
  disabledReason?: string;
  onCancel: () => void;
  onConfirm: (bowlerId: string) => void;
  confirming?: boolean;
}

/** Dialog 2 — pick the bowler for the upcoming over (ball already saved). */
export function ConfirmNextBowlerDialog({
  visible,
  matchId,
  inningsId,
  upcomingOver,
  previousOverBowlerId,
  disabledReason = PREVIOUS_OVER_BOWLER_HINT,
  onCancel,
  onConfirm,
  confirming = false,
}: ConfirmNextBowlerDialogProps): React.ReactElement {
  const [players, setPlayers] = useState<BowlerPickerPlayerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    if (!matchId || !inningsId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await getBowlerPicker(matchId, inningsId);
      const sorted = [...response.players].sort((a, b) => {
        const aDisabled = !a.selectable || a.userId === previousOverBowlerId;
        const bDisabled = !b.selectable || b.userId === previousOverBowlerId;
        if (aDisabled !== bDisabled) return aDisabled ? 1 : -1;
        return playerLabel(a).localeCompare(playerLabel(b));
      });
      setPlayers(sorted);
    } catch (err) {
      setPlayers([]);
      setError(err instanceof ApiRequestError ? err.message : 'Could not load bowlers.');
    } finally {
      setLoading(false);
    }
  }, [inningsId, matchId, previousOverBowlerId]);

  useEffect(() => {
    if (!visible) {
      setSelectedId(null);
      setError(null);
      return;
    }
    void load();
  }, [visible, load]);

  function isDisabled(row: BowlerPickerPlayerRow): boolean {
    return !row.selectable || row.userId === previousOverBowlerId;
  }

  const confirmSelected =
    selectedId != null && !confirming ? () => onConfirm(selectedId) : undefined;

  return (
    <HostedModal
      open={visible}
      onRequestClose={onCancel}
      onSubmit={confirmSelected}
      cardStyle={MEDIUM_CARD}
      content={
        <>
          <View className="border-b border-outline-variant px-4 py-3">
            <Text className="font-sans-bold text-lg text-on-surface">
              Please confirm the bowler for Over {upcomingOver}:
            </Text>
          </View>
          <View className="gap-3 p-4">
            <View className="max-h-64 overflow-hidden rounded-control border border-outline-variant">
              {loading ? (
                <View className="items-center py-8" aria-busy>
                  <ActivityIndicator color={FIELD_ORANGE} />
                </View>
              ) : error ? (
                <View className="gap-2 px-3 py-3">
                  <Text className="font-sans text-[12px] text-primary">{error}</Text>
                  <Pressable onPress={() => void load()} accessibilityRole="button">
                    <Text className="font-sans-semibold text-[12px] text-primary">Retry</Text>
                  </Pressable>
                </View>
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 256 }}>
                  {players.length === 0 ? (
                    <Text className="px-3 py-4 text-center font-sans text-[12px] text-on-surface-variant">
                      No bowlers available.
                    </Text>
                  ) : (
                    players.map((row) => {
                      const disabled = isDisabled(row);
                      const active = selectedId === row.userId;
                      const forcedPrev = row.userId === previousOverBowlerId;
                      return (
                        <Pressable
                          key={row.userId}
                          disabled={disabled || confirming}
                          onPress={() => setSelectedId(row.userId)}
                          className={`border-b border-outline-variant px-3 py-2.5 ${active ? 'bg-primary-50' : ''} ${disabled ? 'opacity-45' : 'active:bg-surface-container-low'}`}
                          accessibilityRole="button"
                          aria-selected={active}
                          aria-disabled={disabled}
                        >
                          <Text
                            className={`font-sans-semibold text-[13px] ${active ? 'text-primary' : 'text-on-surface'}`}
                            numberOfLines={1}
                          >
                            {playerLabel(row)}
                          </Text>
                          <Text
                            className="mt-0.5 font-sans text-caption text-on-surface-variant"
                            numberOfLines={1}
                          >
                            {rowSubtitle(row, forcedPrev ? disabledReason : null)}
                          </Text>
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </View>

            <View className="flex-row gap-2">
              <Button
                label="Cancel"
                variant="tertiary"
                onPress={onCancel}
                disabled={confirming}
                className="flex-1"
              />
              <Button
                label={confirming ? 'Saving…' : 'OK'}
                onPress={() => confirmSelected?.()}
                disabled={confirmSelected == null}
                className="flex-1"
              />
            </View>
          </View>
        </>
      }
    />
  );
}

/** Over the picked bowler bowls: the next one at an over end, else the current one. */
export function upcomingOverNumber(legalBalls: number): number {
  return Math.floor(legalBalls / 6) + 1;
}
