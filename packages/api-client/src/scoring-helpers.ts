import {
  BatsmanPickerRole,
  DeliveryType,
  DismissalType,
  type InningsScorecard,
  type MatchDetail,
  type RecordDeliveryRequest,
} from '@acc/types';

/** Pure data shape for in-flight scoring writes (retry / discard). */
export type PendingScoringWrite =
  | {
      kind: 'delivery';
      label: string;
      body: Omit<RecordDeliveryRequest, 'expectedVersion'>;
      strikerId: string | null;
      nonStrikerId: string | null;
      bowlerId: string | null;
      opts: { promptBowlers?: boolean };
    }
  | {
      kind: 'undo';
      label: string;
      /** Timeline delivery the client intends to remove (must still be last). */
      deliveryId: string | null;
    };

export type NoBallDeliverySelection =
  | { branch: 'OFF_BAT'; runsBat: number }
  | { branch: 'LEG_BYE'; legByeRuns: number }
  | { branch: 'BYE'; byeRuns: number };

export type RunOutExtraOption =
  | 'NONE'
  | typeof DeliveryType.Bye
  | typeof DeliveryType.LegBye
  | typeof DeliveryType.NoBall
  | typeof DeliveryType.Wide;

/** Fields {@link buildRunOutDelivery} reads from a wicket UI result. */
export type RunOutDismissalInput = {
  runsBat: number;
  runOutExtraType?: RunOutExtraOption;
  dismissedId: string;
  fielderId: string | null;
  fielder2Id?: string | null;
  batsmenCrossed: boolean;
};

export type IncomingCreaseSlot = 'striker' | 'nonStriker';

/** Structural match for mobile `ScoringPickResult` (batsman / bowler picks). */
export type BattingSlotPick =
  | {
      kind: 'batsman';
      role: BatsmanPickerRole;
      userId: string;
      incomingSlot?: IncomingCreaseSlot;
    }
  | {
      kind: 'bowler';
      userId: string;
    };

export type BattingSlots = {
  batsman1Id: string | null;
  batsman2Id: string | null;
};

export function incomingBatterAutoPromptKey(live: InningsScorecard): string {
  return `${live.legalBalls}:${live.wickets}:${live.currentStrikerId ?? ''}:${live.currentNonStrikerId ?? ''}`;
}

/** Delivery types that consume a legal ball (count toward the over) — matches engine fold. */
export function deliveryCountsAsLegalBall(
  body: Omit<RecordDeliveryRequest, 'expectedVersion'>,
): boolean {
  return (
    body.type === DeliveryType.Legal ||
    body.type === DeliveryType.Bye ||
    body.type === DeliveryType.LegBye
  );
}

export function buildNoBallDelivery(
  selection: NoBallDeliverySelection,
): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  switch (selection.branch) {
    case 'OFF_BAT':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: selection.runsBat,
        ...(selection.runsBat === 4 || selection.runsBat === 6 ? { isBoundary: true } : {}),
      };
    case 'LEG_BYE':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: 0,
        noBallLegByeRuns: selection.legByeRuns,
      };
    case 'BYE':
      return {
        type: DeliveryType.NoBall,
        extraRuns: 1,
        runsBat: 0,
        noBallByeRuns: selection.byeRuns,
      };
  }
}

export function buildRunOutDelivery(
  result: RunOutDismissalInput,
): Omit<RecordDeliveryRequest, 'expectedVersion'> {
  const runs = result.runsBat;
  const extra: RunOutExtraOption = result.runOutExtraType ?? 'NONE';
  const dismissal = {
    type: DismissalType.RunOut,
    dismissedId: result.dismissedId,
    fielderId: result.fielderId,
    fielder2Id: result.fielder2Id ?? null,
    batsmenCrossed: result.batsmenCrossed,
  };

  switch (extra) {
    case DeliveryType.Bye:
    case DeliveryType.LegBye:
      return { type: extra, runsBat: 0, extraRuns: runs, dismissal };
    case DeliveryType.Wide:
      return { type: DeliveryType.Wide, runsBat: 0, extraRuns: 1 + runs, dismissal };
    case DeliveryType.NoBall:
      return { type: DeliveryType.NoBall, runsBat: runs, extraRuns: 1, dismissal };
    default:
      return { type: DeliveryType.Legal, runsBat: runs, dismissal };
  }
}

export function scoringWriteErrorMessage(err: {
  status: number;
  message: string;
}): string {
  if (err.status === 403) {
    return err.message || 'You are not authorized to score this match.';
  }
  return err.message;
}

export const SCORING_NOT_ALLOWED_MESSAGE =
  'The match is not live; scoring is not allowed in its current state';

export function isScoringNotAllowedError(err: {
  message: string;
  error: { code: string };
}): boolean {
  return err.error.code === 'MATCH_NOT_LIVE' || err.message === SCORING_NOT_ALLOWED_MESSAGE;
}

export function isScoringNotAllowedMessage(message: string): boolean {
  return message === SCORING_NOT_ALLOWED_MESSAGE;
}

export function isMatchScoringAllowed(match: Pick<MatchDetail, 'state'> | null): boolean {
  return match?.state === 'LIVE' || match?.state === 'RAIN_INTERRUPTED';
}

/**
 * Keep UI row slots stable across strike rotations: clear leavers, then place any
 * at-crease player who is not already shown into a vacant slot (parity with reload).
 */
export function syncBattingSlots(
  live: { currentStrikerId: string | null; currentNonStrikerId: string | null },
  match: MatchDetail | null,
  prev: BattingSlots,
): BattingSlots {
  const atCreaseIds = [live.currentStrikerId, live.currentNonStrikerId].filter(
    (id): id is string => Boolean(id),
  );
  const atCrease = new Set(atCreaseIds);

  let batsman1Id = prev.batsman1Id;
  let batsman2Id = prev.batsman2Id;

  if (batsman1Id && !atCrease.has(batsman1Id)) batsman1Id = null;
  if (batsman2Id && !atCrease.has(batsman2Id)) batsman2Id = null;

  if (!batsman1Id && !batsman2Id) {
    batsman1Id = match?.openingStrikerUserId ?? live.currentStrikerId;
    batsman2Id = match?.openingNonStrikerUserId ?? live.currentNonStrikerId;
    if (batsman1Id && !atCrease.has(batsman1Id)) batsman1Id = null;
    if (batsman2Id && !atCrease.has(batsman2Id)) batsman2Id = null;
  }

  const placed = new Set(
    [batsman1Id, batsman2Id].filter((id): id is string => Boolean(id)),
  );
  for (const id of atCreaseIds) {
    if (placed.has(id)) continue;
    if (!batsman1Id) {
      batsman1Id = id;
      placed.add(id);
    } else if (!batsman2Id) {
      batsman2Id = id;
      placed.add(id);
    }
  }

  return { batsman1Id, batsman2Id };
}

export function applyBattingSlotPick(pick: BattingSlotPick, prev: BattingSlots): BattingSlots {
  if (pick.kind !== 'batsman') return prev;
  if (pick.role === BatsmanPickerRole.Striker) {
    return { ...prev, batsman1Id: pick.userId };
  }
  if (pick.role === BatsmanPickerRole.NonStriker) {
    return { ...prev, batsman2Id: pick.userId };
  }
  if (!prev.batsman1Id) return { ...prev, batsman1Id: pick.userId };
  if (!prev.batsman2Id) return { ...prev, batsman2Id: pick.userId };
  return pick.incomingSlot === 'striker'
    ? { ...prev, batsman1Id: pick.userId }
    : { ...prev, batsman2Id: pick.userId };
}
