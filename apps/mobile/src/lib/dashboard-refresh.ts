/**
 * Home dashboard refresh + optimistic MoM reminder clear.
 * Role homes subscribe so MoM selection can update Home before navigate-back.
 */

type ClearPendingMomListener = (matchId: string) => void;
type DashboardRefreshListener = () => void | Promise<void>;

const clearPendingMomListeners = new Set<ClearPendingMomListener>();
const refreshListeners = new Set<DashboardRefreshListener>();

/** Optimistically drop the Home “Man of the Match — Required” card for this match. */
export function clearPendingManOfMatchReminder(matchId: string): void {
  for (const listener of clearPendingMomListeners) {
    listener(matchId);
  }
}

export function subscribePendingManOfMatchCleared(
  listener: ClearPendingMomListener,
): () => void {
  clearPendingMomListeners.add(listener);
  return () => {
    clearPendingMomListeners.delete(listener);
  };
}

/** Silent refetch of subscribed Home dashboards (no full-screen loading flash). */
export async function refreshHomeDashboards(): Promise<void> {
  await Promise.all(
    [...refreshListeners].map((listener) => Promise.resolve(listener())),
  );
}

export function subscribeHomeDashboardRefresh(
  listener: DashboardRefreshListener,
): () => void {
  refreshListeners.add(listener);
  return () => {
    refreshListeners.delete(listener);
  };
}
