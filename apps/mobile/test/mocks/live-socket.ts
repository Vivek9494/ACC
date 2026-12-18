/**
 * Live-socket stubs — re-exported from the combined `@acc/api-client` mock.
 * Prefer mocking `@acc/api-client` via `test/mocks/api` (includes these hooks).
 */
import type { ScorerRevokedReason } from '@acc/types';

export {
  freshestScorecard,
  useLiveScore,
  useMatchScorerRevokeListener,
} from './api';

import { useMatchScorerRevokeListener } from './api';

/** Fire the scorer-revoked socket event at the most recently mounted listener. */
export function emitScorerRevoked(reason?: ScorerRevokedReason): void {
  const onRevoked = useMatchScorerRevokeListener.mock.calls.at(-1)?.[2];
  onRevoked?.(reason);
}
