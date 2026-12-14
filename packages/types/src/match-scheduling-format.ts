import { BallType } from './rbac';

/**
 * Coarse fixture-scheduling mode chosen when the organizer taps Schedule Matches.
 * Distinct from {@link TournamentFormat} (§24), which is set at tournament creation.
 */

export const MatchSchedulingFormat = {
  RoundRobin: 'ROUND_ROBIN',
  GroupStageKnockout: 'GROUP_STAGE_KNOCKOUT',
  Manual: 'MANUAL',
} as const;
export type MatchSchedulingFormat =
  (typeof MatchSchedulingFormat)[keyof typeof MatchSchedulingFormat];

export const MATCH_SCHEDULING_FORMAT_LABELS: Record<MatchSchedulingFormat, string> = {
  ROUND_ROBIN: 'Round Robin',
  GROUP_STAGE_KNOCKOUT: 'Group Stage + Knockout',
  MANUAL: 'Manual',
};

/** Expo-router segment under `/tournaments/[id]/schedule/`. */
export const MATCH_SCHEDULING_FORMAT_ROUTE_SEGMENT: Record<MatchSchedulingFormat, string> = {
  ROUND_ROBIN: 'round-robin',
  GROUP_STAGE_KNOCKOUT: 'groups-knockout',
  MANUAL: 'manual',
};

export const MATCH_SCHEDULING_FORMAT_MESSAGES = {
  locked:
    'This tournament uses Group Stage + Knockout. Delete all groups to choose a different format.',
  manualOnly: 'Leather-ball tournaments are scheduled manually',
} as const;

/** 409 when creating fixtures / changing format against a locked scheduling mode. */
export function schedulingFormatConflictMessage(format: MatchSchedulingFormat): string {
  return `This tournament is already using ${MATCH_SCHEDULING_FORMAT_LABELS[format]} scheduling.`;
}

/** Leather-ball (ACC) tournaments have no format picker, groups, or knockouts — always Manual. */
export function isManualSchedulingOnly(ballType: BallType): boolean {
  return ballType === BallType.Leather;
}

/** Format that governs fixture rules — Leather reads as Manual regardless of what is stored. */
export function schedulingFormatForBallType(
  ballType: BallType,
  format: MatchSchedulingFormat | null,
): MatchSchedulingFormat | null {
  return isManualSchedulingOnly(ballType) ? MatchSchedulingFormat.Manual : format;
}

export interface ScheduleEntryInput {
  ballType: BallType;
  /** Stored / detail `matchSchedulingFormat` (after {@link effectiveMatchSchedulingFormat}). */
  matchSchedulingFormat: MatchSchedulingFormat | null;
  /** Active (non-deleted) matches. */
  activeMatchCount: number;
  groupCount: number;
}

export type ScheduleEntry =
  | { kind: 'select_format' }
  | { kind: 'open_setup'; format: MatchSchedulingFormat };

/**
 * Single helper for Schedule Matches / Add Match: open the format sheet, or go straight
 * to the locked format's New Match Setup page.
 *
 * - Nothing scheduled (no matches, no groups) → format sheet (all 3 options).
 * - Groups exist → Group Stage + Knockout setup.
 * - Matches exist → setup for the stored format (fallback Manual if unset).
 * - Leather → always Manual setup (no sheet).
 */
export function getScheduleEntry(input: ScheduleEntryInput): ScheduleEntry {
  if (isManualSchedulingOnly(input.ballType)) {
    return { kind: 'open_setup', format: MatchSchedulingFormat.Manual };
  }

  const hasGroups = input.groupCount > 0;
  const hasMatches = input.activeMatchCount > 0;

  if (!hasMatches && !hasGroups) {
    return { kind: 'select_format' };
  }

  if (hasGroups) {
    return { kind: 'open_setup', format: MatchSchedulingFormat.GroupStageKnockout };
  }

  const format = input.matchSchedulingFormat;
  if (
    format === MatchSchedulingFormat.RoundRobin ||
    format === MatchSchedulingFormat.GroupStageKnockout ||
    format === MatchSchedulingFormat.Manual
  ) {
    return { kind: 'open_setup', format };
  }

  return { kind: 'open_setup', format: MatchSchedulingFormat.Manual };
}

/**
 * True when the format picker must not appear (groups exist, or matches lock RR/Manual/GS+KO).
 * Leather never uses the picker — callers short-circuit with {@link isManualSchedulingOnly}.
 */
export function isMatchSchedulingFormatLocked(
  format: MatchSchedulingFormat | null,
  groupCount: number,
  activeMatchCount = 0,
): boolean {
  return (
    getScheduleEntry({
      ballType: BallType.Tennis,
      matchSchedulingFormat: format,
      activeMatchCount,
      groupCount,
    }).kind === 'open_setup'
  );
}

/**
 * Stored format as exposed to clients — Leather reads as Manual; Group Stage + Knockout without
 * groups reads as unset.
 */
export function effectiveMatchSchedulingFormat(
  format: MatchSchedulingFormat | null,
  groupCount: number,
  ballType: BallType,
): MatchSchedulingFormat | null {
  if (isManualSchedulingOnly(ballType)) return MatchSchedulingFormat.Manual;
  return format === MatchSchedulingFormat.GroupStageKnockout && groupCount === 0 ? null : format;
}

export interface SelectMatchSchedulingFormatRequest {
  schedulingFormat: MatchSchedulingFormat;
}

export const MATCH_SCHEDULING_FORMAT_OPTIONS: readonly MatchSchedulingFormat[] = [
  MatchSchedulingFormat.RoundRobin,
  MatchSchedulingFormat.GroupStageKnockout,
  MatchSchedulingFormat.Manual,
];
