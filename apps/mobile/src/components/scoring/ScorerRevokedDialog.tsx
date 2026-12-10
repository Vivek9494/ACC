import {
  SCORER_REVOKED_MATCH_CANCELLED_MESSAGE,
  SCORER_REVOKED_MID_MATCH_MESSAGE,
  ScorerRevokedReason,
  type ScorerRevokedReason as ScorerRevokedReasonType,
} from '@acc/types';
import { useEffect, useRef } from 'react';

import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { Text } from '../ui/Text';

const AUTO_REDIRECT_MS = 5000;

export interface ScorerRevokedDialogProps {
  visible: boolean;
  reason?: ScorerRevokedReasonType;
  onDismiss: () => void;
}

function revokeMessage(reason: ScorerRevokedReasonType | undefined): string {
  if (reason === ScorerRevokedReason.Cancelled) {
    return SCORER_REVOKED_MATCH_CANCELLED_MESSAGE;
  }
  return SCORER_REVOKED_MID_MATCH_MESSAGE;
}

/** Shown when a scorer loses access mid-match (swap or cancellation). */
export function ScorerRevokedDialog({
  visible,
  reason,
  onDismiss,
}: ScorerRevokedDialogProps): React.ReactElement {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      onDismiss();
    }, AUTO_REDIRECT_MS);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [visible, onDismiss]);

  return (
    <Dialog
      visible={visible}
      title="Scoring access revoked"
      onClose={onDismiss}
      footer={<Button label="Go to Dashboard" onPress={onDismiss} />}
    >
      <Text className="font-sans text-sm text-on-surface-variant">{revokeMessage(reason)}</Text>
      <Text className="font-sans text-xs text-on-surface-variant">
        Returning to your dashboard in a few seconds…
      </Text>
    </Dialog>
  );
}
