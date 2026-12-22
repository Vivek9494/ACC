import type { CaptainScorerAssignmentMatch, CaptainUpcomingMatchCardView } from '@acc/types';
import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { MatchPollCardSurface } from './MatchPollCardSurface';
import { ParticipationPollSection } from './ParticipationPollSection';
import { ViewPollBadge } from './ViewPollBadge';
import { GroundLocationLink } from '../match/GroundLocationLink';
import { Button, Text } from '@acc/ui';

const META_ON_CORAL = 'rgba(255, 255, 255, 0.85)';

export interface CaptainUpcomingMatchCardProps {
  card: CaptainUpcomingMatchCardView;
  onOpenScorerAssignment?: (match: CaptainScorerAssignmentMatch) => void;
  onPollUpdated?: () => void;
}

/**
 * Captain-only upcoming leather match card: metadata, inline poll (while open),
 * and stacked prep actions gated by server-computed timing windows.
 */
export function CaptainUpcomingMatchCard({
  card,
  onOpenScorerAssignment,
  onPollUpdated,
}: CaptainUpcomingMatchCardProps): React.ReactElement {
  const router = useRouter();
  const pollOpen = card.participationPoll?.isOpen === true;
  const { actions } = card;
  const scorerLabel = card.scorerAssignment?.assignedScorer ? 'Switch Scorer' : 'Assign Scorer';

  const showConfirmPlaying11 = actions.showConfirmedList && card.playingXiEntry != null;
  const showAssignScorer = actions.showAssignScorer && card.scorerAssignment != null;
  const showViewPunchTime = actions.showViewPunchTime;
  const showPrimaryActions = showConfirmPlaying11 || showAssignScorer;
  const bothPrimaryActions = showConfirmPlaying11 && showAssignScorer;

  const viewPollId = card.participationPoll?.pollId ?? card.playingXiEntry?.pollId ?? null;
  const showViewPoll = viewPollId != null;

  function openPlayingXi(): void {
    const entry = card.playingXiEntry!;
    const path = entry.hasSavedSquad
      ? `/participation-polls/${entry.pollId}/confirmed-players`
      : `/participation-polls/${entry.pollId}/playing-xi`;
    router.push(path as Href);
  }

  return (
    <MatchPollCardSurface>
      <View className="gap-3">
        <View className="gap-2">
          <Text
            className="font-sans-semibold text-xs uppercase tracking-wider"
            style={{ color: META_ON_CORAL }}
          >
            {card.tournamentName}
          </Text>
          <View className="flex-row items-center gap-2">
            <Text className="font-sans text-sm" accessibilityElementsHidden>
              📅
            </Text>
            <Text className="font-sans-semibold text-sm" style={{ color: META_ON_CORAL }}>
              {card.dateTimeLine}
            </Text>
          </View>
          {card.venue ? (
            <GroundLocationLink
              location={{
                address: card.venue,
                latitude: null,
                longitude: null,
              }}
              tone="onLightOrange"
              compact
            />
          ) : null}
        </View>

        <View className="flex-row items-center gap-3">
          <Text
            className="min-w-0 flex-1 font-sans-bold text-card-title text-white"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {card.matchTitle}
          </Text>
          {showViewPoll ? <ViewPollBadge pollId={viewPollId} /> : null}
        </View>
      </View>

      {pollOpen && card.participationPoll ? (
        <ParticipationPollSection
          poll={card.participationPoll}
          onPollUpdated={() => onPollUpdated?.()}
        />
      ) : null}

      {showPrimaryActions ? (
        <View
          style={[
            styles.primaryActionsRow,
            bothPrimaryActions ? null : styles.primaryActionsStacked,
          ]}
        >
          {showConfirmPlaying11 ? (
            <View style={bothPrimaryActions ? styles.primaryActionHalf : styles.primaryActionFull}>
              <Button
                variant="tertiary"
                label={
                  card.playingXiEntry!.hasSavedSquad ? 'Confirmed Playing 11' : 'Confirm Playing 11'
                }
                onPress={openPlayingXi}
                fullWidth
              />
            </View>
          ) : null}

          {showAssignScorer ? (
            <View style={bothPrimaryActions ? styles.primaryActionHalf : styles.primaryActionFull}>
              <Button
                variant="navy"
                label={scorerLabel}
                onPress={() => onOpenScorerAssignment?.(card.scorerAssignment!)}
                fullWidth
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {showViewPunchTime ? (
        <Button
          label="View Punch Time"
          onPress={() =>
            router.push(
              `/matches/${card.matchId}/punch-time?teamId=${encodeURIComponent(card.teamId)}` as Href,
            )
          }
          className="w-full"
        />
      ) : null}
    </MatchPollCardSurface>
  );
}

const styles = StyleSheet.create({
  primaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    overflow: 'visible',
  },
  primaryActionsStacked: {
    flexDirection: 'column',
  },
  primaryActionHalf: {
    flex: 1,
    minWidth: 0,
    overflow: 'visible',
  },
  primaryActionFull: {
    width: '100%',
    overflow: 'visible',
  },
});
