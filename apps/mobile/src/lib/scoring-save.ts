import { DeliveryType, type RecordDeliveryRequest } from '@acc/types';

export const SCORING_WRITE_TIMEOUT_MESSAGE = 'Save timed out. Tap Retry.';
export const SCORING_SAVED_FLASH_MS = 1_500;

type DeliverySaveFields = Pick<
  RecordDeliveryRequest,
  'type' | 'runsBat' | 'extraRuns' | 'isBoundary' | 'dismissal'
>;

/** Compact chip / status label for a scoring write that has not landed yet. */
export function deliverySaveLabel(body: DeliverySaveFields): string {
  if (body.dismissal) return 'W';
  switch (body.type) {
    case DeliveryType.Legal:
      return String(body.runsBat ?? 0);
    case DeliveryType.Wide: {
      const ran = (body.extraRuns ?? 1) - 1;
      return ran > 0 ? `wd+${ran}` : 'wd';
    }
    case DeliveryType.NoBall: {
      const bat = body.runsBat ?? 0;
      return bat > 0 ? `nb+${bat}` : 'nb';
    }
    case DeliveryType.Bye:
      return body.extraRuns === 1 ? 'b' : `b+${body.extraRuns ?? 0}`;
    case DeliveryType.LegBye:
      return body.extraRuns === 1 ? 'lb' : `lb+${body.extraRuns ?? 0}`;
    case DeliveryType.PenaltyRuns:
      return 'pen';
    case DeliveryType.CatchDrop:
      return 'drop';
    default:
      return 'ball';
  }
}

/** Run from a one-shot check — not imported by the app. */
export function assertDeliverySaveLabels(): void {
  const cases: Array<[DeliverySaveFields, string]> = [
    [{ type: DeliveryType.Legal, runsBat: 0 }, '0'],
    [{ type: DeliveryType.Legal, runsBat: 4, isBoundary: true }, '4'],
    [{ type: DeliveryType.Wide, extraRuns: 1 }, 'wd'],
    [{ type: DeliveryType.Wide, extraRuns: 3 }, 'wd+2'],
    [{ type: DeliveryType.NoBall, runsBat: 0, extraRuns: 1 }, 'nb'],
    [{ type: DeliveryType.NoBall, runsBat: 4, extraRuns: 1 }, 'nb+4'],
    [{ type: DeliveryType.Bye, extraRuns: 1 }, 'b'],
    [{ type: DeliveryType.LegBye, extraRuns: 2 }, 'lb+2'],
    [{ type: DeliveryType.CatchDrop }, 'drop'],
  ];
  for (const [body, expected] of cases) {
    const got = deliverySaveLabel(body);
    if (got !== expected) {
      throw new Error(`deliverySaveLabel(${JSON.stringify(body)}) => ${got}, expected ${expected}`);
    }
  }
}
