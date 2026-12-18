import type { ScorerStartableMatch } from '@acc/types';
import { MatchSide, type TossDecision } from '@acc/types';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';

import { ApiRequestError, startScoring } from '@acc/api-client';
import { Button } from '../ui/Button';
import { TeamAvatar } from '../ui/TeamAvatar';
import { Text } from '../ui/Text';
import { INPUT_SHADOW_STYLE } from '../ui/fieldStyles';
import { radius } from '../../theme/radius';

const UNSELECTED_BORDER = '#DCEBEE';
const SELECTED_FILL = '#DFF6F6';
const SELECTED_BORDER = '#01B4BA';
const SELECTED_LABEL = '#00858A';
const NAVY = '#01406D';
const CANCEL_ORANGE = '#FF7A0F';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental != null
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function animateActionsReveal(): void {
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

function lightSelectHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export interface MatchSetupDialogProps {
  visible: boolean;
  match: ScorerStartableMatch | null;
  onClose: () => void;
}

function TossChoiceCard({
  selected,
  onPress,
  accessibilityLabel,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
      className="flex-1 active:opacity-80"
      style={[styles.choiceCard, selected ? styles.choiceSelected : styles.choiceUnselected]}
    >
      {children}
    </Pressable>
  );
}

/** Toss capture dialog opened from the scorer Start Match card (§11.2). */
export function MatchSetupDialog({
  visible,
  match,
  onClose,
}: MatchSetupDialogProps): React.ReactElement {
  const router = useRouter();
  const [tossWinner, setTossWinner] = useState<MatchSide | null>(null);
  const [tossDecision, setTossDecision] = useState<TossDecision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setTossWinner(null);
      setTossDecision(null);
      setError(null);
      setSubmitting(false);
    }
  }, [visible, match?.matchId]);

  const canStartScoring = Boolean(tossWinner && tossDecision);

  function selectTossWinner(side: MatchSide): void {
    lightSelectHaptic();
    const revealing = tossDecision != null && tossWinner == null;
    if (revealing) {
      animateActionsReveal();
    }
    setTossWinner(side);
  }

  function selectTossDecision(decision: TossDecision): void {
    lightSelectHaptic();
    const revealing = tossWinner != null && tossDecision == null;
    if (revealing) {
      animateActionsReveal();
    }
    setTossDecision(decision);
  }

  async function handleStartScoring(): Promise<void> {
    if (!match || !tossWinner || !tossDecision) {
      return;
    }
    if (!match.bothTeamsFinalized) {
      setError('Complete Playing 11 setup before starting the match.');
      return;
    }
    if (!match.canStartMatch) {
      setError(
        match.startAllowedAtLine
          ? `Start Match is available from ${match.startAllowedAtLine} (30 minutes before scheduled start)`
          : 'Start Match is not available yet (opens 30 minutes before scheduled start)',
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await startScoring(match.matchId, { tossWinner, decision: tossDecision });
      onClose();
      router.push(`/matches/${match.matchId}/score`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Could not start scoring.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!match) {
    return <Modal visible={false} transparent animationType="fade" />;
  }

  const teamSides = [
    { side: MatchSide.TeamA, name: match.teamA.name, logoUrl: match.teamA.logoUrl },
    { side: MatchSide.TeamB, name: match.teamB.name, logoUrl: match.teamB.logoUrl },
  ];
  const winnerName =
    tossWinner === MatchSide.TeamA
      ? match.teamA.name
      : tossWinner === MatchSide.TeamB
        ? match.teamB.name
        : null;
  const decisionWord = tossDecision === 'BAT' ? 'bat' : tossDecision === 'BOWL' ? 'bowl' : null;
  const summaryLine =
    winnerName && decisionWord
      ? `${winnerName} won the toss and chose to ${decisionWord}`
      : null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 justify-center bg-on-surface/40 px-4" onPress={onClose}>
        <Pressable
          className="overflow-hidden rounded-control border border-outline-variant bg-surface"
          style={INPUT_SHADOW_STYLE}
          onPress={(event) => event.stopPropagation()}
        >
          <View className="border-b border-surface-container px-6 py-5">
            <Text className="font-sans-bold text-xl text-on-surface">Match Setup</Text>
          </View>

          <View className="gap-6 px-6 py-6">
            {!match.playingXiLocked ? (
              <View className="gap-3 rounded-control border border-outline-variant bg-surface-container-lowest p-4">
                <Text className="font-sans text-sm text-on-surface">
                  Playing 11 must be locked before you can start scoring (§11).
                </Text>
                <Button
                  label="Lock Playing 11"
                  onPress={() => {
                    onClose();
                    router.push(`/matches/${match.matchId}/playing-xi`);
                  }}
                  className=""
                />
              </View>
            ) : null}

            {error ? (
              <View className="rounded-control bg-primary-50 px-4 py-3">
                <Text className="font-sans text-sm text-primary">{error}</Text>
              </View>
            ) : null}

            <View className="gap-3">
              <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
                Who won the toss?
              </Text>
              <View className="flex-row gap-3">
                {teamSides.map((team) => {
                  const selected = tossWinner === team.side;
                  return (
                    <TossChoiceCard
                      key={team.side}
                      selected={selected}
                      onPress={() => selectTossWinner(team.side)}
                      accessibilityLabel={`${team.name}${selected ? ', selected' : ''}`}
                    >
                      <View className="items-center gap-2">
                        <TeamAvatar name={team.name} logoUrl={team.logoUrl} />
                        <Text
                          className="text-center font-sans-semibold text-sm"
                          style={{ color: selected ? SELECTED_LABEL : NAVY }}
                        >
                          {team.name}
                        </Text>
                      </View>
                    </TossChoiceCard>
                  );
                })}
              </View>
            </View>

            <View className="gap-3">
              <Text className="font-sans-medium text-xs uppercase tracking-wider text-on-surface-variant">
                Choose to
              </Text>
              <View className="flex-row gap-3">
                {(['BAT', 'BOWL'] as TossDecision[]).map((decision) => {
                  const selected = tossDecision === decision;
                  const label = decision === 'BAT' ? 'Bat' : 'Bowl';
                  return (
                    <TossChoiceCard
                      key={decision}
                      selected={selected}
                      onPress={() => selectTossDecision(decision)}
                      accessibilityLabel={`${label}${selected ? ', selected' : ''}`}
                    >
                      <Text
                        className="text-center font-sans-semibold text-base"
                        style={{ color: selected ? SELECTED_LABEL : NAVY }}
                      >
                        {label}
                      </Text>
                    </TossChoiceCard>
                  );
                })}
              </View>
            </View>

            {canStartScoring && summaryLine ? (
              <View className="gap-4">
                <Text
                  variant="body"
                  className="text-center font-sans"
                  style={{ color: NAVY }}
                >
                  {summaryLine}
                </Text>
                <Button
                  disabled={submitting}
                  loading={submitting}
                  onPress={() => void handleStartScoring()}
                  fullWidth
                  className="w-full"
                  label={submitting ? 'Starting…' : 'Start Scoring'}
                />
              </View>
            ) : null}

            <Pressable
              onPress={onClose}
              disabled={submitting}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
              className="items-center justify-center active:opacity-70"
              style={styles.cancelTap}
            >
              <Text className="font-sans-semibold text-sm" style={{ color: CANCEL_ORANGE }}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  choiceCard: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius,
    padding: 16,
    overflow: 'hidden',
  },
  choiceUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: UNSELECTED_BORDER,
  },
  choiceSelected: {
    backgroundColor: SELECTED_FILL,
    borderWidth: 1.5,
    borderColor: SELECTED_BORDER,
  },
  cancelTap: {
    minHeight: 44,
  },
});
