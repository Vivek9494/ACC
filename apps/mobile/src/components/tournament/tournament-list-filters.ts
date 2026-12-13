import {
  BallType,
  formatTournamentScopeLineTruncated,
  type BallType as BallTypeValue,
  type TournamentBrowseEntry,
} from '@acc/types';

export const ALL_FILTER_VALUE = '__all__';

export interface TournamentListFilters {
  provinceId: string | null;
  centerId: string | null;
  year: number | null;
  ballType: BallTypeValue | null;
}

export const EMPTY_TOURNAMENT_LIST_FILTERS: TournamentListFilters = {
  provinceId: null,
  centerId: null,
  year: null,
  ballType: null,
};

export function tournamentListFilterHasValues(filters: TournamentListFilters): boolean {
  return (
    filters.provinceId != null ||
    filters.centerId != null ||
    filters.year != null ||
    filters.ballType != null
  );
}

export function countActiveTournamentListFilters(filters: TournamentListFilters): number {
  let count = 0;
  if (filters.provinceId != null) count += 1;
  if (filters.centerId != null) count += 1;
  if (filters.year != null) count += 1;
  if (filters.ballType != null) count += 1;
  return count;
}

export function filterTournamentBrowseEntries(
  entries: readonly TournamentBrowseEntry[],
  query: string,
  filters: TournamentListFilters,
): TournamentBrowseEntry[] {
  const normalized = query.trim().toLowerCase();
  return entries.filter(({ tournament }) => {
    if (filters.provinceId != null && tournament.provinceId !== filters.provinceId) {
      return false;
    }
    if (
      filters.centerId != null &&
      !(tournament.scopeDisplay.centerIds ?? []).includes(filters.centerId)
    ) {
      return false;
    }
    if (filters.year != null && tournament.year !== filters.year) {
      return false;
    }
    if (filters.ballType != null && tournament.ballType !== filters.ballType) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    if (tournament.name.toLowerCase().includes(normalized)) {
      return true;
    }
    const scopeLine = formatTournamentScopeLineTruncated(tournament.scopeDisplay);
    return scopeLine?.toLowerCase().includes(normalized) ?? false;
  });
}

export function ballTypeFilterLabel(ballType: BallTypeValue): string {
  return ballType === BallType.Tennis ? 'Tennis ball' : 'Leather ball';
}
