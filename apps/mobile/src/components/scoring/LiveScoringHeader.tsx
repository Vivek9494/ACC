import {
  deriveLiveInningsRunStats,
  formatLiveTargetLabel,
  PROJECTED_SCORE_REFERENCE_RPO,
  type InningsScorecard,
  type LiveInningsRunStats,
  type MatchState,
} from '@acc/types';
import { StyleSheet, View } from 'react-native';

import { Text } from '../ui/Text';
import {
  AccentGradientFill,
  SECONDARY_GLOW,
  SECONDARY_GLOW_FILL,
  TEAL_GRADIENT,
} from '../ui/AccentGradientFill';
import { radius } from '../../theme/radius';

export interface LiveScoringHeaderProps {
  /** Tournament display name — e.g. "APL 2026". Omitted when unavailable. */
  tournamentName?: string | null;
  /** e.g. "Bhakti Colony Lions vs Brampton Bombers" */
  teamsLabel: string;
  /** e.g. "League Match" from MatchType */
  matchTypeLabel: string;
  /** Match result line when decided — e.g. "Brantford Sharks won by 8 wickets". */
  resultLine?: string | null;
  /** Kept for callers; LIVE badge removed (header already shows Live). */
  matchState: MatchState | string;
  innings: InningsScorecard | null;
  /** Resolved match allotment (`oversPerInnings` / innings `oversAllotted`). */
  totalOvers: number | null;
  /**
   * Original chase target (first-innings total + 1). When the live target differs,
   * shown as "Target: 170 (was 180)".
   */
  originalTarget?: number | null;
  /** When false, hide all rate / chase / projection stats (openers not set). */
  showRunStats?: boolean;
  compact?: boolean;
}

const WHITE_90 = 'rgba(255,255,255,0.9)';
const WHITE_80 = 'rgba(255,255,255,0.8)';
const WHITE_75 = 'rgba(255,255,255,0.75)';

function StatsLine({
  stats,
  originalTarget,
  compact,
}: {
  stats: LiveInningsRunStats;
  originalTarget?: number | null;
  compact: boolean;
}): React.ReactElement | null {
  if (!stats.isChase && !stats.ratesReady) {
    return null;
  }

  const textClass = compact
    ? 'font-sans-semibold text-sm'
    : 'font-sans-semibold text-base';
  const targetLabel = formatLiveTargetLabel(stats.target, originalTarget);

  if (stats.isChase && !stats.ratesReady) {
    return (
      <Text className={textClass} style={{ color: WHITE_80 }}>
        Target:{' '}
        <Text className="font-sans-semibold" style={{ color: '#FFFFFF' }}>
          {targetLabel}
        </Text>
      </Text>
    );
  }

  if (stats.isChase && stats.ratesReady) {
    return (
      <Text className={`${textClass} flex-shrink`} style={{ color: WHITE_80 }}>
        CRR:{' '}
        <Text className="font-sans-semibold" style={{ color: '#FFFFFF' }}>
          {stats.crrText}
        </Text>
        {' • '}
        Target:{' '}
        <Text className="font-sans-semibold" style={{ color: '#FFFFFF' }}>
          {targetLabel}
        </Text>
        {stats.rrrText != null ? (
          <>
            {' • '}
            RRR:{' '}
            <Text className="font-sans-semibold" style={{ color: '#FFFFFF' }}>
              {stats.rrrText}
            </Text>
          </>
        ) : null}
      </Text>
    );
  }

  return (
    <Text className={textClass} style={{ color: WHITE_80 }}>
      CRR:{' '}
      <Text className="font-sans-semibold" style={{ color: '#FFFFFF' }}>
        {stats.crrText}
      </Text>
    </Text>
  );
}

function ProjectedScoreBox({
  stats,
  compact,
}: {
  stats: LiveInningsRunStats;
  compact: boolean;
}): React.ReactElement {
  return (
    <View
      className={`rounded-control ${compact ? 'px-3 py-2' : 'p-4'}`}
      style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
    >
      <Text
        className={`font-sans-semibold uppercase tracking-wide ${
          compact ? 'text-caption' : 'text-xs'
        }`}
        style={{ color: WHITE_80 }}
      >
        Projected score
      </Text>
      <View className="mt-1 flex-row items-end justify-between gap-4">
        <View className="min-w-0 flex-1">
          <Text
            className={`font-sans-semibold ${compact ? 'text-caption' : 'text-sm'}`}
            style={{ color: WHITE_90 }}
          >
            at current
          </Text>
          <Text
            className={`font-sans-semibold leading-none ${compact ? 'text-2xl' : 'text-3xl'}`}
            style={{ color: '#FFFFFF' }}
          >
            {stats.projectedAtCurrent}
          </Text>
        </View>
        <View
          className="min-w-0 flex-1 pl-4"
          style={{ borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.25)' }}
        >
          <Text
            className={`font-sans-semibold ${compact ? 'text-caption' : 'text-sm'}`}
            style={{ color: WHITE_90 }}
          >
            at {PROJECTED_SCORE_REFERENCE_RPO} RPO
          </Text>
          <Text
            className={`font-sans-semibold leading-none ${compact ? 'text-2xl' : 'text-3xl'}`}
            style={{ color: '#FFFFFF' }}
          >
            {stats.projectedAtReferenceRpo}
          </Text>
        </View>
      </View>
    </View>
  );
}

function ChaseInfoBox({
  stats,
  compact,
}: {
  stats: LiveInningsRunStats;
  compact: boolean;
}): React.ReactElement {
  return (
    <View
      className={`rounded-control ${compact ? 'px-3 py-2.5' : 'px-4 py-3.5'}`}
      style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
    >
      {stats.chaseNeedsLine ? (
        <Text
          className={`text-left font-sans-semibold ${
            compact ? 'text-sm leading-5' : 'text-base leading-6'
          }`}
          style={{ color: '#FFFFFF' }}
        >
          {stats.chaseNeedsLine}
        </Text>
      ) : null}
    </View>
  );
}

function TournamentAndMatchType({
  tournamentName,
  matchTypeLabel,
  compact,
}: {
  tournamentName?: string | null;
  matchTypeLabel: string;
  compact: boolean;
}): React.ReactElement | null {
  const tournament = tournamentName?.trim();
  const matchType = matchTypeLabel.trim();

  if (!tournament && !matchType) {
    return null;
  }

  const sizeClass = compact ? 'text-xs' : 'text-xs';

  return (
    <View className="gap-0.5">
      {tournament ? (
        <Text
          className={`font-sans-semibold uppercase tracking-wide ${sizeClass}`}
          style={{ color: WHITE_90 }}
          numberOfLines={1}
        >
          {tournament}
        </Text>
      ) : null}
      {matchType ? (
        <Text
          className={`font-sans-semibold tracking-wide ${sizeClass}`}
          style={{ color: WHITE_75 }}
          numberOfLines={1}
        >
          {matchType}
        </Text>
      ) : null}
    </View>
  );
}

function MatchResultLine({
  resultLine,
  compact,
}: {
  resultLine: string;
  compact: boolean;
}): React.ReactElement {
  return (
    <Text
      className={`font-sans-semibold ${compact ? 'text-sm leading-5' : 'text-base leading-6'}`}
      style={{ color: '#FFFFFF' }}
    >
      {resultLine}
    </Text>
  );
}

function showStatsLine(stats: LiveInningsRunStats): boolean {
  if (stats.isChase) {
    return stats.target != null;
  }
  return stats.ratesReady;
}

function showBottomBox(stats: LiveInningsRunStats): boolean {
  if (stats.isChase) {
    return stats.chaseNeedsLine != null;
  }
  return stats.ratesReady;
}

function StatsPanel({
  stats,
  originalTarget,
  compact,
}: {
  stats: LiveInningsRunStats;
  originalTarget?: number | null;
  compact: boolean;
}): React.ReactElement | null {
  const lineVisible = showStatsLine(stats);
  const boxVisible = showBottomBox(stats);

  if (!lineVisible && !boxVisible) {
    return null;
  }

  return (
    <>
      {lineVisible ? (
        <StatsLine stats={stats} originalTarget={originalTarget} compact={compact} />
      ) : null}
      {boxVisible ? (
        stats.isChase ? (
          <ChaseInfoBox stats={stats} compact={compact} />
        ) : (
          <ProjectedScoreBox stats={stats} compact={compact} />
        )
      ) : null}
    </>
  );
}

function ScoreCardShell({
  compact,
  children,
}: {
  compact: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <View style={[styles.glowOuter, SECONDARY_GLOW, { backgroundColor: SECONDARY_GLOW_FILL }]}>
      <View
        className={compact ? 'gap-1.5 px-3' : 'gap-3 p-5'}
        style={[styles.gradientInner, compact ? styles.compactPad : null]}
      >
        <AccentGradientFill stops={TEAL_GRADIENT} direction="vertical" />
        {children}
      </View>
    </View>
  );
}

/** Live score card — teal gradient + glow, derived score/overs, CRR, and projections/chase. */
export function LiveScoringHeader({
  tournamentName,
  teamsLabel,
  matchTypeLabel,
  resultLine,
  matchState: _matchState,
  innings,
  totalOvers,
  originalTarget = null,
  showRunStats = false,
  compact = false,
}: LiveScoringHeaderProps): React.ReactElement {
  const scoreLine = innings ? `${innings.runs}/${innings.wickets}` : '0/0';
  const oversLine = innings ? innings.oversText : '0.0';
  const stats =
    showRunStats && innings
      ? deriveLiveInningsRunStats(innings, innings.oversAllotted ?? totalOvers)
      : null;

  return (
    <ScoreCardShell compact={compact}>
      <TournamentAndMatchType
        tournamentName={tournamentName}
        matchTypeLabel={matchTypeLabel}
        compact={compact}
      />

      <Text
        className={`font-sans-semibold ${compact ? 'text-base' : 'text-base'}`}
        style={{ color: '#FFFFFF' }}
        numberOfLines={compact ? 2 : undefined}
      >
        {teamsLabel}
      </Text>

      <View className={`flex-row flex-wrap items-baseline ${compact ? 'gap-x-2 gap-y-0.5' : 'gap-2'}`}>
        <Text
          className={`font-sans-semibold ${compact ? 'text-3xl' : 'text-4xl'}`}
          style={{ color: '#FFFFFF' }}
        >
          {scoreLine}
        </Text>
        <Text
          className={`font-sans-semibold ${compact ? 'text-base' : 'text-lg'}`}
          style={{ color: WHITE_80 }}
        >
          ({oversLine} Overs)
        </Text>
      </View>

      {resultLine ? <MatchResultLine resultLine={resultLine} compact={compact} /> : null}

      {stats ? (
        <View className={compact ? 'gap-2' : undefined}>
          <StatsPanel stats={stats} originalTarget={originalTarget} compact={compact} />
        </View>
      ) : null}

      {innings?.freeHitNext ? (
        <Text
          className={`font-sans-semibold uppercase tracking-wide ${
            compact ? 'text-caption' : 'text-sm'
          }`}
          style={{ color: '#FFFFFF' }}
        >
          {compact ? 'Free hit' : 'Free hit next ball'}
        </Text>
      ) : null}
    </ScoreCardShell>
  );
}

const styles = StyleSheet.create({
  glowOuter: {
    borderRadius: radius,
    marginBottom: 0,
  },
  gradientInner: {
    borderRadius: radius,
    overflow: 'hidden',
  },
  compactPad: {
    paddingVertical: 14,
  },
});
