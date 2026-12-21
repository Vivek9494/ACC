import {
  formatMatchResultNote,
  InningsCloseReason,
  InningsType,
  replaceGenericHomeAwayInResultNote,
  resolveMatchWinnerDisplayName,
  WICKETS_FOR_ALL_OUT,
  WICKETS_FOR_SUPER_OVER_ALL_OUT,
  type InningsScorecard,
  type MatchDetail,
  type ScorecardResponse,
} from '@acc/types';

/** One crease vacant after a wicket / retired hurt — scorer must name the incoming batter. */
export function needIncomingBatter(live: InningsScorecard): boolean {
  if (live.closed) return false;
  const wicketCap =
    live.inningsType === InningsType.SuperOver
      ? WICKETS_FOR_SUPER_OVER_ALL_OUT
      : WICKETS_FOR_ALL_OUT;
  if (live.wickets >= wicketCap) return false;
  const hasStriker = Boolean(live.currentStrikerId);
  const hasNonStriker = Boolean(live.currentNonStrikerId);
  if (hasStriker === hasNonStriker) return false;
  // Mid-innings vacancy, or retired hurt before any legal ball / wicket.
  if (live.legalBalls > 0 || live.wickets > 0) return true;
  return live.batters.some((b) => b.retiredHurt) || live.timeline.length > 0;
}

/** Opening pair not set yet — never shown mid-innings (use incoming instead). */
export function needOpeningBatters(live: InningsScorecard): boolean {
  if (live.closed) return false;
  if (live.legalBalls > 0 || live.wickets > 0) return false;
  if (live.batters.some((b) => b.retiredHurt) || live.timeline.length > 0) return false;
  return !live.currentStrikerId || !live.currentNonStrikerId;
}

/** True at an over boundary when the upcoming over still has no bowler assigned. */
export function needsBowlerSelection(
  live: InningsScorecard,
  bowlerIdForOver: string | null | undefined = live.currentBowlerId,
): boolean {
  if (live.closed) return false;
  const atOverBoundary = live.legalBalls > 0 && live.legalBalls % 6 === 0;
  if (!atOverBoundary) return false;
  return !bowlerIdForOver;
}

export function isInningsAllOut(live: InningsScorecard): boolean {
  return live.closed && live.closeReason === InningsCloseReason.AllOut;
}

export function lastTimelineDeliveryId(live: InningsScorecard | null | undefined): string | null {
  if (!live) return null;
  for (let i = live.timeline.length - 1; i >= 0; i -= 1) {
    const id = live.timeline[i]?.deliveryId;
    if (id) return id;
  }
  return null;
}

export function lastTimelineBallLabel(live: InningsScorecard | null | undefined): string {
  const entry = live?.timeline.at(-1);
  if (!entry) return 'last ball';
  return entry.code || entry.description || 'last ball';
}

/** Innings is closed and the chase / completion step has not run yet. */
export function isInningsTransitionPending(
  match: MatchDetail | null,
  card: ScorecardResponse | null,
): boolean {
  if (!match || !card || match.state !== 'LIVE') return false;
  const live = card.innings.at(-1);
  if (!live?.closed || !live.inningsId) return false;

  const normals = card.innings.filter((i) => i.inningsType === InningsType.Normal);
  if (normals.length === 1 && live.inningsType === InningsType.Normal && live.sequence === 1) {
    return true;
  }

  if (
    normals.length >= 2 &&
    live.inningsType === InningsType.Normal &&
    live.sequence === normals[1]?.sequence
  ) {
    return true;
  }

  if (live.inningsType === InningsType.SuperOver) {
    return true;
  }

  return false;
}

export interface InningsEndSummary {
  /** "All out — 49/10 (8.1 ov)" / "Innings complete" / "Target reached". */
  title: string;
  /**
   * Body line. After the first innings: "ACC 6 need 50 runs from 150 balls"; when a chase
   * reached its target: "ACC 6 reached the target of 37 — finish the innings…".
   */
  chaseLine: string | null;
  /** Primary action: the first innings hands over to the chase. */
  actionLabel: string;
}

/** The closed innings waiting for its hand-off (chase or result), or null. */
export function inningsEndSummary(
  match: MatchDetail | null,
  card: ScorecardResponse | null,
): InningsEndSummary | null {
  if (!isInningsTransitionPending(match, card)) return null;
  const live = card?.innings.at(-1);
  if (!match || !card || !live) return null;
  const title =
    live.closeReason === InningsCloseReason.AllOut
      ? `All out — ${live.runs}/${live.wickets} (${live.oversText} ov)`
      : live.closeReason === InningsCloseReason.TargetReached
        ? 'Target reached'
        : 'Innings complete';
  const labels = card.display.innings.find((row) => row.inningsId === live.inningsId);
  const firstInnings = live.inningsType === InningsType.Normal && live.sequence === 1;
  if (!firstInnings) {
    const target = card.effectiveTarget ?? live.target;
    const reached =
      live.closeReason === InningsCloseReason.TargetReached && target != null
        ? `${labels?.battingTeamName ?? 'The batting side'} reached the target of ${target} — finish the innings to complete the match.`
        : null;
    return { title, chaseLine: reached, actionLabel: 'Finish innings' };
  }

  const chasingTeam =
    labels?.bowlingTeamName ??
    match.squads.find((s) => s.teamId === live.bowlingTeamId)?.teamName ??
    'Chasing side';
  const target = card.effectiveTarget ?? live.runs + 1;
  const overs = live.oversAllotted ?? match.oversPerInnings ?? match.tournamentOversPerInnings;
  const need = `${chasingTeam} need ${target} run${target === 1 ? '' : 's'}`;
  const chaseLine = overs != null ? `${need} from ${overs * 6} balls` : `${need} to win`;
  return { title, chaseLine, actionLabel: 'Start 2nd innings' };
}

export function completedResultLine(
  match: MatchDetail | null,
  card: ScorecardResponse | null,
): string | null {
  if (!card?.result.decided || !match) {
    if (match?.state === 'COMPLETED' && match.resultNote) {
      return replaceGenericHomeAwayInResultNote(
        match.resultNote,
        match.homeTeamName ?? 'Home',
        match.awayTeamName ?? match.externalOpponentName ?? 'Away',
      );
    }
    return null;
  }
  const winnerName =
    match.squads.find((s) => s.teamId === card.result.winningTeamId)?.teamName ??
    resolveMatchWinnerDisplayName(
      {
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
        homeTeamName: match.homeTeamName,
        awayTeamName: match.awayTeamName,
        externalOpponentName: match.externalOpponentName,
      },
      card.result,
      card.innings,
    );
  return (
    formatMatchResultNote(winnerName, card.result) ??
    (match.resultNote
      ? replaceGenericHomeAwayInResultNote(
          match.resultNote,
          match.homeTeamName ?? 'Home',
          match.awayTeamName ?? match.externalOpponentName ?? 'Away',
        )
      : null)
  );
}

export type ScoringPromptInput = {
  rainPaused: boolean;
  resultLine: string | null;
  live: InningsScorecard | null;
  inningsTransitionPending: boolean;
  needsBowlerForNewOver: boolean;
};

/** One prompt at a time: opening → incoming → innings-end → next bowler (never mid-innings openers). */
export function scoringPrompt({
  rainPaused,
  resultLine,
  live,
  inningsTransitionPending,
  needsBowlerForNewOver,
}: ScoringPromptInput): string | null {
  if (rainPaused) return '🌧️ Play stopped — Rain';
  if (resultLine) return resultLine;
  if (!live) return null;
  if (needOpeningBatters(live)) {
    if (live.inningsType === InningsType.SuperOver) {
      return 'Super Over — select batters and bowler (2 wickets ends the innings)';
    }
    return live.sequence > 1
      ? 'Select opening batters and bowler for the chase'
      : 'Select opening batters and bowler to start scoring';
  }
  if (needIncomingBatter(live)) return 'Select incoming batter';
  if (inningsTransitionPending && live.closed) {
    if (live.closeReason === InningsCloseReason.AllOut) {
      return `All out — ${live.runs}/${live.wickets} (${live.oversText} ov)`;
    }
    return live.closeReason === InningsCloseReason.TargetReached
      ? 'Target reached'
      : 'Innings complete';
  }
  if (isInningsAllOut(live)) return `All out — ${live.runs}/${live.wickets} (${live.oversText} ov)`;
  return needsBowlerForNewOver ? 'Select next bowler' : null;
}
