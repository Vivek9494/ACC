import {
  formatMatchDetailReportingLabel,
  formatMatchDetailScheduleWithDelay,
  formatMatchGroundSetupLabel,
  MatchState,
  matchScoredByDisplayName,
  resolveOversAllotment,
  type MatchDetail,
} from '@acc/types';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import {
  matchDetailsCardGlow,
  matchDetailsCardGlowBoxShadow,
  matchDetailsCardGradient,
  palette,
} from '@/theme/colors';
import { radius } from '@/theme/radius';

import { copyTextToClipboard } from '../../lib/copy-text';
import {
  openableVenueFromMatch,
  openVenueInMaps,
  venueLocationIsOpenable,
} from '../../lib/open-tournament-venue';
import { resolveVenueDisplayTimezone } from '../../lib/venue-time';
import { MatchStateBadge } from '../MatchStateBadge';
import { TournamentDetailInfoRow } from '../ui/TournamentDetailSectionCard';
import { Text } from '@acc/ui';

function formatOversLabel(overs: number): string {
  return `${overs} overs`;
}

function VenueDetailRow({
  venue,
  location,
}: {
  venue: string;
  location: ReturnType<typeof openableVenueFromMatch>;
}): React.ReactElement {
  const openable = venueLocationIsOpenable(location);

  const content = (
    <View className="flex-row items-start gap-2">
      <Text className="font-sans text-base" style={{ marginTop: 2 }} accessibilityElementsHidden>
        📍
      </Text>
      <Text
        className={`flex-1 font-sans-semibold text-base ${
          openable ? 'underline' : 'text-on-surface'
        }`}
        style={openable ? { color: palette.orangeText } : undefined}
      >
        {venue}
      </Text>
    </View>
  );

  return (
    <View className="gap-1">
      <Text className="font-sans text-sm text-on-surface-variant">Venue</Text>
      {openable ? (
        <Pressable
          onPress={() => {
            if (Platform.OS === 'ios') {
              void Haptics.selectionAsync().catch(() => undefined);
            }
            void openVenueInMaps(location);
          }}
          accessibilityRole="link"
          accessibilityLabel={`Open ground location: ${venue}`}
          className="active:opacity-80"
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
    </View>
  );
}

function MatchIdRow({ matchId }: { matchId: string }): React.ReactElement {
  return (
    <View className="gap-1">
      <Text className="font-sans text-sm text-on-surface-variant">Match ID</Text>
      <Pressable
        onLongPress={() => void copyTextToClipboard(matchId)}
        accessibilityRole="text"
        accessibilityLabel={`Match ID ${matchId}`}
        accessibilityHint="Long press to copy"
        className="active:opacity-80"
      >
        <Text className="font-sans-semibold text-sm text-on-surface" selectable>
          {matchId}
        </Text>
      </Pressable>
    </View>
  );
}

export interface MatchDetailsSectionProps {
  match: MatchDetail;
  /** Admin-only: show the match UUID (e.g. for OBS overlay). */
  showMatchId?: boolean;
  /** Home/Away + Reporting Time — match organizers / match-team members only (`canViewMatchTeamLogistics`). */
  showTeamLogistics?: boolean;
}

export function MatchDetailsSection({
  match,
  showMatchId = false,
  showTeamLogistics = false,
}: MatchDetailsSectionProps): React.ReactElement {
  const { timezone } = resolveVenueDisplayTimezone(match.tournamentTimezone);
  const scheduleLabel = formatMatchDetailScheduleWithDelay(
    {
      matchDate: match.matchDate,
      startTime: match.startTime,
      delayMinutes: match.delayMinutes,
    },
    timezone,
    match.state,
  );
  const reportingLabel =
    showTeamLogistics && match.reportingTime
      ? formatMatchDetailReportingLabel(match.reportingTime, timezone)
      : null;
  const overs = resolveOversAllotment(match.oversPerInnings, match.tournamentOversPerInnings);
  const venue = match.groundLocation?.trim() ?? null;
  const venueLocation = openableVenueFromMatch(match);
  const scoredByName =
    match.state === MatchState.Completed ? matchScoredByDisplayName(match) : null;

  return (
    <View
      style={[
        styles.glowOuter,
        Platform.OS === 'web' ? { boxShadow: matchDetailsCardGlowBoxShadow } : matchDetailsCardGlow,
      ]}
    >
      <LinearGradient
        colors={[...matchDetailsCardGradient]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.gradientInner}
      >
        <View className="mb-3 flex-row items-center gap-2">
          <Ionicons name="information-circle-outline" size={20} color={palette.orangeText} />
          <Text
            variant="cardTitle"
            className="min-w-0 flex-1 font-sans-bold"
            style={{ color: palette.orangeText }}
          >
            Match Details
          </Text>
          <View className="shrink-0">
            <MatchStateBadge state={match.state} onPrimaryTint />
          </View>
        </View>
        <View className="gap-3">
          {reportingLabel ? (
            <View className="flex-row items-start gap-3">
              <View className="min-w-0 flex-1">
                <TournamentDetailInfoRow label="Date & Time" value={scheduleLabel} />
              </View>
              <View className="min-w-0 flex-1">
                <TournamentDetailInfoRow label="Reporting Time" value={reportingLabel} />
              </View>
            </View>
          ) : (
            <TournamentDetailInfoRow label="Date & Time" value={scheduleLabel} />
          )}
          {overs != null ? (
            <TournamentDetailInfoRow label="Overs" value={formatOversLabel(overs)} />
          ) : null}
          {showTeamLogistics && match.homeAway ? (
            <TournamentDetailInfoRow
              label="Home / Away"
              value={formatMatchGroundSetupLabel(match.homeAway)}
            />
          ) : null}
          {venue ? <VenueDetailRow venue={venue} location={venueLocation} /> : null}
          {scoredByName ? (
            <Text style={styles.scoredBy}>{`Scored by ${scoredByName}`}</Text>
          ) : null}
          {showMatchId ? <MatchIdRow matchId={match.id} /> : null}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    // Room for orange glow so ScrollView / next card don't clip it.
    marginBottom: 8,
    backgroundColor: matchDetailsCardGradient[0],
  },
  gradientInner: {
    borderRadius: radius,
    borderWidth: 1,
    borderColor: palette.orangeBorder,
    overflow: 'hidden',
    padding: 16,
  },
  scoredBy: {
    fontFamily: 'Montserrat_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: palette.navySecondary,
  },
});
