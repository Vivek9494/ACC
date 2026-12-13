import type { AuthUser, TournamentSummary } from '@acc/types';
import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/auth/auth-context';
import { apiFetch } from '@/lib/api-client';

/** Include role + province so lists refresh when the viewer scope changes. */
export function tournamentsQueryKey(user: AuthUser | null) {
  return ['tournaments', 'list', user?.role ?? null, user?.provinceId ?? null] as const;
}

/** GET /tournaments — viewer-scoped; Admin sees all; others are province-scoped. */
export function useTournaments() {
  const { user } = useAuth();
  return useQuery({
    queryKey: tournamentsQueryKey(user),
    queryFn: ({ signal }) => apiFetch<TournamentSummary[]>('/tournaments', { signal }),
  });
}
