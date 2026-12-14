import { compareIsoDateOnly, utcMidnightIsoToDateOnly } from './tournament-dates';
import {
  DEFAULT_VENUE_TIMEZONE,
  formatTodayDateOnlyInZone,
  isValidIanaTimezone,
} from './timezone';
import { DateTime } from 'luxon';

/** Shared copy when scheduling is blocked because the tournament end date has passed. */
export const TOURNAMENT_ENDED_SCHEDULE_MESSAGE =
  "This tournament has ended, so new matches can't be scheduled.";

export interface TournamentEndedInput {
  /** ISO 8601 UTC midnight for the last tournament calendar day. */
  endAt: string;
  /** Venue IANA timezone when persisted; otherwise a fallback is used. */
  timezone?: string | null;
}

export interface TournamentEndedOptions {
  /**
   * Used when the tournament has no stored timezone.
   * Pass the device/browser zone on clients; omit on the server (defaults to Ontario).
   */
  fallbackTimezone?: string;
  now?: Date;
}

function resolveEndedTimezone(
  persistedTimezone: string | null | undefined,
  fallbackTimezone?: string,
): string {
  if (persistedTimezone && isValidIanaTimezone(persistedTimezone)) {
    return persistedTimezone;
  }
  if (fallbackTimezone && isValidIanaTimezone(fallbackTimezone)) {
    return fallbackTimezone;
  }
  return DEFAULT_VENUE_TIMEZONE;
}

/**
 * True after the end of the tournament end date (23:59:59 wall-clock) in the
 * venue timezone when stored, otherwise `fallbackTimezone` / America/Toronto.
 * On the end date itself, returns false — scheduling stays allowed that day.
 */
export function isTournamentEnded(
  tournament: TournamentEndedInput,
  options?: TournamentEndedOptions,
): boolean {
  const now = options?.now ?? new Date();
  const zone = resolveEndedTimezone(tournament.timezone, options?.fallbackTimezone);
  const today = formatTodayDateOnlyInZone(zone, now);
  const endDate = utcMidnightIsoToDateOnly(tournament.endAt);
  return compareIsoDateOnly(today, endDate) > 0;
}

/** Calendar end day as `18 Dec 2026` for the Matches-tab hint. */
export function formatTournamentEndedOnDate(
  tournament: TournamentEndedInput,
  options?: TournamentEndedOptions,
): string {
  const zone = resolveEndedTimezone(tournament.timezone, options?.fallbackTimezone);
  const endDate = utcMidnightIsoToDateOnly(tournament.endAt);
  return DateTime.fromISO(endDate, { zone }).toFormat('d MMM yyyy');
}

/** Matches-tab replacement line when Schedule Matches is hidden because the tournament ended. */
export function tournamentEndedHintLabel(
  tournament: TournamentEndedInput,
  options?: TournamentEndedOptions,
): string {
  return `Tournament ended on ${formatTournamentEndedOnDate(tournament, options)}`;
}
