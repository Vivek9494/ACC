import {
  BatsmanPickerRole,
  DeliveryType,
  type InningsScorecard,
  type SetInningsParticipantsRequest,
} from '@acc/types';
import {
  ApiRequestError,
  deliveryCountsAsLegalBall,
  isRequestTimeoutError,
  SCORING_WRITE_TIMEOUT_MESSAGE,
  scoringWriteErrorMessage,
  type BattingSlotPick,
  type PendingScoringWrite,
} from '@acc/api-client';

import { lastTimelineBallLabel, lastTimelineDeliveryId } from './prompts';
import type { DeliveryBody, PromptOpts, ScoringSaveStatus } from './types';

export type PendingDeliveryWrite = Extract<PendingScoringWrite, { kind: 'delivery' }>;

export type DeliverySaveMeta = {
  completesOver: boolean;
  finishedBowlerId: string | null;
  opts: PromptOpts;
};

export function participantsBodyFromPick(
  pick: BattingSlotPick,
  expectedVersion: number,
): SetInningsParticipantsRequest {
  const body: SetInningsParticipantsRequest = { expectedVersion };
  if (pick.kind === 'bowler') {
    body.bowlerId = pick.userId;
  } else if (pick.incomingSlot === 'striker' || pick.role === BatsmanPickerRole.Striker) {
    body.strikerId = pick.userId;
  } else if (pick.incomingSlot === 'nonStriker' || pick.role === BatsmanPickerRole.NonStriker) {
    body.nonStrikerId = pick.userId;
  }
  return body;
}

/**
 * Shared by first save and Retry. `holdBowlerPrompt`: the UI runs its own End Over
 * flow after the 6th ball (cockpit), so the auto bowler prompt must not fire first.
 */
export function deliverySaveMeta(
  body: DeliveryBody,
  legalBalls: number,
  finishedBowlerId: string | null,
  baseOpts: PromptOpts = {},
  holdBowlerPrompt = false,
): DeliverySaveMeta {
  const isPenalty = body.type === DeliveryType.PenaltyRuns;
  const completesOver = !isPenalty && deliveryCountsAsLegalBall(body) && legalBalls % 6 === 5;
  return {
    completesOver,
    finishedBowlerId,
    opts:
      isPenalty || (holdBowlerPrompt && completesOver)
        ? { promptBowlers: false, ...baseOpts }
        : baseOpts,
  };
}

/** Conflict Retry: rebuild crease from the refreshed scorecard, not the stale tap. */
export function withLiveCrease(
  write: PendingDeliveryWrite,
  live: InningsScorecard | null | undefined,
): PendingDeliveryWrite {
  return {
    ...write,
    strikerId: live?.currentStrikerId ?? write.strikerId,
    nonStrikerId: live?.currentNonStrikerId ?? write.nonStrikerId,
    bowlerId: live?.currentBowlerId ?? write.bowlerId,
  };
}

/** Undo hit 409: retarget the new last ball and ask again — never blind-undo. */
export function undoConflictRetry(live: InningsScorecard | null | undefined): {
  write: PendingScoringWrite;
  saveStatus: ScoringSaveStatus;
} {
  return {
    write: { kind: 'undo', label: 'Undo', deliveryId: lastTimelineDeliveryId(live) },
    saveStatus: {
      kind: 'failed',
      label: 'Undo',
      message: `The last ball has changed — undo ${lastTimelineBallLabel(live)}?`,
    },
  };
}

export function scoringWriteFailureMessage(err: unknown): string {
  return isRequestTimeoutError(err)
    ? SCORING_WRITE_TIMEOUT_MESSAGE
    : err instanceof ApiRequestError
      ? scoringWriteErrorMessage(err)
      : 'Could not update the scorecard.';
}
