import { recentBallChipStyle } from '@acc/scoring-ui';
import {
  BALLS_PER_OVER,
  groupTimelineByOver,
  type BowlerCard,
  type FallOfWicket,
  type InningsScorecard,
  type OverSummary,
  type TimelineEntry,
} from '@acc/types';

/** "sr" on a ball with a short run; empty otherwise. */
export function shortRunMark(entry: Pick<TimelineEntry, 'runsShort'>): string {
  return (entry.runsShort ?? 0) > 0 ? 'sr' : '';
}

/** Fielder who dropped the catch recorded at `sequence`, if any. */
export function dropFielderId(
  innings: Pick<InningsScorecard, 'droppedCatchEvents'>,
  sequence: number,
): string | null {
  return innings.droppedCatchEvents?.find((event) => event.sequence === sequence)?.fielderId ?? null;
}

export interface OverChip {
  key: string;
  /** Engine code — drives the chip colours. */
  code: string;
  label: string;
  /** Hover / screen-reader text. */
  title: string;
}

/** Chips for the over in progress: short runs read "1 sr", drops name the fielder. */
export function currentOverChips(
  innings: Pick<InningsScorecard, 'legalBalls' | 'recentOvers' | 'timeline' | 'droppedCatchEvents'>,
  nameOf: (id: string | null) => string,
): OverChip[] {
  const over = currentOverSummary(innings);
  if (!over) return [];
  return innings.timeline
    .filter((entry) => entry.overNumber === over.overNumber)
    .map((entry) => {
      const base = recentBallChipStyle(entry.code, false).label;
      const sr = shortRunMark(entry);
      const fielderId = entry.code === 'Drop' ? dropFielderId(innings, entry.sequence) : null;
      const shorts = entry.runsShort ?? 0;
      const detail = fielderId
        ? `Dropped by ${nameOf(fielderId)}`
        : sr
          ? `${entry.description} (${shorts} short)`
          : entry.description;
      return {
        key: String(entry.sequence),
        code: entry.code,
        label: sr ? `${base} ${sr}` : base,
        title: entry.label ? `${entry.label}: ${detail}` : detail,
      };
    });
}

/** Hover text for the bowler field: full name plus the extras columns the compact row drops. */
export function bowlerFieldTooltip(
  name: string,
  card: Pick<BowlerCard, 'wides' | 'noBalls'> | undefined,
): string {
  return card ? `${name} · Wd ${card.wides} · NB ${card.noBalls}` : name;
}

export function currentRunRate(innings: InningsScorecard): string {
  if (innings.legalBalls <= 0) {
    return '0.00';
  }
  const rr = (innings.runs * BALLS_PER_OVER) / innings.legalBalls;
  return Number.isFinite(rr) ? rr.toFixed(2) : '0.00';
}

export function oversRemainingText(innings: InningsScorecard): string {
  if (innings.oversAllotted == null || innings.oversAllotted <= 0) {
    return '—';
  }
  const left = innings.oversAllotted * BALLS_PER_OVER - innings.legalBalls;
  if (left <= 0) {
    return '0.0';
  }
  const whole = Math.floor(left / BALLS_PER_OVER);
  const rem = left % BALLS_PER_OVER;
  return `${whole}.${rem}`;
}

export function lastFiveOversLine(innings: InningsScorecard): string {
  const overs = groupTimelineByOver(innings.timeline).slice(-5);
  if (overs.length === 0) {
    return '—';
  }
  const runs = overs.reduce((sum, over) => sum + over.runs, 0);
  const wickets = overs.reduce((sum, over) => sum + over.wickets, 0);
  return `${runs}/${wickets}`;
}

export function lastWicketLine(
  fow: FallOfWicket | undefined,
  nameOf: (id: string | null) => string,
): string {
  if (!fow) {
    return '—';
  }
  return `${fow.wicketNumber}-${fow.teamRuns} (${nameOf(fow.playerId)}, ${fow.oversText})`;
}

/** The over in progress; null once its sixth legal ball is bowled (the next over hasn't started). */
export function currentOverSummary(
  innings: Pick<InningsScorecard, 'legalBalls' | 'recentOvers'>,
): OverSummary | null {
  if (innings.legalBalls > 0 && innings.legalBalls % BALLS_PER_OVER === 0) return null;
  return innings.recentOvers.at(-1) ?? null;
}

/**
 * Boundary fours/sixes in the current unbroken partnership (both batters).
 * Counts timeline deliveries after the last wicket that are marked as boundaries.
 */
export function partnershipBoundaryCounts(innings: InningsScorecard): {
  fours: number;
  sixes: number;
} {
  const timeline = innings.timeline;
  let start = 0;
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (timeline[i]?.isWicket) {
      start = i + 1;
      break;
    }
  }

  let fours = 0;
  let sixes = 0;
  for (let i = start; i < timeline.length; i++) {
    const entry = timeline[i];
    if (!entry?.isBoundary) continue;
    if (entry.code === '6' || entry.code.endsWith('6')) {
      sixes += 1;
    } else if (entry.code === '4' || entry.code.endsWith('4')) {
      fours += 1;
    }
  }
  return { fours, sixes };
}
