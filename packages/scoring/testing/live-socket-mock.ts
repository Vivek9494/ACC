/**
 * Live-socket stubs — re-exported from the combined `@acc/api-client` mock.
 * Prefer mocking `@acc/api-client` via `./api-client-mock` (includes these hooks).
 */
import type { ScorerRevokedReason } from '@acc/types';

export { freshestScorecard, useLiveScore, useMatchScorerRevokeListener } from './api-client-mock';

import { useMatchScorerRevokeListener } from './api-client-mock';

/** Fire the scorer-revoked socket event at the most recently mounted listener. */
export function emitScorerRevoked(reason?: ScorerRevokedReason): void {
  const onRevoked = useMatchScorerRevokeListener.mock.calls.at(-1)?.[2];
  onRevoked?.(reason);
}
