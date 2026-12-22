/**
 * Real-time live-score subscription (spec §29). Connects to the Socket.IO
 * `/live` namespace, joins a match room, and surfaces pushed
 * {@link ScorecardResponse} frames. Read-only and unauthenticated — works for
 * Guests (spec §2). The cached snapshot is delivered immediately on subscribe.
 */
import {
  LIVE_NAMESPACE,
  LiveEvent,
  type LiveScorerRevokedMessage,
  type LiveStateMessage,
  type LiveSubscribeMessage,
  type ScorecardResponse,
} from '@acc/types';
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

import { getConfiguredBaseUrl } from './config';

export type LiveConnectionStatus = 'connecting' | 'live' | 'offline';

export interface UseLiveScoreResult {
  state: ScorecardResponse | null;
  status: LiveConnectionStatus;
}

/**
 * Prefer the scorecard with the higher optimistic-concurrency version.
 * Never prefer a non-null stale socket frame over a newer REST snapshot.
 */
export function freshestScorecard(
  a: ScorecardResponse | null | undefined,
  b: ScorecardResponse | null | undefined,
): ScorecardResponse | null {
  if (!a) {
    return b ?? null;
  }
  if (!b) {
    return a;
  }
  return b.version >= a.version ? b : a;
}

/**
 * Subscribes to a match's live state. Returns the latest scorecard frame and a
 * coarse connection status for the "LIVE" indicator. `seed` lets a caller paint
 * an initial REST snapshot before the socket frame arrives; when `seed` advances
 * (higher version), it is adopted so scorer REST updates are not stuck behind a
 * stale socket snapshot.
 */
export function useLiveScore(
  matchId: string | undefined,
  seed: ScorecardResponse | null = null,
): UseLiveScoreResult {
  const [state, setState] = useState<ScorecardResponse | null>(seed);
  const [status, setStatus] = useState<LiveConnectionStatus>('connecting');
  const socketRef = useRef<Socket | null>(null);

  // Adopt a newer REST seed so `live.state ?? card` consumers are not one event behind.
  useEffect(() => {
    if (!seed) {
      return;
    }
    setState((prev) => freshestScorecard(prev, seed));
  }, [seed?.matchId, seed?.version]);

  useEffect(() => {
    if (!matchId) {
      return;
    }
    const socket = io(`${getConfiguredBaseUrl()}${LIVE_NAMESPACE}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    socketRef.current = socket;

    const subscribe = (): void => {
      const msg: LiveSubscribeMessage = { matchId };
      socket.emit(LiveEvent.Subscribe, msg);
    };

    socket.on('connect', () => {
      setStatus('live');
      subscribe();
    });
    socket.on('disconnect', () => setStatus('offline'));
    socket.on('connect_error', () => setStatus('offline'));
    socket.io.on('reconnect', subscribe);
    socket.on(LiveEvent.State, (frame: LiveStateMessage) => {
      if (frame.matchId === matchId && frame.state) {
        setState((prev) => freshestScorecard(prev, frame.state));
      }
    });

    return () => {
      const msg: LiveSubscribeMessage = { matchId };
      socket.emit(LiveEvent.Unsubscribe, msg);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [matchId]);

  return { state, status };
}

/**
 * One `/live` socket for several matches (e.g. Home's Live section). Calls
 * `onChange` — coalesced over `coalesceMs` — when any match gets a frame with a
 * higher version than one already seen. The snapshot sent on subscribe only
 * records a baseline, so subscribing does not trigger a refetch.
 */
export function useLiveMatchesChanged(
  matchIds: readonly string[],
  enabled: boolean,
  onChange: () => void,
  coalesceMs = 2_000,
): void {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const idsKey = [...matchIds].sort().join(',');

  useEffect(() => {
    if (!enabled || idsKey === '') {
      return;
    }
    const ids = idsKey.split(',');
    const seenVersion = new Map<string, number>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const socket = io(`${getConfiguredBaseUrl()}${LIVE_NAMESPACE}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    const subscribeAll = (): void => {
      for (const matchId of ids) {
        const msg: LiveSubscribeMessage = { matchId };
        socket.emit(LiveEvent.Subscribe, msg);
      }
    };

    socket.on('connect', subscribeAll);
    socket.io.on('reconnect', subscribeAll);
    socket.on(LiveEvent.State, (frame: LiveStateMessage) => {
      const version = frame.state?.version;
      if (version == null || !ids.includes(frame.matchId)) {
        return;
      }
      const prev = seenVersion.get(frame.matchId);
      seenVersion.set(frame.matchId, Math.max(prev ?? version, version));
      if (prev === undefined || version <= prev || timer) {
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        onChangeRef.current();
      }, coalesceMs);
    });

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      for (const matchId of ids) {
        const msg: LiveSubscribeMessage = { matchId };
        socket.emit(LiveEvent.Unsubscribe, msg);
      }
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [enabled, idsKey, coalesceMs]);
}

/**
 * Listens for mid-match scorer revoke events on the match room. The outgoing
 * scorer's scoring screen subscribes so it can show the revoke dialog.
 */
export function useMatchScorerRevokeListener(
  matchId: string | undefined,
  userId: string | undefined,
  onRevoked: (reason?: LiveScorerRevokedMessage['reason']) => void,
): void {
  const onRevokedRef = useRef(onRevoked);
  onRevokedRef.current = onRevoked;

  useEffect(() => {
    if (!matchId || !userId) {
      return;
    }

    const socket = io(`${getConfiguredBaseUrl()}${LIVE_NAMESPACE}`, {
      transports: ['websocket'],
      forceNew: true,
    });

    const subscribe = (): void => {
      const msg: LiveSubscribeMessage = { matchId };
      socket.emit(LiveEvent.Subscribe, msg);
    };

    socket.on('connect', subscribe);
    socket.io.on('reconnect', subscribe);
    socket.on(LiveEvent.ScorerRevoked, (frame: LiveScorerRevokedMessage) => {
      if (frame.matchId === matchId && frame.userId === userId) {
        onRevokedRef.current(frame.reason);
      }
    });

    return () => {
      const msg: LiveSubscribeMessage = { matchId };
      socket.emit(LiveEvent.Unsubscribe, msg);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [matchId, userId]);
}
