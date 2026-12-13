import {
  MATCH_CARD_DISPLAY_META,
  MatchCardDisplayState,
  resolveEffectiveStartTime,
  type MatchListItem,
} from '@acc/types';

function formatShortMatchDay(dateOnly: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) {
    return dateOnly;
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0),
  );
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

function formatMatchListDateLabel(dateOnly: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) {
    return dateOnly;
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0),
  );
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMatchTimeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Scheduled date + optional start time for match list cards (e.g. `June 30, 2026 · 5:00 PM`). */
export function formatMatchListScheduleLabel(
  match: Pick<MatchListItem, 'matchDate' | 'startTime' | 'delayMinutes'>,
): string {
  const effectiveStart = resolveEffectiveStartTime({
    matchDate: match.matchDate,
    startTime: match.startTime,
    delayMinutes: match.delayMinutes ?? 0,
  });

  if (!match.matchDate && !effectiveStart && !match.startTime) {
    return '—';
  }

  if (effectiveStart) {
    const datePart = effectiveStart.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const timePart = formatMatchTimeLabel(effectiveStart.toISOString());
    return `${datePart} · ${timePart}`;
  }

  const datePart = match.matchDate ? formatMatchListDateLabel(match.matchDate) : null;
  if (!match.startTime) {
    return datePart ?? '—';
  }

  const timePart = formatMatchTimeLabel(match.startTime);
  return datePart ? `${datePart} · ${timePart}` : timePart;
}

/** Top-row context label on tournament match cards. */
export function formatMatchListContextLabel(
  match: Pick<
    MatchListItem,
    'displayState' | 'matchDate' | 'startTime' | 'liveScore' | 'delayMinutes'
  >,
): string {
  const meta = MATCH_CARD_DISPLAY_META[match.displayState];

  if (match.displayState === MatchCardDisplayState.Live) {
    const innings = match.liveScore?.inningsNumber ?? 1;
    return `${meta.contextStatusLine} • INNINGS ${innings}`;
  }

  if (match.displayState === MatchCardDisplayState.Cancelled) {
    return formatMatchListScheduleLabel(match);
  }

  if (match.displayState === MatchCardDisplayState.Completed) {
    return match.matchDate ? formatShortMatchDay(match.matchDate) : '—';
  }

  return formatMatchListScheduleLabel(match);
}

const MONTH_SHORT_CAPS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

/** Day + 3-letter month, no year — e.g. `18 DEC` (from a date-only `YYYY-MM-DD`). */
export function formatMatchCardCenterDate(dateOnly: string | null): string | null {
  if (!dateOnly) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) {
    return null;
  }
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) {
    return null;
  }
  return `${Number(match[3])} ${MONTH_SHORT_CAPS[monthIndex]}`;
}

/**
 * Center column for pre-start match cards: 12-hour time (device locale) + `18 DEC`.
 * No time → `TBD` above the date when a date exists.
 */
export function formatMatchCardCenterSchedule(
  match: Pick<MatchListItem, 'matchDate' | 'startTime' | 'delayMinutes'>,
): { timeLabel: string; dateLabel: string | null } {
  const effectiveStart = resolveEffectiveStartTime({
    matchDate: match.matchDate,
    startTime: match.startTime,
    delayMinutes: match.delayMinutes ?? 0,
  });

  const dateFromStart = effectiveStart
    ? `${effectiveStart.getFullYear()}-${String(effectiveStart.getMonth() + 1).padStart(2, '0')}-${String(effectiveStart.getDate()).padStart(2, '0')}`
    : null;
  const dateLabel = formatMatchCardCenterDate(match.matchDate ?? dateFromStart);

  if (!effectiveStart && !match.startTime) {
    return { timeLabel: 'TBD', dateLabel };
  }

  const instant = effectiveStart ?? (match.startTime ? new Date(match.startTime) : null);
  if (!instant || Number.isNaN(instant.getTime())) {
    return { timeLabel: 'TBD', dateLabel };
  }

  const timeLabel = instant.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return { timeLabel, dateLabel };
}

function formatDeletedAtLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Admin deleted-match attribution on tournament match cards. */
export function formatMatchListDeletedAttribution(
  match: Pick<MatchListItem, 'deletedByName' | 'deletedAt'>,
): string {
  if (!match.deletedByName) {
    return 'Deleted';
  }
  if (match.deletedAt) {
    return `Deleted by ${match.deletedByName} · ${formatDeletedAtLabel(match.deletedAt)}`;
  }
  return `Deleted by ${match.deletedByName}`;
}
