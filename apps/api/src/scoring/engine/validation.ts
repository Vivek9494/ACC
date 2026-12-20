import { DeliveryType, DismissalType } from '@acc/types';

import { occupiesBallSlot } from './fold';
import { nextBallPosition } from './position';
import type { ScoringEvent } from './types';

/** On a free hit, only run out is a valid dismissal (§12.1). */
export function isDismissalAllowedOnFreeHit(dismissalType: DismissalType): boolean {
  return dismissalType === DismissalType.RunOut;
}

/** Every bowler who delivered any ball (wides and no-balls included) in the over. */
export function bowlersOfOver(events: ScoringEvent[], overNumber: number): Set<string> {
  const ids = new Set<string>();
  for (const e of events) {
    if (e.overNumber === overNumber && e.bowlerId && occupiesBallSlot(e.type)) ids.add(e.bowlerId);
  }
  return ids;
}

/**
 * Law 17.8 (§9.4 max overs is separate): whoever bowled any part of the previous
 * over may not bowl the next delivery — not at the start of an over (no
 * consecutive overs, even when the previous over was split) and not as a
 * mid-over replacement.
 */
export function isConsecutiveOverViolation(
  events: ScoringEvent[],
  bowlerId: string | null,
): boolean {
  if (!bowlerId) {
    return false;
  }
  const next = nextBallPosition(events);
  if (next.overNumber <= 1) {
    return false;
  }
  return bowlersOfOver(events, next.overNumber - 1).has(bowlerId);
}

/**
 * True once the scorer has officially ended the innings (END_INNINGS event).
 * Natural close conditions (overs complete / all out / target) leave the innings
 * editable until that confirmation — Cancel on the End Innings dialog must not
 * lock scoring.
 */
export function inningsOfficiallyEnded(events: ScoringEvent[]): boolean {
  return events.some((e) => e.type === DeliveryType.EndInnings);
}

/**
 * Whether another ball may be appended to this innings' delivery log.
 * Natural end conditions alone do not block scoring; only an official END_INNINGS
 * event does. Callers must also ensure this innings is still the match's active
 * (latest) innings after a chase / completion transition.
 */
export function inningsAcceptsDelivery(events: ScoringEvent[]): boolean {
  return !inningsOfficiallyEnded(events);
}

/** Undo is equivalent to dropping the last event — state re-derives identically. */
export function eventsAfterUndo(events: ScoringEvent[]): ScoringEvent[] {
  if (events.length === 0) {
    return events;
  }
  return events.slice(0, -1);
}
